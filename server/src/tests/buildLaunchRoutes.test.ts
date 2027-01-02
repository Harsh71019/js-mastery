import assert from 'node:assert/strict'
import { createHmac, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import fs from 'node:fs'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { after, before, describe, mock, test } from 'node:test'
import mongoose from 'mongoose'
import { app } from '../app'
import { USER_ID, Verdict } from '../constants'
import { BuildExercise } from '../models/BuildExercise'
import { CodingSession } from '../models/CodingSession'
import { Owner, invalidateOwnerSessionKeyCache } from '../models/Owner'
import { Problem } from '../models/Problem'
import { Submission } from '../models/Submission'
import { UserProblemProgress } from '../models/UserProblemProgress'
import * as buildExerciseService from '../services/buildExerciseService'
import { BUILD_EXERCISE_RUNTIMES } from '../types/schemas/buildExerciseSchemas'
import {
  durationBucketForMinutes,
  getBuildRuntimeDescriptors,
  parseBuildLaunchFilters,
  serializeBuildLaunchFilters,
  validateBranchbookReturnRoute,
} from '../utils/buildLaunch'

const FIXTURES_DIR = path.resolve(__dirname, '../../data/build-exercises')

const readFixture = (relativePath: string): Record<string, unknown> =>
  JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, relativePath), 'utf8')) as Record<string, unknown>

const makeOwnerCookie = (sessionKey: string): string => {
  const expiry = String(Date.now() + 60 * 60 * 1000)
  const sig = createHmac('sha256', sessionKey).update(`yeetcode:${expiry}`).digest('hex')
  return `yeetcode_session=${expiry}.${sig}`
}

describe('YC07 buildLaunch utilities', () => {
  test('defines all 8 runtime descriptors and reports unavailable runtimes clearly', () => {
    const defaults = getBuildRuntimeDescriptors(undefined)
    assert.equal(defaults.length, 8)
    assert.deepEqual(
      defaults.map((r) => r.runtime),
      [...BUILD_EXERCISE_RUNTIMES],
    )

    const byRuntime = new Map(defaults.map((r) => [r.runtime, r]))
    assert.equal(byRuntime.get('javascript')?.available, true)
    assert.equal(byRuntime.get('typescript')?.available, true)
    assert.equal(byRuntime.get('react')?.available, true)
    assert.equal(byRuntime.get('postgresql')?.available, true)

    assert.equal(byRuntime.get('nextjs')?.available, false)
    assert.equal(byRuntime.get('nextjs')?.availabilityStatus, 'unavailable')
    assert.ok(byRuntime.get('nextjs')?.unavailableReason)

    assert.equal(byRuntime.get('nodejs')?.available, false)
    assert.equal(byRuntime.get('nestjs')?.available, false)
    assert.equal(byRuntime.get('fullstack')?.available, false)

    // Env override cleanly toggles runtime availability
    const custom = getBuildRuntimeDescriptors('nodejs,nestjs')
    const customMap = new Map(custom.map((r) => [r.runtime, r]))
    assert.equal(customMap.get('nodejs')?.available, true)
    assert.equal(customMap.get('nestjs')?.available, true)
    assert.equal(customMap.get('react')?.available, false)
    assert.ok(customMap.get('react')?.unavailableReason)
  })

  test('parses and serializes URL filters and duration buckets', () => {
    const parsed = parseBuildLaunchFilters({
      runtime: 'React',
      difficulty: 'Medium',
      skill: 'hooks',
      duration: 'standard',
      readiness: 'ready',
      search: 'filter list',
    })
    assert.deepEqual(parsed, {
      runtime: 'react',
      difficulty: 'medium',
      skill: 'hooks',
      duration: 'standard',
      readiness: 'ready',
      search: 'filter list',
    })

    const serialized = serializeBuildLaunchFilters(parsed)
    assert.equal(
      serialized,
      'runtime=react&difficulty=medium&skill=hooks&duration=standard&readiness=ready&q=filter+list',
    )

    // Invalid enum values are ignored safely
    const sanitized = parseBuildLaunchFilters({
      runtime: 'cobol',
      difficulty: 'extreme',
      duration: 'forever',
      readiness: 'unknown',
    })
    assert.deepEqual(sanitized, {})

    assert.equal(durationBucketForMinutes(10), 'quick')
    assert.equal(durationBucketForMinutes(15), 'quick')
    assert.equal(durationBucketForMinutes(25), 'standard')
    assert.equal(durationBucketForMinutes(35), 'standard')
    assert.equal(durationBucketForMinutes(45), 'deep')
  })

  test('validateBranchbookReturnRoute enforces strict allowlist against open redirects', () => {
    // Valid relative routes
    assert.deepEqual(validateBranchbookReturnRoute('/review'), {
      valid: true,
      href: '/review',
      kind: 'relative',
    })
    assert.deepEqual(validateBranchbookReturnRoute('/problem/two-sum?mode=independent'), {
      valid: true,
      href: '/problem/two-sum?mode=independent',
      kind: 'relative',
    })
    assert.deepEqual(validateBranchbookReturnRoute('/build/react?difficulty=medium'), {
      valid: true,
      href: '/build/react?difficulty=medium',
      kind: 'relative',
    })

    // Valid allowlisted Branchbook origins
    const prod = validateBranchbookReturnRoute('https://branchbook.app/roadmap?node=react')
    assert.equal(prod.valid, true)
    if (prod.valid) {
      assert.equal(prod.kind, 'origin')
      assert.equal(prod.origin, 'https://branchbook.app')
    }

    const local = validateBranchbookReturnRoute('http://localhost:3000/skills/sql')
    assert.equal(local.valid, true)

    const customOrigin = validateBranchbookReturnRoute(
      'https://staging.branchbook.internal/home',
      'https://staging.branchbook.internal',
    )
    assert.equal(customOrigin.valid, true)

    // Reject open-redirect and injection vectors
    const maliciousInputs: Array<string | null | undefined> = [
      '',
      null,
      undefined,
      'https://evil.com',
      'https://evil.com/branchbook.app',
      'https://branchbook.app.evil.com/steal',
      'http://branchbook.app.attacker.local',
      '//evil.com/phish',
      '///evil.com',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      '/javascript:alert(1)',
      'https://user:pass@branchbook.app/path',
      '/\\evil.com',
      'https://branchbook.app/ok\r\nSet-Cookie: bad=1',
      ' /review',
      '/review ',
    ]
    for (const candidate of maliciousInputs) {
      const result = validateBranchbookReturnRoute(candidate)
      assert.equal(
        result.valid,
        false,
        `expected returnTo "${String(candidate)}" to be rejected`,
      )
    }
  })
})

describe('YC07 build & review launch routes integration (disposable test db)', () => {
  const mongoUri = process.env.JSM_TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/yeetcode_test'
  const testPrefix = `yc07-test-${Date.now()}`
  const reactExId = `${testPrefix}-react`
  const sqlExId = `${testPrefix}-sql`
  const legacyProblemId = `${testPrefix}-prob`
  const mistakeProblemId = `${testPrefix}-mistake`
  const assistedProblemId = `${testPrefix}-assisted`
  const sessionKey = randomBytes(32).toString('hex')
  const ownerCookie = makeOwnerCookie(sessionKey)

  let server: ReturnType<typeof app.listen>
  let baseUrl = ''
  let restoreOwnerFindById: (() => void) | null = null
  const prevEnabledRuntimes = process.env.BUILD_ENABLED_RUNTIMES

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 })

    // Mock Owner.findById locally so parallel test files sharing yeetcode_test never race on _id='owner'
    const findByIdMock = mock.method(
      Owner,
      'findById',
      (() => ({
        select: () => ({
          lean: async () => ({ sessionKey }),
        }),
        lean: async () => ({ sessionKey }),
      })) as unknown as typeof Owner.findById,
    )
    restoreOwnerFindById = () => findByIdMock.mock.restore()
    invalidateOwnerSessionKeyCache()

    delete process.env.BUILD_ENABLED_RUNTIMES

    // Seed disposable build exercises
    await buildExerciseService.createOrReplaceExercise({
      ...readFixture('react-task-filter.fixture.json'),
      id: reactExId,
      targetTimeMinutes: 25,
    })
    await buildExerciseService.createOrReplaceExercise({
      ...readFixture('sql-order-totals.fixture.json'),
      id: sqlExId,
      targetTimeMinutes: 12,
    })

    // Seed disposable legacy problems for review-hub + legacy /api/problems/:id test
    await Problem.insertMany([
      {
        id: legacyProblemId,
        title: 'YC07 Legacy Loop Sum',
        category: 'basic-loops',
        difficulty: 'Easy',
        patternTag: 'accumulator',
        patternExplanation: 'Sum elements in an array.',
        estimatedMinutes: 10,
        description: 'Return sum.',
        functionName: 'yc07Sum',
        whatShouldHappen: ['Returns sum'],
        starterCode: 'function yc07Sum(a) {}',
        solution: 'function yc07Sum(a) { return a.reduce((s, x) => s + x, 0) }',
        skeletonHint: 'Use a loop',
        traceTable: { inputLabel: 'a', columns: ['i'], rows: [[0]] },
        tests: [
          { input: [[1, 2]], expected: 3 },
          { input: [[]], expected: 0 },
          { input: [[5]], expected: 5 },
          { input: [[-1, 1]], expected: 0 },
        ],
        status: 'published',
      },
      {
        id: mistakeProblemId,
        title: 'YC07 Mistake Retry Problem',
        category: 'two-pointers',
        difficulty: 'Medium',
        patternTag: 'two-pointers',
        patternExplanation: 'Use two pointers.',
        estimatedMinutes: 20,
        description: 'Two pointers.',
        functionName: 'yc07Pair',
        whatShouldHappen: ['Finds pair'],
        starterCode: 'function yc07Pair(a) {}',
        solution: 'function yc07Pair(a) { return a }',
        skeletonHint: 'Left and right pointers',
        traceTable: { inputLabel: 'a', columns: ['i'], rows: [[0]] },
        tests: [
          { input: [[1]], expected: [1] },
          { input: [[]], expected: [] },
          { input: [[2]], expected: [2] },
          { input: [[3]], expected: [3] },
        ],
        status: 'published',
      },
    ])

    const pastDate = '2025-01-01'
    await UserProblemProgress.create({
      userId: USER_ID,
      problemId: legacyProblemId,
      title: 'YC07 Legacy Loop Sum',
      category: 'basic-loops',
      difficulty: 'Easy',
      type: 'coding',
      solvedAt: '2024-12-20T00:00:00.000Z',
      nextReviewDue: pastDate,
      reviewInterval: 2,
      attempts: 2,
      runCount: 2,
      recallCount: 0,
      recallSkipped: 0,
    })

    await Submission.create({
      userId: USER_ID,
      problemId: mistakeProblemId,
      submissionId: `${testPrefix}-sub-1`,
      verdict: Verdict.WrongAnswer,
      code: 'function yc07Pair() { return [] }',
      submittedAt: new Date().toISOString(),
    })

    await CodingSession.create({
      userId: USER_ID,
      sessionId: `${testPrefix}-sess-1`,
      problemId: assistedProblemId,
      problemTitle: 'YC07 Assisted Problem',
      category: 'arrays',
      difficulty: 'Medium',
      patternTag: 'sliding-window',
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
      solved: true,
      solvedIndependently: false,
      viewedSolutionBeforeSolve: true,
      independenceAssessment: {
        ruleVersion: 'v1',
        status: 'assisted',
        allowedMode: true,
        qualifyingVerdict: true,
        declaredNoOutsideHelp: null,
        disallowedAidBeforePass: true,
        executionAuthority: 'server_verified',
        pasteObserved: false,
        reasons: ['viewed_solution'],
        evaluatedAt: new Date().toISOString(),
      },
    })

    server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  after(async () => {
    if (prevEnabledRuntimes === undefined) {
      delete process.env.BUILD_ENABLED_RUNTIMES
    } else {
      process.env.BUILD_ENABLED_RUNTIMES = prevEnabledRuntimes
    }

    await BuildExercise.deleteMany({ id: new RegExp(`^${testPrefix}`) })
    await Problem.deleteMany({ id: new RegExp(`^${testPrefix}`) })
    await UserProblemProgress.deleteMany({ problemId: new RegExp(`^${testPrefix}`) })
    await Submission.deleteMany({ submissionId: new RegExp(`^${testPrefix}`) })
    await CodingSession.deleteMany({ sessionId: new RegExp(`^${testPrefix}`) })

    restoreOwnerFindById?.()
    invalidateOwnerSessionKeyCache()

    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    await mongoose.disconnect()
  })

  test('gates /api/exercises/runtimes and /api/exercises/review-hub behind owner auth', async () => {
    const runtimesUnauth = await fetch(`${baseUrl}/api/exercises/runtimes`)
    assert.equal(runtimesUnauth.status, 401)

    const hubUnauth = await fetch(`${baseUrl}/api/exercises/review-hub`)
    assert.equal(hubUnauth.status, 401)
  })

  test('GET /api/exercises/runtimes returns all 8 tracks with live published counts', async () => {
    const res = await fetch(`${baseUrl}/api/exercises/runtimes`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(res.status, 200)
    const json = (await res.json()) as {
      success: boolean
      data: Array<{
        runtime: string
        available: boolean
        availabilityStatus: string
        unavailableReason: string | null
        publishedCount: number
      }>
    }
    assert.equal(json.success, true)
    assert.equal(json.data.length, 8)

    const map = new Map(json.data.map((r) => [r.runtime, r]))
    assert.ok((map.get('react')?.publishedCount ?? 0) >= 1)
    assert.ok((map.get('postgresql')?.publishedCount ?? 0) >= 1)
    assert.equal(map.get('react')?.available, true)
    assert.equal(map.get('nextjs')?.available, false)
    assert.equal(map.get('nextjs')?.availabilityStatus, 'unavailable')
    assert.ok(map.get('nextjs')?.unavailableReason)
  })

  test('GET /api/exercises supports duration and readiness filters cleanly', async () => {
    const quickRes = await fetch(`${baseUrl}/api/exercises?duration=quick`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(quickRes.status, 200)
    const quickJson = (await quickRes.json()) as {
      success: boolean
      data: Array<{ id: string; targetTimeMinutes: number }>
    }
    assert.ok(quickJson.data.some((e) => e.id === sqlExId))
    assert.ok(quickJson.data.every((e) => e.id !== reactExId))

    const standardRes = await fetch(`${baseUrl}/api/exercises?duration=standard&readiness=ready`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(standardRes.status, 200)
    const standardJson = (await standardRes.json()) as {
      success: boolean
      data: Array<{ id: string }>
    }
    assert.ok(standardJson.data.some((e) => e.id === reactExId))

    const unavailableRes = await fetch(`${baseUrl}/api/exercises?runtime=react&readiness=unavailable`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(unavailableRes.status, 200)
    const unavailableJson = (await unavailableRes.json()) as {
      success: boolean
      data: Array<{ id: string }>
    }
    assert.equal(unavailableJson.data.length, 0)
  })

  test('GET /api/exercises/review-hub returns dueToday, myMistakes, and independentAssessments', async () => {
    const res = await fetch(`${baseUrl}/api/exercises/review-hub`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(res.status, 200)
    const json = (await res.json()) as {
      success: boolean
      data: {
        dueToday: Array<{ id: string; launchUrl: string }>
        myMistakes: Array<{ id: string; latestVerdict: string; launchUrl: string }>
        independentAssessments: Array<{ id: string; targetType: string; launchUrl: string }>
      }
    }
    assert.equal(json.success, true)

    assert.ok(json.data.dueToday.some((i) => i.id === legacyProblemId))
    const mistake = json.data.myMistakes.find((i) => i.id === mistakeProblemId)
    assert.ok(mistake)
    assert.equal(mistake.latestVerdict, Verdict.WrongAnswer)
    assert.equal(mistake.launchUrl, `/problem/${mistakeProblemId}`)

    const assisted = json.data.independentAssessments.find((i) => i.id === assistedProblemId)
    assert.ok(assisted)
    assert.equal(assisted.launchUrl, `/problem/${assistedProblemId}?mode=independent`)

    const buildCandidate = json.data.independentAssessments.find((i) => i.id === reactExId)
    assert.ok(buildCandidate)
    assert.equal(buildCandidate.targetType, 'build_exercise')
    assert.equal(buildCandidate.launchUrl, `/build/exercise/${reactExId}?mode=independent`)
  })

  test('legacy bookmarked problem endpoint /api/problems/:id remains compatible', async () => {
    const res = await fetch(`${baseUrl}/api/problems/${legacyProblemId}`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(res.status, 200)
    const json = (await res.json()) as {
      success: boolean
      data: { id: string; title: string }
    }
    assert.equal(json.success, true)
    assert.equal(json.data.id, legacyProblemId)
    assert.equal(json.data.title, 'YC07 Legacy Loop Sum')
  })
})
