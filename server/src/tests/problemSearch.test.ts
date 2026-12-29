import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { Problem } from '../models/Problem'
import {
  shouldUseTextSearch,
  buildTextSearchFilter,
  buildRegexSearchFilter,
} from '../utils/problemSearch'
import * as problemService from '../services/problemService'

describe('Problem Search (MongoDB Text Index & Fallback)', () => {
  test('defines compound text index on title, patternTag, companies, description with higher weights on title and patternTag', () => {
    const indexes = Problem.schema.indexes()
    const textIndex = indexes.find(
      ([fields]) =>
        fields.title === 'text' &&
        fields.patternTag === 'text' &&
        fields.companies === 'text' &&
        fields.description === 'text',
    )

    assert.ok(textIndex, 'Expected compound text index on title, patternTag, companies, description')
    const [, options] = textIndex
    const weights = options?.weights as Record<string, number> | undefined
    assert.ok(weights, 'Expected weights on compound text index')
    assert.ok(weights.title! > weights.description!, 'Expected title weight > description weight')
    assert.ok(weights.patternTag! > weights.description!, 'Expected patternTag weight > description weight')
    assert.ok(weights.title! > weights.companies!, 'Expected title weight > companies weight')
  })

  test('shouldUseTextSearch routes short and symbol-only queries to regex fallback', () => {
    assert.strictEqual(shouldUseTextSearch(''), false)
    assert.strictEqual(shouldUseTextSearch('  '), false)
    assert.strictEqual(shouldUseTextSearch('a'), false)
    assert.strictEqual(shouldUseTextSearch('dp'), false)
    assert.strictEqual(shouldUseTextSearch('==='), false)
    assert.strictEqual(shouldUseTextSearch('sum'), true)
    assert.strictEqual(shouldUseTextSearch('sliding window'), true)
  })

  test('buildTextSearchFilter and buildRegexSearchFilter construct expected MongoDB filters', () => {
    assert.deepStrictEqual(buildTextSearchFilter('  sliding window  '), {
      $text: { $search: 'sliding window' },
    })

    const regexFilter = buildRegexSearchFilter('two.sum') as { $or: Array<Record<string, unknown>> }
    assert.strictEqual(regexFilter.$or.length, 4)
    assert.deepStrictEqual(regexFilter.$or[0], {
      title: { $regex: 'two\\.sum', $options: 'i' },
    })
  })

  test('listProblems uses $text search with textScore sorting for 3+ char queries and strips internal score field', async (t) => {
    const capturedQueries: Array<{ filter: Record<string, unknown>; sort: unknown }> = []

    t.mock.method(Problem, 'find', ((filter: Record<string, unknown>) => {
      const entry: { filter: Record<string, unknown>; sort: unknown } = { filter, sort: null }
      capturedQueries.push(entry)
      const chain = {
        select: () => chain,
        sort: (sortArg: unknown) => {
          entry.sort = sortArg
          return chain
        },
        skip: () => chain,
        limit: () => chain,
        lean: async () => [
          {
            id: 'sliding-window-1',
            title: 'Max Subarray',
            category: 'sliding-window',
            difficulty: 'Medium',
            patternTag: 'sliding-window',
            estimatedMinutes: 15,
            type: 'coding',
            score: 12.5,
          },
        ],
      }
      return chain
    }) as never)

    t.mock.method(Problem, 'countDocuments', (async () => 1) as never)

    const result = await problemService.listProblems({
      query: {},
      search: 'sliding window',
    })

    assert.strictEqual(capturedQueries.length, 1)
    assert.deepStrictEqual(capturedQueries[0]?.filter.$text, { $search: 'sliding window' })
    assert.deepStrictEqual(capturedQueries[0]?.sort, { score: { $meta: 'textScore' }, _id: 1 })
    assert.strictEqual(result.pagination.total, 1)
    const firstProblem = result.problems[0] as Record<string, unknown>
    assert.strictEqual(firstProblem.id, 'sliding-window-1')
    assert.strictEqual('score' in firstProblem, false)
  })

  test('listProblems falls back to partial regex when $text returns 0 matches', async (t) => {
    const capturedFilters: Array<Record<string, unknown>> = []
    let callCount = 0

    t.mock.method(Problem, 'find', ((filter: Record<string, unknown>) => {
      capturedFilters.push(filter)
      const currentCall = ++callCount
      const chain = {
        select: () => chain,
        sort: () => chain,
        skip: () => chain,
        limit: () => chain,
        lean: async () =>
          currentCall === 1
            ? []
            : [{ id: 'sliding-window-1', title: 'Sliding Window Max' }],
      }
      return chain
    }) as never)

    t.mock.method(Problem, 'countDocuments', (async () => (callCount === 1 ? 0 : 1)) as never)

    const result = await problemService.listProblems({
      query: {},
      search: 'slid',
    })

    assert.strictEqual(capturedFilters.length, 2)
    assert.deepStrictEqual(capturedFilters[0]?.$text, { $search: 'slid' })
    assert.ok(Array.isArray(capturedFilters[1]?.$or), 'Expected regex $or fallback on 0 text matches')
    assert.strictEqual(result.pagination.total, 1)
  })

  test('listProblems skips $text and directly uses regex for short (< 3 char) queries', async (t) => {
    const capturedFilters: Array<Record<string, unknown>> = []

    t.mock.method(Problem, 'find', ((filter: Record<string, unknown>) => {
      capturedFilters.push(filter)
      const chain = {
        select: () => chain,
        sort: () => chain,
        skip: () => chain,
        limit: () => chain,
        lean: async () => [{ id: 'dp-1', title: 'DP Climbing Stairs' }],
      }
      return chain
    }) as never)

    t.mock.method(Problem, 'countDocuments', (async () => 1) as never)

    const result = await problemService.listProblems({
      query: {},
      search: 'dp',
    })

    assert.strictEqual(capturedFilters.length, 1)
    assert.strictEqual('$text' in (capturedFilters[0] ?? {}), false)
    assert.ok(Array.isArray(capturedFilters[0]?.$or))
    assert.strictEqual(result.pagination.total, 1)
  })
})
