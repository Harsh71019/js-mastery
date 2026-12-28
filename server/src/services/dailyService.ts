import type { ClientSession } from 'mongoose'
import * as problemRepo from '../repositories/problemRepository'
import * as progressRepo from '../repositories/progressRepository'
import * as submissionRepo from '../repositories/submissionRepository'
import { ConflictError, NotFoundError } from '../middleware/AppError'
import { practiceDate, selectDailyIndex } from '../utils/daily'
import { updateDailyStreak } from '../utils/dailyStreak'
import { serializeProgress } from '../utils/serializeProgress'
import {
  DESIRABLE_DIFFICULTY_TARGET,
  evaluateRetentionCandidate,
  rankRetentionQueue,
  summarizeMemoryHealth,
  type EvaluatedRetentionItem,
  type RetentionCandidateInput,
} from '../utils/retention'

type ProgressDocument = Awaited<ReturnType<typeof progressRepo.findOrCreate>>

const DAILY_ID_CACHE_TTL_MS = 5 * 60 * 1000
let cachedDailyProblem: { date: string; id: string; expiresAt: number } | null = null

export const invalidateDailyProblemCache = (): void => {
  cachedDailyProblem = null
}

export const getDailyProblemId = async (date: string, session?: ClientSession) => {
  const now = Date.now()
  if (!session && cachedDailyProblem && cachedDailyProblem.date === date && cachedDailyProblem.expiresAt > now) {
    return cachedDailyProblem.id
  }
  const ids = await problemRepo.findAllPublishedIds(session)
  const id = ids[selectDailyIndex(ids.length, date)]?.id
  if (id) {
    cachedDailyProblem = { date, id, expiresAt: now + DAILY_ID_CACHE_TTL_MS }
  }
  return id
}

export const getDailyProblem = async () => {
  const date = practiceDate()
  const id = await getDailyProblemId(date)
  if (!id) return null

  const [problem, progress] = await Promise.all([
    problemRepo.findByIdPublished(id),
    progressRepo.findOneLean(),
  ])
  if (!problem) return null

  return { problem, date, alreadyCompleted: progress?.completedDailies.includes(date) ?? false }
}

export const markDailyComplete = (doc: ProgressDocument, date: string) => {
  const updated = updateDailyStreak({
    dailyStreak: doc.dailyStreak,
    longestDailyStreak: doc.longestDailyStreak,
    lastDailySolvedAt: doc.lastDailySolvedAt ?? undefined,
    completedDailies: doc.completedDailies,
  }, date)
  doc.set(updated)
}

export const completeDaily = () => progressRepo.retryProgressWrite(async () => {
  const date = practiceDate()
  const id = await getDailyProblemId(date)
  if (!id) throw new NotFoundError('No daily challenge available')
  const doc = await progressRepo.findOrCreate()
  if (!doc.completedDailies.includes(date)) {
    const solvedAt = doc.solvedProblems.get(id)?.solvedAt
    const solveTime = solvedAt ? new Date(solvedAt) : null
    if (!solveTime || !Number.isFinite(solveTime.getTime()) || practiceDate(solveTime) !== date) {
      throw new ConflictError('Solve today’s problem to complete the daily challenge')
    }
    markDailyComplete(doc, date)
    await doc.save()
  }
  return serializeProgress(doc)
})

interface LeanSolvedEntry {
  solvedAt?: string
  attempts?: number
  title?: string
  category?: string
  difficulty?: string
  type?: 'coding' | 'mcq' | 'trick'
  reviewInterval?: number
  lastReviewedAt?: string
  nextReviewDue?: string
  executionTimeMs?: number
  recallCount?: number
  recallSkipped?: number
  lastRecalledAt?: string
}

const isSolvedOnDate = (iso: string | undefined, targetDate: string): boolean => {
  if (!iso) return false
  const parsed = new Date(iso)
  return Number.isFinite(parsed.getTime()) && practiceDate(parsed) === targetDate
}

export const getDailyRetentionSummary = async () => {
  const now = new Date()
  const today = practiceDate(now)
  const progress = await progressRepo.findOneLean()

  const rawSolved = progress?.solvedProblems as
    | Map<string, LeanSolvedEntry>
    | Record<string, LeanSolvedEntry>
    | undefined

  const solvedPairs: [string, LeanSolvedEntry][] = rawSolved instanceof Map
    ? [...rawSolved.entries()]
    : Object.entries(rawSolved ?? {})

  const validSolved = solvedPairs.filter(([, entry]) => Boolean(entry?.solvedAt))
  if (validSolved.length === 0) {
    return {
      date: today,
      totalSolved: 0,
      solvedTodayCount: 0,
      averageRetrievability: 0,
      memoryHealth: { critical: 0, optimalWindow: 0, fading: 0, fresh: 0 },
      lastSolved: [] as EvaluatedRetentionItem[],
      retentionPick: null as EvaluatedRetentionItem | null,
      retentionQueue: [] as EvaluatedRetentionItem[],
      algorithm: {
        model: 'FSRS-PowerLaw + Desirable-Difficulty',
        targetRetrievability: Math.round(DESIRABLE_DIFFICULTY_TARGET * 100),
      },
    }
  }

  const solvedIds = validSolved.map(([id]) => id)
  const [problems, telemetryRows] = await Promise.all([
    problemRepo.findPublishedByIds(solvedIds),
    submissionRepo.summarizeSolvedTelemetry(solvedIds),
  ])

  const problemMap = new Map(problems.map((p) => [p.id, p]))
  const telemetryMap = new Map(telemetryRows.map((row) => [row.problemId, row]))

  const evaluated: EvaluatedRetentionItem[] = validSolved.map(([id, entry]) => {
    const problem = problemMap.get(id)
    const telemetry = telemetryMap.get(id)
    const candidate: RetentionCandidateInput = {
      id,
      title: problem?.title ?? entry.title ?? id,
      category: problem?.category ?? entry.category ?? 'general',
      difficulty: problem?.difficulty ?? entry.difficulty ?? 'Easy',
      patternTag: problem?.patternTag,
      type: (problem?.type ?? entry.type ?? 'coding') as 'coding' | 'mcq' | 'trick',
      estimatedMinutes: problem?.estimatedMinutes ?? 15,
      solvedAt: entry.solvedAt!,
      lastReviewedAt: entry.lastReviewedAt,
      lastRecalledAt: entry.lastRecalledAt,
      nextReviewDue: entry.nextReviewDue,
      reviewInterval: entry.reviewInterval,
      attempts: entry.attempts,
      recallCount: entry.recallCount,
      recallSkipped: entry.recallSkipped,
      executionTimeMs: entry.executionTimeMs,
      telemetry: telemetry
        ? {
            lastAcceptedAt: telemetry.lastAcceptedAt,
            confidence: telemetry.confidence,
            perceivedDifficulty: telemetry.perceivedDifficulty,
            approach: telemetry.approach,
            usedHint: telemetry.usedHint,
            viewedSolution: telemetry.viewedSolution,
            usedMentor: telemetry.usedMentor,
            failedCount: telemetry.failedCount,
          }
        : undefined,
    }
    return evaluateRetentionCandidate(candidate, now, today)
  })

  const solvedTodayCount = evaluated.filter(
    (item) => isSolvedOnDate(item.lastPracticedAt, today) || isSolvedOnDate(item.solvedAt, today),
  ).length

  const lastSolved = [...evaluated]
    .sort((a, b) => Date.parse(b.lastPracticedAt) - Date.parse(a.lastPracticedAt))
    .slice(0, 10)

  const retentionQueue = rankRetentionQueue(evaluated, 5)
  const { averageRetrievability, memoryHealth } = summarizeMemoryHealth(evaluated)

  return {
    date: today,
    totalSolved: evaluated.length,
    solvedTodayCount,
    averageRetrievability,
    memoryHealth,
    lastSolved,
    retentionPick: retentionQueue[0] ?? null,
    retentionQueue,
    algorithm: {
      model: 'FSRS-PowerLaw + Desirable-Difficulty',
      targetRetrievability: Math.round(DESIRABLE_DIFFICULTY_TARGET * 100),
    },
  }
}
