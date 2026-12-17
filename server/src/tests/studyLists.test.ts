import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  CreateStudyListSchema,
  UpdateStudyListSchema,
  ModifyListProblemSchema,
} from '../types/schemas/studyListSchemas'
import {
  dedupeProblemIds,
  orderProblemsByIds,
  resolveProblemIdFilter,
} from '../utils/studyList'

describe('Study List Schemas & Validation', () => {
  it('validates a valid create study list payload and applies defaults', () => {
    const parsed = CreateStudyListSchema.parse({ name: '  Interview Prep  ' })
    assert.equal(parsed.name, 'Interview Prep')
    assert.equal(parsed.description, '')
    assert.equal(parsed.color, 'blue')
    assert.deepEqual(parsed.problemIds, [])
  })

  it('rejects empty name or invalid accent color on create', () => {
    assert.equal(CreateStudyListSchema.safeParse({ name: '   ' }).success, false)
    assert.equal(
      CreateStudyListSchema.safeParse({ name: 'Valid', color: 'neon-pink' }).success,
      false,
    )
    assert.equal(
      CreateStudyListSchema.safeParse({ name: 'x'.repeat(61) }).success,
      false,
    )
  })

  it('requires at least one field on update and validates partial updates', () => {
    assert.equal(UpdateStudyListSchema.safeParse({}).success, false)
    const valid = UpdateStudyListSchema.safeParse({
      name: 'Weak Patterns',
      color: 'purple',
    })
    assert.equal(valid.success, true)
  })

  it('validates problem modification payloads', () => {
    assert.equal(ModifyListProblemSchema.safeParse({ problemId: 'two-sum' }).success, true)
    assert.equal(ModifyListProblemSchema.safeParse({ problemId: '   ' }).success, false)
  })
})

describe('Study List Utilities', () => {
  it('dedupes and trims problem IDs while preserving insertion order', () => {
    assert.deepEqual(
      dedupeProblemIds([' a ', 'b', 'a', '', '  ', 'c', 'b']),
      ['a', 'b', 'c'],
    )
  })

  it('orders fetched problems according to the study list ID order and skips missing ones', () => {
    const fetched = [
      { id: 'p3', title: 'Third' },
      { id: 'p1', title: 'First' },
      { id: 'p2', title: 'Second' },
    ]
    const ordered = orderProblemsByIds(fetched, ['p2', 'missing', 'p1', 'p3'])
    assert.deepEqual(
      ordered.map((p) => p.id),
      ['p2', 'p1', 'p3'],
    )
  })

  it('resolves combined studyListId and status filters accurately', () => {
    assert.equal(resolveProblemIdFilter(null, undefined, ['p1']), undefined)
    assert.deepEqual(resolveProblemIdFilter(null, 'solved', ['p1']), { $in: ['p1'] })
    assert.deepEqual(resolveProblemIdFilter(null, 'unsolved', ['p1']), { $nin: ['p1'] })

    assert.deepEqual(resolveProblemIdFilter(['p1', 'p2', 'p3'], 'all', ['p1']), {
      $in: ['p1', 'p2', 'p3'],
    })
    assert.deepEqual(resolveProblemIdFilter(['p1', 'p2', 'p3'], 'solved', ['p1', 'p9']), {
      $in: ['p1'],
    })
    assert.deepEqual(resolveProblemIdFilter(['p1', 'p2', 'p3'], 'unsolved', ['p1']), {
      $in: ['p2', 'p3'],
    })
  })
})
