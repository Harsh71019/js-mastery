import { BadRequestError, NotFoundError } from '../middleware/AppError'
import { CodingSession } from '../models/CodingSession'
import {
  BRANCHBOOK_INTEGRATION,
  BRANCHBOOK_READ_SCOPE,
  IntegrationToken,
  generateBranchbookToken,
  generateOwnerAlias,
  generateTokenId,
  hashIntegrationToken,
} from '../models/IntegrationToken'
import { Problem } from '../models/Problem'
import { Submission } from '../models/Submission'
import { UserProblemProgress } from '../models/UserProblemProgress'
import * as dailyService from './dailyService'
import * as practiceNextService from './practiceNextService'
import * as targetStudyPlanService from './targetStudyPlanService'
import {
  buildBranchbookSafeAttemptAggregates,
  type AttemptRecordForProgression,
  type MergeableCodingSession,
} from '../utils/attemptHistory'
import { BB02_CONTRACT_VERSION, BB02_DEFAULT_TIMEZONE, BB02_ID_REGEX, toCalendarDay } from '../utils/bb02Contract'
import {
  BRANCHBOOK_DEFAULT_PAGE_LIMIT,
  BRANCHBOOK_FEED_TTL_SECONDS,
  BRANCHBOOK_MAX_PAGE_LIMIT,
  assertNoSensitiveFields,
  bb02LearningFeedSchema,
  buildDailyActivityIst,
  buildLearningEventsFromSources,
  computeBb02Totals,
  decodeBranchbookCursor,
  encodeBranchbookCursor,
  normalizeBb02Id,
  sanitizeRelativeDeepLink,
  type Bb02EventsFeed,
  type Bb02LearningEvent,
  type Bb02SummaryFeed,
  type SafeProblemMeta,
  type SafeProgressInput,
  type SafeSessionInput,
  type SafeSubmissionInput,
} from '../utils/branchbookFeed'
import { isLegacyIndependenceSession, type IndependenceStatus } from '../utils/independenceRule'
import type { EvaluatedRetentionItem } from '../utils/retention'

// Strict allowlist projections — code, SQL queries, file contents, error messages,
// hidden tests, free-text details, cookies, and emails are never queried or serialized.
const SESSION_SAFE_PROJECTION = [
  'sessionId',
  'problemId',
  'category',
  'difficulty',
  'patternTag',
  'mode',
  'variantId',
  'skillIds',
  'startedAt',
  'endedAt',
  'activeDurationMs',
  'totalDurationMs',
  'runCount',
  'submitCount',
  'runsPassedCount',
  'runsFailedCount',
  'verdicts',
  'solved',
  'qualifyingVerdict',
  'executionAuthority',
  'outcomeAuthority',
  'declaredNoOutsideHelp',
  'declaredExternalHelp.declared',
  'declaredExternalHelp.declaredAt',
  'viewedSolutionBeforeSolve',
  'openedSkeletonHintBeforeSolve',
  'openedMentorBeforeSolve',
  'viewedThinkingBeforeSolve',
  'viewedSimulationBeforeSolve',
  'openedNotesBeforeSolve',
  'helpTimeline.eventKey',
  'helpTimeline.type',
  'helpTimeline.helpLevel',
  'helpTimeline.occurredAt',
  'helpTimeline.elapsedMs',
  'helpTimeline.beforeFirstPass',
  'firstPass.submissionId',
  'firstPass.outcomeAuthority',
  'firstPass.wasAssisted',
  'firstPass.helpLevelAtPass',
  'firstPass.independenceStatusAtPass',
  'independenceAssessment.ruleVersion',
  'independenceAssessment.status',
  'independenceAssessment.executionAuthority',
  'independenceAssessment.declaredNoOutsideHelp',
  'independenceAssessment.disallowedAidBeforePass',
  'bb02Revision',
  'attemptNumber',
].join(' ')

const SUBMISSION_SAFE_PROJECTION = [
  'submissionId',
  'sessionId',
  'problemId',
  'variantId',
  'verdict',
  'submittedAt',
  'solveDurationMs',
  'isRecall',
  'usedHint',
  'viewedSolution',
  'usedMentor',
  'outcomeAuthority',
  'declaredExternalHelp.declared',
  'declaredExternalHelp.declaredAt',
  'helpTimeline.eventKey',
  'helpTimeline.type',
  'helpTimeline.helpLevel',
  'helpTimeline.occurredAt',
  'helpTimeline.elapsedMs',
  'helpTimeline.beforeFirstPass',
  'attemptNumber',
].join(' ')

const PROGRESS_SAFE_PROJECTION = [
  'problemId',
  'category',
  'difficulty',
  'solvedAt',
  'lastReviewedAt',
  'lastRecalledAt',
  'recallCount',
  'recallSkipped',
  'attempts',
  'nextReviewDue',
].join(' ')

const PROBLEM_SAFE_PROJECTION = 'id title category difficulty patternTag estimatedMinutes'

export interface CreateBranchbookTokenInput {
  label: string
  expiresAt?: string | null
}

export const createBranchbookToken = async (
  userId: string,
  input: CreateBranchbookTokenInput,
) => {
  const existing = await IntegrationToken.findOne({
    userId,
    integration: BRANCHBOOK_INTEGRATION,
  })
    .sort({ createdAt: 1 })
    .select('ownerAlias')
    .lean()

  const ownerAlias = existing?.ownerAlias ?? generateOwnerAlias()
  const rawToken = generateBranchbookToken()
  const tokenHash = hashIntegrationToken(rawToken)
  const tokenId = generateTokenId()

  let expiresAt: Date | null = null
  if (input.expiresAt) {
    const parsed = Date.parse(input.expiresAt)
    if (!Number.isFinite(parsed) || parsed <= Date.now()) {
      throw new BadRequestError('expiresAt must be a valid future ISO timestamp')
    }
    expiresAt = new Date(parsed)
  }

  const created = await IntegrationToken.create({
    tokenId,
    userId,
    ownerAlias,
    integration: BRANCHBOOK_INTEGRATION,
    scope: BRANCHBOOK_READ_SCOPE,
    tokenHash,
    label: input.label.trim(),
    expiresAt,
    revokedAt: null,
    lastUsedAt: null,
  })

  return {
    token: rawToken,
    tokenId: created.tokenId,
    ownerId: created.ownerAlias,
    integration: created.integration,
    scope: created.scope,
    label: created.label,
    expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
    createdAt: created.createdAt ? created.createdAt.toISOString() : new Date().toISOString(),
  }
}

export const listBranchbookTokens = async (userId: string) => {
  const docs = await IntegrationToken.find({
    userId,
    integration: BRANCHBOOK_INTEGRATION,
  })
    .sort({ createdAt: -1 })
    .select('tokenId ownerAlias integration scope label expiresAt revokedAt lastUsedAt createdAt updatedAt')
    .lean()

  return docs.map((doc) => ({
    tokenId: doc.tokenId,
    ownerId: doc.ownerAlias,
    integration: doc.integration,
    scope: doc.scope,
    label: doc.label,
    expiresAt: doc.expiresAt ? doc.expiresAt.toISOString() : null,
    revokedAt: doc.revokedAt ? doc.revokedAt.toISOString() : null,
    lastUsedAt: doc.lastUsedAt ? doc.lastUsedAt.toISOString() : null,
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
  }))
}

export const revokeBranchbookToken = async (userId: string, tokenId: string) => {
  if (!BB02_ID_REGEX.test(tokenId)) {
    throw new BadRequestError('Invalid tokenId')
  }
  const updated = await IntegrationToken.findOneAndUpdate(
    {
      userId,
      tokenId,
      integration: BRANCHBOOK_INTEGRATION,
    },
    { $set: { revokedAt: new Date() } },
    { new: true },
  )
    .select('tokenId revokedAt')
    .lean()

  if (!updated) {
    throw new NotFoundError('Integration token not found')
  }

  return {
    tokenId: updated.tokenId,
    revoked: true,
    revokedAt: updated.revokedAt ? updated.revokedAt.toISOString() : null,
  }
}

interface LoadedOwnerData {
  sessions: SafeSessionInput[]
  submissions: SafeSubmissionInput[]
  progressEntries: (SafeProgressInput & { nextReviewDue?: string })[]
  problemMetaById: Map<string, SafeProblemMeta & { title?: string }>
  events: Bb02LearningEvent[]
}

const loadOwnerFeedData = async (
  userId: string,
  ownerId: string,
  asOfMs: number,
): Promise<LoadedOwnerData> => {
  // Include everything up to the end of the snapshot second so records created
  // in the same second as page 1 are included consistently across pages.
  const cutoffMs = asOfMs + 999

  const [rawSessions, rawSubmissions, rawProgress] = await Promise.all([
    CodingSession.find({ userId }).select(SESSION_SAFE_PROJECTION).lean(),
    Submission.find({ userId }).select(SUBMISSION_SAFE_PROJECTION).lean(),
    UserProblemProgress.find({ userId }).select(PROGRESS_SAFE_PROJECTION).lean(),
  ])

  const sessions = (rawSessions as unknown as SafeSessionInput[]).filter((s) => {
    const ms = Date.parse(s.startedAt)
    return !Number.isFinite(ms) || ms <= cutoffMs
  })

  const submissions = (rawSubmissions as unknown as SafeSubmissionInput[]).filter((s) => {
    const ms = Date.parse(s.submittedAt)
    return !Number.isFinite(ms) || ms <= cutoffMs
  })

  const progressEntries = rawProgress as unknown as (SafeProgressInput & {
    nextReviewDue?: string
  })[]

  const problemIds = new Set<string>()
  for (const s of sessions) problemIds.add(s.problemId)
  for (const sub of submissions) problemIds.add(sub.problemId)
  for (const p of progressEntries) problemIds.add(p.problemId)

  const problemMetaById = new Map<string, SafeProblemMeta & { title?: string }>()
  if (problemIds.size > 0) {
    const problems = await Problem.find({ id: { $in: Array.from(problemIds) } })
      .select(PROBLEM_SAFE_PROJECTION)
      .lean()
    for (const p of problems) {
      problemMetaById.set(p.id, {
        title: p.title,
        category: p.category,
        difficulty: p.difficulty,
        patternTag: p.patternTag,
      })
    }
  }

  const events = buildLearningEventsFromSources({
    ownerId,
    sessions,
    submissions,
    progressEntries,
    problemMetaById,
    fallbackMs: asOfMs,
  })

  return { sessions, submissions, progressEntries, problemMetaById, events }
}

const makeFreshnessWindow = (nowMs: number): { asOfMs: number; validUntilMs: number } => {
  const asOfMs = Math.floor(nowMs / 1000) * 1000
  return {
    asOfMs,
    validUntilMs: asOfMs + BRANCHBOOK_FEED_TTL_SECONDS * 1000,
  }
}

export const getBranchbookSummary = async (
  userId: string,
  ownerId: string,
  nowMs = Date.now(),
): Promise<Bb02SummaryFeed> => {
  const { asOfMs, validUntilMs } = makeFreshnessWindow(nowMs)
  const { events } = await loadOwnerFeedData(userId, ownerId, asOfMs)
  const totals = computeBb02Totals(events)

  const payload: Bb02SummaryFeed = {
    version: BB02_CONTRACT_VERSION,
    source: 'yeetcode',
    ownerId,
    asOf: new Date(asOfMs).toISOString(),
    validUntil: new Date(validUntilMs).toISOString(),
    capability: 'summary',
    totals,
  }

  const validated = bb02LearningFeedSchema.parse(payload) as Bb02SummaryFeed
  assertNoSensitiveFields(validated)
  return validated
}

export const getBranchbookEvents = async (
  userId: string,
  ownerId: string,
  options: { cursor?: string; limit?: number } = {},
  nowMs = Date.now(),
): Promise<Bb02EventsFeed> => {
  const limitRaw = options.limit ?? BRANCHBOOK_DEFAULT_PAGE_LIMIT
  if (
    !Number.isInteger(limitRaw) ||
    limitRaw < 1 ||
    limitRaw > BRANCHBOOK_MAX_PAGE_LIMIT
  ) {
    throw new BadRequestError(`limit must be an integer between 1 and ${BRANCHBOOK_MAX_PAGE_LIMIT}`)
  }

  let asOfMs: number
  let validUntilMs: number
  let offset: number

  if (options.cursor !== undefined && options.cursor !== '') {
    const decoded = decodeBranchbookCursor({
      cursor: options.cursor,
      ownerId,
      nowMs,
    })
    asOfMs = decoded.asOfMs
    validUntilMs = decoded.validUntilMs
    offset = decoded.offset
  } else {
    const window = makeFreshnessWindow(nowMs)
    asOfMs = window.asOfMs
    validUntilMs = window.validUntilMs
    offset = 0
  }

  const { events } = await loadOwnerFeedData(userId, ownerId, asOfMs)
  const pageEvents = events.slice(offset, offset + limitRaw)
  const nextOffset = offset + pageEvents.length
  const nextCursor =
    nextOffset < events.length
      ? encodeBranchbookCursor({ ownerId, asOfMs, validUntilMs, offset: nextOffset })
      : null

  const payload: Bb02EventsFeed = {
    version: BB02_CONTRACT_VERSION,
    source: 'yeetcode',
    ownerId,
    asOf: new Date(asOfMs).toISOString(),
    validUntil: new Date(validUntilMs).toISOString(),
    capability: 'events',
    events: pageEvents,
    nextCursor,
  }

  const validated = bb02LearningFeedSchema.parse(payload) as Bb02EventsFeed
  assertNoSensitiveFields(validated)
  return validated
}

const mapSafeReviewItem = (item: EvaluatedRetentionItem) => ({
  problemId: normalizeBb02Id(item.id, 'task'),
  category: item.category,
  difficulty: item.difficulty,
  patternTag: item.patternTag ?? null,
  estimatedMinutes: item.estimatedMinutes,
  retrievability: item.retrievability,
  retentionPriority: item.retentionPriority,
  memoryState: item.memoryState,
  optimalReviewInDays: item.optimalReviewInDays,
  recommendedMode: item.recommendedMode,
  deepLink: sanitizeRelativeDeepLink(
    `/problem/${encodeURIComponent(item.id)}?mode=recall&source=branchbook`,
  ),
})

const buildOpenWeaknesses = (
  submissions: readonly SafeSubmissionInput[],
  problemMetaById: ReadonlyMap<string, SafeProblemMeta & { title?: string }>,
) => {
  const byProblem = new Map<
    string,
    { latestVerdict: string; latestAt: string; failedCount: number; lastFailedAt: string | null }
  >()

  for (const sub of submissions) {
    const verdict = sub.verdict.trim().toLowerCase()
    const current = byProblem.get(sub.problemId) ?? {
      latestVerdict: verdict,
      latestAt: sub.submittedAt,
      failedCount: 0,
      lastFailedAt: null,
    }
    if (Date.parse(sub.submittedAt) >= Date.parse(current.latestAt)) {
      current.latestVerdict = verdict
      current.latestAt = sub.submittedAt
    }
    if (verdict !== 'accepted') {
      current.failedCount += 1
      if (!current.lastFailedAt || Date.parse(sub.submittedAt) > Date.parse(current.lastFailedAt)) {
        current.lastFailedAt = sub.submittedAt
      }
    }
    byProblem.set(sub.problemId, current)
  }

  const weaknesses: {
    problemId: string
    category: string
    difficulty: string
    patternTag: string | null
    unresolvedCount: number
    failedCount: number
    lastFailedAt: string
    deepLink: string
  }[] = []

  for (const [problemId, stats] of byProblem) {
    if (stats.latestVerdict === 'accepted' || stats.failedCount === 0 || !stats.lastFailedAt) {
      continue
    }
    const meta = problemMetaById.get(problemId)
    weaknesses.push({
      problemId: normalizeBb02Id(problemId, 'task'),
      category: meta?.category ?? 'unknown',
      difficulty: meta?.difficulty ?? 'unknown',
      patternTag: meta?.patternTag ?? null,
      unresolvedCount: 1,
      failedCount: stats.failedCount,
      lastFailedAt: new Date(Date.parse(stats.lastFailedAt)).toISOString(),
      deepLink: sanitizeRelativeDeepLink(
        `/problem/${encodeURIComponent(problemId)}?source=branchbook`,
      ),
    })
  }

  return weaknesses
    .sort(
      (a, b) =>
        b.failedCount - a.failedCount ||
        Date.parse(b.lastFailedAt) - Date.parse(a.lastFailedAt),
    )
    .slice(0, 10)
}

export const getBranchbookStats = async (
  userId: string,
  ownerId: string,
  nowMs = Date.now(),
) => {
  const { asOfMs, validUntilMs } = makeFreshnessWindow(nowMs)

  const [data, retentionSummary, practiceNextRaw, activePlanRaw] = await Promise.all([
    loadOwnerFeedData(userId, ownerId, asOfMs),
    dailyService.getDailyRetentionSummary(userId),
    practiceNextService.getPracticeNext(userId),
    targetStudyPlanService.getActiveTargetStudyPlan(userId),
  ])

  const bb02Totals = computeBb02Totals(data.events)

  const attemptAggregates = buildBranchbookSafeAttemptAggregates(
    data.sessions as unknown as MergeableCodingSession[],
    data.submissions as unknown as AttemptRecordForProgression[],
  )

  const independenceCounts: Record<IndependenceStatus, number> = {
    independent: 0,
    assisted: 0,
    ineligible_mode: 0,
    unverified: 0,
    not_passed: 0,
    unknown: 0,
  }

  let legacySessionCount = 0
  let totalActiveMs = 0
  let totalDurationMs = 0
  let timedSessionCount = 0

  for (const s of data.sessions) {
    if (isLegacyIndependenceSession(s)) {
      legacySessionCount += 1
      independenceCounts.unknown += 1
    } else {
      const status = s.independenceAssessment?.status as IndependenceStatus | undefined
      if (status && status in independenceCounts) {
        independenceCounts[status] += 1
      } else {
        independenceCounts.unknown += 1
      }
    }

    const active = typeof s.activeDurationMs === 'number' && s.activeDurationMs > 0 ? s.activeDurationMs : 0
    const duration = typeof s.totalDurationMs === 'number' && s.totalDurationMs > 0 ? s.totalDurationMs : 0
    if (active > 0 || duration > 0) {
      timedSessionCount += 1
      totalActiveMs += active
      totalDurationMs += duration
    }
  }

  const legacySubmissionCount = data.submissions.filter(
    (sub) => !sub.outcomeAuthority || sub.outcomeAuthority === 'unknown',
  ).length

  const outcomes = { passed: 0, failed: 0, skipped: 0 }
  for (const e of data.events) {
    outcomes[e.outcome] += 1
  }

  const dailyActivityIst = buildDailyActivityIst(data.events)

  const todayIst = toCalendarDay(new Date(asOfMs).toISOString(), BB02_DEFAULT_TIMEZONE)
  let dueCount = 0
  let overdueCount = 0
  for (const entry of data.progressEntries) {
    if (!entry.nextReviewDue) continue
    const dueDate = entry.nextReviewDue.slice(0, 10)
    if (dueDate < todayIst) {
      overdueCount += 1
      dueCount += 1
    } else if (dueDate === todayIst) {
      dueCount += 1
    }
  }

  const practiceNext = practiceNextRaw
    ? {
        problemId: normalizeBb02Id(practiceNextRaw.problem.id, 'task'),
        category: practiceNextRaw.problem.category,
        difficulty: practiceNextRaw.problem.difficulty,
        patternTag: data.problemMetaById.get(practiceNextRaw.problem.id)?.patternTag ?? null,
        estimatedMinutes: practiceNextRaw.problem.estimatedMinutes,
        reasonKind: practiceNextRaw.reason.kind,
        deepLink: sanitizeRelativeDeepLink(
          `/problem/${encodeURIComponent(practiceNextRaw.problem.id)}?source=branchbook`,
        ),
      }
    : null

  const activeStudyPlan = activePlanRaw
    ? {
        planId: normalizeBb02Id(activePlanRaw.planId, 'plan'),
        status: activePlanRaw.status,
        track: activePlanRaw.config.track,
        targetDate: activePlanRaw.config.targetDate,
        daysRemaining: activePlanRaw.rebalanceStatus.daysRemaining,
        paceStatus: activePlanRaw.rebalanceStatus.paceStatus,
        needsRebalance: activePlanRaw.rebalanceStatus.needsRebalance,
        completionPct: activePlanRaw.progress.completionPct,
        todayTotalItems: activePlanRaw.progress.todayTotalItems,
        todayCompletedItems: activePlanRaw.progress.todayCompletedItems,
        todayItems: (activePlanRaw.todayQuota?.items ?? []).map((item) => ({
          problemId: normalizeBb02Id(item.problemId, 'task'),
          category: item.category,
          difficulty: item.difficulty,
          patternTag: item.patternTag || null,
          source: item.source,
          estimatedMinutes: item.estimatedMinutes,
          completed: item.completed,
          deepLink: sanitizeRelativeDeepLink(
            `/problem/${encodeURIComponent(item.problemId)}?source=branchbook`,
          ),
        })),
        deepLink: sanitizeRelativeDeepLink('/study-plans'),
      }
    : null

  const openWeaknesses = buildOpenWeaknesses(data.submissions, data.problemMetaById)

  const payload = {
    version: BB02_CONTRACT_VERSION,
    source: 'yeetcode' as const,
    ownerId,
    asOf: new Date(asOfMs).toISOString(),
    validUntil: new Date(validUntilMs).toISOString(),
    timeZone: BB02_DEFAULT_TIMEZONE,
    bb02Totals,
    attempts: attemptAggregates,
    independence: independenceCounts,
    timing: {
      totalActiveMs,
      totalDurationMs,
      averageActiveMs: timedSessionCount > 0 ? Math.round(totalActiveMs / timedSessionCount) : 0,
      averageDurationMs: timedSessionCount > 0 ? Math.round(totalDurationMs / timedSessionCount) : 0,
      timedSessionCount,
    },
    outcomes,
    legacyData: {
      legacySessionCount,
      legacySubmissionCount,
      hasLegacyData: legacySessionCount > 0 || legacySubmissionCount > 0,
    },
    dailyActivityIst,
    reviewQueue: {
      totalSolved: retentionSummary.totalSolved,
      solvedTodayCount: retentionSummary.solvedTodayCount,
      averageRetrievability: retentionSummary.averageRetrievability,
      memoryHealth: retentionSummary.memoryHealth,
      dueCount,
      overdueCount,
      items: retentionSummary.retentionQueue.map(mapSafeReviewItem),
    },
    practiceNext,
    activeStudyPlan,
    openWeaknesses,
    deepLinks: {
      problems: sanitizeRelativeDeepLink('/problems'),
      review: sanitizeRelativeDeepLink('/review'),
      studyPlans: sanitizeRelativeDeepLink('/study-plans'),
      telemetry: sanitizeRelativeDeepLink('/telemetry'),
      practiceNext: practiceNext?.deepLink ?? null,
      activeStudyPlan: activeStudyPlan?.deepLink ?? null,
    },
  }

  assertNoSensitiveFields(payload)
  return payload
}
