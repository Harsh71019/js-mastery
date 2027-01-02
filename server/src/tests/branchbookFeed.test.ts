import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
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
import { Submission } from '../models/Submission'
import { UserProblemProgress } from '../models/UserProblemProgress'
import { BB02_ID_REGEX } from '../utils/bb02Contract'
import {
  bb02LearningFeedSchema,
  encodeBranchbookCursor,
  type Bb02EventsFeed,
  type Bb02SummaryFeed,
} from '../utils/branchbookFeed'
import { INDEPENDENCE_RULE_VERSION } from '../utils/independenceRule'
import { Verdict } from '../constants'

const mongoUri = process.env.JSM_TEST_MONGO_URI

const SENTINELS = [
  'SECRET_SOURCE_CODE_MARKER',
  'SELECT * FROM secret_table',
  'HIDDEN_TEST_SENTINEL',
  'yeetcode_session=secret',
  'owner@secret.example.com',
] as const

const assertNoSentinels = (payload: unknown, label: string): void => {
  const raw = JSON.stringify(payload)
  for (const sentinel of SENTINELS) {
    assert.equal(
      raw.includes(sentinel),
      false,
      `${label} leaked sentinel "${sentinel}"`,
    )
  }
}

describe('Branchbook read-only stats feed (YC06)', { skip: !mongoUri }, () => {
  it('enforces auth, owner isolation, strict BB02 v1 contract, IST attribution, legacy honesty, and zero secret leakage', async (t) => {
    process.env.MONGODB_URI = mongoUri
    process.env.BRANCHBOOK_CURSOR_SECRET = 'test-cursor-secret-' + randomUUID()
    process.env.ADMIN_TOKEN = 'test-admin-token-' + randomUUID()

    const { app } = await import('../app')
    const { env } = await import('../config/env')
    env.ADMIN_TOKEN = process.env.ADMIN_TOKEN

    const dbName = 'yc06_test_' + randomUUID().replace(/-/g, '')
    await mongoose.connect(mongoUri!, { dbName })

    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')

    t.after(async () => {
      server.close()
      await mongoose.connection.dropDatabase()
      await mongoose.disconnect()
    })

    await Promise.all([
      IntegrationToken.init(),
      CodingSession.init(),
      Submission.init(),
      UserProblemProgress.init(),
      Problem.init(),
      Owner.init(),
    ])

    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    // Seed owner login for token CRUD endpoints
    const ownerEmail = 'owner@secret.example.com'
    const ownerPassword = 'OwnerTestPassword-' + randomUUID()
    await setOwner(ownerEmail, ownerPassword)

    const loginRes = await fetch(`${base}/api/owner-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ownerEmail, password: ownerPassword }),
    })
    assert.equal(loginRes.status, 200)
    const setCookie = loginRes.headers.get('set-cookie') ?? ''
    const ownerCookie = setCookie.split(';')[0] ?? ''
    assert.ok(ownerCookie.startsWith('yeetcode_session='))

    // Seed two published problems with sentinels in code/tests/description
    await Problem.create([
      {
        id: 'two-sum-bb02',
        title: 'Two Sum BB02',
        type: 'coding',
        category: 'arrays',
        difficulty: 'Easy',
        description: 'SECRET_SOURCE_CODE_MARKER owner@secret.example.com',
        patternTag: 'hash-map',
        patternExplanation: 'HIDDEN_TEST_SENTINEL',
        estimatedMinutes: 15,
        status: 'published',
        starterCode: 'function f() { return "SECRET_SOURCE_CODE_MARKER"; }',
        solution: 'SELECT * FROM secret_table',
        tests: [{ input: [1], expected: 1, label: 'HIDDEN_TEST_SENTINEL', hidden: true }],
      },
      {
        id: 'sliding-window-bb02',
        title: 'Sliding Window BB02',
        type: 'coding',
        category: 'sliding-window',
        difficulty: 'Medium',
        description: 'SECRET_SOURCE_CODE_MARKER',
        patternTag: 'sliding-window',
        patternExplanation: 'window pattern',
        estimatedMinutes: 25,
        status: 'published',
        starterCode: 'const s = "SECRET_SOURCE_CODE_MARKER"',
        solution: 'const sol = "SECRET_SOURCE_CODE_MARKER"',
        tests: [{ input: [2], expected: 2, label: 'HIDDEN_TEST_SENTINEL', hidden: true }],
      },
      {
        id: 'next-unseen-arrays',
        title: 'Next Unseen Arrays',
        type: 'coding',
        category: 'arrays',
        difficulty: 'Easy',
        description: 'SECRET_SOURCE_CODE_MARKER',
        patternTag: 'arrays',
        patternExplanation: 'arrays pattern',
        estimatedMinutes: 10,
        status: 'published',
        starterCode: 'SECRET_SOURCE_CODE_MARKER',
        solution: 'SECRET_SOURCE_CODE_MARKER',
        tests: [{ input: [3], expected: 3, hidden: true }],
      },
    ])

    const userA = 'default'
    const userB = 'other-owner-' + randomUUID().slice(0, 8)

    // Create token via owner session cookie for userA
    let rawTokenA = ''
    let tokenIdA = ''
    let ownerIdA = ''

    await t.test('token CRUD via owner session cookie never leaks hashes or raw tokens on list', async () => {
      const createRes = await fetch(`${base}/api/integrations/branchbook/tokens`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
        body: JSON.stringify({ label: 'Branchbook Prod' }),
      })
      assert.equal(createRes.status, 201)
      const created = (await createRes.json()) as {
        data: {
          token: string
          tokenId: string
          ownerId: string
          integration: string
          scope: string
          label: string
        }
      }
      assert.match(created.data.token, /^ycbb_[a-f0-9]{48}$/)
      assert.match(created.data.tokenId, BB02_ID_REGEX)
      assert.match(created.data.ownerId, BB02_ID_REGEX)
      assert.equal(created.data.integration, 'branchbook')
      assert.equal(created.data.scope, 'read:stats')
      assert.equal(created.data.ownerId.includes('owner@secret'), false)

      rawTokenA = created.data.token
      tokenIdA = created.data.tokenId
      ownerIdA = created.data.ownerId

      // Create second token to verify ownerAlias stability and later revoke
      const create2Res = await fetch(`${base}/api/integrations/branchbook/tokens`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
        body: JSON.stringify({ label: 'Branchbook Temp' }),
      })
      assert.equal(create2Res.status, 201)
      const created2 = (await create2Res.json()) as {
        data: { token: string; tokenId: string; ownerId: string }
      }
      assert.equal(created2.data.ownerId, ownerIdA)

      // List tokens: must NOT contain raw token or tokenHash
      const listRes = await fetch(`${base}/api/integrations/branchbook/tokens`, {
        headers: { Cookie: ownerCookie },
      })
      assert.equal(listRes.status, 200)
      const listBody = await listRes.text()
      assert.equal(listBody.includes(rawTokenA), false)
      assert.equal(listBody.includes(created2.data.token), false)
      assert.equal(listBody.includes('tokenHash'), false)
      assert.equal(listBody.includes(hashIntegrationToken(rawTokenA)), false)

      // Revoke temp token and verify 401
      const revokeRes = await fetch(
        `${base}/api/integrations/branchbook/tokens/${created2.data.tokenId}`,
        { method: 'DELETE', headers: { Cookie: ownerCookie } },
      )
      assert.equal(revokeRes.status, 200)

      const revokedUseRes = await fetch(`${base}/api/integrations/branchbook/v1/summary`, {
        headers: { Authorization: `Bearer ${created2.data.token}` },
      })
      assert.equal(revokedUseRes.status, 401)
    })

    // Seed special tokens directly for auth matrix tests
    const expiredRaw = 'ycbb_expired_' + 'a'.repeat(36)
    const writeScopeRaw = 'ycbb_writescope_' + 'b'.repeat(33)
    const otherIntegrationRaw = 'ycbb_otherint_' + 'c'.repeat(35)
    const userBRaw = 'ycbb_userb_' + 'd'.repeat(38)
    const ownerIdB = 'owner-bbbbbbbbbbbb'

    await IntegrationToken.create([
      {
        tokenId: 'tok-expired00000001',
        userId: userA,
        ownerAlias: ownerIdA,
        integration: BRANCHBOOK_INTEGRATION,
        scope: BRANCHBOOK_READ_SCOPE,
        tokenHash: hashIntegrationToken(expiredRaw),
        label: 'Expired',
        expiresAt: new Date(Date.now() - 60_000),
      },
      {
        tokenId: 'tok-writescope00001',
        userId: userA,
        ownerAlias: ownerIdA,
        integration: BRANCHBOOK_INTEGRATION,
        scope: 'write:stats',
        tokenHash: hashIntegrationToken(writeScopeRaw),
        label: 'Write Scope',
      },
      {
        tokenId: 'tok-otherint0000001',
        userId: userA,
        ownerAlias: ownerIdA,
        integration: 'other-service',
        scope: BRANCHBOOK_READ_SCOPE,
        tokenHash: hashIntegrationToken(otherIntegrationRaw),
        label: 'Wrong Integration',
      },
      {
        tokenId: 'tok-userb0000000001',
        userId: userB,
        ownerAlias: ownerIdB,
        integration: BRANCHBOOK_INTEGRATION,
        scope: BRANCHBOOK_READ_SCOPE,
        tokenHash: hashIntegrationToken(userBRaw),
        label: 'User B',
      },
    ])

    await t.test('enforces 401/403/405 auth boundaries and blocks write routes', async () => {
      const feedUrl = `${base}/api/integrations/branchbook/v1/summary`

      // Missing token
      assert.equal((await fetch(feedUrl)).status, 401)

      // Owner cookie alone is ignored on feed routes
      assert.equal((await fetch(feedUrl, { headers: { Cookie: ownerCookie } })).status, 401)

      // Malformed / invalid token
      assert.equal(
        (await fetch(feedUrl, { headers: { Authorization: 'Bearer not-valid' } })).status,
        401,
      )
      assert.equal(
        (await fetch(feedUrl, { headers: { Authorization: `Bearer ${'x'.repeat(32)}` } })).status,
        401,
      )

      // Expired token
      assert.equal(
        (await fetch(feedUrl, { headers: { Authorization: `Bearer ${expiredRaw}` } })).status,
        401,
      )

      // ADMIN_TOKEN rejected on Branchbook feed
      assert.equal(
        (await fetch(feedUrl, { headers: { Authorization: `Bearer ${env.ADMIN_TOKEN}` } })).status,
        401,
      )

      // Write-capable scope & wrong integration rejected with 403
      assert.equal(
        (await fetch(feedUrl, { headers: { Authorization: `Bearer ${writeScopeRaw}` } })).status,
        403,
      )
      assert.equal(
        (await fetch(feedUrl, { headers: { Authorization: `Bearer ${otherIntegrationRaw}` } })).status,
        403,
      )

      // Non-GET/HEAD methods rejected with 405 and Allow header
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        const res = await fetch(feedUrl, {
          method,
          headers: { Authorization: `Bearer ${rawTokenA}` },
        })
        assert.equal(res.status, 405, `Expected 405 for ${method}`)
        assert.equal(res.headers.get('allow'), 'GET, HEAD')
      }

      // HEAD is allowed
      const headRes = await fetch(feedUrl, {
        method: 'HEAD',
        headers: { Authorization: `Bearer ${rawTokenA}` },
      })
      assert.equal(headRes.status, 200)
      assert.equal(headRes.headers.get('cache-control'), 'no-store')
      assert.equal(headRes.headers.get('x-content-type-options'), 'nosniff')
      assert.equal(headRes.headers.get('set-cookie'), null)

      // Branchbook bearer token CANNOT access write routes or token management
      const writeRes = await fetch(`${base}/api/progress/solve/two-sum-bb02`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${rawTokenA}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })
      assert.equal(writeRes.status, 401)

      const tokenListViaBearer = await fetch(`${base}/api/integrations/branchbook/tokens`, {
        headers: { Authorization: `Bearer ${rawTokenA}` },
      })
      assert.equal(tokenListViaBearer.status, 401)
    })

    // Seed rich owner-scoped fixture data for userA (straddling IST midnight) + userB
    // 2027-01-01T18:25:00Z = 2027-01-01 23:55 IST
    // 2027-01-01T18:35:00Z = 2027-01-02 00:05 IST
    await CodingSession.create([
      // 1. Assessed independent passed evidence session at 23:55 IST (2027-01-01)
      {
        userId: userA,
        sessionId: 'ses-ist-prev',
        problemId: 'two-sum-bb02',
        category: 'arrays',
        difficulty: 'Easy',
        patternTag: 'hash-map',
        mode: 'practice',
        variantId: 'primary',
        skillIds: ['javascript.map'],
        startedAt: '2027-01-01T18:25:00.000Z',
        endedAt: '2027-01-01T18:28:00.000Z',
        activeDurationMs: 120000,
        totalDurationMs: 180000,
        runCount: 2,
        submitCount: 1,
        runsPassedCount: 1,
        runsFailedCount: 1,
        verdicts: ['accepted'],
        solved: true,
        qualifyingVerdict: 'accepted',
        executionAuthority: 'server_verified',
        outcomeAuthority: 'server_verified',
        declaredNoOutsideHelp: true,
        firstSubmittedAttempt: {
          eventKey: 'ev-fsa-1',
          recordedAt: '2027-01-01T18:27:00.000Z',
          verdict: 'accepted',
          outcomeAuthority: 'server_verified',
          code: 'SECRET_SOURCE_CODE_MARKER',
          query: 'SELECT * FROM secret_table',
          files: [{ path: 'secret.js', content: 'SECRET_SOURCE_CODE_MARKER' }],
        },
        firstPass: {
          eventKey: 'ev-fp-1',
          recordedAt: '2027-01-01T18:27:00.000Z',
          elapsedMs: 120000,
          submissionId: 'sub-linked-1',
          outcomeAuthority: 'server_verified',
          wasAssisted: false,
          helpLevelAtPass: 'none',
          independenceStatusAtPass: 'independent',
        },
        helpTimeline: [
          {
            eventKey: 'ev-ht-1',
            type: 'docs',
            helpLevel: 'docs',
            occurredAt: '2027-01-01T18:26:00.000Z',
            elapsedMs: 60000,
            beforeFirstPass: false,
            detail: 'yeetcode_session=secret owner@secret.example.com',
          },
        ],
        independenceAssessment: {
          ruleVersion: INDEPENDENCE_RULE_VERSION,
          status: 'independent',
          allowedMode: true,
          qualifyingVerdict: true,
          declaredNoOutsideHelp: true,
          disallowedAidBeforePass: false,
          executionAuthority: 'server_verified',
          pasteObserved: false,
          reasons: ['qualified_independent'],
          evaluatedAt: '2027-01-01T18:28:00.000Z',
        },
      },
      // 2. Legacy session (NO independenceAssessment.ruleVersion) at 00:05 IST (2027-01-02)
      {
        userId: userA,
        sessionId: 'ses-ist-next-legacy',
        problemId: 'sliding-window-bb02',
        category: 'sliding-window',
        difficulty: 'Medium',
        patternTag: 'sliding-window',
        mode: 'practice',
        startedAt: '2027-01-01T18:35:00.000Z',
        endedAt: '2027-01-01T18:40:00.000Z',
        activeDurationMs: 240000,
        totalDurationMs: 300000,
        runCount: 1,
        submitCount: 1,
        runsFailedCount: 1,
        verdicts: ['wrong-answer'],
        solved: false,
        solvedIndependently: true, // Legacy flag must NOT promote to independent
      },
      // 3. Recall (retention) passed session
      {
        userId: userA,
        sessionId: 'ses-recall-1',
        problemId: 'two-sum-bb02',
        category: 'arrays',
        difficulty: 'Easy',
        patternTag: 'hash-map',
        mode: 'recall',
        startedAt: '2027-01-02T05:00:00.000Z',
        endedAt: '2027-01-02T05:02:00.000Z',
        activeDurationMs: 90000,
        totalDurationMs: 120000,
        runCount: 1,
        submitCount: 1,
        verdicts: ['accepted'],
        solved: true,
        qualifyingVerdict: 'accepted',
        executionAuthority: 'client_sandbox',
        outcomeAuthority: 'client_sandbox',
        declaredNoOutsideHelp: true,
        independenceAssessment: {
          ruleVersion: INDEPENDENCE_RULE_VERSION,
          status: 'independent',
          allowedMode: true,
          qualifyingVerdict: true,
          declaredNoOutsideHelp: true,
          disallowedAidBeforePass: false,
          executionAuthority: 'client_sandbox',
          pasteObserved: false,
          reasons: ['qualified_independent'],
          evaluatedAt: '2027-01-02T05:02:00.000Z',
        },
      },
      // 4. Activity (skipped — no submit, no failed run, not solved)
      {
        userId: userA,
        sessionId: 'ses-activity-1',
        problemId: 'sliding-window-bb02',
        category: 'sliding-window',
        difficulty: 'Medium',
        patternTag: 'sliding-window',
        mode: 'practice',
        startedAt: '2027-01-02T06:00:00.000Z',
        endedAt: '2027-01-02T06:01:00.000Z',
        activeDurationMs: 0,
        totalDurationMs: 60000,
        runCount: 0,
        submitCount: 0,
        solved: false,
      },
      // User B's isolated session
      {
        userId: userB,
        sessionId: 'ses-userb-only',
        problemId: 'two-sum-bb02',
        category: 'arrays',
        difficulty: 'Easy',
        mode: 'practice',
        startedAt: '2027-01-02T04:00:00.000Z',
        endedAt: '2027-01-02T04:05:00.000Z',
        activeDurationMs: 60000,
        totalDurationMs: 300000,
        runCount: 1,
        submitCount: 1,
        verdicts: ['accepted'],
        solved: true,
        qualifyingVerdict: 'accepted',
        executionAuthority: 'server_verified',
        outcomeAuthority: 'server_verified',
        declaredNoOutsideHelp: true,
        independenceAssessment: {
          ruleVersion: INDEPENDENCE_RULE_VERSION,
          status: 'independent',
          allowedMode: true,
          qualifyingVerdict: true,
          declaredNoOutsideHelp: true,
          disallowedAidBeforePass: false,
          executionAuthority: 'server_verified',
          pasteObserved: false,
          reasons: ['qualified_independent'],
          evaluatedAt: '2027-01-02T04:05:00.000Z',
        },
      },
    ])

    // Seed linked submission (must NOT duplicate ses-ist-prev) + standalone legacy failed submission
    await Submission.create([
      {
        userId: userA,
        problemId: 'two-sum-bb02',
        submissionId: 'sub-linked-1',
        sessionId: 'ses-ist-prev',
        verdict: Verdict.Accepted,
        code: 'SECRET_SOURCE_CODE_MARKER',
        query: 'SELECT * FROM secret_table',
        errorMessage: 'yeetcode_session=secret',
        submittedAt: '2027-01-01T18:27:00.000Z',
        outcomeAuthority: 'server_verified',
      },
      {
        userId: userA,
        problemId: 'sliding-window-bb02',
        submissionId: 'sub-standalone-legacy',
        verdict: Verdict.WrongAnswer,
        code: 'SECRET_SOURCE_CODE_MARKER',
        query: 'SELECT * FROM secret_table',
        errorMessage: 'HIDDEN_TEST_SENTINEL owner@secret.example.com',
        submittedAt: '2027-01-02T07:00:00.000Z',
      },
    ])

    await UserProblemProgress.create({
      userId: userA,
      problemId: 'two-sum-bb02',
      solvedAt: '2027-01-01T18:27:00.000Z',
      attempts: 2,
      category: 'arrays',
      difficulty: 'Easy',
      type: 'coding',
      reviewInterval: 1,
      nextReviewDue: '2027-01-01',
      acceptedCode: 'SECRET_SOURCE_CODE_MARKER',
      recallCount: 1,
      recallSkipped: 0,
      lastRecalledAt: '2027-01-02T05:00:00.000Z',
    })

    // Expected for userA:
    // - ses-ist-prev: evidence / passed (2027-01-01 IST)
    // - ses-ist-next-legacy: evidence / failed / help=unknown / authority=unknown (2027-01-02 IST)
    // - ses-recall-1: retention / passed (2027-01-02 IST)
    // - ses-activity-1: activity / skipped (2027-01-02 IST)
    // - sub-standalone-legacy: evidence / failed / help=unknown / authority=unknown (2027-01-02 IST)
    // Note: sub-linked-1 is linked to ses-ist-prev (no duplicate).
    // Note: UserProblemProgress lastRecalledAt matches ses-recall-1 on (two-sum-bb02, 2027-01-02 IST) (no duplicate).
    // Totals: activityCount=1, evidenceCount=3, retentionCount=1 (total events = 5).

    await t.test('reconciles /summary, multi-page /events, and /stats with IST days, legacy honesty, and zero sentinels', async () => {
      const authA = { Authorization: `Bearer ${rawTokenA}` }

      const summaryRes = await fetch(`${base}/api/integrations/branchbook/v1/summary`, {
        headers: authA,
      })
      assert.equal(summaryRes.status, 200)
      const summary = bb02LearningFeedSchema.parse(await summaryRes.json()) as Bb02SummaryFeed
      assert.equal(summary.capability, 'summary')
      assert.equal(summary.ownerId, ownerIdA)
      assert.equal(summary.source, 'yeetcode')
      assert.equal(summary.version, 1)
      assert.ok(summary.asOf.endsWith('Z'))
      assert.ok(summary.validUntil.endsWith('Z'))
      assert.equal(summary.asOf.includes('+00:00'), false)
      assert.deepEqual(summary.totals, {
        activityCount: 1,
        evidenceCount: 3,
        retentionCount: 1,
      })
      assertNoSentinels(summary, '/summary')

      // Multi-page traversal with limit=2
      const allEvents = []
      const seenEventIds = new Set<string>()
      let cursor: string | null = null
      let pageCount = 0
      let firstAsOf = ''
      let firstValidUntil = ''

      while (true) {
        const qs = new URLSearchParams({ limit: '2' })
        if (cursor) qs.set('cursor', cursor)
        const pageRes = await fetch(
          `${base}/api/integrations/branchbook/v1/events?${qs.toString()}`,
          { headers: authA },
        )
        assert.equal(pageRes.status, 200)
        const page = bb02LearningFeedSchema.parse(await pageRes.json()) as Bb02EventsFeed
        assertNoSentinels(page, `/events page ${pageCount + 1}`)
        assert.equal(page.capability, 'events')
        assert.equal(page.ownerId, ownerIdA)
        assert.ok(page.events.length <= 2)

        if (pageCount === 0) {
          firstAsOf = page.asOf
          firstValidUntil = page.validUntil
        } else {
          assert.equal(page.asOf, firstAsOf, 'asOf must remain identical across cursor pages')
          assert.equal(page.validUntil, firstValidUntil, 'validUntil must remain identical across cursor pages')
        }

        for (const ev of page.events) {
          assert.equal(seenEventIds.has(ev.eventId), false, `Duplicate eventId ${ev.eventId}`)
          seenEventIds.add(ev.eventId)
          allEvents.push(ev)
        }

        pageCount += 1
        if (!page.nextCursor) break
        assert.match(page.nextCursor, BB02_ID_REGEX)
        cursor = page.nextCursor
        assert.ok(pageCount < 10, 'Too many pages')
      }

      assert.equal(pageCount, 3)
      assert.equal(allEvents.length, 5)

      // Reconcile event counts with summary totals
      const reconciled = {
        activityCount: allEvents.filter((e) => e.kind === 'activity').length,
        evidenceCount: allEvents.filter((e) => e.kind === 'evidence' && e.outcome !== 'skipped').length,
        retentionCount: allEvents.filter((e) => e.kind === 'retention' && e.outcome !== 'skipped').length,
      }
      assert.deepEqual(reconciled, summary.totals)

      // Verify legacy session emitted unknown help & unknown authority
      const legacyEvents = allEvents.filter((e) => e.outcome === 'failed' && e.taskId === 'sliding-window-bb02')
      assert.equal(legacyEvents.length, 2)
      for (const ev of legacyEvents) {
        assert.equal(ev.help, 'unknown')
        assert.equal(ev.authority, 'unknown')
      }

      // Check /stats rich scrubbed endpoint
      const statsRes = await fetch(`${base}/api/integrations/branchbook/v1/stats`, {
        headers: authA,
      })
      assert.equal(statsRes.status, 200)
      const stats = (await statsRes.json()) as {
        ownerId: string
        timeZone: string
        bb02Totals: typeof summary.totals
        legacyData: { legacySessionCount: number; legacySubmissionCount: number; hasLegacyData: boolean }
        independence: Record<string, number>
        dailyActivityIst: Record<string, { total: number; passedCount: number; failedCount: number; skippedCount: number }>
        reviewQueue: { items: { deepLink: string }[] }
        practiceNext: { problemId: string; deepLink: string } | null
        openWeaknesses: { problemId: string; failedCount: number; deepLink: string }[]
        deepLinks: Record<string, string | null>
      }
      assertNoSentinels(stats, '/stats')
      assert.equal(stats.ownerId, ownerIdA)
      assert.equal(stats.timeZone, 'Asia/Kolkata')
      assert.deepEqual(stats.bb02Totals, summary.totals)
      assert.equal(stats.legacyData.hasLegacyData, true)
      assert.ok(stats.legacyData.legacySessionCount >= 2)
      assert.equal(stats.legacyData.legacySubmissionCount, 1)

      // IST midnight split check:
      // 2027-01-01T18:25:00Z -> 2027-01-01 23:55 IST (1 passed event)
      // 2027-01-01T18:35:00Z -> 2027-01-02 00:05 IST (with recall, activity, standalone sub = 4 events)
      assert.equal(stats.dailyActivityIst['2027-01-01']?.total, 1)
      assert.equal(stats.dailyActivityIst['2027-01-01']?.passedCount, 1)
      assert.equal(stats.dailyActivityIst['2027-01-02']?.total, 4)
      assert.equal(stats.dailyActivityIst['2027-01-02']?.passedCount, 1)
      assert.equal(stats.dailyActivityIst['2027-01-02']?.failedCount, 2)
      assert.equal(stats.dailyActivityIst['2027-01-02']?.skippedCount, 1)

      // Relative deep links only
      assert.ok(stats.openWeaknesses.length >= 1)
      assert.equal(stats.openWeaknesses[0]?.problemId, 'sliding-window-bb02')
      assert.ok(stats.openWeaknesses[0]?.deepLink.startsWith('/problem/'))
      assert.equal(stats.deepLinks.problems, '/problems')
      assert.equal(stats.deepLinks.review, '/review')
      if (stats.practiceNext) {
        assert.ok(stats.practiceNext.deepLink.startsWith('/problem/'))
      }
      for (const item of stats.reviewQueue.items) {
        assert.ok(item.deepLink.startsWith('/problem/'))
      }

      // Tampered cursor rejected with 400
      const tamperedRes = await fetch(
        `${base}/api/integrations/branchbook/v1/events?cursor=c1.1700000000.1700003600.2.deadbeefcafe`,
        { headers: authA },
      )
      assert.equal(tamperedRes.status, 400)

      // Expired cursor rejected with 400
      const expiredCursor = encodeBranchbookCursor({
        ownerId: ownerIdA,
        asOfMs: Date.now() - 7200_000,
        validUntilMs: Date.now() - 3600_000,
        offset: 2,
      })
      const expiredCursorRes = await fetch(
        `${base}/api/integrations/branchbook/v1/events?cursor=${expiredCursor}`,
        { headers: authA },
      )
      assert.equal(expiredCursorRes.status, 400)
    })

    await t.test('isolates userA and userB and rejects cross-owner cursors with 400', async () => {
      const authA = { Authorization: `Bearer ${rawTokenA}` }
      const authB = { Authorization: `Bearer ${userBRaw}` }

      const summaryBRes = await fetch(`${base}/api/integrations/branchbook/v1/summary`, {
        headers: authB,
      })
      assert.equal(summaryBRes.status, 200)
      const summaryB = bb02LearningFeedSchema.parse(await summaryBRes.json()) as Bb02SummaryFeed
      assert.equal(summaryB.ownerId, ownerIdB)
      assert.deepEqual(summaryB.totals, {
        activityCount: 0,
        evidenceCount: 1,
        retentionCount: 0,
      })

      // Obtain valid cursor for userA
      const pageARes = await fetch(`${base}/api/integrations/branchbook/v1/events?limit=1`, {
        headers: authA,
      })
      const pageA = bb02LearningFeedSchema.parse(await pageARes.json()) as Bb02EventsFeed
      assert.ok(pageA.nextCursor)

      // Present userA's cursor as userB -> 400
      const crossOwnerRes = await fetch(
        `${base}/api/integrations/branchbook/v1/events?cursor=${pageA.nextCursor}`,
        { headers: authB },
      )
      assert.equal(crossOwnerRes.status, 400)

      // Verify userA cannot revoke userB's token
      const crossRevokeRes = await fetch(
        `${base}/api/integrations/branchbook/tokens/tok-userb0000000001`,
        { method: 'DELETE', headers: { Cookie: ownerCookie } },
      )
      assert.equal(crossRevokeRes.status, 404)

      // Clean sanity check: revoke tokenIdA -> 401 afterwards
      const revokeARes = await fetch(`${base}/api/integrations/branchbook/tokens/${tokenIdA}`, {
        method: 'DELETE',
        headers: { Cookie: ownerCookie },
      })
      assert.equal(revokeARes.status, 200)
      const afterRevokeRes = await fetch(`${base}/api/integrations/branchbook/v1/summary`, {
        headers: authA,
      })
      assert.equal(afterRevokeRes.status, 401)
    })
  })
})
