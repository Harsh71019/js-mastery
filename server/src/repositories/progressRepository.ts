import { Error as MongooseError, type ClientSession } from 'mongoose'
import { Progress } from '../models/Progress'
import { UserProblemProgress, type UserProblemProgressDoc } from '../models/UserProblemProgress'
import { USER_ID } from '../constants'
import { withMaxTime } from '../utils/requestContext'

export const PROBLEM_PROGRESS_SUMMARY_PROJECTION = {
  _id: 0,
  __v: 0,
  userId: 0,
  createdAt: 0,
  updatedAt: 0,
  acceptedCode: 0,
} as const

export const PROBLEM_PROGRESS_FULL_PROJECTION = {
  _id: 0,
  __v: 0,
  userId: 0,
  createdAt: 0,
  updatedAt: 0,
} as const

export interface ProblemProgressQueryOptions {
  includeAcceptedCode?: boolean
  session?: ClientSession
}

export interface DueReviewRecord {
  problemId: string
  title?: string
  category?: string
  difficulty?: string
  solvedAt?: string
  nextReviewDue?: string
  reviewInterval?: number
  recallCount?: number
}

export interface ExecutionTimeRecord {
  problemId: string
  title?: string
  category?: string
  difficulty?: string
  executionTimeMs: number
  solvedAt?: string
}

export interface SolvedSummaryRecord {
  problemId: string
  solvedAt: string
  attempts?: number
}

const isDuplicateKeyError = (error: unknown): boolean =>
  Boolean(error && typeof error === 'object' && 'code' in error && (error as { code?: unknown }).code === 11000)

export const findOrCreate = async (session?: ClientSession, userId = USER_ID) => {
  const existing = await Progress.findOne({ userId }, null, { session })
  if (existing) return existing

  return Progress.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId } },
    { upsert: true, new: true, timestamps: false, session },
  ).orFail()
}

// Re-read and recompute on a version conflict. MongoDB handles transaction retries.
export async function retryProgressWrite<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation()
    } catch (error) {
      if (!(error instanceof MongooseError.VersionError) || attempt >= 9) throw error
    }
  }
}

export const resetOne = async (userId = USER_ID) => {
  const [progress] = await Promise.all([
    Progress.findOneAndUpdate(
      { userId },
      {
        $inc: { __v: 1 },
        $set: {
          solvedProblems:           {},
          lastActiveDate:           '',
          currentStreak:            0,
          longestStreak:            0,
          dismissedBackupMilestone: 0,
          dailyStreak:              0,
          longestDailyStreak:       0,
          lastDailySolvedAt:        null,
          completedDailies:         [],
          readArticles:             [],
          bookmarkedArticles:       [],
          readingStreak:            0,
          longestReadingStreak:     0,
          lastArticleReadAt:        null,
          readingHistory:           [],
          articleNotes:             {},
          articleQuizScores:        {},
        },
      },
      { upsert: true },
    ),
    UserProblemProgress.deleteMany({ userId }),
  ])
  return progress
}

export const replaceProgress = (data: Record<string, unknown>, userId = USER_ID) =>
  Progress.findOneAndUpdate(
    { userId },
    { $set: { ...data, solvedProblems: {} }, $inc: { __v: 1 } },
    { upsert: true, new: true, runValidators: true },
  )

export const replaceAllProblemProgress = async (
  entries: Record<string, Record<string, unknown>>,
  userId = USER_ID,
) => {
  await UserProblemProgress.deleteMany({ userId })
  const docs = Object.entries(entries).map(([problemId, entry]) => ({
    ...entry,
    userId,
    problemId,
  }))
  if (docs.length === 0) return []
  await UserProblemProgress.insertMany(docs, { ordered: false })
  return findAllProblemProgress({}, userId)
}

export const findOne = (userId = USER_ID) =>
  withMaxTime(Progress.findOne({ userId }))

export const findOneLean = (userId = USER_ID) =>
  withMaxTime(Progress.findOne({ userId }, { solvedProblems: 0 })).lean()

export const findProblemProgress = (
  problemId: string,
  options: ProblemProgressQueryOptions = {},
  userId = USER_ID,
) => {
  const projection = options.includeAcceptedCode
    ? PROBLEM_PROGRESS_FULL_PROJECTION
    : PROBLEM_PROGRESS_SUMMARY_PROJECTION
  return withMaxTime(
    UserProblemProgress.findOne(
      { userId, problemId },
      projection,
      { session: options.session },
    ),
  ).lean<UserProblemProgressDoc | null>()
}

export const findAllProblemProgress = (
  options: ProblemProgressQueryOptions = {},
  userId = USER_ID,
) => {
  const projection = options.includeAcceptedCode
    ? PROBLEM_PROGRESS_FULL_PROJECTION
    : PROBLEM_PROGRESS_SUMMARY_PROJECTION
  return withMaxTime(
    UserProblemProgress.find(
      { userId },
      projection,
      { session: options.session },
    ),
  ).lean<UserProblemProgressDoc[]>()
}

export const upsertProblemProgress = async (
  problemId: string,
  update: Record<string, unknown>,
  session?: ClientSession,
  userId = USER_ID,
) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await UserProblemProgress.findOneAndUpdate(
        { userId, problemId },
        update,
        { upsert: true, new: true, runValidators: true, session },
      ).lean<UserProblemProgressDoc>()
    } catch (error) {
      if (!isDuplicateKeyError(error) || attempt >= 3) throw error
    }
  }
}

export const updateProblemProgress = (
  problemId: string,
  update: Record<string, unknown>,
  session?: ClientSession,
  userId = USER_ID,
) =>
  UserProblemProgress.findOneAndUpdate(
    { userId, problemId, solvedAt: { $nin: ['', null] } },
    update,
    { new: true, runValidators: true, session },
  ).lean<UserProblemProgressDoc | null>()

export const findTrackedProblemIds = async (userId = USER_ID): Promise<string[]> =>
  withMaxTime(UserProblemProgress.distinct('problemId', { userId }))

export const findSolvedProblemIds = async (userId = USER_ID): Promise<string[]> =>
  withMaxTime(
    UserProblemProgress.distinct('problemId', {
      userId,
      solvedAt: { $nin: ['', null] },
    }),
  )

export const findSolvedProblemSummaries = (userId = USER_ID): Promise<SolvedSummaryRecord[]> =>
  withMaxTime(
    UserProblemProgress.find(
      { userId, solvedAt: { $nin: ['', null] } },
      { _id: 0, problemId: 1, solvedAt: 1, attempts: 1 },
    ),
  ).lean<SolvedSummaryRecord[]>()

export const findDueReviews = (today: string, userId = USER_ID): Promise<DueReviewRecord[]> =>
  withMaxTime(
    UserProblemProgress.find(
      {
        userId,
        solvedAt: { $nin: ['', null] },
        $or: [
          { nextReviewDue: { $lte: today } },
          { nextReviewDue: { $exists: false } },
          { nextReviewDue: null },
        ],
      },
      {
        _id: 0,
        problemId: 1,
        title: 1,
        category: 1,
        difficulty: 1,
        solvedAt: 1,
        nextReviewDue: 1,
        reviewInterval: 1,
        recallCount: 1,
      },
    ),
  ).lean<DueReviewRecord[]>()

export const findExecutionTimeRecords = (userId = USER_ID): Promise<ExecutionTimeRecord[]> =>
  withMaxTime(
    UserProblemProgress.find(
      {
        userId,
        executionTimeMs: { $type: 'number' },
      },
      {
        _id: 0,
        problemId: 1,
        title: 1,
        category: 1,
        difficulty: 1,
        executionTimeMs: 1,
        solvedAt: 1,
      },
    ),
  ).lean<ExecutionTimeRecord[]>()
