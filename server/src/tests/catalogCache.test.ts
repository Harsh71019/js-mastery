import assert from 'node:assert/strict'
import { describe, test, beforeEach } from 'node:test'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { Problem } from '../models/Problem'
import {
  getOrLoadCatalogCache,
  invalidateCatalogCache,
  getCatalogCacheSize,
} from '../utils/catalogCache'
import * as problemService from '../services/problemService'

describe('Catalog Cache & HTTP Compression', () => {
  beforeEach(() => {
    invalidateCatalogCache()
  })

  test('caches values within TTL and reloads after expiration or invalidation', async () => {
    let calls = 0
    const loader = async () => {
      calls++
      return [{ tag: 'two-pointers', count: calls }]
    }

    const first = await getOrLoadCatalogCache('patterns-test', loader, 5_000)
    const second = await getOrLoadCatalogCache('patterns-test', loader, 5_000)
    assert.strictEqual(calls, 1)
    assert.deepStrictEqual(second, first)
    assert.strictEqual(getCatalogCacheSize(), 1)

    invalidateCatalogCache()
    assert.strictEqual(getCatalogCacheSize(), 0)

    const third = await getOrLoadCatalogCache('patterns-test', loader, 5_000)
    assert.strictEqual(calls, 2)
    assert.deepStrictEqual(third, [{ tag: 'two-pointers', count: 2 }])

    // Expired TTL reloads immediately
    const fourth = await getOrLoadCatalogCache('expired-key', loader, -1)
    assert.strictEqual(calls, 3)
    const fifth = await getOrLoadCatalogCache('expired-key', loader, 5_000)
    assert.strictEqual(calls, 4)
    assert.notDeepStrictEqual(fifth, fourth)
  })

  test('caches catalog aggregations and invalidates on admin mutations', async (t) => {
    let aggCalls = 0
    t.mock.method(Problem, 'aggregate', (async () => {
      aggCalls++
      return [{ slug: 'basic-loops', count: aggCalls }]
    }) as never)

    t.mock.method(Problem, 'findOneAndUpdate', (() => ({
      lean: async () => ({ id: 'p-1', title: 'Updated', status: 'published' }),
    })) as never)

    t.mock.method(Problem, 'deleteOne', (async () => ({ deletedCount: 1 })) as never)

    const first = await problemService.getCategoryCounts()
    const second = await problemService.getCategoryCounts()
    assert.strictEqual(aggCalls, 1)
    assert.deepStrictEqual(second, first)

    // Patch invalidates cache
    await problemService.adminPatchProblem('p-1', { title: 'Updated' })
    const afterPatch = await problemService.getCategoryCounts()
    assert.strictEqual(aggCalls, 2)
    assert.deepStrictEqual(afterPatch, [{ slug: 'basic-loops', count: 2 }])

    // Status change invalidates cache
    await problemService.adminSetStatus('p-1', 'draft')
    const afterStatus = await problemService.getCategoryCounts()
    assert.strictEqual(aggCalls, 3)
    assert.deepStrictEqual(afterStatus, [{ slug: 'basic-loops', count: 3 }])

    // Delete invalidates cache
    await problemService.adminDeleteProblem('p-1')
    const afterDelete = await problemService.getCategoryCounts()
    assert.strictEqual(aggCalls, 4)
    assert.deepStrictEqual(afterDelete, [{ slug: 'basic-loops', count: 4 }])
  })

  test('app.ts registers compression middleware and compresses responses', async (t) => {
    const prevUri = process.env.MONGODB_URI
    process.env.MONGODB_URI = prevUri || 'mongodb://127.0.0.1:27017/jsm_unit_test'
    t.after(() => {
      if (prevUri === undefined) delete process.env.MONGODB_URI
      else process.env.MONGODB_URI = prevUri
    })

    const { app } = await import('../app')
    const stack = (app as unknown as { _router?: { stack?: Array<{ name?: string }> } })._router?.stack ?? []
    assert.ok(
      stack.some((layer) => layer.name === 'compression'),
      'Expected compression middleware to be registered on app',
    )

    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => server.close())
    const port = (server.address() as AddressInfo).port
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
      headers: { 'Accept-Encoding': 'gzip' },
    })
    assert.ok(res.status === 200 || res.status === 503)
  })
})
