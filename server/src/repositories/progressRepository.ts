import { Error as MongooseError, type ClientSession } from 'mongoose'
import { Progress } from '../models/Progress'
import { UserProblemProgress, type UserProblemProgressDoc } from '../models/UserProblemProgress'
import { USER_ID } from '../constants'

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

export const findOrCreate = async (session?: ClientSession) => {
  const existing = await Progress.findOne({ userId: USER_ID }, null, { session })
  if (existing) return existing

  return Progress.findOneAndUpdate(
    { userId: USER_ID },
    { $setOnInsert: { userId: USER_ID } },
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

export const resetOne = async () => {
  const [progress] = await Promise.all([
    Progress.findOneAndUpdate(
      { userId: USER_ID },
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
    UserProblemProgress.deleteMany({ userId: USER_ID }),
  ])
  return progress
}

export const replaceProgress = (data: Record<string, unknown>) =>
  Progress.findOneAndUpdate(
    { userId: USER_ID },
    { $set: { ...data, solvedProblems: {} }, $inc: { __v: 1 } },
    { upsert: true, new: true, runValidators: true },
  )

export const replaceAllProblemProgress = async (
  entries: Record<string, Record<string, unknown>>,
) => {
  await UserProblemProgress.deleteMany({ userId: USER_ID })
  const docs = Object.entries(entries).map(([problemId, entry]) => ({
    ...entry,
    userId: USER_ID,
    problemId,
  }))
  if (docs.length === 0) return []
  await UserProblemProgress.insertMany(docs, { ordered: false })
  return findAllProblemProgress()
}

export const findOne = () =>
  Progress.findOne({ userId: USER_ID })

export const findOneLean = () =>
  Progress.findOne({ userId: USER_ID }, { solvedProblems: 0 }).lean()

export const findProblemProgress = (
  problemId: string,
  options: ProblemProgressQueryOptions = {},
) => {
  const projection = options.includeAcceptedCode
    ? PROBLEM_PROGRESS_FULL_PROJECTION
    : PROBLEM_PROGRESS_SUMMARY_PROJECTION
  return UserProblemProgress.findOne(
    { userId: USER_ID, problemId },
    projection,
    { session: options.session },
  ).lean<UserProblemProgressDoc | null>()
}

export const findAllProblemProgress = (options: ProblemProgressQueryOptions = {}) => {
  const projection = options.includeAcceptedCode
    ? PROBLEM_PROGRESS_FULL_PROJECTION
    : PROBLEM_PROGRESS_SUMMARY_PROJECTION
  return UserProblemProgress.find(
    { userId: USER_ID },
    projection,
    { session: options.session },
  ).lean<UserProblemProgressDoc[]>()
}

export const upsertProblemProgress = async (
  problemId: string,
  update: Record<string, unknown>,
  session?: ClientSession,
) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await UserProblemProgress.findOneAndUpdate(
        { userId: USER_ID, problemId },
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
) =>
  UserProblemProgress.findOneAndUpdate(
    { userId: USER_ID, problemId, solvedAt: { $nin: ['', null] } },
    update,
    { new: true, runValidators: true, session },
  ).lean<UserProblemProgressDoc | null>()

export const findTrackedProblemIds = async (): Promise<string[]> =>
  UserProblemProgress.distinct('problemId', { userId: USER_ID })

export const findSolvedProblemIds = async (): Promise<string[]> =>
  UserProblemProgress.distinct('problemId', {
    userId: USER_ID,
    solvedAt: { $nin: ['', null] },
  })

export const findSolvedProblemSummaries = (): Promise<SolvedSummaryRecord[]> =>
  UserProblemProgress.find(
    { userId: USER_ID, solvedAt: { $nin: ['', null] } },
    { _id: 0, problemId: 1, solvedAt: 1, attempts: 1 },
  ).lean<SolvedSummaryRecord[]>()

export const findDueReviews = (today: string): Promise<DueReviewRecord[]> =>
  UserProblemProgress.find(
    {
      userId: USER_ID,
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
  ).lean<DueReviewRecord[]>()

export const findExecutionTimeRecords = (): Promise<ExecutionTimeRecord[]> =>
  UserProblemProgress.find(
    {
      userId: USER_ID,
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
  ).lean<ExecutionTimeRecord[]>()
