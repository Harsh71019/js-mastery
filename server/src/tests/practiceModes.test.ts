import assert from 'node:assert/strict'
import { createHmac, randomUUID } from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, describe, test } from 'node:test'
import mongoose from 'mongoose'
import { app } from '../app'
import { CodingSession } from '../models/CodingSession'
import { Owner, invalidateOwnerSessionKeyCache } from '../models/Owner'
import { Problem } from '../models/Problem'
import { Progress } from '../models/Progress'
import { Submission } from '../models/Submission'
import { UserProblemProgress } from '../models/UserProblemProgress'
import * as submissionService from '../services/submissionService'
import * as telemetryService from '../services/telemetryService'
import { CreateSubmissionSchema } from '../types/schemas/submissionSchemas'
import { UpsertCodingSessionSchema } from '../types/schemas/telemetrySchemas'
import { mergeCodingSessionMonotonic, type MergeableCodingSession } from '../utils/attemptHistory'
import {
  HONESTY_NOTICE,
  PRACTICE_MODE_CONTRACTS,
  buildSubmissionModeSummary,
  canUseFeatureInMode,
  guardKeyboardShortcut,
  resolveCorePracticeMode,
} from '../utils/practiceModes'

const startServer = (): Promise<{ server: http.Server; baseUrl: string }> =>
  new Promise((resolve, reject) => {
    const server = http.createServer(app)
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` })
    })
  })

const closeServer = (server: http.Server): Promise<void> =>
  new Promise((resolve, reject) => {
    server.closeAllConnections?.()
    server.close((err) => (err ? reject(err) : resolve()))
  })

const makeOwnerCookie = (sessionKey: string): string => {
  const expiry = String(Date.now() + 60 * 60 * 1000)
  const sig = createHmac('sha256', sessionKey).update(`yeetcode:${expiry}`).digest('hex')
  return `yeetcode_session=${expiry}.${sig}`
}

describe('YC04 Practice Modes — contracts, guards & honesty notice (pure)', () => {
  test('defines Learn, Practice, Independent, and Real-world contracts accurately', () => {
    assert.equal(PRACTICE_MODE_CONTRACTS.learn.eligibleForIndependentMastery, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.learn.allowSolution, true)
    assert.equal(PRACTICE_MODE_CONTRACTS.learn.allowAiCoach, true)

    assert.equal(PRACTICE_MODE_CONTRACTS.practice.allowDocs, true)
    assert.equal(PRACTICE_MODE_CONTRACTS.practice.allowProgressiveHints, true)
    assert.equal(PRACTICE_MODE_CONTRACTS.practice.allowAiCompletion, false)

    assert.equal(PRACTICE_MODE_CONTRACTS.independent.startsBlankEditable, true)
    assert.equal(PRACTICE_MODE_CONTRACTS.independent.allowSolution, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.independent.allowSkeletonHint, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.independent.allowThinking, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.independent.allowSimulation, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.independent.allowMentor, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.independent.allowAiCoach, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.independent.allowAiCompletion, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.independent.allowNotes, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.independent.allowOptionalAutocomplete, true)

    assert.equal(PRACTICE_MODE_CONTRACTS.real_world.allowDocs, true)
    assert.equal(PRACTICE_MODE_CONTRACTS.real_world.allowNotes, true)
    assert.equal(PRACTICE_MODE_CONTRACTS.real_world.allowOptionalAutocomplete, true)
    assert.equal(PRACTICE_MODE_CONTRACTS.real_world.allowAiCompletion, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.real_world.allowAiCoach, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.real_world.allowMentor, false)
    assert.equal(PRACTICE_MODE_CONTRACTS.real_world.allowSolution, false)
  })

  test('maps legacy modes cleanly', () => {
    assert.equal(resolveCorePracticeMode('recall'), 'independent')
    assert.equal(resolveCorePracticeMode('mock'), 'independent')
    assert.equal(resolveCorePracticeMode('oa'), 'independent')
    assert.equal(resolveCorePracticeMode('drill'), 'learn')
    assert.equal(resolveCorePracticeMode(undefined), 'practice')
  })

  test('blocks solution, skeleton, mentor, AI coach, and AI completion shortcuts in Independent', () => {
    for (const shortcut of [
      'open_solution',
      'open_skeleton',
      'open_mentor',
      'open_ai',
      'trigger_ai_completion',
    ] as const) {
      const result = guardKeyboardShortcut('independent', shortcut)
      assert.equal(result.allowed, false, `Expected ${shortcut} to be blocked in independent mode`)
      assert.match(result.blockedReason ?? '', /Independent/i)
    }

    assert.equal(guardKeyboardShortcut('independent', 'run').allowed, true)
    assert.equal(guardKeyboardShortcut('independent', 'submit').allowed, true)

    assert.equal(guardKeyboardShortcut('learn', 'open_solution').allowed, true)
    assert.equal(guardKeyboardShortcut('learn', 'open_mentor').allowed, true)
    assert.equal(guardKeyboardShortcut('learn', 'open_ai').allowed, true)
    assert.equal(guardKeyboardShortcut('learn', 'trigger_ai_completion').allowed, true)

    assert.equal(guardKeyboardShortcut('practice', 'open_skeleton').allowed, true)
    assert.equal(guardKeyboardShortcut('practice', 'trigger_ai_completion').allowed, false)

    assert.equal(canUseFeatureInMode('real_world', 'docs').allowed, true)
    assert.equal(canUseFeatureInMode('real_world', 'ai_completion').allowed, false)
    assert.equal(canUseFeatureInMode('real_world', 'ai_coach').allowed, false)
  })

  test('preserves initialMode, preservedAttemptSessionId, and modeTransitions on monotonic merge', () => {
    const existing: MergeableCodingSession = {
      mode: 'independent',
      initialMode: 'independent',
      preservedAttemptSessionId: 'orig-indep-session-1',
      modeContractAcknowledgedAt: '2027-01-03T10:00:00Z',
      autocompleteEnabled: false,
      clientRevision: 2,
      startedAt: '2027-01-03T10:00:00Z',
      endedAt: '2027-01-03T10:05:00Z',
      outcomeLockedAt: '2027-01-03T10:05:00Z',
      firstSubmittedAttempt: {
        eventKey: 'sub-1',
        recordedAt: '2027-01-03T10:04:00Z',
        verdict: 'wrong-answer',
        outcomeAuthority: 'server_verified',
        code: 'function f() { return 0 }',
      },
      modeTransitions: [
        {
          eventKey: 'tr-1',
          fromMode: 'independent',
          toMode: 'practice',
          occurredAt: '2027-01-03T10:05:00Z',
          elapsedMs: 300_000,
          preservedAttemptSessionId: 'orig-indep-session-1',
          reason: 'user_switched_to_assisted_practice',
        },
      ],
      helpTimeline: [
        {
          eventKey: 'h-switch',
          type: 'mode_switch_assisted',
          helpLevel: 'hint',
          occurredAt: '2027-01-03T10:05:00Z',
          elapsedMs: 300_000,
          beforeFirstPass: true,
          detail: 'independent -> practice',
        },
      ],
    }

    const { merged } = mergeCodingSessionMonotonic<MergeableCodingSession>(existing, {
      mode: 'practice',
      initialMode: 'practice', // must NOT overwrite existing initialMode
      preservedAttemptSessionId: 'wrong-id', // must NOT overwrite preservedAttemptSessionId
      autocompleteEnabled: true,
      clientRevision: 3,
      startedAt: '2027-01-03T10:00:00Z',
      endedAt: '2027-01-03T10:07:00Z',
      modeTransitions: [
        {
          eventKey: 'tr-1', // duplicate key — must dedupe
          fromMode: 'independent',
          toMode: 'practice',
          occurredAt: '2027-01-03T10:05:00Z',
          elapsedMs: 300_000,
        },
      ],
      helpTimeline: [
        {
          eventKey: 'h-skel',
          type: 'skeleton_hint',
          helpLevel: 'hint',
          occurredAt: '2027-01-03T10:06:00Z',
          elapsedMs: 360_000,
          beforeFirstPass: true,
        },
      ],
    })

    assert.equal(merged.initialMode, 'independent')
    assert.equal(merged.preservedAttemptSessionId, 'orig-indep-session-1')
    assert.equal(merged.modeContractAcknowledgedAt, '2027-01-03T10:00:00Z')
    assert.equal(merged.autocompleteEnabled, true)
    assert.equal(merged.modeTransitions?.length, 1)
    assert.equal(merged.firstSubmittedAttempt?.code, 'function f() { return 0 }')
    assert.equal(merged.helpTimeline?.length, 2)
    assert.equal(merged.helpTimeline?.[0]?.type, 'mode_switch_assisted')
    assert.equal(merged.helpTimeline?.[1]?.type, 'skeleton_hint')
  })

  test('builds submission modeSummary with honesty notice and no claim of AI detection', () => {
    const summary = buildSubmissionModeSummary({
      mode: 'real_world',
      autocompleteEnabled: true,
      pasteCount: 2,
      pasteCharsTotal: 145,
      declaredNoOutsideHelp: false,
      declaredExternalHelp: { declared: true, sources: ['docs'] },
    })

    assert.equal(summary.mode, 'real_world')
    assert.equal(summary.autocompleteEnabled, true)
    assert.equal(summary.pasteCount, 2)
    assert.equal(summary.pasteCharsTotal, 145)
    assert.equal(summary.declaredNoOutsideHelp, false)
    assert.deepEqual(summary.declaredExternalHelp.sources, ['docs'])
    assert.equal(summary.honestyNotice, HONESTY_NOTICE)
    assert.ok(summary.allowedTools.length > 0)
  })

  test('does not define clipboard content fields on telemetry or submission schemas', () => {
    assert.equal('clipboardText' in UpsertCodingSessionSchema.shape, false)
    assert.equal('pastedText' in UpsertCodingSessionSchema.shape, false)
    assert.equal('clipboardContent' in CreateSubmissionSchema.shape, false)
    assert.equal('pastedContent' in CreateSubmissionSchema.shape, false)
  })
})

describe('YC04 Practice Modes — server enforcement & persistence (integration)', () => {
  const testUserId = `yc04-test-${randomUUID().slice(0, 8)}`
  const testProblemId = `yc04-prob-${randomUUID().slice(0, 8)}`
  const testSessionKey = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '')
  let server: http.Server | undefined
  let baseUrl = ''
  let prevOwner: Record<string, unknown> | null = null

  before(async () => {
    const uri = process.env.JSM_TEST_MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/yeetcode_test'
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(uri)
    }

    prevOwner = await Owner.findById('owner').lean()
    await Owner.updateOne(
      { _id: 'owner' },
      {
        $set: {
          email: 'owner@test.local',
          salt: 'testsalt',
          passwordHash: 'testhash',
          sessionKey: testSessionKey,
          failures: 0,
          lockedUntil: 0,
        },
      },
      { upsert: true },
    )
    invalidateOwnerSessionKeyCache()

    await Problem.create({
      id: testProblemId,
      title: 'YC04 Mode Test Double',
      category: 'basics',
      difficulty: 'Easy',
      patternTag: 'loops',
      type: 'coding',
      status: 'published',
      description: 'Return n * 2',
      starterCode: 'function double(n) {\n  return 0;\n}',
      solution: 'function double(n) {\n  return n * 2;\n}',
      functionName: 'double',
      tests: [
        { input: [2], expected: 4 },
        { input: [5], expected: 10, hidden: true },
      ],
      whatShouldHappen: ['Multiply n by 2'],
      skeletonHint: 'return n * 2',
      optimalTimeComplexity: 'O(1)',
      optimalSpaceComplexity: 'O(1)',
      estimatedMinutes: 10,
      patternExplanation: 'Multiply input by two.',
    })

    const started = await startServer()
    server = started.server
    baseUrl = started.baseUrl
  })

  beforeEach(async () => {
    await Promise.all([
      CodingSession.deleteMany({ userId: testUserId }),
      Submission.deleteMany({ userId: testUserId }),
      Progress.deleteMany({ userId: testUserId }),
      UserProblemProgress.deleteMany({ userId: testUserId }),
    ])
  })

  after(async () => {
    if (server) await closeServer(server)
    await Promise.all([
      CodingSession.deleteMany({ userId: testUserId }),
      Submission.deleteMany({ userId: testUserId }),
      Progress.deleteMany({ userId: testUserId }),
      UserProblemProgress.deleteMany({ userId: testUserId }),
      Problem.deleteOne({ id: testProblemId }),
    ])
    if (prevOwner) {
      await Owner.replaceOne({ _id: 'owner' }, prevOwner)
    } else {
      await Owner.deleteOne({ _id: 'owner' })
    }
    invalidateOwnerSessionKeyCache()
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect()
    }
  })

  test('rejects /api/ai/socratic with 403 in independent and real_world modes', async () => {
    const cookie = makeOwnerCookie(testSessionKey)

    for (const mode of ['independent', 'real_world'] as const) {
      const res = await fetch(`${baseUrl}/api/ai/socratic`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          problemId: testProblemId,
          userMessage: 'Give me a hint please',
          mode,
          provider: 'fallback',
        }),
      })
      assert.equal(res.status, 403, `Expected 403 for mode=${mode}`)
    }

    const okRes = await fetch(`${baseUrl}/api/ai/socratic`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        problemId: testProblemId,
        userMessage: 'Give me a hint please',
        mode: 'practice',
        provider: 'fallback',
      }),
    })
    assert.equal(okRes.status, 200)
  })

  test('preserves original independent attempt when switching to assisted practice and returns modeSummary on submit', async () => {
    const indepSessionId = randomUUID()
    await telemetryService.recordSession(
      indepSessionId,
      UpsertCodingSessionSchema.parse({
        problemId: testProblemId,
        mode: 'independent',
        initialMode: 'independent',
        modeContractAcknowledgedAt: '2027-01-03T10:00:00Z',
        autocompleteEnabled: false,
        startedAt: '2027-01-03T10:00:00Z',
        endedAt: '2027-01-03T10:02:00Z',
        activeDurationMs: 120_000,
        totalDurationMs: 120_000,
        pasteCount: 1,
        pasteCharsTotal: 32,
        declaredNoOutsideHelp: true,
        isFinal: true,
        firstSubmittedAttempt: {
          eventKey: `evt-first-${indepSessionId}`,
          recordedAt: '2027-01-03T10:01:30Z',
          verdict: 'wrong-answer',
          outcomeAuthority: 'server_verified',
          code: 'function double(n) { return n; }',
        },
      }),
      testUserId,
    )

    const practiceSessionId = randomUUID()
    await telemetryService.recordSession(
      practiceSessionId,
      UpsertCodingSessionSchema.parse({
        problemId: testProblemId,
        mode: 'practice',
        initialMode: 'independent',
        preservedAttemptSessionId: indepSessionId,
        autocompleteEnabled: true,
        startedAt: '2027-01-03T10:02:10Z',
        endedAt: '2027-01-03T10:05:00Z',
        activeDurationMs: 150_000,
        totalDurationMs: 170_000,
        openedSkeletonHint: true,
        openedSkeletonHintBeforeSolve: true,
        modeTransitions: [
          {
            eventKey: `switch-${practiceSessionId}`,
            fromMode: 'independent',
            toMode: 'practice',
            occurredAt: '2027-01-03T10:02:10Z',
            elapsedMs: 120_000,
            preservedAttemptSessionId: indepSessionId,
            reason: 'user_switched_to_assisted_practice',
          },
        ],
        helpTimeline: [
          {
            eventKey: `switch-${practiceSessionId}`,
            type: 'mode_switch_assisted',
            helpLevel: 'hint',
            occurredAt: '2027-01-03T10:02:10Z',
            elapsedMs: 120_000,
            beforeFirstPass: true,
            detail: 'independent -> practice',
          },
          {
            eventKey: `hint-${practiceSessionId}`,
            type: 'skeleton_hint',
            helpLevel: 'hint',
            occurredAt: '2027-01-03T10:03:00Z',
            elapsedMs: 170_000,
            beforeFirstPass: true,
          },
        ],
      }),
      testUserId,
    )

    const storedIndep = await CodingSession.findOne({ userId: testUserId, sessionId: indepSessionId }).lean()
    const storedPractice = await CodingSession.findOne({ userId: testUserId, sessionId: practiceSessionId }).lean()
    assert.equal(storedIndep?.mode, 'independent')
    assert.equal(storedIndep?.firstSubmittedAttempt?.verdict, 'wrong-answer')
    assert.equal(storedIndep?.pasteCount, 1)
    assert.equal(storedIndep?.pasteCharsTotal, 32)
    assert.equal(storedIndep?.autocompleteEnabled, false)
    assert.ok(storedIndep?.outcomeLockedAt)

    assert.equal(storedPractice?.preservedAttemptSessionId, indepSessionId)
    assert.equal(storedPractice?.initialMode, 'independent')
    assert.equal(storedPractice?.modeTransitions?.length, 1)
    assert.equal(storedPractice?.helpTimeline?.length, 2)

    const subResult = await submissionService.createSubmission(
      {
        submissionId: randomUUID(),
        sessionId: practiceSessionId,
        problemId: testProblemId,
        code: 'function double(n) { return n * 2; }',
        practiceMode: 'practice',
        autocompleteEnabled: true,
        pasteCount: 1,
        pasteCharsTotal: 32,
        declaredNoOutsideHelp: false,
        declaredExternalHelp: { declared: true, sources: ['docs'] },
      },
      testUserId,
    )

    assert.equal(subResult.verdict, 'accepted')
    assert.equal(subResult.modeSummary.mode, 'practice')
    assert.equal(subResult.modeSummary.autocompleteEnabled, true)
    assert.equal(subResult.modeSummary.pasteCount, 1)
    assert.equal(subResult.modeSummary.pasteCharsTotal, 32)
    assert.equal(subResult.modeSummary.declaredNoOutsideHelp, false)
    assert.deepEqual(subResult.modeSummary.declaredExternalHelp.sources, ['docs'])
    assert.equal(subResult.modeSummary.honestyNotice, HONESTY_NOTICE)
    assert.ok(subResult.modeSummary.allowedTools.length > 0)
  })
})
