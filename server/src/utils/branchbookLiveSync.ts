import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { BadRequestError } from '../middleware/AppError'
import {
  BB02_AUTHORITIES,
  BB02_CONTRACT_VERSION,
  BB02_HELP_LEVELS,
  BB02_ID_REGEX,
  BB02_OUTCOMES,
} from './bb02Contract'
import {
  assertNoSensitiveFields,
  bb02IdSchema,
  bb02UtcSchema,
  type Bb02LearningEvent,
} from './branchbookFeed'

export const BRANCHBOOK_CHANGE_TOKEN_REGEX = /^s1\.(\d+)\.(\d+)\.([a-f0-9]{12})$/

export const BRANCHBOOK_REFRESH_HINTS = {
  summaryPath: '/api/integrations/branchbook/v1/summary',
  eventsPath: '/api/integrations/branchbook/v1/events',
  statsPath: '/api/integrations/branchbook/v1/stats',
} as const

export const bb02RefreshHintsSchema = z.strictObject({
  summaryPath: z.literal(BRANCHBOOK_REFRESH_HINTS.summaryPath),
  eventsPath: z.literal(BRANCHBOOK_REFRESH_HINTS.eventsPath),
  statsPath: z.literal(BRANCHBOOK_REFRESH_HINTS.statsPath),
})

export type Bb02RefreshHints = z.infer<typeof bb02RefreshHintsSchema>

/**
 * Strict BB02 change notification payload sent over SSE and `/changes`.
 *
 * Intentionally excludes code, SQL queries, file contents, error messages,
 * hidden tests, emails, cookies, and internal `userId`.
 */
export const bb02ChangeNotificationSchema = z.strictObject({
  version: z.literal(BB02_CONTRACT_VERSION),
  source: z.literal('yeetcode'),
  ownerId: bb02IdSchema,
  eventId: bb02IdSchema,
  revision: z.int().positive(),
  sequence: z.int().positive(),
  taskId: bb02IdSchema,
  variantId: bb02IdSchema,
  outcome: z.enum(BB02_OUTCOMES),
  authority: z.enum(BB02_AUTHORITIES),
  help: z.enum(BB02_HELP_LEVELS),
  occurredAt: bb02UtcSchema,
  changeToken: bb02IdSchema,
  refreshHints: bb02RefreshHintsSchema,
})

export type Bb02ChangeNotification = z.infer<typeof bb02ChangeNotificationSchema>

export const bb02ChangesFeedSchema = z
  .strictObject({
    version: z.literal(BB02_CONTRACT_VERSION),
    source: z.literal('yeetcode'),
    ownerId: bb02IdSchema,
    asOf: bb02UtcSchema,
    latestChangeToken: bb02IdSchema,
    hasGap: z.boolean(),
    syncRecommended: z.boolean(),
    changes: z.array(bb02ChangeNotificationSchema),
    refreshHints: bb02RefreshHintsSchema,
  })
  .refine(
    (feed) =>
      feed.changes.every((c) => c.ownerId === feed.ownerId && c.source === feed.source),
    'Invalid owner or source scope in change feed',
  )

export type Bb02ChangesFeed = z.infer<typeof bb02ChangesFeedSchema>

export const parseAndAssertChangeNotification = (raw: unknown): Bb02ChangeNotification => {
  const parsed = bb02ChangeNotificationSchema.parse(raw)
  assertNoSensitiveFields(parsed)
  return parsed
}

export const parseAndAssertChangesFeed = (raw: unknown): Bb02ChangesFeed => {
  const parsed = bb02ChangesFeedSchema.parse(raw)
  assertNoSensitiveFields(parsed)
  return parsed
}

const PROCESS_CHANGE_TOKEN_FALLBACK_KEY = randomBytes(32).toString('hex')

const getChangeTokenSecret = (): string =>
  process.env.BRANCHBOOK_CURSOR_SECRET ||
  process.env.ADMIN_TOKEN ||
  PROCESS_CHANGE_TOKEN_FALLBACK_KEY

const signChangeTokenPayload = (
  ownerId: string,
  sequence: number,
  epochSec: number,
): string =>
  createHmac('sha256', getChangeTokenSecret())
    .update(`bb02-sync:v1:${ownerId}:${sequence}:${epochSec}`)
    .digest('hex')
    .slice(0, 12)

export interface DecodedChangeToken {
  sequence: number
  epochSec: number
}

export const encodeChangeToken = (params: {
  ownerId: string
  sequence: number
  epochMs?: number
}): string => {
  const sequence = Math.max(0, Math.trunc(params.sequence))
  const epochSec = Math.floor((params.epochMs ?? Date.now()) / 1000)
  const sig = signChangeTokenPayload(params.ownerId, sequence, epochSec)
  const token = `s1.${sequence}.${epochSec}.${sig}`
  if (!BB02_ID_REGEX.test(token)) {
    throw new Error('Generated changeToken failed BB02 ID validation')
  }
  return token
}

export const decodeChangeToken = (params: {
  changeToken: string
  ownerId: string
}): DecodedChangeToken => {
  const { changeToken, ownerId } = params
  if (!BB02_ID_REGEX.test(changeToken)) {
    throw new BadRequestError('Invalid changeToken')
  }
  const match = BRANCHBOOK_CHANGE_TOKEN_REGEX.exec(changeToken)
  if (!match) {
    throw new BadRequestError('Invalid changeToken')
  }
  const seqRaw = match[1]
  const epochRaw = match[2]
  const providedSig = match[3]
  if (!seqRaw || !epochRaw || !providedSig) {
    throw new BadRequestError('Invalid changeToken')
  }
  const sequence = Number(seqRaw)
  const epochSec = Number(epochRaw)
  if (
    !Number.isSafeInteger(sequence) ||
    !Number.isSafeInteger(epochSec) ||
    sequence < 0 ||
    epochSec < 0
  ) {
    throw new BadRequestError('Invalid changeToken')
  }

  const expectedSig = signChangeTokenPayload(ownerId, sequence, epochSec)
  const a = Buffer.from(providedSig, 'hex')
  const b = Buffer.from(expectedSig, 'hex')
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new BadRequestError('Invalid changeToken')
  }

  return { sequence, epochSec }
}

export interface BranchbookSyncState {
  ownerId: string
  watermarkSequence: number
  latestChangeToken: string | null
  eventsById: Readonly<Record<string, Bb02ChangeNotification>>
  seenSequences: readonly number[]
  seenEventRevisions: readonly string[]
  appliedCount: number
  duplicateCount: number
}

export interface BranchbookSyncSnapshot {
  ownerId: string
  watermarkSequence: number
  events: Bb02ChangeNotification[]
  totals: {
    total: number
    passed: number
    failed: number
    skipped: number
  }
}

export const createBranchbookSyncState = (ownerId: string): BranchbookSyncState => ({
  ownerId: bb02IdSchema.parse(ownerId),
  watermarkSequence: 0,
  latestChangeToken: null,
  eventsById: {},
  seenSequences: [],
  seenEventRevisions: [],
  appliedCount: 0,
  duplicateCount: 0,
})

const shouldReplaceNotification = (
  existing: Bb02ChangeNotification | undefined,
  incoming: Bb02ChangeNotification,
): boolean => {
  if (!existing) return true
  if (incoming.revision !== existing.revision) {
    return incoming.revision > existing.revision
  }
  const incomingMs = Date.parse(incoming.occurredAt)
  const existingMs = Date.parse(existing.occurredAt)
  if (incomingMs !== existingMs) {
    return incomingMs > existingMs
  }
  return incoming.sequence > existing.sequence
}

/**
 * Pure, idempotent, order-independent reducer for BB02 change notifications.
 *
 * - Duplicate delivery (same `sequence` or same `eventId` + `revision`) is ignored.
 * - Out-of-order revisions/sequences converge to the exact same canonical snapshot
 *   as in-order delivery.
 */
export const applyChangeNotifications = (
  state: BranchbookSyncState,
  notifications: readonly Bb02ChangeNotification[],
): BranchbookSyncState => {
  const eventsById: Record<string, Bb02ChangeNotification> = { ...state.eventsById }
  const seenSeqSet = new Set<number>(state.seenSequences)
  const seenRevSet = new Set<string>(state.seenEventRevisions)

  let watermarkSequence = state.watermarkSequence
  let latestChangeToken = state.latestChangeToken
  let appliedCount = state.appliedCount
  let duplicateCount = state.duplicateCount

  for (const raw of notifications) {
    const notification = parseAndAssertChangeNotification(raw)
    if (notification.ownerId !== state.ownerId) {
      throw new BadRequestError('Change notification owner mismatch')
    }

    const revKey = `${notification.eventId}:${notification.revision}`
    if (seenSeqSet.has(notification.sequence) || seenRevSet.has(revKey)) {
      duplicateCount += 1
      continue
    }

    seenSeqSet.add(notification.sequence)
    seenRevSet.add(revKey)
    appliedCount += 1

    const existing = eventsById[notification.eventId]
    if (shouldReplaceNotification(existing, notification)) {
      eventsById[notification.eventId] = notification
    }

    if (notification.sequence > watermarkSequence) {
      watermarkSequence = notification.sequence
      latestChangeToken = notification.changeToken
    }
  }

  return {
    ownerId: state.ownerId,
    watermarkSequence,
    latestChangeToken,
    eventsById,
    seenSequences: Array.from(seenSeqSet).sort((a, b) => a - b),
    seenEventRevisions: Array.from(seenRevSet).sort(),
    appliedCount,
    duplicateCount,
  }
}

export const getCanonicalSyncSnapshot = (
  state: BranchbookSyncState,
): BranchbookSyncSnapshot => {
  const events = Object.values(state.eventsById).sort(
    (a, b) =>
      Date.parse(a.occurredAt) - Date.parse(b.occurredAt) ||
      a.eventId.localeCompare(b.eventId),
  )

  let passed = 0
  let failed = 0
  let skipped = 0
  for (const event of events) {
    if (event.outcome === 'passed') passed += 1
    else if (event.outcome === 'failed') failed += 1
    else skipped += 1
  }

  return {
    ownerId: state.ownerId,
    watermarkSequence: state.watermarkSequence,
    events,
    totals: {
      total: events.length,
      passed,
      failed,
      skipped,
    },
  }
}

/**
 * Reconciles full YC06 `Bb02LearningEvent` records (e.g. after reconnect or
 * `hasGap: true` fallback to `/api/integrations/branchbook/v1/events`) so
 * duplicates collapse and higher revisions win regardless of arrival order.
 */
export const mergeBb02EventUpdates = (
  existingEvents: readonly Bb02LearningEvent[],
  incomingEvents: readonly Bb02LearningEvent[],
): Bb02LearningEvent[] => {
  const byId = new Map<string, Bb02LearningEvent>()

  const upsert = (candidate: Bb02LearningEvent): void => {
    const current = byId.get(candidate.eventId)
    if (!current) {
      byId.set(candidate.eventId, candidate)
      return
    }
    if (candidate.revision !== current.revision) {
      if (candidate.revision > current.revision) {
        byId.set(candidate.eventId, candidate)
      }
      return
    }
    const candidateEnd = Date.parse(candidate.endedAt)
    const currentEnd = Date.parse(current.endedAt)
    if (candidateEnd > currentEnd) {
      byId.set(candidate.eventId, candidate)
    }
  }

  for (const event of existingEvents) upsert(event)
  for (const event of incomingEvents) upsert(event)

  return Array.from(byId.values()).sort(
    (a, b) =>
      Date.parse(a.startedAt) - Date.parse(b.startedAt) ||
      a.eventId.localeCompare(b.eventId),
  )
}
