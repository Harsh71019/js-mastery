import type { ClientSession } from 'mongoose'
import { Submission } from '../models/Submission'
import { USER_ID, Verdict } from '../constants'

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

export const findAttemptedProblemIds = () =>
  Submission.distinct('problemId', { userId: USER_ID })

export const summarizeSolvedTelemetry = (problemIds: readonly string[]) => {
  if (problemIds.length === 0) return Promise.resolve<SolvedSubmissionTelemetry[]>([])
  return Submission.aggregate<SolvedSubmissionTelemetry>([
    { $match: { userId: USER_ID, problemId: { $in: [...problemIds] } } },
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
  ])
}

export const summarizeRecentAttempts = (since: string) =>
  Submission.aggregate<PracticeAttempt>([
    { $match: { userId: USER_ID, submittedAt: { $gte: since } } },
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
  ])

export interface SubmissionData {
  archive?: boolean
  requestHash?: string
  problemId: string
  submissionId: string
  sessionId?: string
  verdict: string
  code: string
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

export const createOne = async (data: SubmissionData, session?: ClientSession) => {
  const [submission] = await Submission.create([{ userId: USER_ID, ...data }], { session })
  return submission!
}

export const deleteBySubmissionId = (submissionId: string) =>
  Submission.deleteOne({ userId: USER_ID, submissionId })

export const updateReflection = (
  problemId: string,
  submissionId: string,
  reflection: SubmissionReflectionUpdate,
) =>
  Submission.findOneAndUpdate(
    { userId: USER_ID, problemId, submissionId },
    { $set: reflection },
    { new: true, projection: { _id: 0, code: 0, __v: 0 } },
  ).lean()

export const updateComplexity = (
  problemId: string,
  submissionId: string,
  complexity: SubmissionComplexityUpdate,
) =>
  Submission.findOneAndUpdate(
    { userId: USER_ID, problemId, submissionId },
    { $set: complexity },
    { new: true, projection: { _id: 0, code: 0, __v: 0 } },
  ).lean()

export const findAllByUserForTelemetry = (limit = 1000) =>
  Submission.find(
    { userId: USER_ID },
    { _id: 0, code: 0, __v: 0 },
  )
    .sort({ submittedAt: -1 })
    .limit(limit)
    .lean()

export const findBySubmissionId = (submissionId: string, session?: ClientSession) =>
  Submission.findOne({ userId: USER_ID, submissionId }, null, { session })
    .select('+requestHash')
    .lean()

export const findByProblem = (problemId: string) =>
  Submission.find(
    { userId: USER_ID, problemId },
    { _id: 0, code: 0, __v: 0 },
  )
    .sort({ submittedAt: -1 })
    .limit(MAX_LIST)
    .lean()

export const findOne = (problemId: string, submissionId: string) =>
  Submission.findOne(
    { userId: USER_ID, problemId, submissionId },
    { _id: 0, __v: 0 },
  ).lean()

export const findAcceptedByProblem = (problemId: string) =>
  Submission.find(
    { problemId, verdict: Verdict.Accepted },
    { _id: 0, executionTimeMs: 1, memoryUsageMb: 1, submittedAt: 1 },
  )
    .sort({ submittedAt: -1 })
    .limit(500)
    .lean()

export const findUserAcceptedTimings = (problemId: string, session?: ClientSession) =>
  Submission.find(
    { userId: USER_ID, problemId, verdict: Verdict.Accepted },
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
    .limit(200)
    .lean()

export const countAccepted = (problemId: string, session?: ClientSession) =>
  Submission.countDocuments({ problemId, verdict: Verdict.Accepted }, { session })

export const countSlower = (problemId: string, executionTimeMs: number, session?: ClientSession) =>
  Submission.countDocuments({
    problemId,
    verdict: Verdict.Accepted,
    executionTimeMs: { $gt: executionTimeMs },
  }, { session })

export const countHigherMemory = (problemId: string, memoryUsageMb: number, session?: ClientSession) =>
  Submission.countDocuments({
    problemId,
    verdict: Verdict.Accepted,
    memoryUsageMb: { $gt: memoryUsageMb },
  }, { session })
