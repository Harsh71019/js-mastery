import 'dotenv/config'
import mongoose, { type AnyBulkWriteOperation } from 'mongoose'
import { Progress } from './models/Progress'
import { UserProblemProgress, type UserProblemProgressDoc } from './models/UserProblemProgress'
import { USER_ID } from './constants'

export interface BackfillProgressResult {
  usersScanned: number
  entriesFound: number
  upsertedCount: number
  matchedCount: number
  legacyCleared: boolean
}

type LegacyProgressLean = {
  _id: unknown
  userId?: string
  solvedProblems?: Map<string, Record<string, unknown>> | Record<string, Record<string, unknown>>
}

const extractEntries = (
  solvedProblems: LegacyProgressLean['solvedProblems'],
): Array<[string, Record<string, unknown>]> => {
  if (!solvedProblems) return []
  if (solvedProblems instanceof Map) {
    return Array.from(solvedProblems.entries())
  }
  return Object.entries(solvedProblems)
}

export async function backfillUserProblemProgress(options: { clearLegacy?: boolean } = {}): Promise<BackfillProgressResult> {
  const docs = await Progress.find(
    { solvedProblems: { $exists: true, $ne: null } },
    { userId: 1, solvedProblems: 1 },
  ).lean<LegacyProgressLean[]>()

  const operations: AnyBulkWriteOperation<UserProblemProgressDoc>[] = []

  for (const doc of docs) {
    const userId = doc.userId || USER_ID
    const entries = extractEntries(doc.solvedProblems)
    for (const [problemId, rawEntry] of entries) {
      if (!problemId || !rawEntry || typeof rawEntry !== 'object') continue
      const entry = { ...rawEntry }
      delete entry._id
      delete entry.__v
      delete entry.userId
      delete entry.problemId

      operations.push({
        updateOne: {
          filter: { userId, problemId },
          update: {
            $setOnInsert: {
              ...entry,
              userId,
              problemId,
            },
          },
          upsert: true,
        },
      })
    }
  }

  let upsertedCount = 0
  let matchedCount = 0

  if (operations.length > 0) {
    const result = await UserProblemProgress.bulkWrite(operations, { ordered: false })
    upsertedCount = result.upsertedCount
    matchedCount = result.matchedCount
  }

  if (options.clearLegacy && docs.length > 0) {
    await Progress.updateMany(
      { _id: { $in: docs.map((d) => d._id) } },
      { $set: { solvedProblems: {} } },
    )
  }

  return {
    usersScanned: docs.length,
    entriesFound: operations.length,
    upsertedCount,
    matchedCount,
    legacyCleared: Boolean(options.clearLegacy),
  }
}

async function main() {
  const { env } = await import('./config/env')
  const clearLegacy = process.argv.includes('--clear-legacy')
  const mongoUri = process.env.MONGODB_URI
  if (!mongoUri) {
    throw new Error('Invalid environment variables: MONGODB_URI')
  }
  await mongoose.connect(mongoUri)
  await UserProblemProgress.init()
  const summary = await backfillUserProblemProgress({ clearLegacy })
  console.log('UserProblemProgress backfill complete:', JSON.stringify(summary))
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('Progress backfill failed:', err)
      process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())
}
