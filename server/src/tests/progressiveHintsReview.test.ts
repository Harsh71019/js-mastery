import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import mongoose from 'mongoose'
import { app } from '../app'
import { Problem } from '../models/Problem'
import { Owner, hashPassword } from '../models/Owner'
import { mergeCodingSessionMonotonic } from '../utils/attemptHistory'
import {
  buildPostAttemptReview,
  computeFreshRetrySchedule,
  evaluateHintReveal,
  getProgressiveHintMetadata,
  resolveProgressiveHints,
  type ProgressiveHintProblemInput,
} from '../utils/progressiveHints'

const MONGO_URI =
  process.env.JSM_TEST_MONGO_URI ||
  process.env.MONGODB_URI ||
  'mongodb://127.0.0.1:27017/yeetcode_test'

const AUTHORED_PROBLEM: ProgressiveHintProblemInput = {
  id: 'yc05-authored-hint-test',
  title: 'Two Sum Authored',
  patternTag: 'Hash Map',
  patternExplanation: 'Store seen values mapped to indices.',
  functionName: 'twoSum',
  solution: 'function twoSum(nums, target) { const seen = new Map(); for (let i = 0; i < nums.length; i++) { const d = target - nums[i]; if (seen.has(d)) return [seen.get(d), i]; seen.set(nums[i], i); } return []; }',
  optimalTimeComplexity: 'O(n)',
  optimalSpaceComplexity: 'O(n)',
  progressiveHints: [
    { level: 1, kind: 'guiding_question', title: 'Ask First', content: 'What complement do you need for the current element?' },
    { level: 2, kind: 'concept', title: 'Invariant', content: 'Maintain a lookup of values visited so far.' },
    { level: 3, kind: 'api_pointer', title: 'Map API', content: 'Use Map.prototype.has and Map.prototype.get.' },
    { level: 4, kind: 'pseudocode', title: 'Steps', content: 'for i: if seen.has(target - x) return; else seen.set(x, i)' },
    { level: 5, kind: 'worked_solution', title: 'Full Walkthrough', content: 'Worked O(n) Map solution.' },
  ],
}

const SYNTH_PROBLEM: ProgressiveHintProblemInput = {
  id: 'yc05-synth-hint-test',
  title: 'Sum Array',
  patternTag: 'Accumulator',
  patternExplanation: 'Keep a running total across the array.',
  whatShouldHappen: ['Initialize total to 0', 'Add each element to total', 'Return total'],
  functionName: 'sumArray',
  solution: 'function sumArray(nums) { return nums.reduce((acc, n) => acc + n, 0); }',
  optimalTimeComplexity: 'O(n)',
  optimalSpaceComplexity: 'O(1)',
}

const startServer = (listener: http.RequestListener): Promise<{ server: http.Server; baseUrl: string }> =>
  new Promise((resolve, reject) => {
    const server = http.createServer(listener)
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` })
    })
  })

const closeServer = (server: http.Server): Promise<void> =>
  new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()))
  })

describe('YC05 progressive hints & post-attempt review (unit)', () => {
  it('resolves all 5 authorable hint steps and synthesizes missing ones deterministically', () => {
    const authored = resolveProgressiveHints(AUTHORED_PROBLEM)
    assert.equal(authored.length, 5)
    assert.deepEqual(
      authored.map((s) => s.kind),
      ['guiding_question', 'concept', 'api_pointer', 'pseudocode', 'worked_solution'],
    )
    assert.ok(authored.every((s) => s.authored))
    assert.equal(authored[4]!.helpLevel, 'solution')
    assert.equal(authored[4]!.gatedOnAttempt, true)
    assert.ok(authored.slice(0, 4).every((s) => s.helpLevel === 'hint'))

    const synth = resolveProgressiveHints(SYNTH_PROBLEM)
    assert.equal(synth.length, 5)
    assert.ok(synth.every((s) => !s.authored && s.content.length > 10))
    assert.match(synth[2]!.content, /reduce/i)
    assert.match(synth[4]!.content, /sumArray/)

    const metadata = getProgressiveHintMetadata(AUTHORED_PROBLEM)
    assert.equal(metadata.length, 5)
    assert.equal('content' in metadata[4]!, false)
  })

  it('records first revealed level & timestamp monotonically and never overwrites them', () => {
    const t1 = '2027-01-03T10:00:00.000Z'
    const t2 = '2027-01-03T10:04:00.000Z'

    const r1 = evaluateHintReveal({
      problem: AUTHORED_PROBLEM,
      mode: 'practice',
      targetLevel: 2,
      hasRecordedSubmission: false,
      explicitGiveUp: false,
      isSolved: false,
      nowIso: t1,
      sessionId: 'sess-1',
    })
    assert.equal(r1.allowed, true)
    if (!r1.allowed) return
    assert.equal(r1.firstHintLevel, 2)
    assert.equal(r1.firstHintAt, t1)
    assert.equal(r1.sealedIndependentAttempt, true)
    assert.deepEqual(r1.revealedLevels, [2])

    const r2 = evaluateHintReveal({
      problem: AUTHORED_PROBLEM,
      mode: 'practice',
      targetLevel: 1,
      revealedLevels: r1.revealedLevels,
      firstHintLevel: r1.firstHintLevel,
      firstHintAt: r1.firstHintAt,
      independentAttemptSealedAt: r1.independentAttemptSealedAt,
      hasRecordedSubmission: false,
      explicitGiveUp: false,
      isSolved: false,
      nowIso: t2,
      sessionId: 'sess-1',
    })
    assert.equal(r2.allowed, true)
    if (!r2.allowed) return
    assert.equal(r2.firstHintLevel, 2)
    assert.equal(r2.firstHintAt, t1)
    assert.deepEqual(r2.revealedLevels, [1, 2])
  })

  it('gates level 5 worked solution on recorded submission or explicit give-up', () => {
    const blocked = evaluateHintReveal({
      problem: AUTHORED_PROBLEM,
      mode: 'practice',
      targetLevel: 5,
      hasRecordedSubmission: false,
      explicitGiveUp: false,
      isSolved: false,
    })
    assert.equal(blocked.allowed, false)
    if (blocked.allowed) return
    assert.equal(blocked.code, 'SOLUTION_REVEAL_GATED')
    assert.equal(blocked.requiresSubmissionOrGiveUp, true)

    const afterSubmit = evaluateHintReveal({
      problem: AUTHORED_PROBLEM,
      mode: 'practice',
      targetLevel: 5,
      hasRecordedSubmission: true,
      explicitGiveUp: false,
      isSolved: false,
    })
    assert.equal(afterSubmit.allowed, true)
    if (!afterSubmit.allowed) return
    assert.equal(afterSubmit.solutionUnlockReason, 'submitted')

    const afterGiveUp = evaluateHintReveal({
      problem: AUTHORED_PROBLEM,
      mode: 'practice',
      targetLevel: 5,
      hasRecordedSubmission: false,
      explicitGiveUp: true,
      isSolved: false,
    })
    assert.equal(afterGiveUp.allowed, true)
    if (!afterGiveUp.allowed) return
    assert.equal(afterGiveUp.solutionUnlockReason, 'gave_up')
  })

  it('requires sealing independent attempt before releasing hints in independent/real_world mode', () => {
    const blocked = evaluateHintReveal({
      problem: AUTHORED_PROBLEM,
      mode: 'independent',
      targetLevel: 1,
      hasRecordedSubmission: false,
      explicitGiveUp: false,
      isSolved: false,
      confirmSealIndependentAttempt: false,
    })
    assert.equal(blocked.allowed, false)
    if (blocked.allowed) return
    assert.equal(blocked.code, 'INDEPENDENT_SEAL_REQUIRED')
    assert.equal(blocked.requiresSealConfirmation, true)

    const sealed = evaluateHintReveal({
      problem: AUTHORED_PROBLEM,
      mode: 'independent',
      targetLevel: 1,
      hasRecordedSubmission: false,
      explicitGiveUp: false,
      isSolved: false,
      confirmSealIndependentAttempt: true,
      nowIso: '2027-01-03T11:00:00.000Z',
    })
    assert.equal(sealed.allowed, true)
    if (!sealed.allowed) return
    assert.equal(sealed.sealedIndependentAttempt, true)
    assert.equal(sealed.independentAttemptSealedAt, '2027-01-03T11:00:00.000Z')
    assert.equal(sealed.sealedReason, 'sealed_before_help_in_independent')
  })

  it('merges session hint metadata monotonically with earliest firstHintAt winning', () => {
    const early = '2027-01-03T10:00:00.000Z'
    const late = '2027-01-03T10:15:00.000Z'
    const { merged } = mergeCodingSessionMonotonic(
      {
        startedAt: early,
        endedAt: late,
        firstHintLevel: 3,
        firstHintAt: late,
        revealedHintLevels: [3, 4],
        clientRevision: 2,
      },
      {
        startedAt: early,
        endedAt: late,
        firstHintLevel: 1,
        firstHintAt: early,
        revealedHintLevels: [1],
        independentAttemptSealedAt: early,
        clientRevision: 1,
      },
    )
    assert.equal(merged.firstHintAt, early)
    assert.equal(merged.firstHintLevel, 1)
    assert.deepEqual(merged.revealedHintLevels, [1, 3, 4])
    assert.equal(merged.independentAttemptSealedAt, early)
  })

  it('explains failed checks and computes fresh retry dates after assistance', () => {
    const review = buildPostAttemptReview({
      problem: AUTHORED_PROBLEM,
      verdict: 'Wrong Answer',
      passedTests: 1,
      totalTests: 4,
      firstFailedTestIndex: 1,
      failedTests: [{ label: 'Negative numbers', input: [[-3, 4], 1], expected: [0, 1], actual: [] }],
      revealedLevels: [1, 3],
      firstHintLevel: 1,
      firstHintAt: '2027-01-03T10:00:00.000Z',
      independentAttemptSealedAt: '2027-01-03T10:00:00.000Z',
      baseDate: '2027-01-03',
    })
    assert.equal(review.failedCheckExplanations.length, 1)
    assert.match(review.failedCheckExplanations[0]!.explanation, /Expected \[0,1\]/)
    assert.equal(review.freshRetryDate, '2027-01-05')
    assert.equal(review.retryInDays, 2)
    assert.equal(review.assistanceSummary.usedAssistance, true)
    assert.equal(review.assistanceSummary.firstHintLevel, 1)

    const giveUpRetry = computeFreshRetrySchedule({
      highestHintLevel: 5,
      explicitGiveUp: true,
      baseDate: '2027-01-03',
    })
    assert.equal(giveUpRetry.freshRetryDate, '2027-01-04')
    assert.equal(giveUpRetry.retryInDays, 1)
  })
})

describe('YC05 HTTP routes & zero unconsented AI transmission', () => {
  const PROBLEM_ID = `yc05-http-${Date.now()}`
  let server: http.Server
  let baseUrl = ''
  let ownerCookie = ''
  let prevOwner: Record<string, unknown> | null = null
  const testPassword = randomBytes(12).toString('hex')

  before(async () => {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(MONGO_URI)
    }
    prevOwner = (await Owner.findById('owner').lean()) as Record<string, unknown> | null
    const salt = randomBytes(8).toString('hex')
    const passwordHash = await hashPassword(testPassword, salt)
    await Owner.findOneAndUpdate(
      { _id: 'owner' },
      {
        $set: {
          email: 'yc05@yeetcode.local',
          salt,
          passwordHash,
          sessionKey: randomBytes(16).toString('hex'),
          failures: 0,
          lockedUntil: 0,
        },
      },
      { upsert: true },
    )

    await Problem.findOneAndUpdate(
      { id: PROBLEM_ID },
      {
        $set: {
          id: PROBLEM_ID,
          title: `YC05 Test Problem ${Date.now()}`,
          type: 'coding',
          category: 'basic-loops',
          difficulty: 'Easy',
          description: 'Test problem for YC05 progressive hints.',
          patternTag: 'Hash Map',
          patternExplanation: 'Lookup seen values in O(1).',
          estimatedMinutes: 10,
          status: 'published',
          functionName: 'solve',
          starterCode: 'function solve(x) { return x; }',
          solution: 'function solve(x) { return x * 2; }',
          tests: [{ input: [2], expected: 4 }],
          progressiveHints: AUTHORED_PROBLEM.progressiveHints,
        },
      },
      { upsert: true },
    )

    const started = await startServer(app)
    server = started.server
    baseUrl = started.baseUrl

    const loginRes = await fetch(`${baseUrl}/api/owner-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'yc05@yeetcode.local', password: testPassword }),
    })
    assert.equal(loginRes.status, 200)
    ownerCookie = (loginRes.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
    assert.ok(ownerCookie.startsWith('yeetcode_session='))
  })

  after(async () => {
    await Problem.deleteOne({ id: PROBLEM_ID })
    if (prevOwner) {
      await Owner.replaceOne({ _id: 'owner' }, prevOwner, { upsert: true })
    } else {
      await Owner.deleteOne({ _id: 'owner' })
    }
    await closeServer(server)
    await mongoose.disconnect()
  })

  it('serves hint metadata without leaking solution text, enforces solution gate, and sends zero outbound AI requests without opt-in', async () => {
    const metaRes = await fetch(`${baseUrl}/api/problems/${PROBLEM_ID}/hints`, {
      headers: { cookie: ownerCookie },
    })
    assert.equal(metaRes.status, 200)
    const metaJson = (await metaRes.json()) as { data: { steps: Array<Record<string, unknown>> } }
    assert.equal(metaJson.data.steps.length, 5)
    assert.equal('content' in metaJson.data.steps[4]!, false)

    const gateRes = await fetch(`${baseUrl}/api/problems/${PROBLEM_ID}/hints/reveal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: ownerCookie },
      body: JSON.stringify({ level: 5, mode: 'practice', hasRecordedSubmission: false, explicitGiveUp: false }),
    })
    assert.equal(gateRes.status, 403)
    const gateJson = (await gateRes.json()) as { code?: string }
    assert.equal(gateJson.code, 'SOLUTION_REVEAL_GATED')

    const unlockRes = await fetch(`${baseUrl}/api/problems/${PROBLEM_ID}/hints/reveal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: ownerCookie },
      body: JSON.stringify({ level: 5, mode: 'practice', hasRecordedSubmission: true, explicitGiveUp: false }),
    })
    assert.equal(unlockRes.status, 200)
    const unlockJson = (await unlockRes.json()) as { data: { step: { content: string }; solutionUnlockReason: string } }
    assert.equal(unlockJson.data.solutionUnlockReason, 'submitted')
    assert.match(unlockJson.data.step.content, /Worked O\(n\) Map solution/)

    // Verify ZERO outbound fetch calls to external AI providers when AI is off or unconsented
    const originalFetch = globalThis.fetch
    let externalAiCalls = 0
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (!url.startsWith(baseUrl)) {
        externalAiCalls += 1
        throw new Error(`Unexpected outbound fetch to ${url}`)
      }
      return originalFetch(input, init)
    }) as typeof fetch

    try {
      const reviewRes = await fetch(`${baseUrl}/api/problems/${PROBLEM_ID}/post-attempt-review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: ownerCookie },
        body: JSON.stringify({
          verdict: 'Wrong Answer',
          passedTests: 0,
          totalTests: 1,
          code: 'function solve(x) { return x; }',
          revealedLevels: [1, 2],
          aiOptIn: false,
          consentToSendCode: false,
          provider: 'off',
        }),
      })
      assert.equal(reviewRes.status, 200)
      const reviewJson = (await reviewRes.json()) as {
        data: { aiTransmitted: boolean; aiReview: unknown; freshRetryDate: string; failedCheckExplanations: unknown[] }
      }
      assert.equal(reviewJson.data.aiTransmitted, false)
      assert.equal(reviewJson.data.aiReview, null)
      assert.match(reviewJson.data.freshRetryDate, /^\d{4}-\d{2}-\d{2}$/)
      assert.ok(reviewJson.data.failedCheckExplanations.length >= 1)

      // Even if someone passes provider: 'ollama' with aiOptIn: false, zero outbound calls happen
      const unconsentedRes = await fetch(`${baseUrl}/api/problems/${PROBLEM_ID}/post-attempt-review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: ownerCookie },
        body: JSON.stringify({
          verdict: 'Wrong Answer',
          code: 'function solve(x) { return x; }',
          aiOptIn: false,
          consentToSendCode: false,
          provider: 'ollama',
        }),
      })
      assert.equal(unconsentedRes.status, 200)
      const unconsentedJson = (await unconsentedRes.json()) as { data: { aiTransmitted: boolean } }
      assert.equal(unconsentedJson.data.aiTransmitted, false)

      // Also check existing #119 code-review endpoint with consentToSendCode: false
      const aiReviewRes = await fetch(`${baseUrl}/api/ai/code-review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: ownerCookie },
        body: JSON.stringify({
          problemId: PROBLEM_ID,
          code: 'function solve(x) { return x; }',
          accepted: false,
          consentToSendCode: false,
          provider: 'ollama',
        }),
      })
      assert.equal(aiReviewRes.status, 200)
      const aiReviewJson = (await aiReviewRes.json()) as { data: { provider: string; fallback: boolean } }
      assert.equal(aiReviewJson.data.provider, 'fallback')
      assert.equal(aiReviewJson.data.fallback, true)

      assert.equal(externalAiCalls, 0, 'Must never transmit source code without explicit opt-in')
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})
