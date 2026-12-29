import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { Progress } from '../models/Progress'
import { UserProblemProgress } from '../models/UserProblemProgress'
import {
  PROBLEM_PROGRESS_SUMMARY_PROJECTION,
  PROBLEM_PROGRESS_FULL_PROJECTION,
  findAllProblemProgress,
} from '../repositories/progressRepository'
import { serializeProgress } from '../utils/serializeProgress'
import { backfillUserProblemProgress } from '../migrate-progress'

describe('UserProblemProgress collection & migration', () => {
  test('defines unique { userId, problemId } and { userId, nextReviewDue } indexes', () => {
    const indexes = UserProblemProgress.schema.indexes()

    const uniqueUserProblem = indexes.find(
      ([fields, opts]) =>
        fields.userId === 1 &&
        fields.problemId === 1 &&
        opts?.unique === true,
    )
    const dueIndex = indexes.find(
      ([fields]) => fields.userId === 1 && fields.nextReviewDue === 1,
    )

    assert.ok(uniqueUserProblem, 'Expected unique index on { userId: 1, problemId: 1 }')
    assert.ok(dueIndex, 'Expected index on { userId: 1, nextReviewDue: 1 }')
  })

  test('excludes acceptedCode in summary projection by default and includes it in full projection', () => {
    assert.strictEqual(PROBLEM_PROGRESS_SUMMARY_PROJECTION.acceptedCode, 0)
    assert.strictEqual('acceptedCode' in PROBLEM_PROGRESS_FULL_PROJECTION, false)
  })

  test('findAllProblemProgress passes summary projection by default and full projection when requested', async (t) => {
    const seenProjections: unknown[] = []
    t.mock.method(UserProblemProgress, 'find', ((_filter: unknown, projection: unknown) => {
      seenProjections.push(projection)
      return {
        lean: async () => [],
      }
    }) as never)

    await findAllProblemProgress()
    await findAllProblemProgress({ includeAcceptedCode: true })

    assert.deepStrictEqual(seenProjections[0], PROBLEM_PROGRESS_SUMMARY_PROJECTION)
    assert.deepStrictEqual(seenProjections[1], PROBLEM_PROGRESS_FULL_PROJECTION)
  })

  test('serializeProgress merges per-problem array and strips internal fields', () => {
    const serialized = serializeProgress(
      {
        lastActiveDate: '2026-12-29',
        currentStreak: 3,
        longestStreak: 5,
      },
      [
        {
          _id: 'mongo-id',
          __v: 0,
          userId: 'default',
          problemId: 'two-sum',
          solvedAt: '2026-12-29T10:00:00.000Z',
          attempts: 2,
          reviewInterval: 2,
          runTimings: [14, { ms: 9, accepted: true }],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    ) as {
      currentStreak: number
      solvedProblems: Record<string, Record<string, unknown>>
    }

    assert.strictEqual(serialized.currentStreak, 3)
    const entry = serialized.solvedProblems['two-sum']
    assert.ok(entry)
    assert.strictEqual(entry.attempts, 2)
    assert.strictEqual('_id' in entry, false)
    assert.strictEqual('userId' in entry, false)
    assert.strictEqual('problemId' in entry, false)
    assert.deepStrictEqual(entry.runTimings, [
      { ms: 14, accepted: true },
      { ms: 9, accepted: true },
    ])
  })

  test('backfillUserProblemProgress migrates legacy solvedProblems idempotently', async (t) => {
    let capturedOps: unknown[] = []
    let clearedLegacy = false

    t.mock.method(Progress, 'find', (() => ({
      lean: async () => [
        {
          _id: 'prog-1',
          userId: 'default',
          solvedProblems: {
            'loop-1': {
              solvedAt: '2026-12-20T00:00:00.000Z',
              attempts: 3,
              acceptedCode: 'function solve() { return 1 }',
            },
            'loop-2': {
              solvedAt: '',
              attempts: 1,
            },
          },
        },
      ],
    })) as never)

    t.mock.method(UserProblemProgress, 'bulkWrite', (async (ops: unknown[]) => {
      capturedOps = ops
      return { upsertedCount: 2, matchedCount: 0 }
    }) as never)

    t.mock.method(Progress, 'updateMany', (async () => {
      clearedLegacy = true
      return { modifiedCount: 1 }
    }) as never)

    const result = await backfillUserProblemProgress({ clearLegacy: true })

    assert.strictEqual(result.usersScanned, 1)
    assert.strictEqual(result.entriesFound, 2)
    assert.strictEqual(result.upsertedCount, 2)
    assert.strictEqual(result.legacyCleared, true)
    assert.strictEqual(clearedLegacy, true)
    assert.strictEqual(capturedOps.length, 2)

    const firstOp = capturedOps[0] as {
      updateOne: {
        filter: { userId: string; problemId: string }
        update: { $setOnInsert: Record<string, unknown> }
        upsert: boolean
      }
    }
    assert.deepStrictEqual(firstOp.updateOne.filter, { userId: 'default', problemId: 'loop-1' })
    assert.strictEqual(firstOp.updateOne.upsert, true)
    assert.strictEqual(firstOp.updateOne.update.$setOnInsert.acceptedCode, 'function solve() { return 1 }')
  })
})
