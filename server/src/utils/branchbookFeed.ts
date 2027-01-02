import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { BadRequestError } from '../middleware/AppError'
import {
  BB02_AUTHORITIES,
  BB02_CONTRACT_VERSION,
  BB02_DEFAULT_TIMEZONE,
  BB02_DIFFICULTIES,
  BB02_EVENT_KINDS,
  BB02_HELP_LEVELS,
  BB02_ID_REGEX,
  BB02_OUTCOMES,
  BB02_SOURCES,
  mapDifficultyToBb02,
  toCalendarDay,
  type Bb02Authority,
  type Bb02EventKind,
  type Bb02HelpLevel,
  type Bb02Outcome,
} from './bb02Contract'
import {
  deriveHelpLevelFromTimeline,
  mapExecutionAuthorityToBb02,
  type DeclaredExternalHelp,
  type HelpTimelineEvent,
} from './attemptHistory'
import { isLegacyIndependenceSession } from './independenceRule'

export const BRANCHBOOK_FEED_TTL_SECONDS = 3600
export const BRANCHBOOK_DEFAULT_PAGE_LIMIT = 100
export const BRANCHBOOK_MAX_PAGE_LIMIT = 1000
export const BRANCHBOOK_CURSOR_REGEX = /^c1\.(\d+)\.(\d+)\.(\d+)\.([a-f0-9]{12})$/

// Mirrors Branchbook `apps/api/src/learning.ts` strictly using Zod v4.
export const bb02IdSchema = z.string().regex(BB02_ID_REGEX)
export const bb02UtcSchema = z.iso.datetime({ offset: false })
export const bb02CountSchema = z.int().nonnegative()

const bb02ScopeShape = {
  version: z.literal(BB02_CONTRACT_VERSION),
  source: z.enum(BB02_SOURCES),
  ownerId: bb02IdSchema,
}

export const bb02LearningEventSchema = z
  .strictObject({
    ...bb02ScopeShape,
    eventId: bb02IdSchema,
    revision: z.int().positive(),
    taskId: bb02IdSchema,
    variantId: bb02IdSchema,
    skillIds: z.array(bb02IdSchema).min(1).max(32),
    kind: z.enum(BB02_EVENT_KINDS),
    difficulty: z.enum(BB02_DIFFICULTIES),
    startedAt: bb02UtcSchema,
    endedAt: bb02UtcSchema,
    activeMs: bb02CountSchema,
    attempt: z.int().positive(),
    help: z.enum(BB02_HELP_LEVELS),
    authority: z.enum(BB02_AUTHORITIES),
    outcome: z.enum(BB02_OUTCOMES),
  })
  .refine(
    (e) =>
      new Set(e.skillIds).size === e.skillIds.length &&
      Date.parse(e.endedAt) - Date.parse(e.startedAt) >= e.activeMs,
    'Duplicate skill or invalid elapsed time',
  )

export type Bb02LearningEvent = z.infer<typeof bb02LearningEventSchema>

export const bb02TotalsSchema = z.strictObject({
  activityCount: bb02CountSchema,
  evidenceCount: bb02CountSchema,
  retentionCount: bb02CountSchema,
})

export type Bb02Totals = z.infer<typeof bb02TotalsSchema>

export const bb02LearningFeedSchema = z
  .discriminatedUnion('capability', [
    z.strictObject({
      ...bb02ScopeShape,
      capability: z.literal('summary'),
      asOf: bb02UtcSchema,
      validUntil: bb02UtcSchema,
      totals: bb02TotalsSchema,
    }),
    z.strictObject({
      ...bb02ScopeShape,
      capability: z.literal('events'),
      asOf: bb02UtcSchema,
      validUntil: bb02UtcSchema,
      events: z.array(bb02LearningEventSchema).max(BRANCHBOOK_MAX_PAGE_LIMIT),
      nextCursor: bb02IdSchema.nullable(),
    }),
  ])
  .refine(
    (f) =>
      Date.parse(f.validUntil) >= Date.parse(f.asOf) &&
      (f.capability === 'summary' ||
        f.events.every((e) => e.ownerId === f.ownerId && e.source === f.source)),
    'Invalid freshness or scope',
  )

export type Bb02LearningFeed = z.infer<typeof bb02LearningFeedSchema>
export type Bb02SummaryFeed = Extract<Bb02LearningFeed, { capability: 'summary' }>
export type Bb02EventsFeed = Extract<Bb02LearningFeed, { capability: 'events' }>

const hashHex = (value: string, length: number): string =>
  createHash('sha256').update(value).digest('hex').slice(0, length)

const PROCESS_CURSOR_FALLBACK_KEY = randomBytes(32).toString('hex')

const getCursorSecret = (): string =>
  process.env.BRANCHBOOK_CURSOR_SECRET ||
  process.env.ADMIN_TOKEN ||
  PROCESS_CURSOR_FALLBACK_KEY

const signCursorPayload = (
  ownerId: string,
  asOfEpochSec: number,
  validUntilEpochSec: number,
  offset: number,
): string =>
  createHmac('sha256', getCursorSecret())
    .update(`bb02:v1:${ownerId}:${asOfEpochSec}:${validUntilEpochSec}:${offset}`)
    .digest('hex')
    .slice(0, 12)

export interface DecodedBranchbookCursor {
  asOfMs: number
  validUntilMs: number
  offset: number
}

export const encodeBranchbookCursor = (params: {
  ownerId: string
  asOfMs: number
  validUntilMs: number
  offset: number
}): string => {
  const asOfEpochSec = Math.floor(params.asOfMs / 1000)
  const validUntilEpochSec = Math.floor(params.validUntilMs / 1000)
  const offset = Math.max(0, Math.trunc(params.offset))
  const sig = signCursorPayload(params.ownerId, asOfEpochSec, validUntilEpochSec, offset)
  const cursor = `c1.${asOfEpochSec}.${validUntilEpochSec}.${offset}.${sig}`
  if (!BB02_ID_REGEX.test(cursor)) {
    throw new Error('Generated cursor failed BB02 ID validation')
  }
  return cursor
}

export const decodeBranchbookCursor = (params: {
  cursor: string
  ownerId: string
  nowMs: number
}): DecodedBranchbookCursor => {
  const { cursor, ownerId, nowMs } = params
  if (!BB02_ID_REGEX.test(cursor)) {
    throw new BadRequestError('Invalid cursor')
  }
  const match = BRANCHBOOK_CURSOR_REGEX.exec(cursor)
  if (!match) {
    throw new BadRequestError('Invalid cursor')
  }
  const asOfRaw = match[1]
  const validUntilRaw = match[2]
  const offsetRaw = match[3]
  const providedSig = match[4]
  if (!asOfRaw || !validUntilRaw || !offsetRaw || !providedSig) {
    throw new BadRequestError('Invalid cursor')
  }
  const asOfEpochSec = Number(asOfRaw)
  const validUntilEpochSec = Number(validUntilRaw)
  const offset = Number(offsetRaw)
  if (
    !Number.isSafeInteger(asOfEpochSec) ||
    !Number.isSafeInteger(validUntilEpochSec) ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    validUntilEpochSec < asOfEpochSec
  ) {
    throw new BadRequestError('Invalid cursor')
  }

  const expectedSig = signCursorPayload(ownerId, asOfEpochSec, validUntilEpochSec, offset)
  const a = Buffer.from(providedSig, 'hex')
  const b = Buffer.from(expectedSig, 'hex')
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new BadRequestError('Invalid cursor')
  }

  const validUntilMs = validUntilEpochSec * 1000
  if (validUntilMs < nowMs) {
    throw new BadRequestError('Cursor expired')
  }

  return {
    asOfMs: asOfEpochSec * 1000,
    validUntilMs,
    offset,
  }
}

const SAFE_RAW_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/

export const normalizeBb02Id = (
  raw: string | null | undefined,
  fallbackPrefix: string,
): string => {
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (BB02_ID_REGEX.test(trimmed)) {
      return trimmed
    }
    if (SAFE_RAW_ID_REGEX.test(trimmed) && !trimmed.includes('@')) {
      const slug = trimmed
        .toLowerCase()
        .replace(/_+/g, '-')
        .replace(/^[.-]+/, '')
        .replace(/[.-]{2,}/g, '-')
        .slice(0, 80)
      if (BB02_ID_REGEX.test(slug)) {
        return slug
      }
    }
  }
  const safePrefix = fallbackPrefix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'id'
  const source = typeof raw === 'string' && raw.length > 0 ? raw : 'unknown'
  return `${safePrefix}-${hashHex(source, 12)}`
}

export const makeOpaqueEventId = (prefix: 'ses' | 'sub' | 'rev', internalId: string): string =>
  `${prefix}-${hashHex(`${prefix}:${internalId}`, 16)}`

const toValidEpochMs = (value: string | number | Date | null | undefined, fallbackMs: number): number => {
  if (value instanceof Date) {
    const ms = value.getTime()
    return Number.isFinite(ms) ? ms : fallbackMs
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallbackMs
  }
  if (typeof value === 'string') {
    const ms = Date.parse(value)
    return Number.isFinite(ms) ? ms : fallbackMs
  }
  return fallbackMs
}

export const toUtcZ = (value: string | number | Date | null | undefined, fallbackMs: number): string =>
  new Date(toValidEpochMs(value, fallbackMs)).toISOString()

export const normalizeTimestampRange = (
  startedAtRaw: string | number | Date | null | undefined,
  endedAtRaw: string | number | Date | null | undefined,
  activeMsRaw: number | null | undefined,
  fallbackMs: number,
): { startedAt: string; endedAt: string; activeMs: number } => {
  const startMs = toValidEpochMs(startedAtRaw, fallbackMs)
  const rawEndMs = toValidEpochMs(endedAtRaw, startMs)
  const activeMs =
    typeof activeMsRaw === 'number' && Number.isFinite(activeMsRaw) && activeMsRaw > 0
      ? Math.trunc(activeMsRaw)
      : 0
  const endMs = Math.max(rawEndMs, startMs + activeMs)
  return {
    startedAt: new Date(startMs).toISOString(),
    endedAt: new Date(endMs).toISOString(),
    activeMs,
  }
}

export interface SafeSessionInput {
  sessionId: string
  problemId: string
  category?: string | null
  difficulty?: string | null
  patternTag?: string | null
  mode?: string | null
  variantId?: string | null
  skillIds?: readonly string[] | null
  startedAt: string
  endedAt: string
  activeDurationMs?: number | null
  totalDurationMs?: number | null
  runCount?: number | null
  submitCount?: number | null
  runsPassedCount?: number | null
  runsFailedCount?: number | null
  verdicts?: readonly string[] | null
  solved?: boolean | null
  qualifyingVerdict?: string | null
  executionAuthority?: string | null
  outcomeAuthority?: string | null
  declaredNoOutsideHelp?: boolean | null
  declaredExternalHelp?: DeclaredExternalHelp | null
  viewedSolutionBeforeSolve?: boolean | null
  openedSkeletonHintBeforeSolve?: boolean | null
  openedMentorBeforeSolve?: boolean | null
  viewedThinkingBeforeSolve?: boolean | null
  viewedSimulationBeforeSolve?: boolean | null
  openedNotesBeforeSolve?: boolean | null
  helpTimeline?: readonly HelpTimelineEvent[] | null
  firstPass?: {
    submissionId?: string | null
    outcomeAuthority?: string | null
    wasAssisted?: boolean | null
    helpLevelAtPass?: string | null
    independenceStatusAtPass?: string | null
  } | null
  independenceAssessment?: {
    ruleVersion?: string | null
    status?: string | null
    executionAuthority?: string | null
    declaredNoOutsideHelp?: boolean | null
    disallowedAidBeforePass?: boolean | null
  } | null
  bb02Revision?: number | null
  attemptNumber?: number | null
}

export interface SafeSubmissionInput {
  submissionId: string
  sessionId?: string | null
  problemId: string
  variantId?: string | null
  verdict: string
  submittedAt: string
  solveDurationMs?: number | null
  isRecall?: boolean | null
  usedHint?: boolean | null
  viewedSolution?: boolean | null
  usedMentor?: boolean | null
  outcomeAuthority?: string | null
  declaredExternalHelp?: DeclaredExternalHelp | null
  helpTimeline?: readonly HelpTimelineEvent[] | null
  attemptNumber?: number | null
}

export interface SafeProgressInput {
  problemId: string
  category?: string | null
  difficulty?: string | null
  solvedAt?: string | null
  lastReviewedAt?: string | null
  lastRecalledAt?: string | null
  recallCount?: number | null
  recallSkipped?: number | null
  attempts?: number | null
}

export interface SafeProblemMeta {
  category?: string | null
  difficulty?: string | null
  patternTag?: string | null
}

const deriveSkillIds = (
  explicitSkills: readonly string[] | null | undefined,
  category: string | null | undefined,
  patternTag: string | null | undefined,
  taskId: string,
): string[] => {
  const unique = new Set<string>()
  for (const skill of explicitSkills ?? []) {
    if (typeof skill === 'string' && skill.trim().length > 0 && BB02_ID_REGEX.test(skill.trim().toLowerCase())) {
      unique.add(skill.trim().toLowerCase())
    }
    if (unique.size >= 32) break
  }
  if (unique.size > 0) return Array.from(unique)

  if (patternTag && patternTag.trim().length > 0) {
    unique.add(normalizeBb02Id(`js.${patternTag}`, 'skill'))
  }
  if (category && category.trim().length > 0 && unique.size < 32) {
    unique.add(normalizeBb02Id(`js.${category}`, 'skill'))
  }
  if (unique.size === 0) {
    unique.add(normalizeBb02Id(`task.${taskId}`, 'skill'))
  }
  return Array.from(unique)
}

const mapSessionOutcome = (session: SafeSessionInput): Bb02Outcome => {
  const qualifying =
    typeof session.qualifyingVerdict === 'string' &&
    session.qualifyingVerdict.trim().toLowerCase() === 'accepted'
  const hasAcceptedVerdict = (session.verdicts ?? []).some(
    (v) => typeof v === 'string' && v.trim().toLowerCase() === 'accepted',
  )
  if (session.solved && (qualifying || hasAcceptedVerdict || session.firstPass)) {
    return 'passed'
  }
  const hasNonAcceptedVerdict = (session.verdicts ?? []).some(
    (v) => typeof v === 'string' && v.trim().length > 0 && v.trim().toLowerCase() !== 'accepted',
  )
  if (
    (session.submitCount ?? 0) > 0 ||
    (session.runsFailedCount ?? 0) > 0 ||
    hasNonAcceptedVerdict
  ) {
    return 'failed'
  }
  return 'skipped'
}

const mapSessionKind = (session: SafeSessionInput, outcome: Bb02Outcome): Bb02EventKind => {
  if (session.mode === 'recall') return 'retention'
  if (outcome === 'skipped') return 'activity'
  return 'evidence'
}

const mapSessionHelp = (session: SafeSessionInput): Bb02HelpLevel => {
  if (isLegacyIndependenceSession(session)) {
    return 'unknown'
  }
  const timelineLevel = deriveHelpLevelFromTimeline(session.helpTimeline ?? [], {
    beforeFirstPassOnly: true,
    declaredExternalHelp: session.declaredExternalHelp,
  })
  if (timelineLevel !== 'none') {
    return timelineLevel
  }
  if (session.viewedSolutionBeforeSolve) return 'solution'
  if (session.openedMentorBeforeSolve) return 'ai'
  if (
    session.openedSkeletonHintBeforeSolve ||
    session.viewedThinkingBeforeSolve ||
    session.viewedSimulationBeforeSolve ||
    session.openedNotesBeforeSolve
  ) {
    return 'hint'
  }
  if (session.declaredExternalHelp?.declared === true) return 'solution'
  if (
    session.declaredNoOutsideHelp === null ||
    session.declaredNoOutsideHelp === undefined
  ) {
    return 'unknown'
  }
  if (session.declaredNoOutsideHelp === false) {
    return 'solution'
  }
  return 'none'
}

const mapSessionAuthority = (session: SafeSessionInput): Bb02Authority => {
  if (isLegacyIndependenceSession(session)) {
    return 'unknown'
  }
  const raw =
    session.outcomeAuthority ??
    session.independenceAssessment?.executionAuthority ??
    session.executionAuthority
  return mapExecutionAuthorityToBb02(raw)
}

const mapSubmissionHelp = (sub: SafeSubmissionInput): Bb02HelpLevel => {
  if (sub.viewedSolution || sub.declaredExternalHelp?.declared === true) return 'solution'
  if (sub.usedMentor) return 'ai'
  if (sub.usedHint) return 'hint'
  const timeline = sub.helpTimeline ?? []
  if (timeline.length > 0) {
    return deriveHelpLevelFromTimeline(timeline, {
      beforeFirstPassOnly: true,
      declaredExternalHelp: sub.declaredExternalHelp,
    })
  }
  return 'unknown'
}

const mapSubmissionAuthority = (sub: SafeSubmissionInput): Bb02Authority =>
  mapExecutionAuthorityToBb02(sub.outcomeAuthority)

interface DraftEvent {
  eventId: string
  revision: number
  taskId: string
  variantId: string
  skillIds: string[]
  kind: Bb02EventKind
  difficulty: ReturnType<typeof mapDifficultyToBb02>
  startedAt: string
  endedAt: string
  activeMs: number
  help: Bb02HelpLevel
  authority: Bb02Authority
  outcome: Bb02Outcome
}

export const buildLearningEventsFromSources = (params: {
  ownerId: string
  sessions: readonly SafeSessionInput[]
  submissions: readonly SafeSubmissionInput[]
  progressEntries: readonly SafeProgressInput[]
  problemMetaById?: ReadonlyMap<string, SafeProblemMeta>
  fallbackMs?: number
}): Bb02LearningEvent[] => {
  const {
    ownerId,
    sessions,
    submissions,
    progressEntries,
    problemMetaById,
    fallbackMs = Date.now(),
  } = params

  const drafts: DraftEvent[] = []
  const representedSessionIds = new Set<string>()
  const representedSubmissionIds = new Set<string>()
  const retentionTaskDays = new Set<string>()

  for (const session of sessions) {
    representedSessionIds.add(session.sessionId)
    if (session.firstPass?.submissionId) {
      representedSubmissionIds.add(session.firstPass.submissionId)
    }

    const meta = problemMetaById?.get(session.problemId)
    const taskId = normalizeBb02Id(session.problemId, 'task')
    const variantId = normalizeBb02Id(session.variantId ?? 'primary', 'var')
    const outcome = mapSessionOutcome(session)
    const kind = mapSessionKind(session, outcome)
    const { startedAt, endedAt, activeMs } = normalizeTimestampRange(
      session.startedAt,
      session.endedAt,
      session.activeDurationMs ?? 0,
      fallbackMs,
    )
    const revision =
      typeof session.bb02Revision === 'number' &&
      Number.isInteger(session.bb02Revision) &&
      session.bb02Revision >= 1
        ? session.bb02Revision
        : 1

    if (kind === 'retention') {
      retentionTaskDays.add(`${taskId}:${toCalendarDay(startedAt, BB02_DEFAULT_TIMEZONE)}`)
    }

    drafts.push({
      eventId: makeOpaqueEventId('ses', session.sessionId),
      revision,
      taskId,
      variantId,
      skillIds: deriveSkillIds(
        session.skillIds,
        session.category ?? meta?.category,
        session.patternTag ?? meta?.patternTag,
        taskId,
      ),
      kind,
      difficulty: mapDifficultyToBb02(session.difficulty ?? meta?.difficulty),
      startedAt,
      endedAt,
      activeMs,
      help: mapSessionHelp(session),
      authority: mapSessionAuthority(session),
      outcome,
    })
  }

  for (const sub of submissions) {
    if (sub.sessionId && representedSessionIds.has(sub.sessionId)) continue
    if (representedSubmissionIds.has(sub.submissionId)) continue

    const meta = problemMetaById?.get(sub.problemId)
    const taskId = normalizeBb02Id(sub.problemId, 'task')
    const variantId = normalizeBb02Id(sub.variantId ?? 'primary', 'var')
    const activeMs =
      typeof sub.solveDurationMs === 'number' &&
      Number.isFinite(sub.solveDurationMs) &&
      sub.solveDurationMs > 0
        ? Math.trunc(sub.solveDurationMs)
        : 0
    const endMs = toValidEpochMs(sub.submittedAt, fallbackMs)
    const startMs = endMs - activeMs
    const { startedAt, endedAt } = normalizeTimestampRange(startMs, endMs, activeMs, fallbackMs)
    const outcome: Bb02Outcome =
      sub.verdict.trim().toLowerCase() === 'accepted' ? 'passed' : 'failed'
    const kind: Bb02EventKind = sub.isRecall ? 'retention' : 'evidence'

    if (kind === 'retention') {
      retentionTaskDays.add(`${taskId}:${toCalendarDay(startedAt, BB02_DEFAULT_TIMEZONE)}`)
    }

    drafts.push({
      eventId: makeOpaqueEventId('sub', sub.submissionId),
      revision: 1,
      taskId,
      variantId,
      skillIds: deriveSkillIds(undefined, meta?.category, meta?.patternTag, taskId),
      kind,
      difficulty: mapDifficultyToBb02(meta?.difficulty),
      startedAt,
      endedAt,
      activeMs,
      help: mapSubmissionHelp(sub),
      authority: mapSubmissionAuthority(sub),
      outcome,
    })
  }

  for (const entry of progressEntries) {
    const rawTs = entry.lastRecalledAt || entry.lastReviewedAt
    if (!rawTs) continue
    const recallCount = entry.recallCount ?? 0
    const recallSkipped = entry.recallSkipped ?? 0
    if (recallCount <= 0 && recallSkipped <= 0) continue

    const taskId = normalizeBb02Id(entry.problemId, 'task')
    const { startedAt, endedAt, activeMs } = normalizeTimestampRange(rawTs, rawTs, 0, fallbackMs)
    const dayKey = `${taskId}:${toCalendarDay(startedAt, BB02_DEFAULT_TIMEZONE)}`
    if (retentionTaskDays.has(dayKey)) continue
    retentionTaskDays.add(dayKey)

    const meta = problemMetaById?.get(entry.problemId)
    const hasRecall = recallCount > 0
    const kind: Bb02EventKind = hasRecall ? 'retention' : 'activity'
    const outcome: Bb02Outcome = hasRecall ? 'passed' : 'skipped'

    drafts.push({
      eventId: makeOpaqueEventId('rev', `${entry.problemId}:${startedAt}`),
      revision: 1,
      taskId,
      variantId: 'primary',
      skillIds: deriveSkillIds(
        undefined,
        entry.category ?? meta?.category,
        meta?.patternTag,
        taskId,
      ),
      kind,
      difficulty: mapDifficultyToBb02(entry.difficulty ?? meta?.difficulty),
      startedAt,
      endedAt,
      activeMs,
      help: 'unknown',
      authority: 'self',
      outcome,
    })
  }

  // Deterministic ordering by start time then opaque eventId.
  drafts.sort(
    (a, b) =>
      Date.parse(a.startedAt) - Date.parse(b.startedAt) ||
      a.eventId.localeCompare(b.eventId),
  )

  // Assign deterministic 1-based attempt number per (taskId, variantId).
  const attemptCounters = new Map<string, number>()
  const events: Bb02LearningEvent[] = []
  const seenEventIds = new Set<string>()

  for (const draft of drafts) {
    if (seenEventIds.has(draft.eventId)) continue
    seenEventIds.add(draft.eventId)
    const key = `${draft.taskId}::${draft.variantId}`
    const attempt = (attemptCounters.get(key) ?? 0) + 1
    attemptCounters.set(key, attempt)

    events.push(
      bb02LearningEventSchema.parse({
        version: BB02_CONTRACT_VERSION,
        source: 'yeetcode',
        ownerId,
        eventId: draft.eventId,
        revision: draft.revision,
        taskId: draft.taskId,
        variantId: draft.variantId,
        skillIds: draft.skillIds,
        kind: draft.kind,
        difficulty: draft.difficulty,
        startedAt: draft.startedAt,
        endedAt: draft.endedAt,
        activeMs: draft.activeMs,
        attempt,
        help: draft.help,
        authority: draft.authority,
        outcome: draft.outcome,
      }),
    )
  }

  return events
}

// Reconciles identically with Branchbook's `apps/api/src/sync.ts`.
export const computeBb02Totals = (events: readonly Bb02LearningEvent[]): Bb02Totals => {
  let activityCount = 0
  let evidenceCount = 0
  let retentionCount = 0
  for (const e of events) {
    if (e.kind === 'activity') activityCount += 1
    else if (e.kind === 'evidence' && e.outcome !== 'skipped') evidenceCount += 1
    else if (e.kind === 'retention' && e.outcome !== 'skipped') retentionCount += 1
  }
  return { activityCount, evidenceCount, retentionCount }
}

export interface DailyIstBucket {
  total: number
  activityCount: number
  evidenceCount: number
  retentionCount: number
  passedCount: number
  failedCount: number
  skippedCount: number
  activeMs: number
}

export const buildDailyActivityIst = (
  events: readonly Bb02LearningEvent[],
): Record<string, DailyIstBucket> => {
  const map = new Map<string, DailyIstBucket>()
  for (const e of events) {
    const day = toCalendarDay(e.startedAt, BB02_DEFAULT_TIMEZONE)
    const bucket = map.get(day) ?? {
      total: 0,
      activityCount: 0,
      evidenceCount: 0,
      retentionCount: 0,
      passedCount: 0,
      failedCount: 0,
      skippedCount: 0,
      activeMs: 0,
    }
    bucket.total += 1
    if (e.kind === 'activity') bucket.activityCount += 1
    else if (e.kind === 'evidence' && e.outcome !== 'skipped') bucket.evidenceCount += 1
    else if (e.kind === 'retention' && e.outcome !== 'skipped') bucket.retentionCount += 1
    if (e.outcome === 'passed') bucket.passedCount += 1
    else if (e.outcome === 'failed') bucket.failedCount += 1
    else bucket.skippedCount += 1
    bucket.activeMs += e.activeMs
    map.set(day, bucket)
  }

  const sorted: Record<string, DailyIstBucket> = {}
  for (const key of Array.from(map.keys()).sort()) {
    sorted[key] = map.get(key)!
  }
  return sorted
}

const ALLOWED_DEEP_LINK_PREFIXES = [
  '/problem/',
  '/problems',
  '/review',
  '/study-plans',
  '/telemetry',
] as const

export const sanitizeRelativeDeepLink = (rawPath: string): string => {
  if (
    typeof rawPath !== 'string' ||
    !rawPath.startsWith('/') ||
    rawPath.startsWith('//') ||
    rawPath.includes('://') ||
    rawPath.includes('\n') ||
    rawPath.includes('\r')
  ) {
    return '/problems'
  }
  const allowed = ALLOWED_DEEP_LINK_PREFIXES.some(
    (prefix) => rawPath === prefix || rawPath.startsWith(prefix),
  )
  return allowed ? rawPath : '/problems'
}

const FORBIDDEN_RESPONSE_KEYS: ReadonlySet<string> = new Set([
  'code',
  'starterCode',
  'starterHtml',
  'starterCss',
  'starterJs',
  'solution',
  'solutionHtml',
  'solutionCss',
  'solutionJs',
  'acceptedCode',
  'query',
  'files',
  'sql',
  'errorMessage',
  'notes',
  'note',
  'cookie',
  'cookies',
  'authorization',
  'token',
  'tokenHash',
  'email',
  'password',
  'passwordHash',
  'salt',
  'sessionKey',
  'hidden',
  'tests',
  'description',
  'detail',
  'requestHash',
])

export const assertNoSensitiveFields = (value: unknown, path = '$'): void => {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertNoSensitiveFields(value[i], `${path}[${i}]`)
    }
    return
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      const isAllowedHelpLevelCount =
        key === 'solution' &&
        path.endsWith('.helpLevelCounts') &&
        typeof entry === 'number'
      if (FORBIDDEN_RESPONSE_KEYS.has(key) && !isAllowedHelpLevelCount) {
        throw new Error(`Forbidden sensitive field "${key}" detected at ${path}.${key}`)
      }
      assertNoSensitiveFields(entry, `${path}.${key}`)
    }
  }
}
