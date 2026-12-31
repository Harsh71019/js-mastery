import { Verdict } from '../constants'
import type { IMockSession } from '../models/MockSession'
import type {
  TelemetrySessionDoc,
  TelemetrySubmissionDoc,
} from '../services/telemetryService'

export type TelemetryRange = '7d' | '30d' | '90d' | 'all'

export interface TelemetryDashboardFilters {
  range?: TelemetryRange
  difficulty?: string
  pattern?: string
  mode?: string
  problemType?: string
}

export interface SolvedProblemMeta {
  solvedAt?: string
  recallCount?: number
  recallSkipped?: number
  firstSolveDurationMs?: number
  bestSolveDurationMs?: number
}

export interface TelemetryDashboardOptions {
  filters?: TelemetryDashboardFilters
  mockSessions?: readonly IMockSession[]
  solvedProblemsMap?: Record<string, SolvedProblemMeta>
  nowMs?: number
}

export const DIFFICULTY_BENCHMARK_MS: Record<string, number> = {
  Easy: 10 * 60 * 1000,
  Medium: 20 * 60 * 1000,
  Hard: 35 * 60 * 1000,
}

const median = (values: number[]): number | null => {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[mid]!
  return Math.round(((sorted[mid - 1]! + sorted[mid]!) / 2) * 10) / 10
}

const avg = (values: number[]): number | null => {
  if (values.length === 0) return null
  return Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 10) / 10
}

const round1 = (value: number): number => Math.round(value * 10) / 10

const pct = (num: number, den: number): number => (den > 0 ? round1((num / den) * 100) : 0)

export const getRangeCutoffMs = (range: TelemetryRange | undefined, nowMs: number): number | null => {
  if (!range || range === 'all') return null
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90
  return nowMs - days * 24 * 60 * 60 * 1000
}

export const filterSessions = (
  sessions: readonly TelemetrySessionDoc[],
  filters: TelemetryDashboardFilters | undefined,
  nowMs: number,
): TelemetrySessionDoc[] => {
  if (!filters) return [...sessions]
  const cutoff = getRangeCutoffMs(filters.range, nowMs)
  return sessions.filter((s) => {
    if (cutoff !== null) {
      const ts = Date.parse(s.startedAt)
      if (!Number.isFinite(ts) || ts < cutoff) return false
    }
    if (filters.difficulty && filters.difficulty !== 'all' && (s.difficulty || '') !== filters.difficulty) {
      return false
    }
    if (filters.pattern && filters.pattern !== 'all') {
      const tag = s.patternTag || s.category || 'General'
      if (tag !== filters.pattern) return false
    }
    if (filters.mode && filters.mode !== 'all' && (s.mode || 'practice') !== filters.mode) {
      return false
    }
    if (filters.problemType && filters.problemType !== 'all' && (s.problemType || 'coding') !== filters.problemType) {
      return false
    }
    return true
  })
}

export const filterSubmissions = (
  submissions: readonly TelemetrySubmissionDoc[],
  filteredSessions: readonly TelemetrySessionDoc[],
  filters: TelemetryDashboardFilters | undefined,
  nowMs: number,
): TelemetrySubmissionDoc[] => {
  if (!filters) return [...submissions]
  const cutoff = getRangeCutoffMs(filters.range, nowMs)
  const hasScopedSessionFilter = Boolean(
    (filters.difficulty && filters.difficulty !== 'all') ||
      (filters.pattern && filters.pattern !== 'all') ||
      (filters.mode && filters.mode !== 'all') ||
      (filters.problemType && filters.problemType !== 'all'),
  )
  const allowedSessionIds = hasScopedSessionFilter
    ? new Set(filteredSessions.map((s) => s.sessionId))
    : null
  const allowedProblemIds = hasScopedSessionFilter
    ? new Set(filteredSessions.map((s) => s.problemId))
    : null

  return submissions.filter((sub) => {
    if (cutoff !== null) {
      const ts = Date.parse(sub.submittedAt)
      if (!Number.isFinite(ts) || ts < cutoff) return false
    }
    if (allowedSessionIds && allowedProblemIds) {
      if (sub.sessionId && allowedSessionIds.has(sub.sessionId)) return true
      if (!sub.sessionId && allowedProblemIds.has(sub.problemId)) return true
      return false
    }
    return true
  })
}

export const computePhaseTiming = (sessions: readonly TelemetrySessionDoc[]) => {
  const extractPhases = (list: readonly TelemetrySessionDoc[]) => {
    const plans: number[] = []
    const drafts: number[] = []
    const debugs: number[] = []
    for (const s of list) {
      if (!s.solved) continue
      const totalSolve = s.timeToFirstPassMs ?? s.activeDurationMs
      if (!totalSolve || totalSolve <= 0) continue
      const firstKey = typeof s.firstKeystrokeMs === 'number' && s.firstKeystrokeMs >= 0
        ? Math.min(s.firstKeystrokeMs, totalSolve)
        : 0
      const firstRun = typeof s.timeToFirstRunMs === 'number' && s.timeToFirstRunMs >= firstKey
        ? Math.min(s.timeToFirstRunMs, totalSolve)
        : totalSolve
      const plan = firstKey
      const draft = Math.max(0, firstRun - firstKey)
      const debug = Math.max(0, totalSolve - firstRun)
      plans.push(plan)
      drafts.push(draft)
      debugs.push(debug)
    }
    const planMs = avg(plans) ?? 0
    const draftMs = avg(drafts) ?? 0
    const debugMs = avg(debugs) ?? 0
    const total = planMs + draftMs + debugMs
    return {
      sampleCount: plans.length,
      planMs: Math.round(planMs),
      draftMs: Math.round(draftMs),
      debugMs: Math.round(debugMs),
      planPct: total > 0 ? Math.round((planMs / total) * 100) : 0,
      draftPct: total > 0 ? Math.round((draftMs / total) * 100) : 0,
      debugPct: total > 0 ? Math.round((debugMs / total) * 100) : 0,
    }
  }

  const byDifficulty = ['Easy', 'Medium', 'Hard'].map((diff) => ({
    difficulty: diff,
    ...extractPhases(sessions.filter((s) => s.difficulty === diff)),
  }))

  return {
    overall: extractPhases(sessions),
    byDifficulty,
  }
}

export const computeFailureSplit = (submissions: readonly TelemetrySubmissionDoc[]) => {
  let coreLogicCount = 0
  let midTestCount = 0
  let edgeCaseCount = 0
  const passedPcts: number[] = []

  for (const sub of submissions) {
    if (sub.verdict === Verdict.Accepted) continue
    const total = sub.totalTests ?? 0
    const passed = sub.passedTests ?? 0
    if (total > 0) {
      const ratio = passed / total
      passedPcts.push(ratio * 100)
      if (ratio >= 0.75) {
        edgeCaseCount++
      } else if (typeof sub.firstFailedTestIndex === 'number' && sub.firstFailedTestIndex <= 1) {
        coreLogicCount++
      } else if (ratio < 0.35) {
        coreLogicCount++
      } else {
        midTestCount++
      }
    } else if (typeof sub.firstFailedTestIndex === 'number') {
      if (sub.firstFailedTestIndex <= 1) coreLogicCount++
      else midTestCount++
    }
  }

  const classifiedTotal = coreLogicCount + midTestCount + edgeCaseCount
  return {
    classifiedTotal,
    coreLogicCount,
    midTestCount,
    edgeCaseCount,
    coreLogicRate: pct(coreLogicCount, classifiedTotal),
    midTestRate: pct(midTestCount, classifiedTotal),
    edgeCaseRate: pct(edgeCaseCount, classifiedTotal),
    avgPassedPctOnFail: avg(passedPcts) ?? 0,
  }
}

export const computeConfidenceCalibration = (
  sessions: readonly TelemetrySessionDoc[],
  submissions: readonly TelemetrySubmissionDoc[],
  solvedProblemsMap?: Record<string, SolvedProblemMeta>,
) => {
  const levels = ['shaky', 'solid', 'mastered'] as const
  const buckets = {
    shaky: { count: 0, solo: 0, solveTimes: [] as number[], recallSuccess: 0, recallTotal: 0 },
    solid: { count: 0, solo: 0, solveTimes: [] as number[], recallSuccess: 0, recallTotal: 0 },
    mastered: { count: 0, solo: 0, solveTimes: [] as number[], recallSuccess: 0, recallTotal: 0 },
  }

  let falseConfidenceCount = 0
  let underConfidentCount = 0
  let calibratedCount = 0

  // Map sessionId -> session for joining submission reflections
  const sessionById = new Map<string, TelemetrySessionDoc>()
  for (const s of sessions) sessionById.set(s.sessionId, s)

  const seenSessionIds = new Set<string>()

  const evaluate = (
    confidence: 'shaky' | 'solid' | 'mastered',
    problemId: string,
    solvedIndependently: boolean,
    viewedSolution: boolean,
    solveMs: number | null,
    isFirstTry: boolean,
  ) => {
    const b = buckets[confidence]
    b.count++
    if (solvedIndependently) b.solo++
    if (solveMs && solveMs > 0) b.solveTimes.push(solveMs)

    const progressMeta = solvedProblemsMap?.[problemId]
    const recalls = progressMeta?.recallCount ?? 0
    const skips = progressMeta?.recallSkipped ?? 0
    if (recalls + skips > 0) {
      b.recallSuccess += recalls
      b.recallTotal += recalls + skips
    }

    if (confidence === 'mastered' && (!solvedIndependently || viewedSolution || (skips > recalls && skips > 0))) {
      falseConfidenceCount++
    } else if (confidence === 'shaky' && solvedIndependently && isFirstTry) {
      underConfidentCount++
    } else {
      calibratedCount++
    }
  }

  for (const s of sessions) {
    if (s.confidence && (s.confidence === 'shaky' || s.confidence === 'solid' || s.confidence === 'mastered')) {
      seenSessionIds.add(s.sessionId)
      evaluate(
        s.confidence,
        s.problemId,
        Boolean(s.solvedIndependently),
        Boolean(s.viewedSolutionBeforeSolve || s.viewedSolution),
        s.timeToFirstPassMs ?? s.activeDurationMs,
        s.submitCount <= 1 && s.runsFailedCount === 0,
      )
    }
  }

  for (const sub of submissions) {
    if (!sub.confidence || (sub.confidence !== 'shaky' && sub.confidence !== 'solid' && sub.confidence !== 'mastered')) {
      continue
    }
    if (sub.sessionId && seenSessionIds.has(sub.sessionId)) continue
    const linked = sub.sessionId ? sessionById.get(sub.sessionId) : undefined
    evaluate(
      sub.confidence,
      sub.problemId,
      linked ? Boolean(linked.solvedIndependently) : !sub.viewedSolution && !sub.usedHint,
      Boolean(sub.viewedSolution || linked?.viewedSolutionBeforeSolve),
      sub.solveDurationMs ?? linked?.activeDurationMs ?? null,
      sub.verdict === Verdict.Accepted && !sub.usedHint && !sub.viewedSolution,
    )
  }

  const totalRated = falseConfidenceCount + underConfidentCount + calibratedCount
  return {
    totalRated,
    falseConfidenceCount,
    underConfidentCount,
    calibratedCount,
    calibrationScore: pct(calibratedCount, totalRated),
    byLevel: levels.map((level) => {
      const b = buckets[level]
      return {
        level,
        count: b.count,
        soloRate: pct(b.solo, b.count),
        avgSolveMs: avg(b.solveTimes),
        recallSuccessRate: b.recallTotal > 0 ? pct(b.recallSuccess, b.recallTotal) : null,
      }
    }),
  }
}

export const computeCodeChurn = (sessions: readonly TelemetrySessionDoc[]) => {
  const churnRatios: number[] = []
  const peakRatios: number[] = []
  const backtrackRatios: number[] = []
  const codeLines: number[] = []
  let totalCharsTyped = 0
  let totalCharsDeleted = 0
  let totalUndos = 0

  for (const s of sessions) {
    const typed = s.charsTyped ?? 0
    const deleted = s.charsDeleted ?? 0
    totalCharsTyped += typed
    totalCharsDeleted += deleted
    totalUndos += s.undoCount ?? 0

    if (s.finalCodeChars > 20) {
      if (s.keystrokeCount > 0) {
        churnRatios.push(s.keystrokeCount / s.finalCodeChars)
      }
      if (s.peakCodeChars >= s.finalCodeChars) {
        peakRatios.push(s.peakCodeChars / s.finalCodeChars)
      }
    }
    if (typed > 0) {
      backtrackRatios.push((deleted / typed) * 100)
    }
    if (s.finalCodeLines > 0) {
      codeLines.push(s.finalCodeLines)
    }
  }

  return {
    avgChurnRatio: avg(churnRatios) ?? 0,
    avgPeakToFinalRatio: avg(peakRatios) ?? 0,
    avgBacktrackPct: avg(backtrackRatios) ?? 0,
    totalCharsTyped,
    totalCharsDeleted,
    totalUndos,
    avgCodeLines: avg(codeLines) ?? 0,
  }
}

export const computeLearningAidRoi = (sessions: readonly TelemetrySessionDoc[]) => {
  let thinkingTimeMsTotal = 0
  let simulationTimeMsTotal = 0
  let solutionTimeMsTotal = 0
  let activeTimeMsTotal = 0
  let notesOpenedCount = 0

  let withCustomTests = 0
  let withCustomTestsFirstTry = 0
  let withoutCustomTests = 0
  let withoutCustomTestsFirstTry = 0

  for (const s of sessions) {
    thinkingTimeMsTotal += s.thinkingTimeMs || 0
    simulationTimeMsTotal += s.simulationTimeMs || 0
    solutionTimeMsTotal += s.solutionTimeMs || 0
    activeTimeMsTotal += s.activeDurationMs || 0
    if (s.openedNotes) notesOpenedCount++

    if (s.submitCount > 0) {
      const firstTry = s.solved && s.submitCount === 1
      if ((s.customTestCasesAdded || 0) > 0) {
        withCustomTests++
        if (firstTry) withCustomTestsFirstTry++
      } else {
        withoutCustomTests++
        if (firstTry) withoutCustomTestsFirstTry++
      }
    }
  }

  const totalStudyAidMs = thinkingTimeMsTotal + simulationTimeMsTotal + solutionTimeMsTotal
  const pureCodingMs = Math.max(0, activeTimeMsTotal - totalStudyAidMs)

  return {
    thinkingTimeMsTotal,
    simulationTimeMsTotal,
    solutionTimeMsTotal,
    pureCodingMs,
    codingPct: pct(pureCodingMs, activeTimeMsTotal),
    notesOpenedCount,
    customTestSessionsCount: withCustomTests,
    firstTryRateWithCustomTests: pct(withCustomTestsFirstTry, withCustomTests),
    firstTryRateWithoutCustomTests: pct(withoutCustomTestsFirstTry, withoutCustomTests),
  }
}

export const computePracticeVsRecall = (
  sessions: readonly TelemetrySessionDoc[],
  solvedProblemsMap?: Record<string, SolvedProblemMeta>,
) => {
  const summarize = (list: readonly TelemetrySessionDoc[]) => {
    const solved = list.filter((s) => s.solved)
    const solo = solved.filter((s) => s.solvedIndependently)
    const times = solved
      .map((s) => s.timeToFirstPassMs ?? s.activeDurationMs)
      .filter((v): v is number => typeof v === 'number' && v > 0)
    return {
      sessions: list.length,
      solved: solved.length,
      soloRate: pct(solo.length, solved.length),
      avgSolveMs: avg(times),
    }
  }

  const codingSessions = sessions.filter(
    (s) => !s.problemType || s.problemType === 'coding' || s.problemType === 'debug',
  )
  const practice = summarize(codingSessions.filter((s) => (s.mode || 'practice') === 'practice'))
  const recall = summarize(codingSessions.filter((s) => s.mode === 'recall'))

  let speedupPct: number | null = null
  if (practice.avgSolveMs && recall.avgSolveMs && practice.avgSolveMs > 0) {
    speedupPct = round1(((practice.avgSolveMs - recall.avgSolveMs) / practice.avgSolveMs) * 100)
  } else if (solvedProblemsMap) {
    // Fallback to UserProblemProgress firstSolveDurationMs vs bestSolveDurationMs
    const deltas: number[] = []
    for (const meta of Object.values(solvedProblemsMap)) {
      if (meta.firstSolveDurationMs && meta.bestSolveDurationMs && meta.firstSolveDurationMs > meta.bestSolveDurationMs) {
        deltas.push(((meta.firstSolveDurationMs - meta.bestSolveDurationMs) / meta.firstSolveDurationMs) * 100)
      }
    }
    if (deltas.length > 0) speedupPct = avg(deltas)
  }

  return { practice, recall, speedupPct }
}

export const computeDifficultyBreakdown = (sessions: readonly TelemetrySessionDoc[]) => {
  return ['Easy', 'Medium', 'Hard'].map((difficulty) => {
    const list = sessions.filter((s) => s.difficulty === difficulty)
    const solved = list.filter((s) => s.solved)
    const abandoned = list.filter((s) => !s.solved)
    const solo = solved.filter((s) => s.solvedIndependently)
    const solveTimes = solved
      .map((s) => s.timeToFirstPassMs ?? s.activeDurationMs)
      .filter((v): v is number => typeof v === 'number' && v > 0)
    const persistTimes = list
      .map((s) => s.solutionPeekAtMs ?? s.firstHintAtMs)
      .filter((v): v is number => typeof v === 'number' && v > 0)

    const targetBenchmarkMs = DIFFICULTY_BENCHMARK_MS[difficulty] ?? 20 * 60 * 1000
    const avgSolveMs = avg(solveTimes)
    return {
      difficulty,
      sessions: list.length,
      solved: solved.length,
      abandoned: abandoned.length,
      abandonRate: pct(abandoned.length, list.length),
      soloRate: pct(solo.length, solved.length),
      avgSolveMs,
      targetBenchmarkMs,
      onPace: avgSolveMs !== null ? avgSolveMs <= targetBenchmarkMs : null,
      avgPersistenceMs: avg(persistTimes),
    }
  })
}

export const computeAbandonedQueue = (
  sessions: readonly TelemetrySessionDoc[],
  solvedProblemsMap?: Record<string, SolvedProblemMeta>,
) => {
  const solvedInSessions = new Set(sessions.filter((s) => s.solved).map((s) => s.problemId))
  const byProblem = new Map<
    string,
    {
      problemId: string
      problemTitle: string
      difficulty: string
      patternTag: string
      totalActiveMs: number
      attempts: number
      lastAttemptAt: string
    }
  >()

  for (const s of sessions) {
    if (s.solved || solvedInSessions.has(s.problemId)) continue
    if (solvedProblemsMap?.[s.problemId]?.solvedAt) continue
    if ((s.problemType || 'coding') === 'flash_drill') continue

    const cur = byProblem.get(s.problemId) ?? {
      problemId: s.problemId,
      problemTitle: s.problemTitle || s.problemId,
      difficulty: s.difficulty || 'Medium',
      patternTag: s.patternTag || s.category || 'General',
      totalActiveMs: 0,
      attempts: 0,
      lastAttemptAt: s.startedAt,
    }
    cur.totalActiveMs += s.activeDurationMs || 0
    cur.attempts += 1
    if (s.startedAt > cur.lastAttemptAt) cur.lastAttemptAt = s.startedAt
    byProblem.set(s.problemId, cur)
  }

  return [...byProblem.values()]
    .filter((item) => item.totalActiveMs >= 30_000)
    .sort((a, b) => b.totalActiveMs - a.totalActiveMs)
    .slice(0, 12)
}

export const computePersistenceAndConvergence = (sessions: readonly TelemetrySessionDoc[]) => {
  const firstHints = sessions
    .map((s) => s.firstHintAtMs)
    .filter((v): v is number => typeof v === 'number' && v > 0)
  const solutionPeeks = sessions
    .map((s) => s.solutionPeekAtMs)
    .filter((v): v is number => typeof v === 'number' && v > 0)
  const longestPauses = sessions
    .map((s) => s.longestPauseMs)
    .filter((v): v is number => typeof v === 'number' && v > 0)
  const totalStalls = sessions.reduce((sum, s) => sum + (s.stallCount || 0), 0)

  const recoveryList: number[] = []
  for (const s of sessions) {
    for (const ms of s.errorRecoveryMsList ?? []) {
      if (typeof ms === 'number' && ms > 0) recoveryList.push(ms)
    }
  }

  // Convergence classification from runPassCurve
  let oneShotCount = 0
  let steadyCount = 0
  let thrashingCount = 0
  const runsToPass: number[] = []

  for (const s of sessions) {
    const curve = s.runPassCurve ?? []
    if (curve.length === 0) continue
    if (curve.length === 1 && curve[0] === 100) {
      oneShotCount++
      runsToPass.push(1)
      continue
    }
    let regressions = 0
    for (let i = 1; i < curve.length; i++) {
      if (curve[i]! < curve[i - 1]!) regressions++
    }
    if (regressions >= 2 || (curve.length >= 4 && regressions >= 1 && curve[curve.length - 1]! < 100)) {
      thrashingCount++
    } else {
      steadyCount++
    }
    const firstFullIdx = curve.findIndex((v) => v === 100)
    if (firstFullIdx >= 0) runsToPass.push(firstFullIdx + 1)
  }

  return {
    persistence: {
      medianFirstHintMs: median(firstHints),
      medianSolutionPeekMs: median(solutionPeeks),
      avgLongestPauseMs: avg(longestPauses),
      totalStalls,
      avgErrorRecoveryMs: avg(recoveryList),
    },
    convergence: {
      oneShotCount,
      steadyCount,
      thrashingCount,
      avgRunsToPass: avg(runsToPass),
    },
  }
}

export const computeFatigueCurve = (sessions: readonly TelemetrySessionDoc[]) => {
  // Sort chronologically so cumulative active minutes per day is accurate
  const chronological = [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const dayCumulativeMins = new Map<string, number>()

  const buckets = [
    { label: '0–30m', min: 0, max: 30, sessions: 0, solved: 0, solo: 0, totalRuns: 0, passedRuns: 0 },
    { label: '30–60m', min: 30, max: 60, sessions: 0, solved: 0, solo: 0, totalRuns: 0, passedRuns: 0 },
    { label: '60–90m', min: 60, max: 90, sessions: 0, solved: 0, solo: 0, totalRuns: 0, passedRuns: 0 },
    { label: '90m+', min: 90, max: Infinity, sessions: 0, solved: 0, solo: 0, totalRuns: 0, passedRuns: 0 },
  ]

  for (const s of chronological) {
    const day = (s.startedAt || '').slice(0, 10)
    if (!day) continue
    const priorMins = dayCumulativeMins.get(day) ?? 0
    const bucket = buckets.find((b) => priorMins >= b.min && priorMins < b.max) ?? buckets[3]!
    bucket.sessions++
    if (s.solved) bucket.solved++
    if (s.solvedIndependently) bucket.solo++
    bucket.totalRuns += s.runCount || 0
    bucket.passedRuns += s.runsPassedCount || 0
    dayCumulativeMins.set(day, priorMins + (s.activeDurationMs || 0) / 60000)
  }

  return buckets.map((b) => ({
    bucket: b.label,
    sessions: b.sessions,
    solved: b.solved,
    solveRate: pct(b.solved, b.sessions),
    soloRate: pct(b.solo, b.solved),
    runPassRate: pct(b.passedRuns, b.totalRuns),
  }))
}

export const computeJsIdiomsAndModes = (sessions: readonly TelemetrySessionDoc[]) => {
  const idiomCounts = new Map<string, number>()
  let consoleLogsLeftCount = 0

  const modeMap = new Map<
    string,
    { problemType: string; sessions: number; solved: number; solo: number; activeMs: number }
  >()

  for (const s of sessions) {
    for (const idiom of s.jsIdioms ?? []) {
      const key = idiom.trim()
      if (!key) continue
      if (key === 'console-log-left') {
        consoleLogsLeftCount++
      } else {
        idiomCounts.set(key, (idiomCounts.get(key) ?? 0) + 1)
      }
    }

    const pType = s.problemType || 'coding'
    const entry = modeMap.get(pType) ?? {
      problemType: pType,
      sessions: 0,
      solved: 0,
      solo: 0,
      activeMs: 0,
    }
    entry.sessions++
    if (s.solved) entry.solved++
    if (s.solvedIndependently) entry.solo++
    entry.activeMs += s.activeDurationMs || 0
    modeMap.set(pType, entry)
  }

  const jsIdioms = [...idiomCounts.entries()]
    .map(([idiom, count]) => ({ idiom, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12)

  const modeBreakdown = [...modeMap.values()]
    .map((m) => ({
      problemType: m.problemType,
      sessions: m.sessions,
      solved: m.solved,
      soloRate: pct(m.solo, m.solved),
      activeMinutes: round1(m.activeMs / 60000),
    }))
    .sort((a, b) => b.sessions - a.sessions)

  return { jsIdioms, consoleLogsLeftCount, modeBreakdown }
}

export const computeMockReadiness = (
  mockSessions: readonly IMockSession[] | undefined,
  practiceSoloRate: number,
  practiceMedianThinkMs: number | null,
) => {
  const allMocks = mockSessions ?? []
  const completed = allMocks.filter((m) => m.status === 'completed' && m.scorecard)

  const scores = completed.map((m) => m.scorecard!.overallScore)
  const rubricSum = {
    problemSolving: 0,
    codingExecution: 0,
    edgeCaseRigor: 0,
    independence: 0,
    timeManagement: 0,
  }
  const mockThinkTimes: number[] = []
  const mockIndependences: number[] = []

  for (const m of completed) {
    const sc = m.scorecard!
    rubricSum.problemSolving += sc.rubric.problemSolving
    rubricSum.codingExecution += sc.rubric.codingExecution
    rubricSum.edgeCaseRigor += sc.rubric.edgeCaseRigor
    rubricSum.independence += sc.rubric.independence
    rubricSum.timeManagement += sc.rubric.timeManagement
    if (typeof sc.metrics.avgTimeToFirstKeystrokeMs === 'number' && sc.metrics.avgTimeToFirstKeystrokeMs > 0) {
      mockThinkTimes.push(sc.metrics.avgTimeToFirstKeystrokeMs)
    }
    mockIndependences.push(sc.metrics.independenceScore)
  }

  const n = completed.length
  const rubricAvg = {
    problemSolving: n > 0 ? Math.round(rubricSum.problemSolving / n) : 0,
    codingExecution: n > 0 ? Math.round(rubricSum.codingExecution / n) : 0,
    edgeCaseRigor: n > 0 ? Math.round(rubricSum.edgeCaseRigor / n) : 0,
    independence: n > 0 ? Math.round(rubricSum.independence / n) : 0,
    timeManagement: n > 0 ? Math.round(rubricSum.timeManagement / n) : 0,
  }

  const scoreTrend = [...completed]
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .slice(-10)
    .map((m) => ({
      sessionId: m.sessionId,
      date: m.startedAt.slice(0, 10),
      mode: m.mode,
      overallScore: m.scorecard!.overallScore,
      hireRecommendation: m.scorecard!.hireRecommendation,
      problemsSolved: m.scorecard!.problemsSolved,
      totalProblems: m.scorecard!.totalProblems,
    }))

  return {
    totalMocks: allMocks.length,
    completedMocks: n,
    avgOverallScore: avg(scores),
    latestRecommendation: completed[0]?.scorecard?.hireRecommendation ?? null,
    rubricAvg,
    scoreTrend,
    pressureVsPractice: {
      mockIndependenceScore: avg(mockIndependences),
      practiceSoloRate,
      mockAvgThinkMs: avg(mockThinkTimes),
      practiceMedianThinkMs,
    },
  }
}

export const computeWeeklyDigest = (
  allSessions: readonly TelemetrySessionDoc[],
  allSubmissions: readonly TelemetrySubmissionDoc[],
  nowMs: number,
) => {
  const weekMs = 7 * 24 * 60 * 60 * 1000
  const thisWeekStart = nowMs - weekMs
  const lastWeekStart = nowMs - 2 * weekMs

  const summarizeWindow = (startMs: number, endMs: number) => {
    const winSessions = allSessions.filter((s) => {
      const ts = Date.parse(s.startedAt)
      return Number.isFinite(ts) && ts >= startMs && ts < endMs
    })
    const winSubs = allSubmissions.filter((s) => {
      const ts = Date.parse(s.submittedAt)
      return Number.isFinite(ts) && ts >= startMs && ts < endMs
    })

    const activeMinutes = round1(
      winSessions.reduce((sum, s) => sum + (s.activeDurationMs || 0), 0) / 60000,
    )
    const solved = winSessions.filter((s) => s.solved)
    const solo = solved.filter((s) => s.solvedIndependently)
    const solveTimes = solved
      .map((s) => s.timeToFirstPassMs ?? s.activeDurationMs)
      .filter((v): v is number => typeof v === 'number' && v > 0)

    let compGraded = 0
    let compCorrect = 0
    for (const sub of winSubs) {
      if (typeof sub.complexityCorrect === 'boolean') {
        compGraded++
        if (sub.complexityCorrect) compCorrect++
      }
    }

    return {
      sessions: winSessions.length,
      activeMinutes,
      solved: solved.length,
      soloRate: pct(solo.length, solved.length),
      avgSolveMs: avg(solveTimes),
      complexityAccuracyRate: pct(compCorrect, compGraded),
    }
  }

  const current = summarizeWindow(thisWeekStart, nowMs + 1000)
  const previous = summarizeWindow(lastWeekStart, thisWeekStart)

  return {
    current,
    previous,
    deltas: {
      activeMinutes: round1(current.activeMinutes - previous.activeMinutes),
      solved: current.solved - previous.solved,
      soloRate: round1(current.soloRate - previous.soloRate),
      avgSolveMs:
        current.avgSolveMs !== null && previous.avgSolveMs !== null
          ? Math.round(current.avgSolveMs - previous.avgSolveMs)
          : null,
      complexityAccuracyRate: round1(current.complexityAccuracyRate - previous.complexityAccuracyRate),
    },
  }
}

export interface CoachRecommendation {
  id: string
  severity: 'high' | 'medium' | 'info'
  title: string
  detail: string
  actionLabel: string
  actionPath: string
}

export const buildNextFocusCoach = (params: {
  patternBreakdown: readonly { patternTag: string; struggleScore: number; solutionPeekRate: number }[]
  failureSplit: ReturnType<typeof computeFailureSplit>
  persistence: ReturnType<typeof computePersistenceAndConvergence>['persistence']
  confidenceCalibration: ReturnType<typeof computeConfidenceCalibration>
  abandonedQueue: ReturnType<typeof computeAbandonedQueue>
  fatigueCurve: ReturnType<typeof computeFatigueCurve>
}): CoachRecommendation[] => {
  const recs: CoachRecommendation[] = []

  const weakest = params.patternBreakdown[0]
  if (weakest && weakest.struggleScore >= 50) {
    recs.push({
      id: 'weakest-pattern',
      severity: 'high',
      title: `Target "${weakest.patternTag}" (Struggle ${weakest.struggleScore}/100)`,
      detail: `You peeked at the solution in ${weakest.solutionPeekRate}% of sessions on this pattern. Drill 2–3 fundamentals before jumping to hards.`,
      actionLabel: `Drill ${weakest.patternTag}`,
      actionPath: `/patterns/${encodeURIComponent(weakest.patternTag)}`,
    })
  }

  if (params.failureSplit.classifiedTotal >= 3 && params.failureSplit.edgeCaseRate >= 45) {
    recs.push({
      id: 'edge-case-blindspot',
      severity: 'medium',
      title: `Edge-Case Blindspot (${params.failureSplit.edgeCaseRate}% of failures)`,
      detail: `Most of your failed submissions already pass ≥75% of tests. Add 2 custom edge-case tests (empty, 1-element, duplicates) before hitting Submit.`,
      actionLabel: 'Practice Problems',
      actionPath: '/problems',
    })
  }

  if (params.persistence.medianSolutionPeekMs !== null && params.persistence.medianSolutionPeekMs < 8 * 60 * 1000) {
    const mins = round1(params.persistence.medianSolutionPeekMs / 60000)
    recs.push({
      id: 'persistence-threshold',
      severity: 'medium',
      title: `Early Solution Peeks (Median ${mins}m)`,
      detail: `You typically open the solution after ${mins} minutes. Try holding out to 12–15 minutes with a dry-run trace first to build recall strength.`,
      actionLabel: 'Start Recall Review',
      actionPath: '/review',
    })
  }

  if (params.confidenceCalibration.falseConfidenceCount >= 2) {
    recs.push({
      id: 'false-confidence',
      severity: 'medium',
      title: `False Confidence Detected (${params.confidenceCalibration.falseConfidenceCount}×)`,
      detail: `Some problems marked "Mastered" involved solution peeks or skipped recalls. Re-test them cold in Recall Mode.`,
      actionLabel: 'Open Review Queue',
      actionPath: '/review',
    })
  }

  const topAbandoned = params.abandonedQueue[0]
  if (topAbandoned && recs.length < 3) {
    const mins = Math.max(1, Math.round(topAbandoned.totalActiveMs / 60000))
    recs.push({
      id: 'resume-abandoned',
      severity: 'info',
      title: `Close the Loop: ${topAbandoned.problemTitle}`,
      detail: `You already invested ${mins}m across ${topAbandoned.attempts} session${topAbandoned.attempts === 1 ? '' : 's'} here without a pass. Finish it while the context is fresh.`,
      actionLabel: 'Resume Problem',
      actionPath: `/problem/${topAbandoned.problemId}`,
    })
  }

  const freshBucket = params.fatigueCurve[0]
  const lateBucket = params.fatigueCurve[2]
  if (
    recs.length < 3 &&
    freshBucket &&
    lateBucket &&
    freshBucket.sessions >= 3 &&
    lateBucket.sessions >= 2 &&
    freshBucket.solveRate - lateBucket.solveRate >= 20
  ) {
    recs.push({
      id: 'fatigue-dropoff',
      severity: 'info',
      title: `Fatigue Drop-off After 60 Minutes`,
      detail: `Your solve rate drops from ${freshBucket.solveRate}% in the first 30m to ${lateBucket.solveRate}% past 60m. Cap deep coding blocks at ~50m.`,
      actionLabel: 'View Stats',
      actionPath: '/stats',
    })
  }

  return recs.slice(0, 3)
}
