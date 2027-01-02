import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { describe, it } from 'node:test'
import mongoose from 'mongoose'
import { CodingSession } from '../models/CodingSession'
import {
  BRANCHBOOK_INTEGRATION,
  BRANCHBOOK_READ_SCOPE,
  IntegrationToken,
  hashIntegrationToken,
} from '../models/IntegrationToken'
import { Owner, setOwner } from '../models/Owner'
import { Problem } from '../models/Problem'
import { Progress } from '../models/Progress'
import { Submission } from '../models/Submission'
import { UserProblemProgress } from '../models/UserProblemProgress'
import {
  bb02LearningFeedSchema,
  type Bb02EventsFeed,
  type Bb02LearningEvent,
} from '../utils/branchbookFeed'
import {
  BRANCHBOOK_REFRESH_HINTS,
  applyChangeNotifications,
  bb02ChangeNotificationSchema,
  createBranchbookSyncState,
  decodeChangeToken,
  encodeChangeToken,
  getCanonicalSyncSnapshot,
  mergeBb02EventUpdates,
  type Bb02ChangeNotification,
} from '../utils/branchbookLiveSync'
import {
  BRANCHBOOK_RING_BUFFER_MAX,
  getBranchbookLiveSubscriberCount,
  publishCommittedSubmissionChange,
  resetBranchbookLiveSyncForTests,
} from '../services/branchbookLiveSyncService'
import { Verdict } from '../constants'

const mongoUri = process.env.JSM_TEST_MONGO_URI

const SENTINELS = [
  'SECRET_YC12_CODE_MARKER',
  'SELECT * FROM yc12_secret',
  'YC12_ERROR_MSG_SENTINEL',
  'yc12-owner@secret.example.com',
  'yeetcode_session=',
] as const

const assertNoSentinels = (payload: unknown, label: string): void => {
  const raw = JSON.stringify(payload)
  for (const sentinel of SENTINELS) {
    assert.equal(raw.includes(sentinel), false, `${label} leaked sentinel "${sentinel}"`)
  }
}

interface SseMessage {
  id: string
  event: string
  data: string
}

class SseTestClient {
  private readonly req: http.ClientRequest
  private res: http.IncomingMessage | null = null
  private buffer = ''
  private queue: SseMessage[] = []
  private waiters: Array<{
    resolve: (msg: SseMessage) => void
    reject: (err: Error) => void
    timer: NodeJS.Timeout
  }> = []
  public statusCode = 0
  public headers: http.IncomingHttpHeaders = {}
  public closed = false

  private constructor(req: http.ClientRequest) {
    this.req = req
  }

  static connect(
    urlStr: string,
    headers: Record<string, string>,
  ): Promise<SseTestClient> {
    return new Promise((resolve, reject) => {
      const url = new URL(urlStr)
      const req = http.request(
        {
          hostname: url.hostname,
          port: url.port,
          path: url.pathname + url.search,
          method: 'GET',
          headers: {
            Accept: 'text/event-stream',
            ...headers,
          },
        },
        (res) => {
          const client = new SseTestClient(req)
          client.res = res
          client.statusCode = res.statusCode ?? 0
          client.headers = res.headers
          res.setEncoding('utf8')
          res.on('data', (chunk: string) => client.onChunk(chunk))
          res.on('end', () => client.onEnd())
          res.on('close', () => client.onEnd())
          res.on('error', (err) => client.failWaiters(err))
          resolve(client)
        },
      )
      req.on('error', reject)
      req.end()
    })
  }

  private onChunk(chunk: string): void {
    this.buffer += chunk
    let sepIndex = this.buffer.indexOf('\n\n')
    while (sepIndex !== -1) {
      const rawBlock = this.buffer.slice(0, sepIndex)
      this.buffer = this.buffer.slice(sepIndex + 2)
      sepIndex = this.buffer.indexOf('\n\n')

      const lines = rawBlock.split('\n').filter((line) => line.length > 0 && !line.startsWith(':'))
      if (lines.length === 0) continue

      let id = ''
      let event = 'message'
      const dataLines: string[] = []
      for (const line of lines) {
        if (line.startsWith('id:')) id = line.slice(3).trim()
        else if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
      }

      const msg: SseMessage = { id, event, data: dataLines.join('\n') }
      const waiter = this.waiters.shift()
      if (waiter) {
        clearTimeout(waiter.timer)
        waiter.resolve(msg)
      } else {
        this.queue.push(msg)
      }
    }
  }

  private onEnd(): void {
    this.closed = true
    this.failWaiters(new Error('SSE stream closed'))
  }

  private failWaiters(err: Error): void {
    while (this.waiters.length > 0) {
      const waiter = this.waiters.shift()!
      clearTimeout(waiter.timer)
      waiter.reject(err)
    }
  }

  nextEvent(timeoutMs = 5000): Promise<SseMessage> {
    const queued = this.queue.shift()
    if (queued) return Promise.resolve(queued)
    if (this.closed) return Promise.reject(new Error('SSE stream already closed'))
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.timer === timer)
        if (idx !== -1) this.waiters.splice(idx, 1)
        reject(new Error(`Timed out waiting for SSE event after ${timeoutMs}ms`))
      }, timeoutMs)
      this.waiters.push({ resolve, reject, timer })
    })
  }

  close(): void {
    this.closed = true
    this.failWaiters(new Error('SSE client closed'))
    this.res?.destroy()
    this.req.destroy()
  }
}

describe('Branchbook live sync pure helpers (YC12)', () => {
  it('signs and verifies opaque change tokens bound to ownerId', () => {
    process.env.BRANCHBOOK_CURSOR_SECRET = 'yc12-unit-secret-' + randomUUID()
    const ownerA = 'owner-aaaaaaaaaaaa'
    const ownerB = 'owner-bbbbbbbbbbbb'

    const token = encodeChangeToken({ ownerId: ownerA, sequence: 42, epochMs: 1_700_000_000_000 })
    assert.match(token, /^s1\.42\.1700000000\.[a-f0-9]{12}$/)

    const decoded = decodeChangeToken({ changeToken: token, ownerId: ownerA })
    assert.deepEqual(decoded, { sequence: 42, epochSec: 1_700_000_000 })

    // Foreign owner rejected
    assert.throws(() => decodeChangeToken({ changeToken: token, ownerId: ownerB }))
    // Tampered signature rejected
    assert.throws(() =>
      decodeChangeToken({ changeToken: 's1.42.1700000000.deadbeefcafe', ownerId: ownerA }),
    )
    // Tampered sequence rejected
    assert.throws(() =>
      decodeChangeToken({ changeToken: token.replace('s1.42.', 's1.43.'), ownerId: ownerA }),
    )
    // Malformed token rejected
    assert.throws(() => decodeChangeToken({ changeToken: 'not-a-token', ownerId: ownerA }))
  })

  it('rejects extra or sensitive fields via strict BB02 notification schema', () => {
    const ownerId = 'owner-cccccccccccc'
    const baseNotification: Bb02ChangeNotification = {
      version: 1,
      source: 'yeetcode',
      ownerId,
      eventId: 'sub-0123456789abcdef',
      revision: 1,
      sequence: 1,
      taskId: 'two-sum',
      variantId: 'primary',
      outcome: 'passed',
      authority: 'runner',
      help: 'none',
      occurredAt: '2027-01-02T10:00:00.000Z',
      changeToken: encodeChangeToken({ ownerId, sequence: 1 }),
      refreshHints: BRANCHBOOK_REFRESH_HINTS,
    }

    assert.doesNotThrow(() => bb02ChangeNotificationSchema.parse(baseNotification))

    for (const forbidden of ['code', 'query', 'files', 'errorMessage', 'email', 'cookie', 'userId']) {
      assert.throws(() =>
        bb02ChangeNotificationSchema.parse({
          ...baseNotification,
          [forbidden]: 'leak',
        }),
      )
    }
  })

  it('converges identically under duplicate delivery and out-of-order updates', () => {
    const ownerId = 'owner-dddddddddddd'
    const makeNote = (
      eventId: string,
      revision: number,
      sequence: number,
      outcome: 'passed' | 'failed',
      occurredAt: string,
    ): Bb02ChangeNotification => ({
      version: 1,
      source: 'yeetcode',
      ownerId,
      eventId,
      revision,
      sequence,
      taskId: 'sliding-window',
      variantId: 'primary',
      outcome,
      authority: 'runner',
      help: 'unknown',
      occurredAt,
      changeToken: encodeChangeToken({ ownerId, sequence }),
      refreshHints: BRANCHBOOK_REFRESH_HINTS,
    })

    const e1r1 = makeNote('ses-0000000000000001', 1, 1, 'failed', '2027-01-02T10:00:00.000Z')
    const e1r2 = makeNote('ses-0000000000000001', 2, 2, 'passed', '2027-01-02T10:05:00.000Z')
    const e2r1 = makeNote('sub-0000000000000002', 1, 3, 'passed', '2027-01-02T10:02:00.000Z')

    // In-order delivery
    const inOrder = applyChangeNotifications(createBranchbookSyncState(ownerId), [
      e1r1,
      e1r2,
      e2r1,
    ])

    // Out-of-order delivery (higher revision arrives before lower revision)
    const outOfOrder = applyChangeNotifications(createBranchbookSyncState(ownerId), [
      e2r1,
      e1r2,
      e1r1,
    ])

    // Duplicate delivery (repeated sequence and repeated eventId+revision with new sequence)
    const e1r2DupSeq = { ...e1r2, sequence: 99, changeToken: encodeChangeToken({ ownerId, sequence: 99 }) }
    const withDuplicates = applyChangeNotifications(createBranchbookSyncState(ownerId), [
      e1r1,
      e1r1,
      e2r1,
      e1r2,
      e1r2DupSeq,
      e2r1,
    ])

    const expectedSnapshot = getCanonicalSyncSnapshot(inOrder)
    assert.deepEqual(getCanonicalSyncSnapshot(outOfOrder), expectedSnapshot)
    assert.deepEqual(getCanonicalSyncSnapshot(withDuplicates), expectedSnapshot)
    assert.equal(expectedSnapshot.totals.total, 2)
    assert.equal(expectedSnapshot.totals.passed, 2)
    assert.equal(expectedSnapshot.totals.failed, 0)
    assert.equal(expectedSnapshot.events.find((e) => e.eventId === 'ses-0000000000000001')?.revision, 2)
    assert.equal(withDuplicates.appliedCount, 3)
    assert.equal(withDuplicates.duplicateCount, 3)

    // mergeBb02EventUpdates also collapses duplicates and prefers higher revision
    const evBase: Bb02LearningEvent = {
      version: 1,
      source: 'yeetcode',
      ownerId,
      eventId: 'ses-0000000000000001',
      revision: 1,
      taskId: 'sliding-window',
      variantId: 'primary',
      skillIds: ['js.sliding-window'],
      kind: 'evidence',
      difficulty: 'medium',
      startedAt: '2027-01-02T10:00:00.000Z',
      endedAt: '2027-01-02T10:03:00.000Z',
      activeMs: 60000,
      attempt: 1,
      help: 'unknown',
      authority: 'runner',
      outcome: 'failed',
    }
    const evUpdated: Bb02LearningEvent = {
      ...evBase,
      revision: 2,
      endedAt: '2027-01-02T10:05:00.000Z',
      outcome: 'passed',
    }
    const mergedForward = mergeBb02EventUpdates([evBase], [evUpdated, evBase])
    const mergedReverse = mergeBb02EventUpdates([evUpdated], [evBase])
    assert.deepEqual(mergedForward, [evUpdated])
    assert.deepEqual(mergedReverse, [evUpdated])
  })
})

describe('Branchbook live refresh SSE & /changes E2E (YC12)', { skip: !mongoUri }, () => {
  it('streams immediate BB02 updates on submission commit, enforces auth & privacy, and handles offline/reconnect/gaps', async (t) => {
    process.env.MONGODB_URI = mongoUri
    process.env.BRANCHBOOK_CURSOR_SECRET = 'yc12-e2e-cursor-secret-' + randomUUID()
    process.env.ADMIN_TOKEN = 'yc12-e2e-admin-token-' + randomUUID()

    const { app } = await import('../app')
    const { env } = await import('../config/env')
    env.ADMIN_TOKEN = process.env.ADMIN_TOKEN
    const submissionService = await import('../services/submissionService')

    resetBranchbookLiveSyncForTests()

    const dbName = 'yc12_test_' + randomUUID().replace(/-/g, '')
    await mongoose.connect(mongoUri!, { dbName })

    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')

    const openClients: SseTestClient[] = []
    const originalFetch = globalThis.fetch

    t.after(async () => {
      globalThis.fetch = originalFetch
      for (const client of openClients) {
        client.close()
      }
      resetBranchbookLiveSyncForTests()
      await new Promise<void>((resolve) => server.close(() => resolve()))
      await mongoose.connection.dropDatabase()
      await mongoose.disconnect()
    })

    await Promise.all([
      IntegrationToken.init(),
      CodingSession.init(),
      Submission.init(),
      Progress.init(),
      UserProblemProgress.init(),
      Problem.init(),
      Owner.init(),
    ])

    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    // Seed owner cookie
    const ownerEmail = 'yc12-owner@secret.example.com'
    const ownerPassword = 'Yc12Password-' + randomUUID()
    await setOwner(ownerEmail, ownerPassword)
    const loginRes = await originalFetch(`${base}/api/owner-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ownerEmail, password: ownerPassword }),
    })
    assert.equal(loginRes.status, 200)
    const ownerCookie = (loginRes.headers.get('set-cookie') ?? '').split(';')[0] ?? ''

    // Seed published problem (non-executable mcq so verdict is accepted directly without worker spawn)
    await Problem.create({
      id: 'yc12-live-problem',
      title: 'YC12 Live Problem',
      type: 'mcq',
      category: 'arrays',
      difficulty: 'Easy',
      description: 'SECRET_YC12_CODE_MARKER',
      patternTag: 'hash-map',
      patternExplanation: 'hash map explanation',
      estimatedMinutes: 10,
      status: 'published',
      starterCode: 'SECRET_YC12_CODE_MARKER',
      solution: 'SECRET_YC12_CODE_MARKER',
      tests: [],
    })

    const userA = 'default'
    const userB = 'yc12-user-b'
    const userNoToken = 'yc12-user-no-token'
    const rawTokenA = 'ycbb_yc12a_' + '1'.repeat(38)
    const rawTokenB = 'ycbb_yc12b_' + '2'.repeat(38)
    const revokedRaw = 'ycbb_yc12r_' + '3'.repeat(38)
    const expiredRaw = 'ycbb_yc12e_' + '4'.repeat(38)
    const ownerIdA = 'owner-111111111111'
    const ownerIdB = 'owner-222222222222'

    await IntegrationToken.create([
      {
        tokenId: 'tok-yc12a0000000001',
        userId: userA,
        ownerAlias: ownerIdA,
        integration: BRANCHBOOK_INTEGRATION,
        scope: BRANCHBOOK_READ_SCOPE,
        tokenHash: hashIntegrationToken(rawTokenA),
        label: 'YC12 A',
      },
      {
        tokenId: 'tok-yc12b0000000001',
        userId: userB,
        ownerAlias: ownerIdB,
        integration: BRANCHBOOK_INTEGRATION,
        scope: BRANCHBOOK_READ_SCOPE,
        tokenHash: hashIntegrationToken(rawTokenB),
        label: 'YC12 B',
      },
      {
        tokenId: 'tok-yc12rev00000001',
        userId: userA,
        ownerAlias: ownerIdA,
        integration: BRANCHBOOK_INTEGRATION,
        scope: BRANCHBOOK_READ_SCOPE,
        tokenHash: hashIntegrationToken(revokedRaw),
        label: 'YC12 Revoked',
        revokedAt: new Date(),
      },
      {
        tokenId: 'tok-yc12exp00000001',
        userId: userA,
        ownerAlias: ownerIdA,
        integration: BRANCHBOOK_INTEGRATION,
        scope: BRANCHBOOK_READ_SCOPE,
        tokenHash: hashIntegrationToken(expiredRaw),
        label: 'YC12 Expired',
        expiresAt: new Date(Date.now() - 60_000),
      },
    ])

    await t.test('enforces auth & method boundaries on /changes and /stream', async () => {
      for (const route of ['/api/integrations/branchbook/v1/changes', '/api/integrations/branchbook/v1/stream']) {
        const url = `${base}${route}`
        assert.equal((await originalFetch(url)).status, 401)
        assert.equal((await originalFetch(url, { headers: { Cookie: ownerCookie } })).status, 401)
        assert.equal((await originalFetch(url, { headers: { Authorization: `Bearer ${revokedRaw}` } })).status, 401)
        assert.equal((await originalFetch(url, { headers: { Authorization: `Bearer ${expiredRaw}` } })).status, 401)
        assert.equal((await originalFetch(url, { headers: { Authorization: `Bearer ${env.ADMIN_TOKEN}` } })).status, 401)

        const postRes = await originalFetch(url, {
          method: 'POST',
          headers: { Authorization: `Bearer ${rawTokenA}` },
        })
        assert.equal(postRes.status, 405)
        assert.equal(postRes.headers.get('allow'), 'GET, HEAD')

        const headRes = await originalFetch(url, {
          method: 'HEAD',
          headers: { Authorization: `Bearer ${rawTokenA}` },
        })
        assert.equal(headRes.status, 200)
        assert.equal(headRes.headers.get('cache-control'), 'no-store')
        assert.equal(headRes.headers.get('x-content-type-options'), 'nosniff')
      }

      // Invalid / foreign-owner change tokens rejected with 400 before headers flush
      const foreignToken = encodeChangeToken({ ownerId: ownerIdB, sequence: 1 })
      for (const badToken of ['bad-token', 's1.1.1700000000.deadbeefcafe', foreignToken]) {
        const changesRes = await originalFetch(
          `${base}/api/integrations/branchbook/v1/changes?after=${encodeURIComponent(badToken)}`,
          { headers: { Authorization: `Bearer ${rawTokenA}` } },
        )
        assert.equal(changesRes.status, 400)

        const streamRes = await originalFetch(
          `${base}/api/integrations/branchbook/v1/stream?after=${encodeURIComponent(badToken)}`,
          { headers: { Authorization: `Bearer ${rawTokenA}` } },
        )
        assert.equal(streamRes.status, 400)

        const streamHeaderRes = await originalFetch(
          `${base}/api/integrations/branchbook/v1/stream`,
          {
            headers: {
              Authorization: `Bearer ${rawTokenA}`,
              'Last-Event-ID': badToken,
            },
          },
        )
        assert.equal(streamHeaderRes.status, 400)
      }
    })

    let firstChangeToken = ''
    let firstEventId = ''

    await t.test('pushes immediate SSE event on committed submission with strict BB02 fields and deduplicates with YC06 /events', async () => {
      const clientA = await SseTestClient.connect(
        `${base}/api/integrations/branchbook/v1/stream`,
        {
          Authorization: `Bearer ${rawTokenA}`,
          'Accept-Encoding': 'gzip, deflate',
        },
      )
      openClients.push(clientA)

      assert.equal(clientA.statusCode, 200)
      assert.match(String(clientA.headers['content-type'] ?? ''), /^text\/event-stream/)
      assert.equal(clientA.headers['cache-control'], 'no-store')
      assert.equal(clientA.headers['x-accel-buffering'], 'no')
      assert.equal(clientA.headers['x-content-type-options'], 'nosniff')
      assert.equal(clientA.headers['content-encoding'], undefined, 'SSE stream must not be compressed')

      const readyMsg = await clientA.nextEvent()
      assert.equal(readyMsg.event, 'ready')
      const readyPayload = JSON.parse(readyMsg.data) as {
        ownerId: string
        latestChangeToken: string
        hasGap: boolean
        refreshHints: typeof BRANCHBOOK_REFRESH_HINTS
      }
      assert.equal(readyPayload.ownerId, ownerIdA)
      assert.equal(readyPayload.hasGap, false)
      assert.deepEqual(readyPayload.refreshHints, BRANCHBOOK_REFRESH_HINTS)

      // Open isolated subscriber for userB to verify zero cross-owner leakage
      const clientB = await SseTestClient.connect(
        `${base}/api/integrations/branchbook/v1/stream`,
        { Authorization: `Bearer ${rawTokenB}` },
      )
      openClients.push(clientB)
      assert.equal((await clientB.nextEvent()).event, 'ready')

      // Spy on globalThis.fetch to prove ZERO outbound HTTP calls occur
      let outboundFetchCalls = 0
      globalThis.fetch = (async () => {
        outboundFetchCalls += 1
        throw new Error('Unexpected outbound fetch call during submission commit')
      }) as typeof fetch

      try {
        const subId = 'sub-yc12-live-0001'
        const eventKey = 'ev-yc12-live-0001'

        const subPromise = clientA.nextEvent(5000)
        await submissionService.createSubmission(
          {
            submissionId: subId,
            eventKey,
            problemId: 'yc12-live-problem',
            verdict: Verdict.Accepted,
            code: 'SECRET_YC12_CODE_MARKER',
            query: 'SELECT * FROM yc12_secret',
            errorMessage: 'YC12_ERROR_MSG_SENTINEL',
            outcomeAuthority: 'server_verified',
            usedHint: true,
          },
          userA,
        )

        const liveMsg = await subPromise
        assert.equal(liveMsg.event, 'submission')
        assert.ok(liveMsg.id.startsWith('s1.'))
        const parsed = bb02ChangeNotificationSchema.parse(JSON.parse(liveMsg.data))
        assertNoSentinels(parsed, 'SSE submission frame')
        assert.equal(parsed.ownerId, ownerIdA)
        assert.equal(parsed.taskId, 'yc12-live-problem')
        assert.equal(parsed.outcome, 'passed')
        assert.equal(parsed.authority, 'runner')
        assert.equal(parsed.help, 'hint')
        assert.equal(parsed.sequence, 1)
        assert.equal(parsed.changeToken, liveMsg.id)
        assert.deepEqual(parsed.refreshHints, BRANCHBOOK_REFRESH_HINTS)

        firstChangeToken = parsed.changeToken
        firstEventId = parsed.eventId

        // Idempotent replay of the exact same submission MUST NOT emit a duplicate notification
        await submissionService.createSubmission(
          {
            submissionId: subId,
            eventKey,
            problemId: 'yc12-live-problem',
            verdict: Verdict.Accepted,
            code: 'SECRET_YC12_CODE_MARKER',
            query: 'SELECT * FROM yc12_secret',
            errorMessage: 'YC12_ERROR_MSG_SENTINEL',
            outcomeAuthority: 'server_verified',
            usedHint: true,
          },
          userA,
        )

        assert.equal(outboundFetchCalls, 0, 'YeetCode must make ZERO outbound HTTP calls')
      } finally {
        globalThis.fetch = originalFetch
      }

      // Verify /changes confirms only 1 notification (idempotent replay did not duplicate)
      const changesRes = await originalFetch(`${base}/api/integrations/branchbook/v1/changes`, {
        headers: { Authorization: `Bearer ${rawTokenA}` },
      })
      assert.equal(changesRes.status, 200)
      const changesBody = (await changesRes.json()) as {
        changes: Bb02ChangeNotification[]
        hasGap: boolean
      }
      assert.equal(changesBody.changes.length, 1)
      assert.equal(changesBody.changes[0]?.eventId, firstEventId)

      // Verify userB received nothing
      const changesBRes = await originalFetch(`${base}/api/integrations/branchbook/v1/changes`, {
        headers: { Authorization: `Bearer ${rawTokenB}` },
      })
      assert.equal(changesBRes.status, 200)
      const changesBBody = (await changesBRes.json()) as { changes: Bb02ChangeNotification[] }
      assert.equal(changesBBody.changes.length, 0)

      // Verify YC06 /events returns the exact same eventId/fields once
      const eventsRes = await originalFetch(`${base}/api/integrations/branchbook/v1/events`, {
        headers: { Authorization: `Bearer ${rawTokenA}` },
      })
      assert.equal(eventsRes.status, 200)
      const eventsFeed = bb02LearningFeedSchema.parse(await eventsRes.json()) as Bb02EventsFeed
      assert.equal(eventsFeed.events.length, 1)
      assert.equal(eventsFeed.events[0]?.eventId, firstEventId)
      assert.equal(eventsFeed.events[0]?.outcome, 'passed')
      assert.equal(eventsFeed.events[0]?.authority, 'runner')
      assert.equal(eventsFeed.events[0]?.help, 'hint')

      clientA.close()
      clientB.close()
      await new Promise((resolve) => setTimeout(resolve, 50))
      assert.equal(getBranchbookLiveSubscriberCount(userA), 0)
      assert.equal(getBranchbookLiveSubscriberCount(userB), 0)
    })

    await t.test('works offline with no listeners or tokens, replays via Last-Event-ID, and signals gaps after ring overflow or restart', async () => {
      let outboundFetchCalls = 0
      globalThis.fetch = (async () => {
        outboundFetchCalls += 1
        throw new Error('Unexpected outbound fetch call while offline')
      }) as typeof fetch

      try {
        // 1. Submit for user with NO integration tokens at all
        await submissionService.createSubmission(
          {
            problemId: 'yc12-live-problem',
            verdict: Verdict.WrongAnswer,
            code: 'SECRET_YC12_CODE_MARKER',
            errorMessage: 'YC12_ERROR_MSG_SENTINEL',
          },
          userNoToken,
        )

        // 2. Submit for userA while Branchbook SSE is closed/offline
        await submissionService.createSubmission(
          {
            problemId: 'yc12-live-problem',
            verdict: Verdict.WrongAnswer,
            code: 'SECRET_YC12_CODE_MARKER',
            errorMessage: 'YC12_ERROR_MSG_SENTINEL',
            outcomeAuthority: 'client_sandbox',
          },
          userA,
        )

        assert.equal(outboundFetchCalls, 0)
      } finally {
        globalThis.fetch = originalFetch
      }

      // Replay missed notification via /changes?after=<firstChangeToken>
      const catchupRes = await originalFetch(
        `${base}/api/integrations/branchbook/v1/changes?after=${encodeURIComponent(firstChangeToken)}`,
        { headers: { Authorization: `Bearer ${rawTokenA}` } },
      )
      assert.equal(catchupRes.status, 200)
      const catchup = (await catchupRes.json()) as {
        hasGap: boolean
        syncRecommended: boolean
        changes: Bb02ChangeNotification[]
      }
      assert.equal(catchup.hasGap, false)
      assert.equal(catchup.syncRecommended, false)
      assert.equal(catchup.changes.length, 1)
      assert.equal(catchup.changes[0]?.outcome, 'failed')
      assert.equal(catchup.changes[0]?.authority, 'local')

      // Replay missed notification via SSE reconnect with Last-Event-ID header
      const reconnectClient = await SseTestClient.connect(
        `${base}/api/integrations/branchbook/v1/stream`,
        {
          Authorization: `Bearer ${rawTokenA}`,
          'Last-Event-ID': firstChangeToken,
        },
      )
      openClients.push(reconnectClient)
      assert.equal((await reconnectClient.nextEvent()).event, 'ready')
      const replayed = await reconnectClient.nextEvent()
      assert.equal(replayed.event, 'submission')
      const replayedData = bb02ChangeNotificationSchema.parse(JSON.parse(replayed.data))
      assert.equal(replayedData.sequence, 2)
      assert.equal(replayedData.outcome, 'failed')
      reconnectClient.close()

      // Overflow ring buffer past BRANCHBOOK_RING_BUFFER_MAX to trigger gap detection
      for (let i = 0; i < BRANCHBOOK_RING_BUFFER_MAX + 5; i += 1) {
        await publishCommittedSubmissionChange({
          userId: userA,
          submissionId: `sub-overflow-${i}`,
          problemId: 'yc12-live-problem',
          verdict: Verdict.Accepted,
          submittedAt: new Date(Date.now() + i).toISOString(),
          outcomeAuthority: 'server_verified',
        })
      }

      const gapRes = await originalFetch(
        `${base}/api/integrations/branchbook/v1/changes?after=${encodeURIComponent(firstChangeToken)}`,
        { headers: { Authorization: `Bearer ${rawTokenA}` } },
      )
      assert.equal(gapRes.status, 200)
      const gapBody = (await gapRes.json()) as {
        hasGap: boolean
        syncRecommended: boolean
        latestChangeToken: string
      }
      assert.equal(gapBody.hasGap, true)
      assert.equal(gapBody.syncRecommended, true)

      // SSE reconnect with evicted cursor emits event: resync
      const gapStream = await SseTestClient.connect(
        `${base}/api/integrations/branchbook/v1/stream?after=${encodeURIComponent(firstChangeToken)}`,
        { Authorization: `Bearer ${rawTokenA}` },
      )
      openClients.push(gapStream)
      const gapReady = await gapStream.nextEvent()
      assert.equal(gapReady.event, 'ready')
      const resyncEvent = await gapStream.nextEvent()
      assert.equal(resyncEvent.event, 'resync')
      const resyncPayload = JSON.parse(resyncEvent.data) as { reason: string }
      assert.equal(resyncPayload.reason, 'gap_detected')
      gapStream.close()

      // Simulate server restart resetting monotonic counter behind client cursor
      const preRestartToken = gapBody.latestChangeToken
      resetBranchbookLiveSyncForTests()

      const restartRes = await originalFetch(
        `${base}/api/integrations/branchbook/v1/changes?after=${encodeURIComponent(preRestartToken)}`,
        { headers: { Authorization: `Bearer ${rawTokenA}` } },
      )
      assert.equal(restartRes.status, 200)
      const restartBody = (await restartRes.json()) as {
        hasGap: boolean
        syncRecommended: boolean
        changes: Bb02ChangeNotification[]
      }
      assert.equal(restartBody.hasGap, true)
      assert.equal(restartBody.syncRecommended, true)
      assert.equal(restartBody.changes.length, 0)
    })
  })
})
