import { subDays } from 'date-fns'
import { Difficulty, USER_ID, Verdict } from '../constants'
import * as problemRepo from '../repositories/problemRepository'
import * as progressRepo from '../repositories/progressRepository'
import * as submissionRepo from '../repositories/submissionRepository'
import * as visitRepo from '../repositories/visitRepository'

const LOOKBACK_DAYS = 30
const levels: readonly string[] = Object.values(Difficulty)

type ProblemSummary = Awaited<ReturnType<typeof problemRepo.findPublishedCodingSummaries>>[number]
type Attempt = submissionRepo.PracticeAttempt & { problem: ProblemSummary }
type Struggle = Attempt & { lastFailedAt: string }
type TopicStruggles = [Struggle, ...Struggle[]]

const levelOf = (problem: ProblemSummary) => levels.indexOf(problem.difficulty)
const isUnresolved = (attempt: Attempt) => attempt.latestVerdict !== Verdict.Accepted

const closestProblem = (problems: ProblemSummary[], target: number, preferredCategory?: string) =>
  problems.sort((a, b) =>
    Math.abs(levelOf(a) - target) - Math.abs(levelOf(b) - target) ||
    levelOf(a) - levelOf(b) ||
    Number(b.category === preferredCategory) - Number(a.category === preferredCategory) ||
    a.estimatedMinutes - b.estimatedMinutes ||
    a.id.localeCompare(b.id),
  )[0]

export const getPracticeNext = async (userId = USER_ID) => {
  const [problems, recent, visitedIds, attemptedIds, progressIds] = await Promise.all([
    problemRepo.findPublishedCodingSummaries(),
    submissionRepo.summarizeRecentAttempts(subDays(new Date(), LOOKBACK_DAYS).toISOString(), userId),
    visitRepo.findVisitedProblemIds(userId),
    submissionRepo.findAttemptedProblemIds(userId),
    progressRepo.findTrackedProblemIds(userId),
  ])
  const catalog = new Map(problems.filter((problem) => levelOf(problem) >= 0)
    .map((problem) => [problem.id, problem]))
  const seen = new Set([...visitedIds, ...attemptedIds, ...progressIds, ...recent.map((attempt) => attempt.problemId)])
  const unseen = [...catalog.values()].filter((problem) => !seen.has(problem.id))
  if (!unseen.length) return null

  const attempts = recent.flatMap((attempt): Attempt[] => {
    const problem = catalog.get(attempt.problemId)
    return problem ? [{ ...attempt, problem }] : []
  })
  const byTopic = new Map<string, TopicStruggles>()
  for (const attempt of attempts) {
    if (!attempt.lastFailedAt) continue
    const { category } = attempt.problem
    const struggle = { ...attempt, lastFailedAt: attempt.lastFailedAt }
    const struggles = byTopic.get(category)
    if (struggles) struggles.push(struggle)
    else byTopic.set(category, [struggle])
  }

  const weakTopics = [...byTopic].map(([category, struggles]) => {
    struggles.sort((a, b) =>
      Number(isUnresolved(b)) - Number(isUnresolved(a)) ||
      b.lastFailedAt.localeCompare(a.lastFailedAt) ||
      a.problem.id.localeCompare(b.problem.id),
    )
    const [anchor] = struggles
    const level = levelOf(anchor.problem)
    const unresolved = struggles.filter(isUnresolved)
    const repeatedAtLevel = unresolved.filter((attempt) => levelOf(attempt.problem) === level).length >= 2
    return {
      category,
      attemptedDifficulty: anchor.problem.difficulty,
      attemptedLevel: level,
      targetLevel: repeatedAtLevel ? Math.max(0, level - 1) : level,
      latestFailure: anchor.lastFailedAt,
      struggledCount: struggles.length,
      unresolvedCount: unresolved.length,
    }
  }).sort((a, b) =>
    b.unresolvedCount - a.unresolvedCount ||
    b.struggledCount - a.struggledCount ||
    b.latestFailure.localeCompare(a.latestFailure) ||
    a.category.localeCompare(b.category),
  )

  for (const topic of weakTopics) {
    const problem = closestProblem(unseen.filter((candidate) =>
      candidate.category === topic.category && levelOf(candidate) <= topic.attemptedLevel,
    ), topic.targetLevel)
    if (!problem) continue
    return {
      problem,
      reason: {
        kind: 'weak-topic' as const,
        lookbackDays: LOOKBACK_DAYS,
        struggledCount: topic.struggledCount,
        unresolvedCount: topic.unresolvedCount,
        attemptedDifficulty: topic.attemptedDifficulty,
      },
    }
  }

  const lastSolved = attempts.filter((attempt) => attempt.lastAcceptedAt)
    .sort((a, b) => (b.lastAcceptedAt ?? '').localeCompare(a.lastAcceptedAt ?? '') ||
      a.problem.id.localeCompare(b.problem.id))[0]?.problem
  const target = lastSolved ? levelOf(lastSolved) : (weakTopics[0]?.targetLevel ?? 0)
  const problem = closestProblem(unseen, target, lastSolved?.category)
  if (!problem) return null
  return {
    problem,
    reason: {
      kind: 'fallback' as const,
      targetDifficulty: levels[target] ?? Difficulty.Beginner,
      basis: lastSolved ? 'recent-solve' as const : weakTopics.length ? 'recent-struggle' as const : 'starter' as const,
    },
  }
}
