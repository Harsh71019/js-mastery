import type { ClientSession, PipelineStage } from 'mongoose'
import { Submission } from '../models/Submission'
import { USER_ID, Verdict } from '../constants'
import { AGGREGATION_MAX_TIME_MS, withAggregateMaxTime, withMaxTime } from '../utils/requestContext'

const MAX_LIST = 20

export interface PracticeAttempt {
  problemId: string
  latestVerdict: string
  lastFailedAt: string | null
  lastAcceptedAt: string | null
}

export interface SolvedSubmissionTelemetry {
  problemId: string
  lastAcceptedAt: string | null
  confidence: 'shaky' | 'solid' | 'mastered' | null
  perceivedDifficulty: 'easy' | 'fair' | 'hard' | null
  approach: 'optimal' | 'brute-force' | 'needed-hint' | null
  usedHint: boolean | null
  viewedSolution: boolean | null
  usedMentor: boolean | null
  failedCount: number
}

export const findAttemptedProblemIds = (userId = USER_ID) =>
  withMaxTime(Submission.distinct('problemId', { userId }))

export const summarizeSolvedTelemetry = (problemIds: readonly string[], userId = USER_ID) => {
  if (problemIds.length === 0) return Promise.resolve<SolvedSubmissionTelemetry[]>([])
  return withAggregateMaxTime(
    Submission.aggregate<SolvedSubmissionTelemetry>([
      { $match: { userId, problemId: { $in: [...problemIds] } } },
      { $sort: { submittedAt: -1, _id: -1 } },
      {
        $group: {
          _id: '$problemId',
          lastAcceptedAt: {
            $max: { $cond: [{ $eq: ['$verdict', Verdict.Accepted] }, '$submittedAt', null] },
          },
          confidence: { $first: '$confidence' },
          perceivedDifficulty: { $first: '$perceivedDifficulty' },
          approach: { $first: '$approach' },
          usedHint: { $first: '$usedHint' },
          viewedSolution: { $first: '$viewedSolution' },
          usedMentor: { $first: '$usedMentor' },
          failedCount: {
            $sum: { $cond: [{ $ne: ['$verdict', Verdict.Accepted] }, 1, 0] },
          },
        },
      },
      {
        $project: {
          _id: 0,
          problemId: '$_id',
          lastAcceptedAt: 1,
          confidence: { $ifNull: ['$confidence', null] },
          perceivedDifficulty: { $ifNull: ['$perceivedDifficulty', null] },
          approach: { $ifNull: ['$approach', null] },
          usedHint: { $ifNull: ['$usedHint', null] },
          viewedSolution: { $ifNull: ['$viewedSolution', null] },
          usedMentor: { $ifNull: ['$usedMentor', null] },
          failedCount: 1,
        },
      },
    ]),
  )
}

export const summarizeRecentAttempts = (since: string, userId = USER_ID) =>
  withAggregateMaxTime(
    Submission.aggregate<PracticeAttempt>([
      { $match: { userId, submittedAt: { $gte: since } } },
      { $sort: { submittedAt: -1, _id: -1 } },
      {
        $group: {
          _id: '$problemId',
          latestVerdict: { $first: '$verdict' },
          lastFailedAt: { $max: { $cond: [{ $ne: ['$verdict', Verdict.Accepted] }, '$submittedAt', null] } },
          lastAcceptedAt: { $max: { $cond: [{ $eq: ['$verdict', Verdict.Accepted] }, '$submittedAt', null] } },
        },
      },
      { $project: { _id: 0, problemId: '$_id', latestVerdict: 1, lastFailedAt: 1, lastAcceptedAt: 1 } },
    ]),
  )

import type {
  DeclaredExternalHelp,
  HelpTimelineEvent,
  SubmittedFileSnapshot,
} from '../utils/attemptHistory'
import type { ExecutionAuthority } from '../utils/independenceRule'

export interface SubmissionData {
  archive?: boolean
  requestHash?: string
  problemId: string
  submissionId: string
  eventKey?: string
  variantId?: string
  attemptNumber?: number
  sessionId?: string
  verdict: string
  code: string
  query?: string
  files?: SubmittedFileSnapshot[]
  outcomeAuthority?: ExecutionAuthority
  practiceMode?: string
  autocompleteEnabled?: boolean | null
  pasteCount?: number
  pasteCharsTotal?: number
  declaredNoOutsideHelp?: boolean | null
  declaredExternalHelp?: DeclaredExternalHelp
  helpTimeline?: HelpTimelineEvent[]
  isFirstAttempt?: boolean
  isFirstPass?: boolean
  isAssistedCompletion?: boolean
  isIndependentRetry?: boolean
  executionTimeMs?: number
  cpuTimeMs?: number
  memoryBytes?: number
  memoryUsageMb?: number
  beatsRuntime?: number
  beatsMemory?: number
  submittedAt: string
  passedTests?: number
  totalTests?: number
  firstFailedTestIndex?: number
  errorType?: string
  errorMessage?: string
  codeLines?: number
  codeChars?: number
  diffLines?: number
  solveDurationMs?: number
  timeToDiagnoseMs?: number
  isRecall?: boolean
  usedHint?: boolean
  viewedSolution?: boolean
  usedMentor?: boolean
}

export interface SubmissionReflectionUpdate {
  confidence?: 'shaky' | 'solid' | 'mastered'
  perceivedDifficulty?: 'easy' | 'fair' | 'hard'
  approach?: 'optimal' | 'brute-force' | 'needed-hint'
}

export interface SubmissionComplexityUpdate {
  selectedTimeComplexity: string
  selectedSpaceComplexity: string
  optimalTimeComplexity: string
  optimalSpaceComplexity: string
  timeComplexityCorrect: boolean
  spaceComplexityCorrect: boolean
  complexityCorrect: boolean
}

export const createOne = async (data: SubmissionData, session?: ClientSession, userId = USER_ID) => {
  const [submission] = await Submission.create([{ userId, ...data }], { session })
  return submission!
}

export const deleteBySubmissionId = (submissionId: string, userId = USER_ID) =>
  Submission.deleteOne({ userId, submissionId })

export const updateReflection = (
  problemId: string,
  submissionId: string,
  reflection: SubmissionReflectionUpdate,
  userId = USER_ID,
) =>
  Submission.findOneAndUpdate(
    { userId, problemId, submissionId },
    { $set: reflection },
    { new: true, projection: { _id: 0, code: 0, __v: 0 } },
  ).lean()

export const updateComplexity = (
  problemId: string,
  submissionId: string,
  complexity: SubmissionComplexityUpdate,
  userId = USER_ID,
) =>
  Submission.findOneAndUpdate(
    { userId, problemId, submissionId },
    { $set: complexity },
    { new: true, projection: { _id: 0, code: 0, __v: 0 } },
  ).lean()

export const findAllByUserForTelemetry = (limit = 1000, signal?: AbortSignal, userId = USER_ID) =>
  withMaxTime(
    Submission.find(
      { userId },
      { _id: 0, code: 0, __v: 0 },
    )
      .sort({ submittedAt: -1 })
      .limit(limit),
    AGGREGATION_MAX_TIME_MS,
    signal,
  ).lean()

export const findBySubmissionId = (submissionId: string, session?: ClientSession, userId = USER_ID) =>
  withMaxTime(
    Submission.findOne({ userId, submissionId }, null, { session }).select('+requestHash'),
  ).lean()

export const findByEventKey = (eventKey: string, session?: ClientSession, userId = USER_ID) =>
  withMaxTime(
    Submission.findOne({ userId, eventKey }, null, { session }).select('+requestHash'),
  ).lean()

export const findByProblemAndVariant = (
  problemId: string,
  variantId?: string,
  userId = USER_ID,
  session?: ClientSession,
) =>
  withMaxTime(
    Submission.find(
      {
        userId,
        problemId,
        ...(variantId ? { variantId } : {}),
      },
      { _id: 0, code: 0, query: 0, files: 0, __v: 0 },
      { session },
    )
      .sort({ submittedAt: 1, _id: 1 })
      .limit(200),
  ).lean()

export const findByProblem = (problemId: string, userId = USER_ID) =>
  withMaxTime(
    Submission.find(
      { userId, problemId },
      { _id: 0, code: 0, __v: 0 },
    )
      .sort({ submittedAt: -1 })
      .limit(MAX_LIST),
  ).lean()

export const findOne = (problemId: string, submissionId: string, userId = USER_ID) =>
  withMaxTime(
    Submission.findOne(
      { userId, problemId, submissionId },
      { _id: 0, __v: 0 },
    ),
  ).lean()

export const findAcceptedByProblem = (problemId: string) =>
  withMaxTime(
    Submission.find(
      { problemId, verdict: Verdict.Accepted },
      { _id: 0, executionTimeMs: 1, memoryUsageMb: 1, submittedAt: 1 },
    )
      .sort({ submittedAt: -1 })
      .limit(500),
  ).lean()

export const findUserAcceptedTimings = (problemId: string, session?: ClientSession, userId = USER_ID) =>
  withMaxTime(
    Submission.find(
      { userId, problemId, verdict: Verdict.Accepted },
      {
        _id: 0,
        submissionId: 1,
        submittedAt: 1,
        solveDurationMs: 1,
        isRecall: 1,
        usedHint: 1,
        viewedSolution: 1,
        executionTimeMs: 1,
      },
      { session },
    )
      .sort({ submittedAt: 1, _id: 1 })
      .limit(200),
  ).lean()

export interface BeatsFacetResult {
  totalAccepted: number
  slowerCount: number
  higherMemoryCount: number
}

export const computeBeatsFacet = async (
  problemId: string,
  executionTimeMs?: number,
  memoryUsageMb?: number,
  session?: ClientSession,
): Promise<BeatsFacetResult> => {
  const facets: Record<string, PipelineStage.FacetPipelineStage[]> = {
    total: [{ $count: 'count' }],
  }
  if (typeof executionTimeMs === 'number') {
    facets.slower = [
      { $match: { executionTimeMs: { $gt: executionTimeMs } } },
      { $count: 'count' },
    ]
  }
  if (typeof memoryUsageMb === 'number') {
    facets.higherMemory = [
      { $match: { memoryUsageMb: { $gt: memoryUsageMb } } },
      { $count: 'count' },
    ]
  }

  const agg = withAggregateMaxTime(
    Submission.aggregate<{
      total: Array<{ count: number }>
      slower?: Array<{ count: number }>
      higherMemory?: Array<{ count: number }>
    }>([
      { $match: { problemId, verdict: Verdict.Accepted } },
      { $facet: facets },
    ]),
  )
  if (session) agg.session(session)

  const [row] = await agg
  return {
    totalAccepted: row?.total?.[0]?.count ?? 0,
    slowerCount: row?.slower?.[0]?.count ?? 0,
    higherMemoryCount: row?.higherMemory?.[0]?.count ?? 0,
  }
}

export interface DistributionBucketRow {
  _id: number | 'overflow'
  count: number
}

export interface ProblemDistributionFacetResult {
  totalAccepted: number
  runtimeBuckets: DistributionBucketRow[]
  memoryBuckets: DistributionBucketRow[]
  sortedRuntimes: number[]
  bestMemoryMb: number | null
}

export const aggregateProblemDistribution = async (
  problemId: string,
): Promise<ProblemDistributionFacetResult> => {
  const [row] = await withAggregateMaxTime(
    Submission.aggregate<{
      total: Array<{ count: number }>
      runtimeBuckets: DistributionBucketRow[]
      memoryBuckets: DistributionBucketRow[]
      runtimeStats: Array<{ values: number[] }>
      memoryStats: Array<{ bestMemoryMb: number | null }>
    }>([
      { $match: { problemId, verdict: Verdict.Accepted } },
      { $sort: { submittedAt: -1 } },
      { $limit: 500 },
      {
        $facet: {
          total: [{ $count: 'count' }],
          runtimeBuckets: [
            { $match: { executionTimeMs: { $type: 'number' } } },
            {
              $bucket: {
                groupBy: '$executionTimeMs',
                boundaries: [0, 5, 15, 30, 60, 100, 200],
                default: 'overflow',
                output: { count: { $sum: 1 } },
              },
            },
          ],
          memoryBuckets: [
            { $match: { memoryUsageMb: { $type: 'number' } } },
            {
              $bucket: {
                groupBy: '$memoryUsageMb',
                boundaries: [0, 45, 48, 52, 56, 62],
                default: 'overflow',
                output: { count: { $sum: 1 } },
              },
            },
          ],
          runtimeStats: [
            { $match: { executionTimeMs: { $type: 'number' } } },
            { $sort: { executionTimeMs: 1 } },
            { $group: { _id: null, values: { $push: '$executionTimeMs' } } },
          ],
          memoryStats: [
            { $match: { memoryUsageMb: { $type: 'number' } } },
            { $group: { _id: null, bestMemoryMb: { $min: '$memoryUsageMb' } } },
          ],
        },
      },
    ]),
  )

  return {
    totalAccepted: row?.total?.[0]?.count ?? 0,
    runtimeBuckets: row?.runtimeBuckets ?? [],
    memoryBuckets: row?.memoryBuckets ?? [],
    sortedRuntimes: row?.runtimeStats?.[0]?.values ?? [],
    bestMemoryMb: row?.memoryStats?.[0]?.bestMemoryMb ?? null,
  }
}

export const countAccepted = (problemId: string, session?: ClientSession) =>
  withMaxTime(Submission.countDocuments({ problemId, verdict: Verdict.Accepted }, { session }))

export const countSlower = (problemId: string, executionTimeMs: number, session?: ClientSession) =>
  withMaxTime(
    Submission.countDocuments({
      problemId,
      verdict: Verdict.Accepted,
      executionTimeMs: { $gt: executionTimeMs },
    }, { session }),
  )

export const countHigherMemory = (problemId: string, memoryUsageMb: number, session?: ClientSession) =>
  withMaxTime(
    Submission.countDocuments({
      problemId,
      verdict: Verdict.Accepted,
      memoryUsageMb: { $gt: memoryUsageMb },
    }, { session }),
  )
