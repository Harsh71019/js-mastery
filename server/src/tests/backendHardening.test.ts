import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import type { AddressInfo } from 'node:net'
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
import { Submission } from '../models/Submission'
import { TrackerDevice } from '../models/TrackerDevice'
import { CodingSession } from '../models/CodingSession'
import { Progress } from '../models/Progress'
import { MockSession } from '../models/MockSession'
import { Verdict } from '../constants'
import { findDuplicate, findPublishedMetaByIds } from '../repositories/problemRepository'
import { computeBeatsFacet } from '../repositories/submissionRepository'
import {
  getProblemDistribution,
  invalidateProblemDistributionCache,
  getProblemDistributionCacheSize,
} from '../services/submissionService'
import {
  getTelemetryDashboard,
  recordSession,
  invalidateTelemetryDashboardCache,
  getTelemetryDashboardCacheSize,
} from '../services/telemetryService'
import { adminBulkCreate } from '../services/problemService'
import {
  DEFAULT_QUERY_MAX_TIME_MS,
  RequestAbortedError,
  getEffectiveMaxTimeMS,
  getRequestAbortSignal,
  runAbortable,
  runWithRequestContext,
  withAggregateMaxTime,
  withMaxTime,
} from '../utils/requestContext'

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
    let contextSignal: AbortSignal | undefined
    requestTimeout(req, res, () => {
      nextCalled = true
      contextSignal = getRequestAbortSignal()
    })

    assert.equal(nextCalled, true)
    const signal = res.locals.abortSignal as AbortSignal
    assert.ok(signal instanceof AbortSignal)
    assert.equal(contextSignal, signal)
    assert.equal(signal.aborted, false)

    res.emit('close')
    assert.equal(signal.aborted, true)
  })

  it('findPublishedMetaByIds short-circuits on empty input and projects { id, title, category }', async (t) => {
    let findCalls = 0
    let capturedFilter: Record<string, unknown> | undefined
    let capturedProjection: Record<string, unknown> | undefined

    const findMock = t.mock.method(Problem, 'find', (filter: unknown, projection: unknown) => {
      findCalls++
      capturedFilter = filter as Record<string, unknown>
      capturedProjection = projection as Record<string, unknown>
      return {
        maxTimeMS: () => ({
          lean: async () => [{ id: 'two-sum', title: 'Two Sum', category: 'arrays' }],
        }),
        lean: async () => [{ id: 'two-sum', title: 'Two Sum', category: 'arrays' }],
      } as unknown as ReturnType<typeof Problem.find>
    })

    try {
      const empty = await findPublishedMetaByIds([])
      assert.deepEqual(empty, [])
      assert.equal(findCalls, 0)

      const rows = await findPublishedMetaByIds(['two-sum'])
      assert.equal(findCalls, 1)
      assert.deepEqual(capturedFilter, { id: { $in: ['two-sum'] }, status: 'published' })
      assert.deepEqual(capturedProjection, { id: 1, title: 1, category: 1, _id: 0 })
      assert.equal(rows.length, 1)
    } finally {
      findMock.mock.restore()
    }
  })

  it('enforces Verdict enum on Submission schema and TTL index on TrackerDevice', () => {
    const validSub = new Submission({
      problemId: 'two-sum',
      submissionId: 'sub-valid-1',
      verdict: Verdict.Accepted,
      code: 'return 1',
      submittedAt: new Date().toISOString(),
    })
    assert.equal(validSub.validateSync(), undefined)

    const invalidSub = new Submission({
      problemId: 'two-sum',
      submissionId: 'sub-invalid-1',
      verdict: 'not-a-real-verdict',
      code: 'return 1',
      submittedAt: new Date().toISOString(),
    })
    const err = invalidSub.validateSync()
    assert.ok(err?.errors?.verdict, 'Expected verdict enum validation error')

    assert.equal(TrackerDevice.collection.name, 'trackerDevices')
    const indexes = TrackerDevice.schema.indexes()
    const ttlIndex = indexes.find(
      ([fields, opts]) =>
        (fields as Record<string, unknown>).expires === 1 &&
        (opts as Record<string, unknown>).expireAfterSeconds === 0,
    )
    assert.ok(ttlIndex, 'Expected TTL index { expires: 1 } with expireAfterSeconds: 0 on TrackerDevice')
  })

  it('keeps /api/health minimal and gates /api/metrics behind auth', async (t) => {
    const prevUri = process.env.MONGODB_URI
    process.env.MONGODB_URI = prevUri || 'mongodb://127.0.0.1:27017/jsm_unit_test'
    const { env } = await import('../config/env')
    const prevAdminToken = env.ADMIN_TOKEN
    ;(env as { ADMIN_TOKEN?: string }).ADMIN_TOKEN = 'test-metrics-secret-token'
    invalidateOwnerSessionKeyCache()

    const ownerMock = t.mock.method(Owner, 'findById', () => ({
      select: () => ({ lean: async () => ({ sessionKey: 'owner-session-secret' }) }),
    }) as unknown as ReturnType<typeof Owner.findById>)

    t.after(() => {
      if (prevUri === undefined) delete process.env.MONGODB_URI
      else process.env.MONGODB_URI = prevUri
      ;(env as { ADMIN_TOKEN?: string }).ADMIN_TOKEN = prevAdminToken
      invalidateOwnerSessionKeyCache()
      ownerMock.mock.restore()
    })

    const { app } = await import('../app')
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => server.close())
    const port = (server.address() as AddressInfo).port

    const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`)
    const healthBody = (await healthRes.json()) as Record<string, unknown>
    assert.ok(healthRes.status === 200 || healthRes.status === 503)
    assert.ok('ok' in healthBody && 'db' in healthBody && 'uptime' in healthBody && 'timestamp' in healthBody)
    assert.equal('metrics' in healthBody, false)
    assert.equal('process' in healthBody, false)

    const unauthMetrics = await fetch(`http://127.0.0.1:${port}/api/metrics`)
    assert.equal(unauthMetrics.status, 401)

    const authMetrics = await fetch(`http://127.0.0.1:${port}/api/metrics`, {
      headers: { Authorization: 'Bearer test-metrics-secret-token' },
    })
    assert.equal(authMetrics.status, 200)
    const metricsBody = (await authMetrics.json()) as {
      metrics?: { memory?: { rssMb?: number }; cpu?: { userMicroseconds?: number } }
      process?: { pid?: number }
    }
    assert.equal(typeof metricsBody.metrics?.memory?.rssMb, 'number')
    assert.equal(typeof metricsBody.metrics?.cpu?.userMicroseconds, 'number')
    assert.equal(typeof metricsBody.process?.pid, 'number')
  })

  it('propagates maxTimeMS and abortSignal to queries, aggregations, and long-running ops', async () => {
    let appliedQueryMs: number | undefined
    const fakeQuery = {
      maxTimeMS(ms: number) {
        appliedQueryMs = ms
        return this
      },
    }
    withMaxTime(fakeQuery)
    assert.equal(appliedQueryMs, DEFAULT_QUERY_MAX_TIME_MS)

    let appliedAggMs: number | undefined
    const fakeAgg = {
      option(opt: { maxTimeMS: number }) {
        appliedAggMs = opt.maxTimeMS
        return this
      },
    }
    const controller = new AbortController()
    runWithRequestContext({ signal: controller.signal, deadlineMs: Date.now() + 2_500 }, () => {
      const effective = getEffectiveMaxTimeMS(10_000)
      assert.ok(effective <= 2_500 && effective >= 100)
      withAggregateMaxTime(fakeAgg, 15_000)
      assert.ok(appliedAggMs !== undefined && appliedAggMs <= 2_500)
    })

    controller.abort(new Error('Client disconnected'))
    assert.throws(() => withMaxTime(fakeQuery, 10_000, controller.signal), RequestAbortedError)

    await assert.rejects(
      () => getTelemetryDashboard(undefined, controller.signal),
      RequestAbortedError,
    )
    await assert.rejects(
      () => adminBulkCreate([], controller.signal),
      RequestAbortedError,
    )

    const liveController = new AbortController()
    const pending = runAbortable(
      () => new Promise<string>(() => undefined),
      liveController.signal,
    )
    setTimeout(() => liveController.abort(new Error('Aborted mid-flight')), 10)
    await assert.rejects(() => pending, RequestAbortedError)
  })

  it('computes beats in a single $facet aggregation and caches distribution & telemetry dashboard with write invalidation', async (t) => {
    invalidateProblemDistributionCache()
    invalidateTelemetryDashboardCache()

    let facetCalls = 0
    let capturedPipeline: unknown[] = []
    const aggMock = t.mock.method(Submission, 'aggregate', (pipeline: unknown[]) => {
      facetCalls++
      capturedPipeline = pipeline
      const isDistribution = JSON.stringify(pipeline).includes('runtimeBuckets')
      const result = isDistribution
        ? [
            {
              total: [{ count: 3 }],
              runtimeBuckets: [
                { _id: 0, count: 1 },
                { _id: 15, count: 1 },
                { _id: 'overflow', count: 1 },
              ],
              memoryBuckets: [
                { _id: 45, count: 2 },
                { _id: 'overflow', count: 1 },
              ],
              runtimeStats: [{ values: [3, 20, 250] }],
              memoryStats: [{ bestMemoryMb: 46.2 }],
            },
          ]
        : [
            {
              total: [{ count: 10 }],
              slower: [{ count: 7 }],
              higherMemory: [{ count: 6 }],
            },
          ]
      const promise = Promise.resolve(result) as Promise<unknown[]> & {
        option: () => typeof promise
        session: () => typeof promise
      }
      promise.option = () => promise
      promise.session = () => promise
      return promise as unknown as ReturnType<typeof Submission.aggregate>
    })

    let sessionFindCalls = 0
    const makeLeanChain = <T>(loader: () => Promise<T>) => {
      const chain = {
        sort: () => chain,
        limit: () => chain,
        maxTimeMS: () => chain,
        lean: loader,
      }
      return chain
    }

    const sessionFindMock = t.mock.method(CodingSession, 'find', () =>
      makeLeanChain(async () => {
        sessionFindCalls++
        return []
      }) as unknown as ReturnType<typeof CodingSession.find>,
    )

    const sessionFindOneMock = t.mock.method(CodingSession, 'findOne', () =>
      makeLeanChain(async () => null) as unknown as ReturnType<typeof CodingSession.findOne>,
    )

    const sessionUpsertMock = t.mock.method(CodingSession, 'findOneAndUpdate', () =>
      makeLeanChain(async () => ({ sessionId: 'sess-1' })) as unknown as ReturnType<typeof CodingSession.findOneAndUpdate>,
    )

    const subFindMock = t.mock.method(Submission, 'find', () =>
      makeLeanChain(async () => []) as unknown as ReturnType<typeof Submission.find>,
    )

    const progressFindMock = t.mock.method(Progress, 'findOne', () =>
      makeLeanChain(async () => null) as unknown as ReturnType<typeof Progress.findOne>,
    )

    const mockSessionFindMock = t.mock.method(MockSession, 'find', () =>
      makeLeanChain(async () => []) as unknown as ReturnType<typeof MockSession.find>,
    )

    try {
      // 1. Single $facet for beatsRuntime/beatsMemory
      const beats = await computeBeatsFacet('two-sum', 12.5, 48.0)
      assert.equal(facetCalls, 1)
      assert.ok(JSON.stringify(capturedPipeline).includes('"$facet"'))
      assert.deepEqual(beats, { totalAccepted: 10, slowerCount: 7, higherMemoryCount: 6 })

      // 2. $facet distribution + cache hit + invalidation
      const dist1 = await getProblemDistribution('two-sum')
      const dist2 = await getProblemDistribution('two-sum')
      assert.equal(facetCalls, 2)
      assert.equal(getProblemDistributionCacheSize(), 1)
      assert.equal(dist1.totalAccepted, 3)
      assert.equal(dist1.summary.bestRuntimeMs, 3)
      assert.equal(dist1.summary.p50RuntimeMs, 20)
      assert.equal(dist1.summary.bestMemoryMb, 46.2)
      assert.equal(dist1.runtimeDistribution[0]?.count, 1)
      assert.equal(dist1.runtimeDistribution[6]?.count, 1)
      assert.equal(dist2.totalAccepted, 3)

      invalidateProblemDistributionCache('two-sum')
      assert.equal(getProblemDistributionCacheSize(), 0)
      await getProblemDistribution('two-sum')
      assert.equal(facetCalls, 3)

      // 3. Telemetry dashboard cache + invalidation on recordSession
      await getTelemetryDashboard({ range: '30d' })
      await getTelemetryDashboard({ range: '30d' })
      assert.equal(sessionFindCalls, 1)
      assert.equal(getTelemetryDashboardCacheSize(), 1)

      await recordSession('sess-1', {
        problemId: 'two-sum',
        startedAt: new Date().toISOString(),
        endedAt: new Date().toISOString(),
        activeDurationMs: 1000,
        totalDurationMs: 1000,
        keystrokeCount: 10,
        charsTyped: 10,
        charsDeleted: 0,
        undoCount: 0,
        pasteCount: 0,
        pasteCharsTotal: 0,
        resetCount: 0,
        formatCount: 0,
        copyCount: 0,
        finalCodeLines: 5,
        finalCodeChars: 50,
        peakCodeChars: 50,
        longestPauseMs: 0,
        stallCount: 0,
        viewedThinking: false,
        thinkingTimeMs: 0,
        viewedSimulation: false,
        simulationTimeMs: 0,
        viewedSolution: false,
        solutionTimeMs: 0,
        viewedSolutionBeforeSolve: false,
        openedSkeletonHint: false,
        openedMentorCount: 0,
        openedNotes: false,
        customTestCasesAdded: 0,
        tabSwitchCount: 0,
        runCount: 1,
        submitCount: 1,
        runsPassedCount: 1,
        runsFailedCount: 0,
        verdicts: ['accepted'],
        errorTypes: [],
        runPassCurve: [1],
        errorRecoveryMsList: [],
        jsIdioms: [],
        solved: true,
        solvedIndependently: true,
        isFinal: true,
        followUpUnlocked: false,
        followUpAttempts: 0,
        followUpPassedCount: 0,
        followUpSolved: false,
      })
      assert.equal(getTelemetryDashboardCacheSize(), 0)

      await getTelemetryDashboard({ range: '30d' })
      assert.equal(sessionFindCalls, 2)
    } finally {
      invalidateProblemDistributionCache()
      invalidateTelemetryDashboardCache()
      aggMock.mock.restore()
      sessionFindMock.mock.restore()
      sessionFindOneMock.mock.restore()
      sessionUpsertMock.mock.restore()
      subFindMock.mock.restore()
      progressFindMock.mock.restore()
      mockSessionFindMock.mock.restore()
    }
  })
})
