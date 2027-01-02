import type { Bb02Authority, Bb02HelpLevel } from './bb02Contract'
import {
  type ExecutionAuthority,
  type IndependenceAssessment,
  type IndependenceStatus,
} from './independenceRule'

export const HELP_TIMELINE_EVENT_TYPES = [
  'hint',
  'skeleton_hint',
  'thinking_tab',
  'simulation_tab',
  'notes',
  'solution_peek',
  'mentor',
  'docs',
  'ai_assistant',
  'external_help_declared',
  'mode_switch_assisted',
] as const
export type HelpTimelineEventType = (typeof HELP_TIMELINE_EVENT_TYPES)[number]

export const LIFECYCLE_EVENT_TYPES = [
  'pause',
  'resume',
  'tab_hidden',
  'tab_visible',
  'tab_close',
] as const
export type LifecycleEventType = (typeof LIFECYCLE_EVENT_TYPES)[number]

export interface SubmittedFileSnapshot {
  path: string
  content: string
  language?: string
}

export interface FrozenAttemptSnapshot {
  eventKey: string
  recordedAt: string
  verdict: string
  outcomeAuthority: ExecutionAuthority
  code?: string
  query?: string
  files?: SubmittedFileSnapshot[]
  passedTests?: number
  totalTests?: number
  errorType?: string
  activeMsAtAttempt?: number
}

export interface FirstRunSnapshot {
  eventKey: string
  recordedAt: string
  elapsedMs: number
  verdict: string
  passedTests?: number
  totalTests?: number
  outcomeAuthority: ExecutionAuthority
}

export interface FirstPassSnapshot {
  eventKey: string
  recordedAt: string
  elapsedMs: number
  submissionId?: string
  outcomeAuthority: ExecutionAuthority
  wasAssisted: boolean
  helpLevelAtPass: Bb02HelpLevel
  independenceStatusAtPass: IndependenceStatus
}

export interface HelpTimelineEvent {
  eventKey: string
  type: HelpTimelineEventType
  helpLevel: Bb02HelpLevel
  occurredAt: string
  elapsedMs: number
  beforeFirstPass: boolean
  detail?: string
}

export interface DeclaredExternalHelp {
  declared: boolean | null
  sources: string[]
  declaredAt?: string
}

export interface SessionLifecycleEvent {
  eventKey: string
  type: LifecycleEventType
  occurredAt: string
  activeMsSnapshot: number
}

export interface ModeTransitionEvent {
  eventKey: string
  fromMode: string
  toMode: string
  occurredAt: string
  elapsedMs: number
  preservedAttemptSessionId?: string
  reason?: string
}

const AUTHORITY_RANK: Readonly<Record<ExecutionAuthority, number>> = {
  unknown: 0,
  self_reported: 1,
  client_sandbox: 2,
  mock_session: 3,
  server_verified: 4,
}

const HELP_LEVEL_RANK: Readonly<Record<Bb02HelpLevel, number>> = {
  none: 0,
  docs: 1,
  hint: 2,
  ai: 3,
  solution: 4,
  unknown: 2,
}

export const mapExecutionAuthorityToBb02 = (
  authority: ExecutionAuthority | string | null | undefined,
): Bb02Authority => {
  if (authority === 'server_verified' || authority === 'mock_session') return 'runner'
  if (authority === 'client_sandbox') return 'local'
  if (authority === 'self_reported') return 'self'
  return 'unknown'
}

export const pickStrongerAuthority = (
  a: ExecutionAuthority | null | undefined,
  b: ExecutionAuthority | null | undefined,
): ExecutionAuthority => {
  const authA = (a && a in AUTHORITY_RANK ? a : 'unknown') as ExecutionAuthority
  const authB = (b && b in AUTHORITY_RANK ? b : 'unknown') as ExecutionAuthority
  return AUTHORITY_RANK[authA] >= AUTHORITY_RANK[authB] ? authA : authB
}

export const deriveHelpLevelFromTimeline = (
  events: readonly HelpTimelineEvent[],
  options?: { beforeFirstPassOnly?: boolean; declaredExternalHelp?: DeclaredExternalHelp | null },
): Bb02HelpLevel => {
  let highest: Bb02HelpLevel = 'none'
  let sawUnknown = false

  if (options?.declaredExternalHelp?.declared === true) {
    highest = 'solution'
  } else if (options?.declaredExternalHelp?.declared === null) {
    sawUnknown = true
  }

  for (const event of events) {
    if (options?.beforeFirstPassOnly && !event.beforeFirstPass) continue
    if (event.helpLevel === 'unknown') {
      sawUnknown = true
      continue
    }
    if (HELP_LEVEL_RANK[event.helpLevel] > HELP_LEVEL_RANK[highest]) {
      highest = event.helpLevel
    }
  }

  if (highest === 'none' && sawUnknown) return 'unknown'
  return highest
}

const dedupeByEventKeySorted = <T extends { eventKey: string; occurredAt: string }>(
  existing: readonly T[] | undefined,
  incoming: readonly T[] | undefined,
  maxEntries: number,
): T[] => {
  const byKey = new Map<string, T>()
  for (const item of existing ?? []) {
    if (item && item.eventKey && !byKey.has(item.eventKey)) {
      byKey.set(item.eventKey, item)
    }
  }
  for (const item of incoming ?? []) {
    if (item && item.eventKey && !byKey.has(item.eventKey)) {
      byKey.set(item.eventKey, item)
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt))
    .slice(0, maxEntries)
}

const dedupeStrings = (
  existing: readonly string[] | undefined,
  incoming: readonly string[] | undefined,
  maxEntries: number,
): string[] => {
  const seen = new Set<string>()
  for (const k of existing ?? []) {
    if (typeof k === 'string' && k.length > 0) seen.add(k)
  }
  for (const k of incoming ?? []) {
    if (typeof k === 'string' && k.length > 0) seen.add(k)
  }
  return Array.from(seen).slice(0, maxEntries)
}

export interface MergeableCodingSession {
  mode?: string | null
  clientRevision?: number | null
  executionAuthority?: ExecutionAuthority | null
  outcomeAuthority?: ExecutionAuthority | null
  declaredNoOutsideHelp?: boolean | null
  declaredExternalHelp?: DeclaredExternalHelp | null
  qualifyingVerdict?: string | null
  variantId?: string | null
  transferFamily?: string | null
  skillIds?: string[]
  exerciseKind?: 'problem' | 'build' | 'sql' | null
  attemptNumber?: number | null
  eventKey?: string | null
  startedAt?: string
  endedAt?: string
  activeDurationMs?: number
  totalDurationMs?: number
  timeToFirstRunMs?: number | null
  timeToFirstPassMs?: number | null
  runCount?: number
  submitCount?: number
  runsPassedCount?: number
  runsFailedCount?: number
  solved?: boolean
  solvedIndependently?: boolean
  isFinal?: boolean
  outcomeLockedAt?: string | null
  initialMode?: string | null
  preservedAttemptSessionId?: string | null
  modeContractAcknowledgedAt?: string | null
  autocompleteEnabled?: boolean | null
  modeTransitions?: ModeTransitionEvent[]
  firstSubmittedAttempt?: FrozenAttemptSnapshot | null
  firstRun?: FirstRunSnapshot | null
  firstPass?: FirstPassSnapshot | null
  helpTimeline?: HelpTimelineEvent[]
  lifecycleEvents?: SessionLifecycleEvent[]
  processedEventKeys?: string[]
  firstHintLevel?: 1 | 2 | 3 | 4 | 5 | null
  firstHintAt?: string | null
  revealedHintLevels?: number[]
  gaveUpAt?: string | null
  solutionUnlockReason?: 'submitted' | 'gave_up' | 'solved' | null
  independentAttemptSealedAt?: string | null
  independenceAssessment?: IndependenceAssessment | null
  bb02Revision?: number
}

export interface MergeCodingSessionResult<T extends MergeableCodingSession> {
  merged: T
  isLateRevision: boolean
  outcomePreserved: boolean
}

/**
 * Monotonically merges an incoming CodingSession payload into an existing
 * persisted session so:
 * - Frozen `firstSubmittedAttempt`, `firstRun`, and `firstPass` are immutable
 * - `helpTimeline`, `lifecycleEvents`, and `processedEventKeys` are deduplicated
 * - Late telemetry from tab closes, pause/resume, or offline retries never
 *   overwrites earlier locked outcomes or double-counts runs/submissions
 */
export const mergeCodingSessionMonotonic = <T extends MergeableCodingSession>(
  existing: MergeableCodingSession | null | undefined,
  incoming: T,
): MergeCodingSessionResult<T> => {
  if (!existing) {
    const helpTimeline = dedupeByEventKeySorted([], incoming.helpTimeline, 200)
    const lifecycleEvents = dedupeByEventKeySorted([], incoming.lifecycleEvents, 200)
    const modeTransitions = dedupeByEventKeySorted([], incoming.modeTransitions, 50)
    const processedEventKeys = dedupeStrings([], incoming.processedEventKeys, 500)
    const outcomeAuthority = pickStrongerAuthority(
      incoming.outcomeAuthority,
      incoming.executionAuthority,
    )
    const isLocked = Boolean(incoming.isFinal || incoming.firstPass || incoming.outcomeLockedAt)
    return {
      merged: {
        ...incoming,
        outcomeAuthority,
        executionAuthority: outcomeAuthority,
        helpTimeline,
        lifecycleEvents,
        modeTransitions,
        processedEventKeys,
        ...(isLocked && !incoming.outcomeLockedAt
          ? { outcomeLockedAt: incoming.endedAt ?? new Date().toISOString() }
          : {}),
        bb02Revision: Math.max(1, incoming.bb02Revision ?? 1),
      },
      isLateRevision: false,
      outcomePreserved: false,
    }
  }

  const isLateRevision =
    typeof existing.clientRevision === 'number' &&
    typeof incoming.clientRevision === 'number' &&
    incoming.clientRevision < existing.clientRevision

  const existingLocked = Boolean(
    existing.outcomeLockedAt || existing.isFinal || existing.firstPass || existing.solved,
  )

  const helpTimeline = dedupeByEventKeySorted(existing.helpTimeline, incoming.helpTimeline, 200)
  const lifecycleEvents = dedupeByEventKeySorted(
    existing.lifecycleEvents,
    incoming.lifecycleEvents,
    200,
  )
  const revealedHintLevels = Array.from(
    new Set([
      ...(existing.revealedHintLevels ?? []),
      ...(incoming.revealedHintLevels ?? []),
    ].filter((l) => Number.isInteger(l) && l >= 1 && l <= 5)),
  ).sort((a, b) => a - b)
  let firstHintAt = existing.firstHintAt ?? incoming.firstHintAt ?? null
  let firstHintLevel = existing.firstHintLevel ?? incoming.firstHintLevel ?? null
  if (
    existing.firstHintAt &&
    incoming.firstHintAt &&
    Date.parse(incoming.firstHintAt) < Date.parse(existing.firstHintAt)
  ) {
    firstHintAt = incoming.firstHintAt
    firstHintLevel = incoming.firstHintLevel ?? existing.firstHintLevel ?? null
  }
  const gaveUpAt = existing.gaveUpAt ?? incoming.gaveUpAt ?? null
  const independentAttemptSealedAt =
    existing.independentAttemptSealedAt ?? incoming.independentAttemptSealedAt ?? null
  const solutionUnlockReason =
    existing.solutionUnlockReason ?? incoming.solutionUnlockReason ?? null
  const modeTransitions = dedupeByEventKeySorted(
    existing.modeTransitions,
    incoming.modeTransitions,
    50,
  )
  const existingKeysSet = new Set(existing.processedEventKeys ?? [])
  const incomingKeys = incoming.processedEventKeys ?? []
  const allIncomingKeysAlreadySeen =
    incomingKeys.length > 0 && incomingKeys.every((k) => existingKeysSet.has(k))
  const processedEventKeys = dedupeStrings(existing.processedEventKeys, incomingKeys, 500)

  // Freeze first snapshots immutably once recorded
  const firstSubmittedAttempt =
    existing.firstSubmittedAttempt ?? incoming.firstSubmittedAttempt ?? undefined
  const firstRun = existing.firstRun ?? incoming.firstRun ?? undefined
  const firstPass = existing.firstPass ?? incoming.firstPass ?? undefined

  // Choose monotonic timestamps and durations
  const mergedEndedAt =
    existing.endedAt && incoming.endedAt
      ? Date.parse(incoming.endedAt) >= Date.parse(existing.endedAt)
        ? incoming.endedAt
        : existing.endedAt
      : incoming.endedAt ?? existing.endedAt

  const activeDurationMs = Math.max(existing.activeDurationMs ?? 0, incoming.activeDurationMs ?? 0)
  const totalDurationMs = Math.max(existing.totalDurationMs ?? 0, incoming.totalDurationMs ?? 0)

  const timeToFirstRunMs =
    typeof existing.timeToFirstRunMs === 'number'
      ? existing.timeToFirstRunMs
      : incoming.timeToFirstRunMs

  const timeToFirstPassMs =
    typeof existing.timeToFirstPassMs === 'number'
      ? existing.timeToFirstPassMs
      : incoming.timeToFirstPassMs

  // Guard against duplicate run/submit counts when replaying identical event keys or late payloads
  const preserveCounters = isLateRevision || allIncomingKeysAlreadySeen
  const runCount = preserveCounters
    ? Math.max(existing.runCount ?? 0, incoming.runCount ?? 0)
    : Math.max(existing.runCount ?? 0, incoming.runCount ?? 0)
  const submitCount = preserveCounters
    ? Math.max(existing.submitCount ?? 0, incoming.submitCount ?? 0)
    : Math.max(existing.submitCount ?? 0, incoming.submitCount ?? 0)
  const runsPassedCount = Math.max(existing.runsPassedCount ?? 0, incoming.runsPassedCount ?? 0)
  const runsFailedCount = Math.max(existing.runsFailedCount ?? 0, incoming.runsFailedCount ?? 0)

  const outcomeAuthority = pickStrongerAuthority(
    pickStrongerAuthority(existing.outcomeAuthority, existing.executionAuthority),
    pickStrongerAuthority(incoming.outcomeAuthority, incoming.executionAuthority),
  )

  const declaredExternalHelp =
    existing.declaredExternalHelp && existing.declaredExternalHelp.declared !== null
      ? existing.declaredExternalHelp
      : incoming.declaredExternalHelp ?? existing.declaredExternalHelp

  const solved = Boolean(existing.solved || incoming.solved || firstPass)
  const isFinal = Boolean(existing.isFinal || incoming.isFinal)
  const outcomeLockedAt =
    existing.outcomeLockedAt ??
    (existingLocked || firstPass || isFinal
      ? incoming.outcomeLockedAt ?? mergedEndedAt ?? new Date().toISOString()
      : undefined)

  const qualifyingVerdict =
    existing.qualifyingVerdict ?? incoming.qualifyingVerdict ?? firstPass?.submissionId
      ? existing.qualifyingVerdict ?? incoming.qualifyingVerdict ?? 'accepted'
      : undefined

  const clientRevision =
    typeof existing.clientRevision === 'number' || typeof incoming.clientRevision === 'number'
      ? Math.max(existing.clientRevision ?? 0, incoming.clientRevision ?? 0)
      : undefined

  const outcomePreserved = isLateRevision || existingLocked

  // Recompute revision cleanly only when new state changes
  const bb02Revision = isLateRevision
    ? existing.bb02Revision ?? 1
    : Math.max(existing.bb02Revision ?? 1, incoming.bb02Revision ?? 1)

  const base = isLateRevision ? ({ ...incoming, ...existing } as T) : ({ ...existing, ...incoming } as T)

  return {
    merged: {
      ...base,
      clientRevision,
      variantId: existing.variantId ?? incoming.variantId ?? 'primary',
      transferFamily: existing.transferFamily ?? incoming.transferFamily,
      skillIds: dedupeStrings(existing.skillIds, incoming.skillIds, 32),
      exerciseKind: existing.exerciseKind ?? incoming.exerciseKind ?? 'problem',
      attemptNumber: existing.attemptNumber ?? incoming.attemptNumber,
      eventKey: existing.eventKey ?? incoming.eventKey,
      endedAt: mergedEndedAt,
      activeDurationMs,
      totalDurationMs,
      timeToFirstRunMs,
      timeToFirstPassMs,
      runCount,
      submitCount,
      runsPassedCount,
      runsFailedCount,
      solved,
      solvedIndependently: Boolean(existing.solvedIndependently || incoming.solvedIndependently),
      isFinal,
      outcomeAuthority,
      executionAuthority: outcomeAuthority,
      ...(declaredExternalHelp ? { declaredExternalHelp } : {}),
      declaredNoOutsideHelp:
        typeof existing.declaredNoOutsideHelp === 'boolean'
          ? existing.declaredNoOutsideHelp
          : typeof incoming.declaredNoOutsideHelp === 'boolean'
            ? incoming.declaredNoOutsideHelp
            : null,
      ...(qualifyingVerdict ? { qualifyingVerdict } : {}),
      ...(outcomeLockedAt ? { outcomeLockedAt } : {}),
      ...(existing.initialMode ?? incoming.initialMode
        ? { initialMode: existing.initialMode ?? incoming.initialMode }
        : {}),
      ...(existing.preservedAttemptSessionId ?? incoming.preservedAttemptSessionId
        ? {
            preservedAttemptSessionId:
              existing.preservedAttemptSessionId ?? incoming.preservedAttemptSessionId,
          }
        : {}),
      ...(existing.modeContractAcknowledgedAt ?? incoming.modeContractAcknowledgedAt
        ? {
            modeContractAcknowledgedAt:
              existing.modeContractAcknowledgedAt ?? incoming.modeContractAcknowledgedAt,
          }
        : {}),
      autocompleteEnabled:
        typeof incoming.autocompleteEnabled === 'boolean'
          ? incoming.autocompleteEnabled
          : typeof existing.autocompleteEnabled === 'boolean'
            ? existing.autocompleteEnabled
            : null,
      modeTransitions,
      ...(firstSubmittedAttempt ? { firstSubmittedAttempt } : {}),
      ...(firstRun ? { firstRun } : {}),
      ...(firstPass ? { firstPass } : {}),
      helpTimeline,
      lifecycleEvents,
      processedEventKeys,
      ...(firstHintLevel !== null ? { firstHintLevel } : {}),
      ...(firstHintAt !== null ? { firstHintAt } : {}),
      ...(revealedHintLevels.length > 0 ? { revealedHintLevels } : {}),
      ...(gaveUpAt !== null ? { gaveUpAt } : {}),
      ...(solutionUnlockReason !== null ? { solutionUnlockReason } : {}),
      ...(independentAttemptSealedAt !== null ? { independentAttemptSealedAt } : {}),
      ...(outcomePreserved && existing.independenceAssessment
        ? { independenceAssessment: existing.independenceAssessment }
        : {}),
      bb02Revision,
    },
    isLateRevision,
    outcomePreserved,
  }
}

export interface AttemptRecordForProgression {
  submissionId: string
  problemId: string
  variantId?: string | null
  submittedAt: string
  verdict: string
  usedHint?: boolean | null
  viewedSolution?: boolean | null
  usedMentor?: boolean | null
  declaredExternalHelp?: DeclaredExternalHelp | null
  helpTimeline?: readonly HelpTimelineEvent[] | null
  outcomeAuthority?: ExecutionAuthority | string | null
}

export interface AttemptClassificationFlags {
  isFirstAttempt: boolean
  isFirstPass: boolean
  isAssistedCompletion: boolean
  isIndependentRetry: boolean
}

export const isAttemptAssisted = (attempt: AttemptRecordForProgression): boolean => {
  if (attempt.usedHint || attempt.viewedSolution || attempt.usedMentor) return true
  if (attempt.declaredExternalHelp?.declared === true) return true
  if (attempt.helpTimeline && attempt.helpTimeline.some((e) => e.beforeFirstPass && e.helpLevel !== 'none')) {
    return true
  }
  return false
}

export const classifyNewSubmission = (
  priorAttempts: readonly AttemptRecordForProgression[],
  incoming: AttemptRecordForProgression,
): AttemptClassificationFlags => {
  const variant = incoming.variantId ?? 'primary'
  const sameVariant = priorAttempts.filter((a) => (a.variantId ?? 'primary') === variant)
  const isFirstAttempt = sameVariant.length === 0
  const isAccepted = incoming.verdict.toLowerCase() === 'accepted'
  const priorAccepted = sameVariant.filter((a) => a.verdict.toLowerCase() === 'accepted')
  const isFirstPass = isAccepted && priorAccepted.length === 0
  const assisted = isAttemptAssisted(incoming)
  const isAssistedCompletion = isAccepted && assisted
  const hadPriorFailureOrAssistedPass =
    sameVariant.some((a) => a.verdict.toLowerCase() !== 'accepted') ||
    priorAccepted.some((a) => isAttemptAssisted(a))
  const isIndependentRetry = isAccepted && !assisted && hadPriorFailureOrAssistedPass

  return {
    isFirstAttempt,
    isFirstPass,
    isAssistedCompletion,
    isIndependentRetry,
  }
}

export interface VariantAttemptComparison {
  problemId: string
  variantId: string
  totalAttempts: number
  firstFailure: {
    submissionId: string
    submittedAt: string
    verdict: string
    outcomeAuthority: string
  } | null
  assistedCompletion: {
    submissionId: string
    submittedAt: string
    outcomeAuthority: string
    helpLevel: Bb02HelpLevel
  } | null
  laterIndependentRetry: {
    submissionId: string
    submittedAt: string
    outcomeAuthority: string
  } | null
  firstTryIndependent: {
    submissionId: string
    submittedAt: string
    outcomeAuthority: string
  } | null
}

/**
 * Separately identifies and compares first failure, assisted completion,
 * later independent retry, and first-try independent pass per (problemId, variantId).
 */
export const classifyAttemptProgression = (
  attempts: readonly AttemptRecordForProgression[],
): VariantAttemptComparison[] => {
  const grouped = new Map<string, AttemptRecordForProgression[]>()
  for (const attempt of attempts) {
    const variantId = attempt.variantId ?? 'primary'
    const key = `${attempt.problemId}::${variantId}`
    const list = grouped.get(key)
    if (list) list.push(attempt)
    else grouped.set(key, [attempt])
  }

  const results: VariantAttemptComparison[] = []
  for (const [, list] of grouped) {
    const sorted = [...list].sort(
      (a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt),
    )
    const first = sorted[0]!
    const problemId = first.problemId
    const variantId = first.variantId ?? 'primary'

    const firstFailureDoc = sorted.find((a) => a.verdict.toLowerCase() !== 'accepted') ?? null
    const assistedPassDoc =
      sorted.find((a) => a.verdict.toLowerCase() === 'accepted' && isAttemptAssisted(a)) ?? null

    let firstTryIndependentDoc: AttemptRecordForProgression | null = null
    let laterIndependentRetryDoc: AttemptRecordForProgression | null = null

    if (
      first.verdict.toLowerCase() === 'accepted' &&
      !isAttemptAssisted(first)
    ) {
      firstTryIndependentDoc = first
    }

    const pivotTime = assistedPassDoc
      ? Date.parse(assistedPassDoc.submittedAt)
      : firstFailureDoc
        ? Date.parse(firstFailureDoc.submittedAt)
        : null

    if (pivotTime !== null) {
      laterIndependentRetryDoc =
        sorted.find(
          (a) =>
            a.verdict.toLowerCase() === 'accepted' &&
            !isAttemptAssisted(a) &&
            Date.parse(a.submittedAt) >= pivotTime &&
            a.submissionId !== assistedPassDoc?.submissionId,
        ) ?? null
    }

    const helpLevel: Bb02HelpLevel = assistedPassDoc
      ? assistedPassDoc.viewedSolution
        ? 'solution'
        : assistedPassDoc.usedMentor
          ? 'ai'
          : assistedPassDoc.usedHint
            ? 'hint'
            : deriveHelpLevelFromTimeline(assistedPassDoc.helpTimeline ?? [], {
                beforeFirstPassOnly: true,
                declaredExternalHelp: assistedPassDoc.declaredExternalHelp,
              })
      : 'none'

    results.push({
      problemId,
      variantId,
      totalAttempts: sorted.length,
      firstFailure: firstFailureDoc
        ? {
            submissionId: firstFailureDoc.submissionId,
            submittedAt: firstFailureDoc.submittedAt,
            verdict: firstFailureDoc.verdict,
            outcomeAuthority: firstFailureDoc.outcomeAuthority ?? 'unknown',
          }
        : null,
      assistedCompletion: assistedPassDoc
        ? {
            submissionId: assistedPassDoc.submissionId,
            submittedAt: assistedPassDoc.submittedAt,
            outcomeAuthority: assistedPassDoc.outcomeAuthority ?? 'unknown',
            helpLevel,
          }
        : null,
      laterIndependentRetry: laterIndependentRetryDoc
        ? {
            submissionId: laterIndependentRetryDoc.submissionId,
            submittedAt: laterIndependentRetryDoc.submittedAt,
            outcomeAuthority: laterIndependentRetryDoc.outcomeAuthority ?? 'unknown',
          }
        : null,
      firstTryIndependent: firstTryIndependentDoc
        ? {
            submissionId: firstTryIndependentDoc.submissionId,
            submittedAt: firstTryIndependentDoc.submittedAt,
            outcomeAuthority: firstTryIndependentDoc.outcomeAuthority ?? 'unknown',
          }
        : null,
    })
  }

  return results
}

export interface BranchbookSafeAttemptAggregates {
  totalSessions: number
  totalSubmissions: number
  firstFailuresCount: number
  assistedCompletionsCount: number
  independentRetriesCount: number
  firstTryIndependentCount: number
  runsTotal: number
  submitsTotal: number
  helpEventsCount: number
  externalHelpDeclaredCount: number
  authorityCounts: Record<Bb02Authority, number>
  helpLevelCounts: Record<Bb02HelpLevel, number>
}

/**
 * Produces strictly aggregate counts safe to expose to Branchbook (BB02).
 * Never includes source code, SQL queries, file contents, error messages,
 * or free-text details.
 */
export const buildBranchbookSafeAttemptAggregates = (
  sessions: readonly MergeableCodingSession[],
  submissions: readonly AttemptRecordForProgression[],
): BranchbookSafeAttemptAggregates => {
  const authorityCounts: Record<Bb02Authority, number> = {
    runner: 0,
    local: 0,
    self: 0,
    unknown: 0,
  }
  const helpLevelCounts: Record<Bb02HelpLevel, number> = {
    none: 0,
    docs: 0,
    hint: 0,
    solution: 0,
    ai: 0,
    unknown: 0,
  }

  let runsTotal = 0
  let submitsTotal = 0
  let helpEventsCount = 0
  let externalHelpDeclaredCount = 0

  for (const s of sessions) {
    runsTotal += s.runCount ?? 0
    submitsTotal += s.submitCount ?? 0
    const timeline = s.helpTimeline ?? []
    helpEventsCount += timeline.length
    if (s.declaredExternalHelp?.declared === true) {
      externalHelpDeclaredCount += 1
    }
    const auth = mapExecutionAuthorityToBb02(s.outcomeAuthority ?? s.executionAuthority)
    authorityCounts[auth] += 1
    const help = deriveHelpLevelFromTimeline(timeline, {
      beforeFirstPassOnly: true,
      declaredExternalHelp: s.declaredExternalHelp,
    })
    helpLevelCounts[help] += 1
  }

  const comparisons = classifyAttemptProgression(submissions)
  let firstFailuresCount = 0
  let assistedCompletionsCount = 0
  let independentRetriesCount = 0
  let firstTryIndependentCount = 0

  for (const c of comparisons) {
    if (c.firstFailure) firstFailuresCount += 1
    if (c.assistedCompletion) assistedCompletionsCount += 1
    if (c.laterIndependentRetry) independentRetriesCount += 1
    if (c.firstTryIndependent) firstTryIndependentCount += 1
  }

  return {
    totalSessions: sessions.length,
    totalSubmissions: submissions.length,
    firstFailuresCount,
    assistedCompletionsCount,
    independentRetriesCount,
    firstTryIndependentCount,
    runsTotal,
    submitsTotal,
    helpEventsCount,
    externalHelpDeclaredCount,
    authorityCounts,
    helpLevelCounts,
  }
}
