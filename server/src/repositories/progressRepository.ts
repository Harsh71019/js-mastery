import { Error as MongooseError, type ClientSession } from 'mongoose'
import { Progress } from '../models/Progress'
import { USER_ID } from '../constants'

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

export const resetOne = () =>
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
  )

export const replaceProgress = (data: Record<string, unknown>) =>
  Progress.findOneAndUpdate(
    { userId: USER_ID },
    { $set: data, $inc: { __v: 1 } },
    { upsert: true, new: true, runValidators: true },
  )

export const findOne = () =>
  Progress.findOne({ userId: USER_ID })

export const findOneLean = () =>
  Progress.findOne({ userId: USER_ID }).lean()

export const findTrackedProblemIds = async (): Promise<string[]> => {
  const [progress] = await Progress.aggregate<{ ids: string[] }>([
    { $match: { userId: USER_ID } },
    {
      $project: {
        _id: 0,
        ids: { $map: { input: { $objectToArray: { $ifNull: ['$solvedProblems', {}] } }, as: 'entry', in: '$$entry.k' } },
      },
    },
  ])
  return progress?.ids ?? []
}
