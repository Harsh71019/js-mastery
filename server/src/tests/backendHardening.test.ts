import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import type { Request, Response } from 'express'
import { ArticleQuerySchema } from '../types/schemas/articleSchemas'
import { requestTimeout } from '../middleware/timeout'
import {
  Owner,
  getOwnerSessionKey,
  invalidateOwnerSessionKeyCache,
  rotateOwnerSessionKey,
} from '../models/Owner'
import { Problem } from '../models/Problem'
import { findDuplicate } from '../repositories/problemRepository'

describe('Backend Hardening Improvements', () => {
  it('validates optional page and limit on ArticleQuerySchema', () => {
    const valid = ArticleQuerySchema.safeParse({ domain: 'javascript-v8', page: '2', limit: '25' })
    assert.equal(valid.success, true)
    if (valid.success) {
      assert.equal(valid.data.page, 2)
      assert.equal(valid.data.limit, 25)
    }

    const tooLarge = ArticleQuerySchema.safeParse({ limit: '500' })
    assert.equal(tooLarge.success, false)

    const zeroPage = ArticleQuerySchema.safeParse({ page: '0' })
    assert.equal(zeroPage.success, false)
  })

  it('caches owner sessionKey and invalidates on rotate/invalidate', async (t) => {
    invalidateOwnerSessionKeyCache()
    let dbCalls = 0
    const findByIdMock = t.mock.method(Owner, 'findById', () => {
      dbCalls++
      return {
        select: () => ({
          lean: async () => ({ sessionKey: `key-${dbCalls}` }),
        }),
      } as unknown as ReturnType<typeof Owner.findById>
    })
    const updateOneMock = t.mock.method(Owner, 'updateOne', (async () => ({ modifiedCount: 1 })) as unknown as typeof Owner.updateOne)

    try {
      const first = await getOwnerSessionKey()
      const second = await getOwnerSessionKey()
      assert.equal(first, 'key-1')
      assert.equal(second, 'key-1')
      assert.equal(dbCalls, 1)

      invalidateOwnerSessionKeyCache()
      const third = await getOwnerSessionKey()
      assert.equal(third, 'key-2')
      assert.equal(dbCalls, 2)

      const rotated = await rotateOwnerSessionKey()
      assert.equal(rotated.length, 64)
      const afterRotate = await getOwnerSessionKey()
      assert.equal(afterRotate, rotated)
      assert.equal(dbCalls, 2)
    } finally {
      invalidateOwnerSessionKeyCache()
      findByIdMock.mock.restore()
      updateOneMock.mock.restore()
    }
  })

  it('omits functionName from findDuplicate when empty or undefined', async (t) => {
    let capturedFilter: Record<string, unknown> | undefined
    const findOneMock = t.mock.method(Problem, 'findOne', (filter: unknown) => {
      capturedFilter = filter as Record<string, unknown>
      return {
        select: () => ({
          lean: async () => null,
        }),
      } as unknown as ReturnType<typeof Problem.findOne>
    })

    try {
      await findDuplicate('mcq-1', 'Sample MCQ', '')
      assert.ok(Array.isArray(capturedFilter?.$or))
      assert.equal((capturedFilter.$or as unknown[]).length, 2)

      await findDuplicate('coding-1', 'Two Sum', 'twoSum')
      assert.ok(Array.isArray(capturedFilter?.$or))
      assert.equal((capturedFilter.$or as unknown[]).length, 3)
    } finally {
      findOneMock.mock.restore()
    }
  })

  it('attaches abortSignal in requestTimeout and aborts on premature client close', () => {
    const req = new EventEmitter() as unknown as Request
    const res = Object.assign(new EventEmitter(), {
      locals: {} as Record<string, unknown>,
      headersSent: false,
      writableEnded: false,
      status: () => ({ json: () => undefined }),
    }) as unknown as Response

    let nextCalled = false
    requestTimeout(req, res, () => {
      nextCalled = true
    })

    assert.equal(nextCalled, true)
    const signal = res.locals.abortSignal as AbortSignal
    assert.ok(signal instanceof AbortSignal)
    assert.equal(signal.aborted, false)

    res.emit('close')
    assert.equal(signal.aborted, true)
  })
})
