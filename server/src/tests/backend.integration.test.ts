import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import mongoose from 'mongoose'
import { Problem } from '../models/Problem'
import { Progress } from '../models/Progress'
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
  delete process.env.OWNER_TOKEN
  delete process.env.ADMIN_TOKEN
  const { app } = await import('../app')
  const { env } = await import('../config/env')
  const database = 'jsm_test_' + randomUUID().replace(/-/g, '')
  await mongoose.connect(mongoUri!, { dbName: database })
  t.after(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })

  await Promise.all([Problem.init(), Progress.init(), Submission.init()])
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
    assert.equal((await request('/progress', { method: 'DELETE' })).status, 401)
    assert.equal((await request('/notes')).status, 401)
    assert.equal((await request('/tracker')).status, 401)
    assert.equal((await request('/problems')).status, 401)
    env.ADMIN_TOKEN = randomUUID()
    env.OWNER_TOKEN = randomUUID()
    assert.equal((await request('/admin/problems')).status, 401)
    assert.equal((await request('/admin/problems', {
      headers: { Authorization: 'Bearer ' + env.ADMIN_TOKEN },
    })).status, 200)
    const response = await request('/owner-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: env.OWNER_TOKEN }),
    })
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
})
