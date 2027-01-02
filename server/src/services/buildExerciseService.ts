import { Verdict } from '../constants'
import { BadRequestError, NotFoundError } from '../middleware/AppError'
import { BuildExercise } from '../models/BuildExercise'
import { CodingSession } from '../models/CodingSession'
import { Problem } from '../models/Problem'
import { Submission } from '../models/Submission'
import { UserProblemProgress } from '../models/UserProblemProgress'
import * as buildExerciseRepo from '../repositories/buildExerciseRepository'
import { getReviewQueue } from './progressService'
import type {
  BuildExerciseInput,
  ListBuildExercisesQuery,
} from '../types/schemas/buildExerciseSchemas'
import {
  detectPrerequisiteCycles,
  sanitizePublicBuildExercise,
  validateBuildExercise,
  validateReferenceSolution,
  type PublicBuildExercise,
} from '../utils/buildExerciseValidation'
import {
  durationBucketForMinutes,
  durationFilterToMongo,
  escapeRegexLiteral,
  getBuildRuntimeDescriptors,
  getEnabledBuildRuntimes,
  type BuildDurationBucket,
  type BuildReadinessFilter,
  type BuildRuntimeDescriptor,
} from '../utils/buildLaunch'
import { withAggregateMaxTime, withMaxTime } from '../utils/requestContext'
import { isMastered } from '../utils/review'

export interface PublicBuildExerciseListResult {
  exercises: PublicBuildExercise[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface ReviewHubDueItem {
  id: string
  title: string
  category: string
  difficulty: string
  nextReviewDue: string
  reviewInterval: number
  daysOverdue: number
  isRecallDue: boolean
  recallCount: number
  estimatedMinutes: number
  durationBucket: BuildDurationBucket
  readiness: BuildReadinessFilter
  skill: string
  targetType: 'problem'
  launchUrl: string
}

export interface ReviewHubMistakeItem {
  id: string
  title: string
  category: string
  difficulty: string
  latestVerdict: string
  failureCount: number
  assisted: boolean
  lastAttemptAt: string
  estimatedMinutes: number
  durationBucket: BuildDurationBucket
  readiness: 'needs_review'
  skill: string
  targetType: 'problem'
  launchUrl: string
}

export interface ReviewHubAssessmentItem {
  id: string
  title: string
  category: string
  difficulty: string
  runtime: string
  reason: string
  estimatedMinutes: number
  durationBucket: BuildDurationBucket
  readiness: 'ready' | 'unavailable' | 'needs_review'
  skill: string
  targetType: 'problem' | 'build_exercise'
  variantId?: string
  available: boolean
  launchUrl: string
}

export interface ReviewHubResponse {
  dueToday: ReviewHubDueItem[]
  myMistakes: ReviewHubMistakeItem[]
  independentAssessments: ReviewHubAssessmentItem[]
}

const normalizeDifficulty = (raw?: string | null): 'easy' | 'medium' | 'hard' => {
  const lower = (raw ?? 'easy').toLowerCase()
  if (lower === 'hard') return 'hard'
  if (lower === 'medium') return 'medium'
  return 'easy'
}

export const listBuildRuntimes = async (
  signal?: AbortSignal,
): Promise<BuildRuntimeDescriptor[]> => {
  const countRows = await buildExerciseRepo.countPublishedByRuntime(signal)
  const countMap = new Map<string, number>()
  for (const row of countRows) {
    countMap.set(row.runtime, row.count)
  }
  return getBuildRuntimeDescriptors(process.env.BUILD_ENABLED_RUNTIMES, countMap)
}

export const listPublishedExercises = async (
  query: ListBuildExercisesQuery,
  signal?: AbortSignal,
  userId?: string,
): Promise<PublicBuildExerciseListResult> => {
  const page = query.page ?? 1
  const limit = query.limit ?? 20
  const skip = (page - 1) * limit

  const filter: Record<string, unknown> = { status: 'published' }
  if (query.runtime) filter.runtime = query.runtime
  if (query.difficulty) filter.difficulty = query.difficulty
  if (query.skillId) filter.skillIds = query.skillId
  else if (query.skill) {
    filter.skillIds = new RegExp(escapeRegexLiteral(query.skill), 'i')
  }
  if (query.transferFamily) filter.transferFamily = query.transferFamily
  if (query.duration) {
    filter.targetTimeMinutes = durationFilterToMongo(query.duration)
  }

  const searchTerm = (query.q ?? query.search)?.trim()
  if (searchTerm) {
    const pattern = new RegExp(escapeRegexLiteral(searchTerm), 'i')
    filter.$or = [
      { title: pattern },
      { summary: pattern },
      { skillIds: pattern },
      { transferFamily: pattern },
    ]
  }

  if (query.readiness) {
    const enabled = Array.from(getEnabledBuildRuntimes(process.env.BUILD_ENABLED_RUNTIMES))
    if (query.readiness === 'ready') {
      if (filter.runtime) {
        if (!enabled.includes(filter.runtime as (typeof enabled)[number])) {
          return {
            exercises: [],
            pagination: { page, limit, total: 0, totalPages: 1 },
          }
        }
      } else {
        filter.runtime = { $in: enabled }
      }
    } else if (query.readiness === 'unavailable') {
      if (filter.runtime) {
        if (enabled.includes(filter.runtime as (typeof enabled)[number])) {
          return {
            exercises: [],
            pagination: { page, limit, total: 0, totalPages: 1 },
          }
        }
      } else {
        filter.runtime = { $nin: enabled }
      }
    } else if (userId && (query.readiness === 'needs_review' || query.readiness === 'mastered')) {
      const progressDocs = await withMaxTime(
        UserProblemProgress.find(
          { userId },
          { _id: 0, problemId: 1, solvedAt: 1, reviewInterval: 1, nextReviewDue: 1 },
        ),
        undefined,
        signal,
      ).lean()
      const today = new Date().toISOString().slice(0, 10)
      const matchingIds = progressDocs
        .filter((doc) => {
          const interval = doc.reviewInterval ?? 1
          if (query.readiness === 'mastered') {
            return Boolean(doc.solvedAt) && isMastered(interval)
          }
          return !doc.solvedAt || (typeof doc.nextReviewDue === 'string' && doc.nextReviewDue <= today)
        })
        .map((doc) => doc.problemId)
      if (matchingIds.length === 0) {
        return {
          exercises: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
        }
      }
      filter.id = { $in: matchingIds }
    }
  }

  const [docs, total] = await buildExerciseRepo.findPublicList(filter, skip, limit, signal)
  const exercises = docs.map((doc) =>
    sanitizePublicBuildExercise(doc as unknown as Record<string, unknown>),
  )

  return {
    exercises,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  }
}

export const getReviewHub = async (
  userId: string,
  signal?: AbortSignal,
): Promise<ReviewHubResponse> => {
  const enabledRuntimes = getEnabledBuildRuntimes(process.env.BUILD_ENABLED_RUNTIMES)

  const [reviewQueue, mistakeRows, assistedSessions, buildCandidates] = await Promise.all([
    getReviewQueue(userId),
    withAggregateMaxTime(
      Submission.aggregate<{
        _id: string
        latestVerdict: string
        latestSubmittedAt: string
        failureCount: number
        hasAssistedAccepted: boolean
      }>([
        { $match: { userId } },
        { $sort: { submittedAt: -1, _id: -1 } },
        {
          $group: {
            _id: '$problemId',
            latestVerdict: { $first: '$verdict' },
            latestSubmittedAt: { $first: '$submittedAt' },
            failureCount: {
              $sum: { $cond: [{ $ne: ['$verdict', Verdict.Accepted] }, 1, 0] },
            },
            hasAssistedAccepted: {
              $max: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$verdict', Verdict.Accepted] },
                      {
                        $or: [
                          { $eq: ['$isAssistedCompletion', true] },
                          { $eq: ['$usedHint', true] },
                          { $eq: ['$viewedSolution', true] },
                          { $eq: ['$usedMentor', true] },
                        ],
                      },
                    ],
                  },
                  true,
                  false,
                ],
              },
            },
          },
        },
        {
          $match: {
            $or: [
              { latestVerdict: { $ne: Verdict.Accepted } },
              { hasAssistedAccepted: true },
            ],
          },
        },
        { $sort: { latestSubmittedAt: -1 } },
        { $limit: 50 },
      ]),
    ),
    withMaxTime(
      CodingSession.find(
        {
          userId,
          $or: [
            { 'independenceAssessment.status': 'assisted' },
            { viewedSolutionBeforeSolve: true },
            { solved: true, solvedIndependently: false },
          ],
        },
        {
          _id: 0,
          problemId: 1,
          problemTitle: 1,
          category: 1,
          difficulty: 1,
          patternTag: 1,
          exerciseKind: 1,
          variantId: 1,
          startedAt: 1,
          endedAt: 1,
          independenceAssessment: 1,
        },
      )
        .sort({ endedAt: -1 })
        .limit(30),
      undefined,
      signal,
    ).lean(),
    withMaxTime(
      BuildExercise.find(
        {
          status: 'published',
          'allowedTools.modes': 'independent',
        },
        {
          _id: 0,
          id: 1,
          title: 1,
          runtime: 1,
          difficulty: 1,
          skillIds: 1,
          targetTimeMinutes: 1,
          transferFamily: 1,
          variants: 1,
        },
      )
        .sort({ runtime: 1, difficulty: 1, id: 1 })
        .limit(24),
      undefined,
      signal,
    ).lean(),
  ])

  // Enrich problem IDs in a single query
  const problemIdSet = new Set<string>()
  for (const item of reviewQueue.due) problemIdSet.add(item.id)
  for (const row of mistakeRows) problemIdSet.add(row._id)
  for (const sess of assistedSessions) {
    if (sess.exerciseKind !== 'build') problemIdSet.add(sess.problemId)
  }

  const problemDocs = problemIdSet.size > 0
    ? await withMaxTime(
        Problem.find(
          { id: { $in: Array.from(problemIdSet) } },
          { _id: 0, id: 1, title: 1, category: 1, difficulty: 1, patternTag: 1, estimatedMinutes: 1 },
        ),
        undefined,
        signal,
      ).lean()
    : []

  const problemMap = new Map(problemDocs.map((p) => [p.id, p]))

  const dueToday: ReviewHubDueItem[] = reviewQueue.due.map((item) => {
    const meta = problemMap.get(item.id)
    const estimatedMinutes = typeof meta?.estimatedMinutes === 'number' && meta.estimatedMinutes > 0
      ? meta.estimatedMinutes
      : 15
    return {
      ...item,
      estimatedMinutes,
      durationBucket: durationBucketForMinutes(estimatedMinutes),
      readiness: isMastered(item.reviewInterval) ? 'mastered' : 'needs_review',
      skill: meta?.patternTag ?? item.category ?? 'general',
      targetType: 'problem',
      launchUrl: `/problem/${item.id}${item.isRecallDue ? '?mode=recall' : ''}`,
    }
  })

  const myMistakes: ReviewHubMistakeItem[] = mistakeRows.map((row) => {
    const meta = problemMap.get(row._id)
    const estimatedMinutes = typeof meta?.estimatedMinutes === 'number' && meta.estimatedMinutes > 0
      ? meta.estimatedMinutes
      : 15
    return {
      id: row._id,
      title: meta?.title ?? row._id,
      category: meta?.category ?? 'general',
      difficulty: normalizeDifficulty(meta?.difficulty),
      latestVerdict: row.latestVerdict,
      failureCount: row.failureCount,
      assisted: row.hasAssistedAccepted,
      lastAttemptAt: row.latestSubmittedAt,
      estimatedMinutes,
      durationBucket: durationBucketForMinutes(estimatedMinutes),
      readiness: 'needs_review',
      skill: meta?.patternTag ?? meta?.category ?? 'general',
      targetType: 'problem',
      launchUrl: `/problem/${row._id}`,
    }
  })

  const seenAssessmentKeys = new Set<string>()
  const independentAssessments: ReviewHubAssessmentItem[] = []

  for (const sess of assistedSessions) {
    const targetType = sess.exerciseKind === 'build' ? 'build_exercise' : 'problem'
    const key = `${targetType}:${sess.problemId}`
    if (seenAssessmentKeys.has(key)) continue
    seenAssessmentKeys.add(key)

    const meta = targetType === 'problem' ? problemMap.get(sess.problemId) : undefined
    const estimatedMinutes = typeof meta?.estimatedMinutes === 'number' && meta.estimatedMinutes > 0
      ? meta.estimatedMinutes
      : 20

    independentAssessments.push({
      id: sess.problemId,
      title: meta?.title ?? sess.problemTitle ?? sess.problemId,
      category: meta?.category ?? sess.category ?? 'general',
      difficulty: normalizeDifficulty(meta?.difficulty ?? sess.difficulty),
      runtime: targetType === 'build_exercise' ? 'build' : 'javascript',
      reason: 'Previously completed with hints or solution — retry independently.',
      estimatedMinutes,
      durationBucket: durationBucketForMinutes(estimatedMinutes),
      readiness: 'needs_review',
      skill: meta?.patternTag ?? sess.patternTag ?? meta?.category ?? 'general',
      targetType,
      variantId: sess.variantId ?? 'primary',
      available: true,
      launchUrl:
        targetType === 'build_exercise'
          ? `/build/exercise/${sess.problemId}?mode=independent`
          : `/problem/${sess.problemId}?mode=independent`,
    })
  }

  for (const ex of buildCandidates) {
    const key = `build_exercise:${ex.id}`
    if (seenAssessmentKeys.has(key)) continue
    seenAssessmentKeys.add(key)

    const variants = Array.isArray(ex.variants)
      ? (ex.variants as Array<{ variantId?: string; kind?: string }>)
      : []
    const reassessmentVariant =
      variants.find((v) => v.kind === 'reassessment') ??
      variants.find((v) => v.kind === 'transfer') ??
      variants[0]
    const available = enabledRuntimes.has(ex.runtime)
    const minutes = typeof ex.targetTimeMinutes === 'number' && ex.targetTimeMinutes > 0
      ? ex.targetTimeMinutes
      : 25
    const firstSkill = Array.isArray(ex.skillIds) && ex.skillIds[0] ? ex.skillIds[0] : ex.transferFamily

    independentAssessments.push({
      id: ex.id,
      title: ex.title,
      category: ex.runtime,
      difficulty: normalizeDifficulty(ex.difficulty),
      runtime: ex.runtime,
      reason:
        reassessmentVariant?.kind === 'reassessment'
          ? 'Independent reassessment variant available.'
          : reassessmentVariant?.kind === 'transfer'
            ? 'Transfer check variant available for independent verification.'
            : 'Independent build verification ready.',
      estimatedMinutes: minutes,
      durationBucket: durationBucketForMinutes(minutes),
      readiness: available ? 'ready' : 'unavailable',
      skill: firstSkill ?? ex.runtime,
      targetType: 'build_exercise',
      variantId: reassessmentVariant?.variantId ?? 'primary',
      available,
      launchUrl: `/build/exercise/${ex.id}?mode=independent`,
    })
  }

  return {
    dueToday,
    myMistakes,
    independentAssessments,
  }
}

export const getPublishedExerciseById = async (
  id: string,
  signal?: AbortSignal,
): Promise<PublicBuildExercise> => {
  const doc = await buildExerciseRepo.findPublicById(id, signal)
  if (!doc) {
    throw new NotFoundError(`Build exercise "${id}" not found`)
  }
  return sanitizePublicBuildExercise(doc as unknown as Record<string, unknown>)
}

const formatIssues = (issues: ReadonlyArray<{ field: string; message: string }>): string =>
  issues.map((i) => `${i.field}: ${i.message}`).join('; ')

const assertNoPrerequisiteCycle = async (
  candidate: Pick<BuildExerciseInput, 'id' | 'prerequisiteExerciseIds'>,
): Promise<void> => {
  const existing = await buildExerciseRepo.findAllPrerequisiteLinks()
  const nodeMap = new Map<string, { id: string; prerequisiteExerciseIds: string[] }>()
  for (const row of existing) {
    nodeMap.set(row.id, {
      id: row.id,
      prerequisiteExerciseIds: Array.isArray(row.prerequisiteExerciseIds)
        ? row.prerequisiteExerciseIds
        : [],
    })
  }
  nodeMap.set(candidate.id, {
    id: candidate.id,
    prerequisiteExerciseIds: candidate.prerequisiteExerciseIds,
  })

  const cycles = detectPrerequisiteCycles(Array.from(nodeMap.values()))
  if (cycles.length > 0) {
    const formatted = cycles.map((c) => c.join(' -> ')).join('; ')
    throw new BadRequestError(`Circular prerequisite link detected: ${formatted}`)
  }
}

export const createOrReplaceExercise = async (
  input: unknown,
  expectedId?: string,
) => {
  const validation = validateBuildExercise(input)
  if (!validation.valid || !validation.data) {
    throw new BadRequestError(formatIssues(validation.issues))
  }
  const exercise = validation.data
  if (expectedId && exercise.id !== expectedId) {
    throw new BadRequestError(`Exercise id mismatch: URL "${expectedId}" vs body "${exercise.id}"`)
  }

  await assertNoPrerequisiteCycle(exercise)
  const saved = await buildExerciseRepo.upsertExercise(exercise)
  return sanitizePublicBuildExercise(
    saved as unknown as Record<string, unknown>,
    exercise.privateChecks.length,
  )
}

export const upsertReferenceSolution = async (
  exerciseId: string,
  variantId: string,
  input: unknown,
) => {
  const exerciseDoc = await buildExerciseRepo.findFullById(exerciseId)
  if (!exerciseDoc) {
    throw new NotFoundError(`Build exercise "${exerciseId}" not found`)
  }

  const exerciseValidation = validateBuildExercise(exerciseDoc)
  if (!exerciseValidation.valid || !exerciseValidation.data) {
    throw new BadRequestError(`Stored exercise "${exerciseId}" is invalid`)
  }

  const candidate =
    input && typeof input === 'object' && !Array.isArray(input)
      ? { ...(input as Record<string, unknown>), exerciseId, variantId }
      : input

  const solutionValidation = validateReferenceSolution(candidate, exerciseValidation.data)
  if (!solutionValidation.valid || !solutionValidation.data) {
    throw new BadRequestError(formatIssues(solutionValidation.issues))
  }

  return buildExerciseRepo.upsertReferenceSolution(solutionValidation.data)
}

export const getReferenceSolution = async (
  exerciseId: string,
  variantId: string,
  signal?: AbortSignal,
) => {
  const solution = await buildExerciseRepo.findReferenceSolution(exerciseId, variantId, signal)
  if (!solution) {
    throw new NotFoundError(
      `Reference solution not found for exercise "${exerciseId}" variant "${variantId}"`,
    )
  }
  return solution
}
