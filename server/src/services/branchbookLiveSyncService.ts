import type { Request, Response } from 'express'
import mongoose from 'mongoose'
import { logger } from '../config/logger'
import { BadRequestError } from '../middleware/AppError'
import { CodingSession } from '../models/CodingSession'
import {
  BRANCHBOOK_INTEGRATION,
  BRANCHBOOK_READ_SCOPE,
  IntegrationToken,
} from '../models/IntegrationToken'
import {
  deriveHelpLevelFromTimeline,
  mapExecutionAuthorityToBb02,
  type DeclaredExternalHelp,
  type HelpTimelineEvent,
} from '../utils/attemptHistory'
import {
  BB02_CONTRACT_VERSION,
  BB02_OUTCOMES,
  type Bb02HelpLevel,
  type Bb02Outcome,
} from '../utils/bb02Contract'
import {
  assertNoSensitiveFields,
  makeOpaqueEventId,
  normalizeBb02Id,
  toUtcZ,
} from '../utils/branchbookFeed'
import {
  BRANCHBOOK_REFRESH_HINTS,
  decodeChangeToken,
  encodeChangeToken,
  parseAndAssertChangeNotification,
  parseAndAssertChangesFeed,
  type Bb02ChangeNotification,
  type Bb02ChangesFeed,
} from '../utils/branchbookLiveSync'

export const BRANCHBOOK_RING_BUFFER_MAX = 500
export const BRANCHBOOK_DEFAULT_CHANGES_LIMIT = 100
export const BRANCHBOOK_MAX_CHANGES_LIMIT = 500
export const BRANCHBOOK_SSE_HEARTBEAT_MS = 15_000

interface SseSubscriber {
  ownerId: string
  res: Response
  cleanup: () => void
}

interface OwnerLiveState {
  nextSequence: number
  buffer: Bb02ChangeNotification[]
  subscribers: Set<SseSubscriber>
}

const ownerStates = new Map<string, OwnerLiveState>()

const getOrCreateOwnerState = (userId: string): OwnerLiveState => {
  let state = ownerStates.get(userId)
  if (!state) {
    state = {
      nextSequence: 1,
      buffer: [],
      subscribers: new Set(),
    }
    ownerStates.set(userId, state)
  }
  return state
}

const mapVerdictToBb02Outcome = (verdict: string): Bb02Outcome => {
  const outcome: Bb02Outcome =
    verdict.trim().toLowerCase() === 'accepted' ? 'passed' : 'failed'
  return BB02_OUTCOMES.includes(outcome) ? outcome : 'failed'
}

const mapSubmissionHelpLevel = (params: {
  viewedSolution?: boolean | null
  usedMentor?: boolean | null
  usedHint?: boolean | null
  declaredExternalHelp?: DeclaredExternalHelp | null
  helpTimeline?: readonly HelpTimelineEvent[] | null
}): Bb02HelpLevel => {
  if (params.viewedSolution || params.declaredExternalHelp?.declared === true) {
    return 'solution'
  }
  if (params.usedMentor) return 'ai'
  if (params.usedHint) return 'hint'
  const timeline = params.helpTimeline ?? []
  if (timeline.length > 0) {
    return deriveHelpLevelFromTimeline(timeline, {
      beforeFirstPassOnly: true,
      declaredExternalHelp: params.declaredExternalHelp,
    })
  }
  return 'unknown'
}

export interface CommittedSubmissionChangeInput {
  userId: string
  submissionId: string
  sessionId?: string | null
  problemId: string
  variantId?: string | null
  verdict: string
  submittedAt: string
  outcomeAuthority?: string | null
  attemptNumber?: number | null
  usedHint?: boolean | null
  viewedSolution?: boolean | null
  usedMentor?: boolean | null
  declaredExternalHelp?: DeclaredExternalHelp | null
  helpTimeline?: readonly HelpTimelineEvent[] | null
  eventKey?: string | null
}

const formatSseEvent = (
  event: string,
  data: unknown,
  id?: string,
): string => {
  const lines: string[] = []
  if (id) lines.push(`id: ${id}`)
  lines.push(`event: ${event}`)
  lines.push(`data: ${JSON.stringify(data)}`)
  return `${lines.join('\n')}\n\n`
}

/**
 * Publishes a strict BB02 change notification for a committed submission to
 * the owner's bounded in-memory ring buffer and connected SSE subscribers.
 *
 * Makes ZERO outbound network requests. Returns `null` immediately if the
 * user has no active Branchbook integration token.
 */
export const publishCommittedSubmissionChange = async (
  params: CommittedSubmissionChangeInput,
): Promise<Bb02ChangeNotification | null> => {
  if (mongoose.connection.readyState !== 1) {
    return null
  }

  const tokenDoc = await IntegrationToken.findOne({
    userId: params.userId,
    integration: BRANCHBOOK_INTEGRATION,
    scope: BRANCHBOOK_READ_SCOPE,
    revokedAt: null,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  })
    .sort({ createdAt: 1 })
    .select('ownerAlias')
    .lean()

  if (!tokenDoc?.ownerAlias) {
    return null
  }

  const ownerId = tokenDoc.ownerAlias

  // Match YC06 `branchbookFeed.ts` event identity so Branchbook deduplicates cleanly.
  let eventId = makeOpaqueEventId('sub', params.submissionId)
  let revision = 1
  if (params.sessionId) {
    const linkedSession = await CodingSession.findOne({
      userId: params.userId,
      sessionId: params.sessionId,
    })
      .select('sessionId bb02Revision')
      .lean()
    if (linkedSession) {
      eventId = makeOpaqueEventId('ses', linkedSession.sessionId)
      const sessionRev = (linkedSession as { bb02Revision?: number | null }).bb02Revision
      if (typeof sessionRev === 'number' && Number.isInteger(sessionRev) && sessionRev >= 1) {
        revision = sessionRev
      }
    }
  }

  const state = getOrCreateOwnerState(params.userId)
  const sequence = state.nextSequence
  state.nextSequence += 1

  const occurredAt = toUtcZ(params.submittedAt, Date.now())
  const changeToken = encodeChangeToken({
    ownerId,
    sequence,
    epochMs: Date.parse(occurredAt),
  })

  const notification = parseAndAssertChangeNotification({
    version: BB02_CONTRACT_VERSION,
    source: 'yeetcode',
    ownerId,
    eventId,
    revision,
    sequence,
    taskId: normalizeBb02Id(params.problemId, 'task'),
    variantId: normalizeBb02Id(params.variantId ?? 'primary', 'var'),
    outcome: mapVerdictToBb02Outcome(params.verdict),
    authority: mapExecutionAuthorityToBb02(params.outcomeAuthority),
    help: mapSubmissionHelpLevel({
      viewedSolution: params.viewedSolution,
      usedMentor: params.usedMentor,
      usedHint: params.usedHint,
      declaredExternalHelp: params.declaredExternalHelp,
      helpTimeline: params.helpTimeline,
    }),
    occurredAt,
    changeToken,
    refreshHints: BRANCHBOOK_REFRESH_HINTS,
  })

  state.buffer.push(notification)
  while (state.buffer.length > BRANCHBOOK_RING_BUFFER_MAX) {
    state.buffer.shift()
  }

  const frame = formatSseEvent('submission', notification, notification.changeToken)
  for (const subscriber of Array.from(state.subscribers)) {
    if (subscriber.ownerId !== ownerId) continue
    if (subscriber.res.writableEnded || subscriber.res.destroyed) {
      subscriber.cleanup()
      continue
    }
    try {
      subscriber.res.write(frame)
    } catch {
      subscriber.cleanup()
    }
  }

  return notification
}

/**
 * Safe non-throwing wrapper called after a submission commits.
 * Never blocks or fails the submission flow if Branchbook sync encounters an error.
 */
export const notifyBranchbookSubmissionCommitted = async (
  params: CommittedSubmissionChangeInput,
): Promise<void> => {
  try {
    await publishCommittedSubmissionChange(params)
  } catch (err) {
    logger.warn({ err, problemId: params.problemId }, 'Branchbook live sync notification failed')
  }
}

const computeChangesFromSequence = (
  userId: string,
  ownerId: string,
  afterSequence: number | null,
  limit: number,
): Bb02ChangesFeed => {
  const state = ownerStates.get(userId)
  const buffer = state ? state.buffer : []
  const currentSeq = state ? state.nextSequence - 1 : 0

  let hasGap = false
  let syncRecommended = false
  let changes: Bb02ChangeNotification[] = []

  if (afterSequence !== null) {
    const oldestSeq = buffer.length > 0 ? buffer[0]!.sequence : currentSeq + 1
    if (afterSequence > currentSeq) {
      // Server restart reset the monotonic sequence behind the client's watermark.
      hasGap = true
      syncRecommended = true
      changes = []
    } else if (buffer.length > 0 && afterSequence < oldestSeq - 1) {
      // Client cursor fell behind the bounded ring buffer.
      hasGap = true
      syncRecommended = true
      changes = buffer.slice(0, limit)
    } else if (afterSequence < currentSeq) {
      changes = buffer.filter((item) => item.sequence > afterSequence).slice(0, limit)
    }
  } else {
    changes = buffer.slice(-limit)
  }

  const lastReturned = changes.length > 0 ? changes[changes.length - 1] : undefined
  const isTruncated =
    afterSequence !== null &&
    !hasGap &&
    lastReturned !== undefined &&
    lastReturned.sequence < currentSeq

  const latestChangeToken = isTruncated && lastReturned
    ? lastReturned.changeToken
    : encodeChangeToken({ ownerId, sequence: currentSeq })

  return parseAndAssertChangesFeed({
    version: BB02_CONTRACT_VERSION,
    source: 'yeetcode',
    ownerId,
    asOf: new Date().toISOString(),
    latestChangeToken,
    hasGap,
    syncRecommended,
    changes,
    refreshHints: BRANCHBOOK_REFRESH_HINTS,
  })
}

export const getBranchbookChanges = (
  userId: string,
  ownerId: string,
  options: { after?: string; limit?: number } = {},
): Bb02ChangesFeed => {
  const limitRaw = options.limit ?? BRANCHBOOK_DEFAULT_CHANGES_LIMIT
  if (
    !Number.isInteger(limitRaw) ||
    limitRaw < 1 ||
    limitRaw > BRANCHBOOK_MAX_CHANGES_LIMIT
  ) {
    throw new BadRequestError(
      `limit must be an integer between 1 and ${BRANCHBOOK_MAX_CHANGES_LIMIT}`,
    )
  }

  let afterSequence: number | null = null
  if (options.after !== undefined && options.after !== '') {
    afterSequence = decodeChangeToken({ changeToken: options.after, ownerId }).sequence
  }

  return computeChangesFromSequence(userId, ownerId, afterSequence, limitRaw)
}

export const subscribeBranchbookStream = (
  userId: string,
  ownerId: string,
  req: Request,
  res: Response,
  options: { after?: string; heartbeatMs?: number } = {},
): void => {
  const lastEventIdHeader =
    typeof req.headers['last-event-id'] === 'string'
      ? req.headers['last-event-id'].trim()
      : undefined
  const afterToken =
    options.after !== undefined && options.after !== ''
      ? options.after
      : lastEventIdHeader && lastEventIdHeader.length > 0
        ? lastEventIdHeader
        : undefined

  // Validate cursor BEFORE flushing SSE headers so invalid tokens return HTTP 400.
  let afterSequence: number | null = null
  if (afterToken !== undefined) {
    afterSequence = decodeChangeToken({ changeToken: afterToken, ownerId }).sequence
  }

  res.set('Content-Type', 'text/event-stream; charset=utf-8')
  res.set('Cache-Control', 'no-store')
  res.set('Connection', 'keep-alive')
  res.set('X-Accel-Buffering', 'no')
  res.set('X-Content-Type-Options', 'nosniff')

  if (req.method === 'HEAD') {
    res.status(200).end()
    return
  }

  res.flushHeaders()

  const state = getOrCreateOwnerState(userId)
  const replay = computeChangesFromSequence(
    userId,
    ownerId,
    afterSequence,
    BRANCHBOOK_MAX_CHANGES_LIMIT,
  )

  const readyPayload = {
    version: BB02_CONTRACT_VERSION,
    source: 'yeetcode' as const,
    ownerId,
    asOf: replay.asOf,
    latestChangeToken: replay.latestChangeToken,
    hasGap: replay.hasGap,
    syncRecommended: replay.syncRecommended,
    refreshHints: BRANCHBOOK_REFRESH_HINTS,
  }
  assertNoSensitiveFields(readyPayload)
  res.write(formatSseEvent('ready', readyPayload, replay.latestChangeToken))

  if (afterSequence !== null) {
    if (replay.hasGap) {
      const resyncPayload = {
        version: BB02_CONTRACT_VERSION,
        source: 'yeetcode' as const,
        ownerId,
        asOf: replay.asOf,
        latestChangeToken: replay.latestChangeToken,
        reason: 'gap_detected' as const,
        refreshHints: BRANCHBOOK_REFRESH_HINTS,
      }
      assertNoSensitiveFields(resyncPayload)
      res.write(formatSseEvent('resync', resyncPayload, replay.latestChangeToken))
    } else {
      for (const change of replay.changes) {
        res.write(formatSseEvent('submission', change, change.changeToken))
      }
    }
  }

  const heartbeatIntervalMs =
    typeof options.heartbeatMs === 'number' && options.heartbeatMs >= 50
      ? options.heartbeatMs
      : BRANCHBOOK_SSE_HEARTBEAT_MS

  let cleanedUp = false
  let heartbeatTimer: NodeJS.Timeout | null = null

  const subscriber: SseSubscriber = {
    ownerId,
    res,
    cleanup: () => {
      if (cleanedUp) return
      cleanedUp = true
      if (heartbeatTimer !== null) {
        clearInterval(heartbeatTimer)
        heartbeatTimer = null
      }
      state.subscribers.delete(subscriber)
      req.off('close', subscriber.cleanup)
      res.off('close', subscriber.cleanup)
      res.off('error', subscriber.cleanup)
    },
  }

  state.subscribers.add(subscriber)

  heartbeatTimer = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      subscriber.cleanup()
      return
    }
    try {
      res.write(': keepalive\n\n')
    } catch {
      subscriber.cleanup()
    }
  }, heartbeatIntervalMs)

  req.on('close', subscriber.cleanup)
  res.on('close', subscriber.cleanup)
  res.on('error', subscriber.cleanup)
}

export const getBranchbookLiveSubscriberCount = (userId: string): number =>
  ownerStates.get(userId)?.subscribers.size ?? 0

export const resetBranchbookLiveSyncForTests = (): void => {
  for (const state of ownerStates.values()) {
    for (const subscriber of Array.from(state.subscribers)) {
      subscriber.cleanup()
      if (!subscriber.res.writableEnded && !subscriber.res.destroyed) {
        subscriber.res.end()
      }
    }
    state.buffer.length = 0
  }
  ownerStates.clear()
}
