import * as telemetryRepo from '../repositories/telemetryRepository'
import * as submissionRepo from '../repositories/submissionRepository'
import * as progressRepo from '../repositories/progressRepository'
import * as mockSessionRepo from '../repositories/mockSessionRepository'
import { USER_ID, Verdict } from '../constants'
import type { UpsertCodingSessionInput } from '../types/schemas/telemetrySchemas'
import { runAbortable, throwIfAborted } from '../utils/requestContext'
import {
  buildBranchbookSafeAttemptAggregates,
  classifyAttemptProgression,
  mergeCodingSessionMonotonic,
  type AttemptRecordForProgression,
  type MergeableCodingSession,
} from '../utils/attemptHistory'
import {
  INDEPENDENCE_RULE_VERSION,
  evaluateIndependence,
  isLegacyIndependenceSession,
  type IndependenceAssessment,
} from '../utils/independenceRule'
import {
  buildNextFocusCoach,
  computeAbandonedQueue,
  computeCodeChurn,
  computeConfidenceCalibration,
  computeDifficultyBreakdown,
  computeFailureSplit,
  computeFatigueCurve,
  computeJsIdiomsAndModes,
  computeLearningAidRoi,
  computeMockReadiness,
  computePersistenceAndConvergence,
  computePhaseTiming,
  computePracticeVsRecall,
  computeWeeklyDigest,
  filterSessions,
  filterSubmissions,
  type SolvedProblemMeta,
  type TelemetryDashboardFilters,
  type TelemetryDashboardOptions,
} from '../utils/telemetryAnalytics'

export interface TelemetrySessionDoc {
  sessionId: string
  problemId: string
  problemTitle?: string | null
  category?: string | null
  difficulty?: string | null
  patternTag?: string | null
  problemType?: string | null
  mode?: string | null
  executionAuthority?: string | null
  declaredNoOutsideHelp?: boolean | null
  qualifyingVerdict?: string | null
  clientRevision?: number | null
  startedAt: string
  endedAt: string
  activeDurationMs: number
  totalDurationMs: number
  firstKeystrokeMs?: number | null
  timeToFirstRunMs?: number | null
  timeToFirstPassMs?: number | null
  keystrokeCount: number
  charsTyped?: number
  charsDeleted?: number
  undoCount?: number
  pasteCount: number
  pasteCharsTotal: number
  resetCount: number
  formatCount: number
  copyCount: number
  finalCodeLines: number
  finalCodeChars: number
  peakCodeChars: number
  longestPauseMs?: number
  stallCount?: number
  viewedThinking: boolean
  thinkingTimeMs: number
  viewedSimulation: boolean
  simulationTimeMs: number
  viewedSolution: boolean
  solutionTimeMs: number
  viewedSolutionBeforeSolve: boolean
  firstHintAtMs?: number | null
  solutionPeekAtMs?: number | null
  openedSkeletonHint: boolean
  openedSkeletonHintBeforeSolve?: boolean | null
  openedMentorCount: number
  openedMentorBeforeSolve?: boolean | null
  viewedThinkingBeforeSolve?: boolean | null
  viewedSimulationBeforeSolve?: boolean | null
  openedNotes: boolean
  openedNotesBeforeSolve?: boolean | null
  customTestCasesAdded: number
  tabSwitchCount: number
  runCount: number
  submitCount: number
  runsPassedCount: number
  runsFailedCount: number
  verdicts: string[]
  errorTypes: string[]
  runPassCurve?: number[]
  errorRecoveryMsList?: number[]
  jsIdioms?: string[]
  bestRuntimeMs?: number | null
  bestMemoryMb?: number | null
  solved: boolean
  solvedIndependently: boolean
  independenceRuleVersion?: string | null
  independenceAssessment?: IndependenceAssessment | null
  confidence?: string | null
  perceivedDifficulty?: string | null
  approach?: string | null
  selectedTimeComplexity?: string | null
  selectedSpaceComplexity?: string | null
  timeComplexityCorrect?: boolean | null
  spaceComplexityCorrect?: boolean | null
  complexityCorrect?: boolean | null
  followUpUnlocked?: boolean | null
  followUpAttempts?: number | null
  followUpPassedCount?: number | null
  followUpSolved?: boolean | null
}

export interface TelemetrySubmissionDoc {
  problemId: string
  submissionId: string
  sessionId?: string | null
  verdict: string
  executionTimeMs?: number | null
  memoryUsageMb?: number | null
  beatsRuntime?: number | null
  beatsMemory?: number | null
  submittedAt: string
  passedTests?: number | null
  totalTests?: number | null
  firstFailedTestIndex?: number | null
  errorType?: string | null
  codeLines?: number | null
  codeChars?: number | null
  solveDurationMs?: number | null
  timeToDiagnoseMs?: number | null
  isRecall?: boolean | null
  usedHint?: boolean | null
  viewedSolution?: boolean | null
  usedMentor?: boolean | null
  confidence?: string | null
  perceivedDifficulty?: string | null
  approach?: string | null
  selectedTimeComplexity?: string | null
  selectedSpaceComplexity?: string | null
  timeComplexityCorrect?: boolean | null
  spaceComplexityCorrect?: boolean | null
  complexityCorrect?: boolean | null
  followUpUnlocked?: boolean | null
  followUpAttempts?: number | null
  followUpPassedCount?: number | null
  followUpSolved?: boolean | null
}

export const TELEMETRY_CACHE_TTL_MS = 60_000
const MAX_TELEMETRY_CACHE_ENTRIES = 50

interface TelemetryCacheEntry {
  value: ReturnType<typeof buildTelemetryDashboard> & { solvedProblemsCount: number }
  expiresAt: number
}

const dashboardCache = new Map<string, TelemetryCacheEntry>()

const buildDashboardCacheKey = (userId: string, filters?: TelemetryDashboardFilters): string =>
  JSON.stringify({
    userId,
    range: filters?.range ?? 'all',
    difficulty: filters?.difficulty ?? '',
    pattern: filters?.pattern ?? '',
    mode: filters?.mode ?? '',
    problemType: filters?.problemType ?? '',
  })

export const invalidateTelemetryDashboardCache = (userId?: string): void => {
  if (!userId) {
    dashboardCache.clear()
    return
  }
  const prefix = JSON.stringify({ userId }).slice(0, -1) + ','
  for (const key of dashboardCache.keys()) {
    if (key.startsWith(prefix)) {
      dashboardCache.delete(key)
    }
  }
}

export const getTelemetryDashboardCacheSize = (): number => dashboardCache.size

/**
 * Pure helper deciding whether an incoming telemetry upsert should be accepted
 * when guarding against delayed offline retries overwriting a newer revision.
 */
export const shouldApplySessionUpdate = (
  existing: { clientRevision?: number | null } | null | undefined,
  incoming: { clientRevision?: number | null },
): boolean => {
  if (!existing) return true
  if (
    typeof existing.clientRevision === 'number' &&
    typeof incoming.clientRevision === 'number' &&
    incoming.clientRevision < existing.clientRevision
  ) {
    return false
  }
  return true
}

export const recordSession = async (
  sessionId: string,
  data: UpsertCodingSessionInput,
  userId = USER_ID,
) => {
  const existing = await telemetryRepo.findSessionById(sessionId, undefined, userId)
  const { merged, outcomePreserved } = mergeCodingSessionMonotonic(
    existing as unknown as MergeableCodingSession | null,
    data as unknown as MergeableCodingSession & UpsertCodingSessionInput,
  )

  const assessment =
    outcomePreserved && existing?.independenceAssessment
      ? (existing.independenceAssessment as IndependenceAssessment)
      : evaluateIndependence({
          mode: merged.mode,
          problemType: merged.problemType,
          solved: merged.solved,
          qualifyingVerdict: merged.qualifyingVerdict,
          verdicts: merged.verdicts,
          executionAuthority: merged.outcomeAuthority ?? merged.executionAuthority,
          declaredNoOutsideHelp:
            merged.declaredExternalHelp?.declared === true
              ? false
              : merged.declaredExternalHelp?.declared === false
                ? true
                : merged.declaredNoOutsideHelp,
          timeToFirstPassMs: merged.timeToFirstPassMs,
          firstHintAtMs: merged.firstHintAtMs,
          solutionPeekAtMs: merged.solutionPeekAtMs,
          viewedSolution: merged.viewedSolution,
          viewedSolutionBeforeSolve: merged.viewedSolutionBeforeSolve,
          openedSkeletonHint: merged.openedSkeletonHint,
          openedSkeletonHintBeforeSolve: merged.openedSkeletonHintBeforeSolve,
          openedMentorCount: merged.openedMentorCount,
          openedMentorBeforeSolve: merged.openedMentorBeforeSolve,
          viewedThinking: merged.viewedThinking,
          viewedThinkingBeforeSolve: merged.viewedThinkingBeforeSolve,
          viewedSimulation: merged.viewedSimulation,
          viewedSimulationBeforeSolve: merged.viewedSimulationBeforeSolve,
          openedNotes: merged.openedNotes,
          openedNotesBeforeSolve: merged.openedNotesBeforeSolve,
          pasteCount: merged.pasteCount,
          pasteCharsTotal: merged.pasteCharsTotal,
        })

  const saved = await telemetryRepo.upsertSession(sessionId, merged, userId, assessment)
  invalidateTelemetryDashboardCache(userId)
  return saved
}

export const getProblemAttemptHistory = async (
  problemId: string,
  userId = USER_ID,
  variantId?: string,
) => {
  const [rawSessions, rawSubmissions] = await Promise.all([
    telemetryRepo.findSessionsByProblem(problemId, 100, undefined, userId),
    submissionRepo.findByProblemAndVariant(problemId, variantId, userId),
  ])

  const sessions = variantId
    ? rawSessions.filter((s) => (s.variantId ?? 'primary') === variantId)
    : rawSessions

  const progression = classifyAttemptProgression(
    rawSubmissions as unknown as AttemptRecordForProgression[],
  )
  const aggregates = buildBranchbookSafeAttemptAggregates(
    sessions as unknown as MergeableCodingSession[],
    rawSubmissions as unknown as AttemptRecordForProgression[],
  )

  return {
    problemId,
    ...(variantId ? { variantId } : {}),
    progression,
    aggregates,
    sessions,
    submissions: rawSubmissions,
  }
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

/**
 * Pure aggregation function so it can be thoroughly unit-tested without MongoDB.
 */
export const buildTelemetryDashboard = (
  allSessions: readonly TelemetrySessionDoc[],
  allSubmissions: readonly TelemetrySubmissionDoc[],
  options: TelemetryDashboardOptions = {},
) => {
  const nowMs = options.nowMs ?? Date.now()
  const sessions = filterSessions(allSessions, options.filters, nowMs)
  const submissions = filterSubmissions(allSubmissions, sessions, options.filters, nowMs)

  const availablePatterns = Array.from(
    new Set(allSessions.map((s) => s.patternTag || s.category || 'General').filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b))
  const availableDifficulties = ['Easy', 'Medium', 'Hard'].filter((d) =>
    allSessions.some((s) => s.difficulty === d),
  )
  const availableProblemTypes = Array.from(
    new Set(allSessions.map((s) => s.problemType || 'coding')),
  ).sort((a, b) => a.localeCompare(b))

  const totalSessions = sessions.length
  const totalActiveMs = sessions.reduce((sum, s) => sum + (s.activeDurationMs || 0), 0)
  const totalElapsedMs = sessions.reduce((sum, s) => sum + (s.totalDurationMs || 0), 0)
  const totalKeystrokes = sessions.reduce((sum, s) => sum + (s.keystrokeCount || 0), 0)
  const totalPastes = sessions.reduce((sum, s) => sum + (s.pasteCount || 0), 0)
  const totalPasteChars = sessions.reduce((sum, s) => sum + (s.pasteCharsTotal || 0), 0)
  const totalResets = sessions.reduce((sum, s) => sum + (s.resetCount || 0), 0)
  const totalFormats = sessions.reduce((sum, s) => sum + (s.formatCount || 0), 0)
  const totalTabSwitches = sessions.reduce((sum, s) => sum + (s.tabSwitchCount || 0), 0)
  const totalRuns = sessions.reduce((sum, s) => sum + (s.runCount || 0), 0)
  const totalSubmitsFromSessions = sessions.reduce((sum, s) => sum + (s.submitCount || 0), 0)
  const totalCustomCases = sessions.reduce((sum, s) => sum + (s.customTestCasesAdded || 0), 0)
  const totalMentorOpens = sessions.reduce((sum, s) => sum + (s.openedMentorCount || 0), 0)

  const solvedSessions = sessions.filter((s) => s.solved)
  const independentSolves = solvedSessions.filter((s) => s.solvedIndependently).length
  const hintAssistedSolves = solvedSessions.filter(
    (s) => !s.solvedIndependently && !s.viewedSolutionBeforeSolve && (s.openedSkeletonHint || s.viewedThinking || s.viewedSimulation || s.openedMentorCount > 0),
  ).length
  const solutionPeekedSolves = solvedSessions.filter((s) => s.viewedSolutionBeforeSolve).length

  // Honest v1 independence breakdown — legacy rows are strictly isolated under legacyHistorical.
  const honestIndependence = {
    independent: 0,
    assisted: 0,
    ineligibleMode: 0,
    unverified: 0,
    unknown: 0,
    notPassed: 0,
    legacyHistorical: 0,
  }
  for (const s of sessions) {
    if (isLegacyIndependenceSession(s)) {
      honestIndependence.legacyHistorical++
      continue
    }
    const status = s.independenceAssessment?.status
    if (status === 'independent') honestIndependence.independent++
    else if (status === 'assisted') honestIndependence.assisted++
    else if (status === 'ineligible_mode') honestIndependence.ineligibleMode++
    else if (status === 'unverified') honestIndependence.unverified++
    else if (status === 'not_passed') honestIndependence.notPassed++
    else honestIndependence.unknown++
  }

  const solveTimesMs = solvedSessions
    .map((s) => s.timeToFirstPassMs ?? s.activeDurationMs)
    .filter((v): v is number => typeof v === 'number' && v > 0)

  const thinkTimesMs = sessions
    .map((s) => s.firstKeystrokeMs)
    .filter((v): v is number => typeof v === 'number' && v > 0)

  const timeToFirstRunValues = sessions
    .map((s) => s.timeToFirstRunMs)
    .filter((v): v is number => typeof v === 'number' && v > 0)

  // Submissions breakdown
  const totalSubmissions = submissions.length
  const acceptedSubmissions = submissions.filter((s) => s.verdict === Verdict.Accepted)
  const acceptanceRate = totalSubmissions > 0
    ? Math.round((acceptedSubmissions.length / totalSubmissions) * 1000) / 10
    : 0

  // First-try acceptance rate per problem (using chronological submission order)
  const firstSubByProblem = new Map<string, string>()
  for (let i = submissions.length - 1; i >= 0; i--) {
    const sub = submissions[i]!
    if (!firstSubByProblem.has(sub.problemId)) {
      firstSubByProblem.set(sub.problemId, sub.verdict)
    }
  }
  const firstTrySolved = [...firstSubByProblem.values()].filter((v) => v === Verdict.Accepted).length
  const firstTryRate = firstSubByProblem.size > 0
    ? Math.round((firstTrySolved / firstSubByProblem.size) * 1000) / 10
    : 0

  // Focus score: active ratio penalized gently by excessive tab switches & pastes
  const focusRatio = totalElapsedMs > 0 ? Math.min(1, totalActiveMs / totalElapsedMs) : 1
  const avgTabSwitchesPerSession = totalSessions > 0 ? Math.round((totalTabSwitches / totalSessions) * 10) / 10 : 0
  const pasteRatio = totalKeystrokes + totalPasteChars > 0
    ? Math.round((totalPasteChars / (totalKeystrokes + totalPasteChars)) * 1000) / 10
    : 0
  const focusScore = totalSessions > 0
    ? Math.max(0, Math.min(100, Math.round(focusRatio * 100 - Math.min(25, avgTabSwitchesPerSession * 3))))
    : 0

  // Error DNA: combine errorTypes from sessions + errorType/verdict from failed submissions
  const errorCounts = new Map<string, number>()
  for (const s of sessions) {
    for (const err of s.errorTypes ?? []) {
      const normalized = err.trim()
      if (normalized) errorCounts.set(normalized, (errorCounts.get(normalized) ?? 0) + 1)
    }
  }
  if (errorCounts.size === 0) {
    for (const sub of submissions) {
      if (sub.verdict !== Verdict.Accepted) {
        const key = sub.errorType || sub.verdict
        errorCounts.set(key, (errorCounts.get(key) ?? 0) + 1)
      }
    }
  }
  const errorDna = [...errorCounts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)

  // Weakness / Struggle Detector by patternTag
  const patternMap = new Map<string, {
    patternTag: string
    category: string
    sessions: number
    solved: number
    independent: number
    viewedSolution: number
    usedHint: number
    totalActiveMs: number
    totalRuns: number
    totalFailedRuns: number
    resets: number
    tabSwitches: number
    problemIds: Set<string>
  }>()

  for (const s of sessions) {
    const tag = s.patternTag || s.category || 'General'
    const entry = patternMap.get(tag) ?? {
      patternTag: tag,
      category: s.category || 'general',
      sessions: 0,
      solved: 0,
      independent: 0,
      viewedSolution: 0,
      usedHint: 0,
      totalActiveMs: 0,
      totalRuns: 0,
      totalFailedRuns: 0,
      resets: 0,
      tabSwitches: 0,
      problemIds: new Set<string>(),
    }
    entry.sessions++
    if (s.solved) entry.solved++
    if (s.solvedIndependently) entry.independent++
    if (s.viewedSolutionBeforeSolve || s.viewedSolution) entry.viewedSolution++
    if (s.openedSkeletonHint || s.viewedThinking) entry.usedHint++
    entry.totalActiveMs += s.activeDurationMs || 0
    entry.totalRuns += s.runCount || 0
    entry.totalFailedRuns += s.runsFailedCount || 0
    entry.resets += s.resetCount || 0
    entry.tabSwitches += s.tabSwitchCount || 0
    entry.problemIds.add(s.problemId)
    patternMap.set(tag, entry)
  }

  const patternBreakdown = [...patternMap.values()]
    .map((p) => {
      const avgTimeMs = p.sessions > 0 ? Math.round(p.totalActiveMs / p.sessions) : 0
      const failRate = p.totalRuns > 0 ? p.totalFailedRuns / p.totalRuns : 0
      const solutionRate = p.sessions > 0 ? p.viewedSolution / p.sessions : 0
      const solveRate = p.sessions > 0 ? p.solved / p.sessions : 0
      const independentRate = p.solved > 0 ? Math.round((p.independent / p.solved) * 100) : 0
      // Struggle score 0-100: higher means you struggle more on this pattern
      const struggleScore = Math.min(
        100,
        Math.round(
          (1 - solveRate) * 35 +
          solutionRate * 30 +
          failRate * 20 +
          Math.min(1, avgTimeMs / (15 * 60 * 1000)) * 15,
        ),
      )
      return {
        patternTag: p.patternTag,
        category: p.category,
        sessions: p.sessions,
        uniqueProblems: p.problemIds.size,
        solved: p.solved,
        independentRate,
        solutionPeekRate: Math.round(solutionRate * 100),
        avgActiveMs: avgTimeMs,
        failRate: Math.round(failRate * 100),
        struggleScore,
      }
    })
    .sort((a, b) => b.struggleScore - a.struggleScore)

  // Daily velocity trend (last 14 days with activity)
  const dailyMap = new Map<string, {
    date: string
    sessions: number
    activeMinutes: number
    solved: number
    independent: number
    runs: number
    submits: number
  }>()

  for (const s of sessions) {
    const date = (s.startedAt || '').slice(0, 10)
    if (!date) continue
    const d = dailyMap.get(date) ?? {
      date,
      sessions: 0,
      activeMinutes: 0,
      solved: 0,
      independent: 0,
      runs: 0,
      submits: 0,
    }
    d.sessions++
    d.activeMinutes += (s.activeDurationMs || 0) / 60000
    if (s.solved) d.solved++
    if (s.solvedIndependently) d.independent++
    d.runs += s.runCount || 0
    d.submits += s.submitCount || 0
    dailyMap.set(date, d)
  }

  const dailyTrend = [...dailyMap.values()]
    .map((d) => ({ ...d, activeMinutes: Math.round(d.activeMinutes * 10) / 10 }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14)

  // Hourly performance heatmap (0-23)
  const hourly = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    sessions: 0,
    solved: 0,
    activeMinutes: 0,
    submissions: 0,
    acceptedSubmissions: 0,
  }))

  for (const s of sessions) {
    const hour = new Date(s.startedAt).getHours()
    if (Number.isInteger(hour) && hour >= 0 && hour < 24) {
      hourly[hour]!.sessions++
      if (s.solved) hourly[hour]!.solved++
      hourly[hour]!.activeMinutes += (s.activeDurationMs || 0) / 60000
    }
  }
  for (const sub of submissions) {
    const hour = new Date(sub.submittedAt).getHours()
    if (Number.isInteger(hour) && hour >= 0 && hour < 24) {
      hourly[hour]!.submissions++
      if (sub.verdict === Verdict.Accepted) hourly[hour]!.acceptedSubmissions++
    }
  }
  const hourlyPerformance = hourly.map((h) => ({
    ...h,
    activeMinutes: Math.round(h.activeMinutes * 10) / 10,
    acceptanceRate: h.submissions > 0 ? Math.round((h.acceptedSubmissions / h.submissions) * 100) : 0,
  }))

  // Confidence & reflection breakdown
  const reflectionCounts = {
    confidence: { shaky: 0, solid: 0, mastered: 0 },
    perceivedDifficulty: { easy: 0, fair: 0, hard: 0 },
    approach: { optimal: 0, 'brute-force': 0, 'needed-hint': 0 },
  }
  let complexityTotalGraded = 0
  let complexityBothCorrect = 0
  let complexityTimeCorrect = 0
  let complexitySpaceCorrect = 0

  for (const sub of submissions) {
    if (sub.confidence && sub.confidence in reflectionCounts.confidence) {
      reflectionCounts.confidence[sub.confidence as keyof typeof reflectionCounts.confidence]++
    }
    if (sub.perceivedDifficulty && sub.perceivedDifficulty in reflectionCounts.perceivedDifficulty) {
      reflectionCounts.perceivedDifficulty[sub.perceivedDifficulty as keyof typeof reflectionCounts.perceivedDifficulty]++
    }
    if (sub.approach && sub.approach in reflectionCounts.approach) {
      reflectionCounts.approach[sub.approach as keyof typeof reflectionCounts.approach]++
    }
    if (typeof sub.complexityCorrect === 'boolean') {
      complexityTotalGraded++
      if (sub.complexityCorrect) complexityBothCorrect++
      if (sub.timeComplexityCorrect) complexityTimeCorrect++
      if (sub.spaceComplexityCorrect) complexitySpaceCorrect++
    }
  }

  const complexityStats = {
    totalGraded: complexityTotalGraded,
    bothCorrect: complexityBothCorrect,
    timeCorrect: complexityTimeCorrect,
    spaceCorrect: complexitySpaceCorrect,
    accuracyRate: complexityTotalGraded > 0
      ? Math.round((complexityBothCorrect / complexityTotalGraded) * 1000) / 10
      : 0,
    timeAccuracyRate: complexityTotalGraded > 0
      ? Math.round((complexityTimeCorrect / complexityTotalGraded) * 1000) / 10
      : 0,
    spaceAccuracyRate: complexityTotalGraded > 0
      ? Math.round((complexitySpaceCorrect / complexityTotalGraded) * 1000) / 10
      : 0,
  }

  let followUpUnlockedSessions = 0
  let followUpAttemptedSessions = 0
  let followUpTotalAttempts = 0
  let followUpTotalPassed = 0
  let followUpSessionsPassed = 0

  for (const s of sessions) {
    const attempts = s.followUpAttempts ?? 0
    const passed = s.followUpPassedCount ?? 0
    if (s.followUpUnlocked || attempts > 0 || s.followUpSolved) followUpUnlockedSessions++
    if (attempts > 0) followUpAttemptedSessions++
    followUpTotalAttempts += attempts
    followUpTotalPassed += passed
    if (s.followUpSolved) followUpSessionsPassed++
  }

  const followUpStats = {
    totalUnlocked: followUpUnlockedSessions,
    totalAttemptedSessions: followUpAttemptedSessions,
    totalAttempts: followUpTotalAttempts,
    totalPassed: followUpTotalPassed,
    sessionsPassed: followUpSessionsPassed,
    passRate: followUpTotalAttempts > 0
      ? Math.round((followUpTotalPassed / followUpTotalAttempts) * 1000) / 10
      : 0,
    completionRate: followUpUnlockedSessions > 0
      ? Math.round((followUpSessionsPassed / followUpUnlockedSessions) * 1000) / 10
      : 0,
  }

  const independentSolveRate = solvedSessions.length > 0
    ? Math.round((independentSolves / solvedSessions.length) * 1000) / 10
    : 0
  const medianThinkTimeMs = median(thinkTimesMs)

  const phaseTiming = computePhaseTiming(sessions)
  const failureSplit = computeFailureSplit(submissions)
  const confidenceCalibration = computeConfidenceCalibration(
    sessions,
    submissions,
    options.solvedProblemsMap,
  )
  const codeChurn = computeCodeChurn(sessions)
  const learningAidRoi = computeLearningAidRoi(sessions)
  const practiceVsRecall = computePracticeVsRecall(sessions, options.solvedProblemsMap)
  const difficultyBreakdown = computeDifficultyBreakdown(sessions)
  const abandonedQueue = computeAbandonedQueue(sessions, options.solvedProblemsMap)
  const { persistence, convergence } = computePersistenceAndConvergence(sessions)
  const fatigueCurve = computeFatigueCurve(sessions)
  const { jsIdioms, consoleLogsLeftCount, modeBreakdown } = computeJsIdiomsAndModes(sessions)
  const mockReadiness = computeMockReadiness(
    options.mockSessions,
    independentSolveRate,
    medianThinkTimeMs,
  )
  const weeklyDigest = computeWeeklyDigest(allSessions, allSubmissions, nowMs)
  const nextFocusCoach = buildNextFocusCoach({
    patternBreakdown,
    failureSplit,
    persistence,
    confidenceCalibration,
    abandonedQueue,
    fatigueCurve,
  })

  return {
    availableFilters: {
      patterns: availablePatterns,
      difficulties: availableDifficulties,
      problemTypes: availableProblemTypes,
    },
    overview: {
      totalSessions,
      totalActiveMs,
      totalActiveMinutes: Math.round(totalActiveMs / 60000),
      avgSolveTimeMs: avg(solveTimesMs),
      medianSolveTimeMs: median(solveTimesMs),
      medianThinkTimeMs,
      avgTimeToFirstRunMs: avg(timeToFirstRunValues),
      independentSolveRate,
      firstTryRate,
      acceptanceRate,
      focusScore,
      avgTabSwitchesPerSession,
      pasteRatio,
      totalSubmissions,
      totalRuns,
      totalSubmitsFromSessions,
      totalKeystrokes,
      totalPastes,
      totalResets,
      totalFormats,
      totalCustomCases,
      totalMentorOpens,
      complexityAccuracyRate: complexityStats.accuracyRate,
      followUpPassRate: followUpStats.passRate,
      medianSolutionPeekMs: persistence.medianSolutionPeekMs,
      edgeCaseFailureRate: failureSplit.edgeCaseRate,
    },
    complexity: complexityStats,
    followUps: followUpStats,
    independence: {
      ruleVersion: INDEPENDENCE_RULE_VERSION,
      totalSolvedSessions: solvedSessions.length,
      independent: independentSolves,
      hintAssisted: hintAssistedSolves,
      solutionPeeked: solutionPeekedSolves,
      honest: honestIndependence,
    },
    errorDna,
    patternBreakdown,
    dailyTrend,
    hourlyPerformance,
    reflections: reflectionCounts,
    phaseTiming,
    failureSplit,
    confidenceCalibration,
    codeChurn,
    learningAidRoi,
    practiceVsRecall,
    difficultyBreakdown,
    abandonedQueue,
    persistence,
    convergence,
    fatigueCurve,
    jsIdioms,
    consoleLogsLeftCount,
    modeBreakdown,
    mockReadiness,
    weeklyDigest,
    nextFocusCoach,
    recentSessions: sessions.slice(0, 25).map((s) => ({
      sessionId: s.sessionId,
      problemId: s.problemId,
      problemTitle: s.problemTitle || s.problemId,
      category: s.category || '',
      difficulty: s.difficulty || '',
      patternTag: s.patternTag || '',
      problemType: s.problemType || 'coding',
      mode: s.mode || 'practice',
      startedAt: s.startedAt,
      activeDurationMs: s.activeDurationMs,
      firstKeystrokeMs: s.firstKeystrokeMs ?? null,
      runCount: s.runCount,
      submitCount: s.submitCount,
      keystrokeCount: s.keystrokeCount,
      tabSwitchCount: s.tabSwitchCount,
      viewedSolution: s.viewedSolution,
      openedSkeletonHint: s.openedSkeletonHint,
      solved: s.solved,
      solvedIndependently: s.solvedIndependently,
      isLegacyIndependence: isLegacyIndependenceSession(s),
      independenceRuleVersion: s.independenceAssessment?.ruleVersion ?? null,
      independenceStatus: isLegacyIndependenceSession(s)
        ? 'legacy_historical'
        : s.independenceAssessment?.status ?? 'unknown',
      executionAuthority: s.executionAuthority ?? 'unknown',
      declaredNoOutsideHelp:
        typeof s.declaredNoOutsideHelp === 'boolean' ? s.declaredNoOutsideHelp : null,
      bestRuntimeMs: s.bestRuntimeMs ?? null,
      confidence: s.confidence ?? null,
      followUpAttempts: s.followUpAttempts ?? 0,
      followUpSolved: Boolean(s.followUpSolved),
    })),
  }
}

export const getTelemetryDashboard = async (
  filters?: TelemetryDashboardFilters,
  signal?: AbortSignal,
  userId = USER_ID,
) => {
  throwIfAborted(signal)

  const cacheKey = buildDashboardCacheKey(userId, filters)
  const now = Date.now()
  const cached = dashboardCache.get(cacheKey)
  if (cached && cached.expiresAt > now) {
    return cached.value
  }

  const [sessions, submissions, progress, mockSessions] = await runAbortable(
    () =>
      Promise.all([
        telemetryRepo.findAllSessions(500, signal, userId),
        submissionRepo.findAllByUserForTelemetry(1000, signal, userId),
        progressRepo.findOneLean(userId),
        mockSessionRepo.findAll(userId, 50),
      ]),
    signal,
  )

  throwIfAborted(signal)

  const solvedProblemsMap: Record<string, SolvedProblemMeta> = progress?.solvedProblems
    ? progress.solvedProblems instanceof Map
      ? Object.fromEntries(progress.solvedProblems.entries())
      : (progress.solvedProblems as Record<string, SolvedProblemMeta>)
    : {}

  const dashboard = buildTelemetryDashboard(
    sessions as unknown as TelemetrySessionDoc[],
    submissions as unknown as TelemetrySubmissionDoc[],
    {
      filters,
      mockSessions,
      solvedProblemsMap,
    },
  )

  const solvedCount = Object.values(solvedProblemsMap).filter((e) =>
    Boolean(e && typeof e === 'object' && e.solvedAt),
  ).length

  const result = {
    ...dashboard,
    solvedProblemsCount: solvedCount,
  }

  if (dashboardCache.size >= MAX_TELEMETRY_CACHE_ENTRIES) {
    const oldestKey = dashboardCache.keys().next().value
    if (oldestKey !== undefined) dashboardCache.delete(oldestKey)
  }
  dashboardCache.set(cacheKey, { value: result, expiresAt: Date.now() + TELEMETRY_CACHE_TTL_MS })

  return result
}

export const getProblemTelemetry = async (problemId: string, userId = USER_ID) => {
  const [sessions, submissions] = await Promise.all([
    telemetryRepo.findSessionsByProblem(problemId, 50, undefined, userId),
    submissionRepo.findByProblem(problemId, userId),
  ])

  const totalActiveMs = sessions.reduce((sum, s) => sum + (s.activeDurationMs || 0), 0)
  const totalRuns = sessions.reduce((sum, s) => sum + (s.runCount || 0), 0)
  const solvedIndependentlyEver = sessions.some((s) => s.solvedIndependently)
  const acceptedSubs = submissions.filter((s) => s.verdict === Verdict.Accepted)
  const bestRuntimeMs = acceptedSubs.reduce<number | null>(
    (min, s) => (typeof s.executionTimeMs === 'number' ? (min === null ? s.executionTimeMs : Math.min(min, s.executionTimeMs)) : min),
    null,
  )

  return {
    problemId,
    sessionCount: sessions.length,
    totalActiveMs,
    totalRuns,
    submissionCount: submissions.length,
    acceptedCount: acceptedSubs.length,
    bestRuntimeMs,
    solvedIndependentlyEver,
    lastSessionAt: sessions[0]?.startedAt ?? null,
  }
}
