import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import mongoose from 'mongoose'
import { Owner, setOwner } from '../models/Owner'
import { Problem } from '../models/Problem'
import { Progress } from '../models/Progress'
import { UserProblemProgress } from '../models/UserProblemProgress'
import { Submission } from '../models/Submission'

const mongoUri = process.env.JSM_TEST_MONGO_URI

type ProblemList = { data: { id: string }[] }
type ProgressResponse = {
  data: {
    dailyStreak: number
    solvedProblems: Record<string, {
      attempts: number
      memoryUsageMb: number
      recallSkipped: number
      runTimings: { accepted: boolean }[]
    }>
  }
}

test('owner access and MongoDB-backed practice flows', { skip: !mongoUri }, async (t) => {
  process.env.NODE_ENV = 'production'
  process.env.MONGODB_URI = mongoUri
  process.env.TRUST_PROXY_HOPS = '1'
  delete process.env.ADMIN_TOKEN
  const { app } = await import('../app')
  const { env } = await import('../config/env')
  const database = 'jsm_test_' + randomUUID().replace(/-/g, '')
  await mongoose.connect(mongoUri!, { dbName: database })
  t.after(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })

  await Promise.all([Problem.init(), Progress.init(), UserProblemProgress.init(), Submission.init()])
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
  const request = (path: string, options?: RequestInit) => fetch(base + '/api' + path, options)
  let cookie = ''
  const owner = (path: string, options?: RequestInit) => request(path, {
    ...options,
    headers: { Cookie: cookie, 'Content-Type': 'application/json', ...options?.headers },
  })
  const submit = (id: string, body: object) => owner('/submissions/' + id, {
    method: 'POST',
    body: JSON.stringify(body),
  })

  await t.test('denies missing credentials and accepts a signed owner session', async () => {
    assert.equal((await request('/health')).status, 200)
    assert.equal((await request('/admin/problems')).status, 503)
    assert.equal((await request('/progress')).status, 401)
    assert.equal((await request('/progress/practice-next')).status, 401)
    assert.equal((await request('/progress', { method: 'DELETE' })).status, 401)
    assert.equal((await request('/notes')).status, 401)
    assert.equal((await request('/tracker')).status, 401)
    assert.equal((await request('/problems')).status, 401)
    env.ADMIN_TOKEN = randomUUID()
    const email = 'test@example.org'
    const password = randomUUID()
    await setOwner(email, password)
    assert.equal((await request('/admin/problems')).status, 401)
    assert.equal((await request('/admin/problems', {
      headers: { Authorization: 'Bearer ' + env.ADMIN_TOKEN },
    })).status, 200)
    const login = (body: object) => request('/owner-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    assert.equal((await login({ token: password })).status, 400)
    assert.equal((await login({ email: 'other@example.org', password })).status, 401)
    assert.equal((await login({ email, password })).status, 200)
    for (const expected of [401, 401, 429]) {
      assert.equal((await login({ email, password: 'wrong' })).status, expected)
    }
    const blocked = await login({ email, password })
    assert.equal(blocked.status, 429)
    assert.ok(Number(blocked.headers.get('retry-after')) >= 895)
    await Owner.updateOne({ _id: 'owner' }, { lockedUntil: Date.now() - 1 })
    const response = await login({ email, password })
    assert.equal(response.status, 200)
    const setCookie = response.headers.get('set-cookie') ?? ''
    assert.match(setCookie, /HttpOnly/)
    assert.match(setCookie, /SameSite=Strict/)
    assert.match(setCookie, /Secure/)
    cookie = setCookie.split(';')[0] ?? ''
    assert.equal((await owner('/progress')).status, 200)
    assert.equal((await request('/progress', { headers: { Cookie: cookie + 'tampered' } })).status, 401)
    assert.equal((await owner('/problems?status=invalid')).status, 400)
  })

  await t.test('keeps separate rate-limit buckets behind one trusted proxy', async () => {
    const check = (ip: string) => request('/health', { headers: { 'X-Forwarded-For': ip } })
    const first = await check('192.0.2.10')
    const second = await check('192.0.2.10')
    const other = await check('192.0.2.11')
    assert.equal(Number(first.headers.get('ratelimit-remaining')) - 1,
      Number(second.headers.get('ratelimit-remaining')))
    assert.equal(other.headers.get('ratelimit-remaining'), first.headers.get('ratelimit-remaining'))
  })

  const ids = ['test-a', 'test-b', 'test-c']
  await Problem.insertMany(ids.map(id => ({
    id, title: id, category: 'basic-loops', difficulty: 'Easy', patternTag: 'loop',
    patternExplanation: 'Test fixture', estimatedMinutes: 1, status: 'published',
  })))
  const daily = await (await owner('/daily')).json() as { data: { problem: { id: string } } }
  const dailyId: string = daily.data.problem.id
  const code = 'function fixture() { return 1 }'

  await t.test('starts with an unseen exercise before the first submission', async () => {
    const response = await owner('/progress/practice-next')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), {
      success: true,
      data: {
        problem: { id: 'test-a', title: 'test-a', category: 'basic-loops', difficulty: 'Easy', estimatedMinutes: 1 },
        reason: { kind: 'fallback', targetDifficulty: 'Beginner', basis: 'starter' },
      },
    })
  })

  await t.test('serializes concurrent progress updates and excludes attempts from reviews', async () => {
    const responses = await Promise.all([ids[0], ids[1], ids[0]].map(id => owner('/progress/attempt/' + id, {
      method: 'POST',
      body: JSON.stringify({ executionTimeMs: 8 }),
    })))
    assert.deepEqual(responses.map(response => response.status), [200, 200, 200])
    const { data: progress } = await (await owner('/progress')).json() as ProgressResponse
    assert.equal(progress.solvedProblems[ids[0]!]?.attempts, 2)
    assert.equal(progress.solvedProblems[ids[1]!]?.attempts, 1)
    const queue = await (await owner('/progress/review-queue')).json() as { data: { due: unknown[] } }
    assert.deepEqual(queue.data.due, [])
    assert.equal((await owner('/daily/complete', { method: 'POST' })).status, 409)
    const firstPage = await (await owner('/problems?status=unsolved&limit=1')).json() as ProblemList
    const secondPage = await (await owner('/problems?status=unsolved&limit=1&page=2')).json() as ProblemList
    assert.equal(firstPage.data[0]?.id, ids[0])
    assert.equal(secondPage.data[0]?.id, ids[1])
  })

  await t.test('rolls back partial writes and records a retried submit once', async () => {
    const body = { submissionId: randomUUID(), verdict: 'accepted', code, executionTimeMs: 12, memoryUsageMb: 51 }
    const failingSave = t.mock.method(Progress.prototype, 'save', async function () {
      throw new Error('Simulated failed progress write')
    })
    try {
      assert.equal((await submit(dailyId, body)).status, 500)
      assert.equal(await Submission.countDocuments({ submissionId: body.submissionId }), 0)
    } finally {
      failingSave.mock.restore()
    }

    const results = await Promise.all([submit(dailyId, body), submit(dailyId, body)])
    assert.deepEqual(results.map(result => result.status), [201, 201])
    assert.equal(await Submission.countDocuments({ submissionId: body.submissionId }), 1)
    assert.equal((await submit(dailyId, { ...body, code: code + ' ' })).status, 409)

    assert.equal((await owner('/daily/complete', { method: 'POST' })).status, 200)
    const recall = await owner('/progress/recall-skip/' + dailyId, { method: 'POST' })
    assert.equal(recall.status, 200)
    const { data: state } = await recall.json() as ProgressResponse
    assert.equal(state.solvedProblems[dailyId]?.memoryUsageMb, 51)
    assert.equal(state.solvedProblems[dailyId]?.recallSkipped, 1)
    assert.equal(state.solvedProblems[dailyId]?.runTimings.filter(timing => timing.accepted).length, 1)
    assert.equal('acceptedCode' in (state.solvedProblems[dailyId] ?? {}), false)
    assert.equal(state.dailyStreak, 1)
    const solved = await (await owner('/problems?status=solved')).json() as ProblemList
    assert.deepEqual(solved.data.map(problem => problem.id), [dailyId])
  })

  await t.test('restores a complete progress backup after reset', async () => {
    await Progress.updateOne({}, {
      $set: {
        articleNotes: { 'test-article': 'A sample note' },
        articleQuizScores: { 'test-article': { score: 1, total: 2, completedAt: new Date().toISOString() } },
        lastArticleReadAt: new Date().toISOString(),
      },
    })
    const backup = await (await owner('/progress/export')).json() as { version: number }
    assert.equal(backup.version, 1)
    assert.equal((await owner('/progress', { method: 'DELETE' })).status, 204)
    const imported = await owner('/progress/import', { method: 'POST', body: JSON.stringify(backup) })
    assert.equal(imported.status, 200)
    assert.deepEqual(await (await owner('/progress/export')).json(), backup)
  })

  await t.test('chooses unseen practice from distinct recent misses and adapts the difficulty', async () => {
    const fixtures = [
      { id: 'window-miss-a', difficulty: 'Medium' },
      { id: 'window-miss-b', difficulty: 'Medium' },
      { id: 'window-opened', difficulty: 'Easy' },
      { id: 'window-run-only', difficulty: 'Easy' },
      { id: 'window-old-attempt', difficulty: 'Easy' },
      { id: 'window-draft', difficulty: 'Easy', status: 'draft' },
      { id: 'window-mcq', difficulty: 'Easy', type: 'mcq' },
      { id: 'window-new-easy', difficulty: 'Easy', estimatedMinutes: 5 },
      { id: 'window-new-medium', difficulty: 'Medium' },
    ]
    await Problem.insertMany(fixtures.map(fixture => ({
      title: fixture.id, category: 'sliding-window', patternTag: 'window',
      patternExplanation: 'Test fixture', estimatedMinutes: 1, ...fixture,
    })))
    const fail = (id: string) => submit(id, { submissionId: randomUUID(), verdict: 'wrong-answer', code })
    for (const id of ['window-miss-a', 'window-miss-a', 'window-miss-b']) {
      assert.equal((await fail(id)).status, 201)
    }
    assert.equal((await owner('/visits/window-opened', { method: 'POST' })).status, 201)
    assert.equal((await owner('/progress/attempt/window-run-only', { method: 'POST', body: '{}' })).status, 200)
    await Submission.create({
      problemId: 'window-old-attempt', submissionId: randomUUID(), verdict: 'wrong-answer', code,
      submittedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
    })

    const recommendation = async () => {
      const response = await owner('/progress/practice-next')
      assert.equal(response.status, 200)
      return (await response.json() as { data: { problem: { id: string }; reason: unknown } | null }).data
    }
    const easier = await recommendation()
    assert.equal(easier?.problem.id, 'window-new-easy')
    assert.deepEqual(easier?.reason, {
      kind: 'weak-topic', lookbackDays: 30, struggledCount: 2, unresolvedCount: 2, attemptedDifficulty: 'Medium',
    })

    assert.equal((await submit('window-miss-b', { submissionId: randomUUID(), verdict: 'accepted', code })).status, 201)
    const sameLevel = await recommendation()
    assert.equal(sameLevel?.problem.id, 'window-new-medium')
    assert.deepEqual(sameLevel?.reason, {
      kind: 'weak-topic', lookbackDays: 30, struggledCount: 2, unresolvedCount: 1, attemptedDifficulty: 'Medium',
    })

    await Promise.all([...ids, 'window-new-easy', 'window-new-medium'].map(id =>
      owner('/visits/' + id, { method: 'POST' }),
    ))
    assert.equal(await recommendation(), null)
  })

  await t.test('lists only published study plan exercises in curriculum order', async () => {
    const path = '/problems/study-plans'
    assert.equal((await request(path)).status, 401)
    await Problem.insertMany([
      { id: 'basic-loops-2' },
      { id: 'basic-loops-1' },
      { id: 'array-building-1', status: 'draft' },
      { id: 'array-methods-map-transform', type: 'mcq' },
    ].map(fixture => ({
      title: fixture.id, category: 'basic-loops', difficulty: 'Beginner', patternTag: 'loop',
      patternExplanation: 'Test fixture', estimatedMinutes: 5, solution: 'private', ...fixture,
    })))

    const response = await owner(path)
    assert.equal(response.status, 200)
    const { data: plans } = await response.json() as {
      data: { id: string; stages: { id: string; problems: unknown[] }[] }[]
    }
    assert.deepEqual(
      plans.map(({ id }) => id),
      [
        'edabit-ladder',
        'pattern-variations',
        'faang-grind',
        'frontend-polyfills',
        'javascript-foundations',
        'interview-patterns',
      ],
    )
    const foundations = plans.find(({ id }) => id === 'javascript-foundations')
    const stages = foundations?.stages ?? []
    assert.deepEqual(stages.map(({ id }) => id), ['loops'])
    assert.deepEqual(stages[0]?.problems, ['basic-loops-1', 'basic-loops-2'].map(id => ({
      id, title: id, category: 'basic-loops', difficulty: 'Beginner', estimatedMinutes: 5,
    })))
  })
})
