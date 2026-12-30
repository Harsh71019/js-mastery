import type {
  HireRecommendation,
  IMockSession,
  MockPhaseChecklist,
  MockProblemTelemetry,
  MockScorecard,
  MockScorecardProblemBreakdown,
  MockSessionMode,
  MockSessionProblemEntry,
} from '../models/MockSession'
import type { TelemetrySessionDoc } from '../services/telemetryService'

export const MOCK_PHASE_KEYS = [
  'clarify',
  'bruteForce',
  'optimize',
  'code',
  'edgeCases',
  'dryRun',
] as const

export type MockPhaseKey = (typeof MOCK_PHASE_KEYS)[number]

export const DEFAULT_PRESETS: Record<
  MockSessionMode,
  { durationMinutes: number; problemCount: number }
> = {
  mock_interview: { durationMinutes: 45, problemCount: 1 },
  oa: { durationMinutes: 60, problemCount: 2 },
}

export const defaultChecklist = (): MockPhaseChecklist => ({
  clarify: false,
  bruteForce: false,
  optimize: false,
  code: false,
  edgeCases: false,
  dryRun: false,
})

export const defaultTelemetry = (): MockProblemTelemetry => ({
  firstKeystrokeMs: null,
  timeToFirstRunMs: null,
  timeToFirstPassMs: null,
  activeDurationMs: 0,
  keystrokeCount: 0,
  pasteCount: 0,
  runCount: 0,
  runsPassedCount: 0,
  runsFailedCount: 0,
  tabSwitchCount: 0,
  customTestCasesAdded: 0,
  usedHint: false,
  viewedSolution: false,
  usedMentor: false,
  errorTypes: [],
})

export interface CandidateProblem {
  id: string
  title: string
  type?: string | null
  category: string
  difficulty: string
  patternTag: string
  companies?: string[]
  estimatedMinutes?: number
  starterCode?: string
}

export interface SelectProblemsOptions {
  problemCount: number
  preferUnseen: boolean
  company?: string | null
  difficulty?: string | null
  patternTag?: string | null
  rng?: () => number
}

const shuffle = <T>(items: readonly T[], rng: () => number): T[] => {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j]!, arr[i]!]
  }
  return arr
}

/**
 * Selects coding problems for a mock interview / OA session.
 * Prefers unseen problems first, then backfills from solved matches if needed.
 */
export const selectMockProblems = <T extends CandidateProblem>(
  candidates: readonly T[],
  solvedIds: ReadonlySet<string>,
  options: SelectProblemsOptions,
): T[] => {
  const rng = options.rng ?? Math.random
  const companyLower = options.company?.trim().toLowerCase() || null
  const patternLower = options.patternTag?.trim().toLowerCase() || null
  const difficulty = options.difficulty?.trim() || null

  const filtered = candidates.filter((p) => {
    if (p.type && p.type !== 'coding') return false
    if (difficulty && p.difficulty !== difficulty) return false
    if (patternLower && p.patternTag.toLowerCase() !== patternLower) return false
    if (companyLower) {
      const companies = (p.companies ?? []).map((c) => c.toLowerCase())
      if (!companies.includes(companyLower)) return false
    }
    return true
  })

  if (filtered.length === 0) return []

  if (!options.preferUnseen) {
    return shuffle(filtered, rng).slice(0, options.problemCount)
  }

  const unseen = shuffle(
    filtered.filter((p) => !solvedIds.has(p.id)),
    rng,
  )
  const seen = shuffle(
    filtered.filter((p) => solvedIds.has(p.id)),
    rng,
  )

  return [...unseen, ...seen].slice(0, options.problemCount)
}

const clamp = (value: number, min = 0, max = 100): number =>
  Math.max(min, Math.min(max, Math.round(value)))

const mergeTelemetry = (
  base: MockProblemTelemetry,
  codingSession?: TelemetrySessionDoc | null,
): MockProblemTelemetry => {
  if (!codingSession) return base
  return {
    firstKeystrokeMs: base.firstKeystrokeMs ?? codingSession.firstKeystrokeMs ?? null,
    timeToFirstRunMs: base.timeToFirstRunMs ?? codingSession.timeToFirstRunMs ?? null,
    timeToFirstPassMs: base.timeToFirstPassMs ?? codingSession.timeToFirstPassMs ?? null,
    activeDurationMs: Math.max(base.activeDurationMs || 0, codingSession.activeDurationMs || 0),
    keystrokeCount: Math.max(base.keystrokeCount || 0, codingSession.keystrokeCount || 0),
    pasteCount: Math.max(base.pasteCount || 0, codingSession.pasteCount || 0),
    runCount: Math.max(base.runCount || 0, codingSession.runCount || 0),
    runsPassedCount: Math.max(base.runsPassedCount || 0, codingSession.runsPassedCount || 0),
    runsFailedCount: Math.max(base.runsFailedCount || 0, codingSession.runsFailedCount || 0),
    tabSwitchCount: Math.max(base.tabSwitchCount || 0, codingSession.tabSwitchCount || 0),
    customTestCasesAdded: Math.max(
      base.customTestCasesAdded || 0,
      codingSession.customTestCasesAdded || 0,
    ),
    usedHint: Boolean(base.usedHint || codingSession.openedSkeletonHint || codingSession.viewedThinking),
    viewedSolution: Boolean(base.viewedSolution || codingSession.viewedSolution),
    usedMentor: Boolean(base.usedMentor || (codingSession.openedMentorCount ?? 0) > 0),
    errorTypes:
      base.errorTypes.length >= (codingSession.errorTypes?.length ?? 0)
        ? base.errorTypes
        : [...(codingSession.errorTypes ?? [])],
  }
}

const computeIndependence = (t: MockProblemTelemetry): number => {
  let score = 100
  if (t.usedHint) score -= 25
  if (t.viewedSolution) score -= 45
  if (t.usedMentor) score -= 25
  if (t.tabSwitchCount > 1) score -= Math.min(20, (t.tabSwitchCount - 1) * 5)
  if (t.pasteCount > 2) score -= Math.min(15, (t.pasteCount - 2) * 5)
  return clamp(score)
}

const computeEdgeCaseCoverage = (entry: MockSessionProblemEntry, t: MockProblemTelemetry): number => {
  const { hiddenTestsPassed, hiddenTestsTotal, passedTests, totalTests, verdict } = entry.result
  const hiddenRatio =
    hiddenTestsTotal > 0
      ? hiddenTestsPassed / hiddenTestsTotal
      : totalTests > 0
        ? passedTests / totalTests
        : verdict === 'accepted'
          ? 1
          : 0

  const customBonus = Math.min(15, (t.customTestCasesAdded || 0) * 7.5)
  const checklistBonus =
    (entry.checklist.edgeCases ? 7.5 : 0) + (entry.checklist.dryRun ? 7.5 : 0)

  return clamp(hiddenRatio * 70 + customBonus + checklistBonus)
}

const getHireRecommendation = (overallScore: number): HireRecommendation => {
  if (overallScore >= 85) return 'Strong Hire'
  if (overallScore >= 70) return 'Hire'
  if (overallScore >= 55) return 'Lean Hire'
  return 'No Hire'
}

/**
 * Pure FAANG Scorecard grading engine combining pass/fail, time to first keystroke,
 * independence score, edge-case coverage, run/fail ratio, and phase checklist discipline.
 */
export const computeMockScorecard = (
  session: Pick<IMockSession, 'durationMinutes' | 'startedAt' | 'endedAt' | 'problems'>,
  codingSessionsById: ReadonlyMap<string, TelemetrySessionDoc> = new Map(),
): MockScorecard => {
  const totalProblems = session.problems.length
  const startedMs = new Date(session.startedAt).getTime()
  const endedMs = session.endedAt ? new Date(session.endedAt).getTime() : Date.now()
  const totalDurationMs = Math.max(0, endedMs - startedMs)
  const allowedMs = Math.max(1, session.durationMinutes * 60_000)
  const timeUsedPct = Math.min(100, Math.round((totalDurationMs / allowedMs) * 1000) / 10)

  let problemsSolved = 0
  let totalPassedTests = 0
  let totalAllTests = 0
  let totalRuns = 0
  let totalFailedRuns = 0
  let totalTabSwitches = 0
  let checklistDoneTotal = 0
  const checklistPossibleTotal = totalProblems * MOCK_PHASE_KEYS.length

  const firstKeystrokeValues: number[] = []
  const independenceScores: number[] = []
  const edgeCaseScores: number[] = []
  const perProblem: MockScorecardProblemBreakdown[] = []

  for (const entry of session.problems) {
    const linked = entry.codingSessionId ? codingSessionsById.get(entry.codingSessionId) : undefined
    const t = mergeTelemetry(entry.telemetry, linked)

    const isSolved = entry.result.verdict === 'accepted'
    if (isSolved) problemsSolved++

    totalPassedTests += entry.result.passedTests || 0
    totalAllTests += entry.result.totalTests || 0
    totalRuns += t.runCount || 0
    totalFailedRuns += t.runsFailedCount || 0
    totalTabSwitches += t.tabSwitchCount || 0

    if (typeof t.firstKeystrokeMs === 'number' && t.firstKeystrokeMs > 0) {
      firstKeystrokeValues.push(t.firstKeystrokeMs)
    }

    const independence = computeIndependence(t)
    const edgeCase = computeEdgeCaseCoverage(entry, t)
    independenceScores.push(independence)
    edgeCaseScores.push(edgeCase)

    const checklistCompleted = MOCK_PHASE_KEYS.filter((k) => Boolean(entry.checklist[k])).length
    checklistDoneTotal += checklistCompleted

    const problemRunFailRatio =
      t.runCount > 0 ? Math.round((t.runsFailedCount / t.runCount) * 100) / 100 : 0

    perProblem.push({
      problemId: entry.problemId,
      title: entry.title,
      difficulty: entry.difficulty,
      patternTag: entry.patternTag,
      verdict: entry.result.verdict,
      passedTests: entry.result.passedTests,
      totalTests: entry.result.totalTests,
      hiddenTestsPassed: entry.result.hiddenTestsPassed,
      hiddenTestsTotal: entry.result.hiddenTestsTotal,
      timeToFirstKeystrokeMs: t.firstKeystrokeMs,
      activeDurationMs: t.activeDurationMs,
      runCount: t.runCount,
      runsFailedCount: t.runsFailedCount,
      runFailRatio: problemRunFailRatio,
      independenceScore: independence,
      edgeCaseCoveragePct: edgeCase,
      checklistCompleted,
      checklistTotal: MOCK_PHASE_KEYS.length,
    })
  }

  const passRatePct =
    totalAllTests > 0
      ? Math.round((totalPassedTests / totalAllTests) * 1000) / 10
      : totalProblems > 0
        ? Math.round((problemsSolved / totalProblems) * 1000) / 10
        : 0

  const avgTimeToFirstKeystrokeMs =
    firstKeystrokeValues.length > 0
      ? Math.round(firstKeystrokeValues.reduce((a, b) => a + b, 0) / firstKeystrokeValues.length)
      : null

  const independenceScore =
    independenceScores.length > 0
      ? clamp(independenceScores.reduce((a, b) => a + b, 0) / independenceScores.length)
      : 100

  const edgeCaseCoveragePct =
    edgeCaseScores.length > 0
      ? clamp(edgeCaseScores.reduce((a, b) => a + b, 0) / edgeCaseScores.length)
      : 0

  const runFailRatio =
    totalRuns > 0 ? Math.round((totalFailedRuns / totalRuns) * 100) / 100 : 0

  const checklistCompletionPct =
    checklistPossibleTotal > 0 ? clamp((checklistDoneTotal / checklistPossibleTotal) * 100) : 0

  const focusScore = clamp(100 - Math.min(40, totalTabSwitches * 6))

  // Rubric dimensions (0–100)
  const solveRatio = totalProblems > 0 ? problemsSolved / totalProblems : 0
  const problemSolving = clamp(solveRatio * 65 + (passRatePct / 100) * 35)

  // Coding execution rewards high pass rate and low run/fail ratio
  const executionPrecision = totalRuns > 0 ? (1 - runFailRatio) * 100 : problemsSolved > 0 ? 90 : 30
  const codingExecution = clamp(executionPrecision * 0.6 + passRatePct * 0.4)

  const edgeCaseRigor = edgeCaseCoveragePct

  // Time management: rewards finishing all problems within the clock, penalizes stalling or overtime
  let timeManagement = 50
  if (problemsSolved === totalProblems && totalProblems > 0) {
    timeManagement = totalDurationMs <= allowedMs ? clamp(100 - Math.max(0, (timeUsedPct - 80) * 0.6)) : 70
  } else {
    timeManagement = clamp(solveRatio * 75 + (totalDurationMs <= allowedMs ? 15 : 0))
  }

  // Think-time discipline small adjustment (+/- 4 pts): 15s-3min is ideal planning before typing
  let thinkBonus = 0
  if (avgTimeToFirstKeystrokeMs !== null) {
    if (avgTimeToFirstKeystrokeMs >= 15_000 && avgTimeToFirstKeystrokeMs <= 180_000) {
      thinkBonus = 4
    } else if (avgTimeToFirstKeystrokeMs < 5_000) {
      thinkBonus = -2
    }
  }

  const overallScore = clamp(
    problemSolving * 0.4 +
      codingExecution * 0.2 +
      edgeCaseRigor * 0.15 +
      independenceScore * 0.15 +
      timeManagement * 0.1 +
      thinkBonus,
  )

  const hireRecommendation = getHireRecommendation(overallScore)

  const strengths: string[] = []
  const improvements: string[] = []

  if (problemsSolved === totalProblems && totalProblems > 0) {
    strengths.push(`Solved all ${totalProblems} problem${totalProblems > 1 ? 's' : ''} under timed conditions.`)
  } else if (problemsSolved > 0) {
    improvements.push(`Completed ${problemsSolved}/${totalProblems} problems — work on pacing to finish the full set.`)
  } else {
    improvements.push('No problem reached Accepted — practice identifying core patterns before coding.')
  }

  if (independenceScore >= 90) {
    strengths.push('High independence with strict focus and zero external assistance.')
  } else if (independenceScore < 75) {
    improvements.push('Minimize tab switches and reliance on external snippets during timed blocks.')
  }

  if (edgeCaseCoveragePct >= 80) {
    strengths.push('Strong edge-case rigor across hidden tests and boundary checks.')
  } else {
    improvements.push('Strengthen edge-case coverage by testing empty, single-element, and boundary inputs before final submit.')
  }

  if (totalRuns > 0 && runFailRatio <= 0.35) {
    strengths.push(`Clean coding execution with a low run/fail ratio (${Math.round(runFailRatio * 100)}%).`)
  } else if (totalRuns > 0 && runFailRatio >= 0.6) {
    improvements.push(`High run/fail ratio (${Math.round(runFailRatio * 100)}%) — dry-run logic manually before executing.`)
  }

  if (avgTimeToFirstKeystrokeMs !== null && avgTimeToFirstKeystrokeMs >= 15_000 && avgTimeToFirstKeystrokeMs <= 180_000) {
    strengths.push('Disciplined upfront planning before writing the first line of code.')
  } else if (avgTimeToFirstKeystrokeMs !== null && avgTimeToFirstKeystrokeMs < 5_000) {
    improvements.push('Jumped into coding immediately — spend 30–90s clarifying constraints and approach first.')
  }

  if (checklistCompletionPct >= 80) {
    strengths.push('Followed the structured FAANG interview checklist consistently.')
  } else if (checklistCompletionPct < 50) {
    improvements.push('Use the 6-phase checklist (Clarify → Brute Force → Optimize → Code → Edge Cases → Dry Run) to structure interviews.')
  }

  return {
    overallScore,
    hireRecommendation,
    problemsSolved,
    totalProblems,
    totalDurationMs,
    timeUsedPct,
    metrics: {
      passRatePct,
      avgTimeToFirstKeystrokeMs,
      independenceScore,
      edgeCaseCoveragePct,
      runFailRatio,
      checklistCompletionPct,
      focusScore,
    },
    rubric: {
      problemSolving,
      codingExecution,
      edgeCaseRigor,
      independence: independenceScore,
      timeManagement,
    },
    perProblem,
    strengths,
    improvements,
  }
}
