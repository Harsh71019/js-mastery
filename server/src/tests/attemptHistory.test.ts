import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, beforeEach, describe, test } from 'node:test'
import mongoose from 'mongoose'
import { CodingSession } from '../models/CodingSession'
import { Problem } from '../models/Problem'
import { Progress } from '../models/Progress'
import { Submission } from '../models/Submission'
import { UserProblemProgress } from '../models/UserProblemProgress'
import * as submissionService from '../services/submissionService'
import * as telemetryService from '../services/telemetryService'
import {
  buildBranchbookSafeAttemptAggregates,
  classifyAttemptProgression,
  mergeCodingSessionMonotonic,
  type MergeableCodingSession,
} from '../utils/attemptHistory'

describe('YC03 Attempt History & Monotonic Merge (pure)', () => {
  test('freezes firstSubmittedAttempt, firstRun, and firstPass immutably across retries and late telemetry', () => {
    const initial: MergeableCodingSession = {
      clientRevision: 5,
      startedAt: '2027-01-03T10:00:00Z',
      endedAt: '2027-01-03T10:05:00Z',
      activeDurationMs: 240_000,
      totalDurationMs: 300_000,
      runCount: 2,
      submitCount: 1,
      runsPassedCount: 1,
      runsFailedCount: 1,
      solved: true,
      isFinal: true,
      executionAuthority: 'server_verified',
      outcomeAuthority: 'server_verified',
      qualifyingVerdict: 'accepted',
      outcomeLockedAt: '2027-01-03T10:05:00Z',
      processedEventKeys: ['evt-run-1', 'evt-sub-1'],
      firstRun: {
        eventKey: 'evt-run-1',
        recordedAt: '2027-01-03T10:02:00Z',
        elapsedMs: 120_000,
        verdict: 'wrong-answer',
        passedTests: 1,
        totalTests: 3,
        outcomeAuthority: 'server_verified',
      },
      firstSubmittedAttempt: {
        eventKey: 'evt-sub-1',
        recordedAt: '2027-01-03T10:03:00Z',
        verdict: 'wrong-answer',
        outcomeAuthority: 'server_verified',
        code: 'function original() { return 1 }',
      },
      firstPass: {
        eventKey: 'evt-pass-1',
        recordedAt: '2027-01-03T10:05:00Z',
        elapsedMs: 300_000,
        submissionId: 'sub-pass-1',
        outcomeAuthority: 'server_verified',
        wasAssisted: false,
        helpLevelAtPass: 'none',
        independenceStatusAtPass: 'independent',
      },
      helpTimeline: [
        {
          eventKey: 'evt-help-1',
          type: 'hint',
          helpLevel: 'hint',
          occurredAt: '2027-01-03T10:06:00Z',
          elapsedMs: 360_000,
          beforeFirstPass: false,
        },
      ],
      lifecycleEvents: [
        {
          eventKey: 'evt-life-pause',
          type: 'pause',
          occurredAt: '2027-01-03T10:03:30Z',
          activeMsSnapshot: 150_000,
        },
      ],
    }

    // Late tab-close telemetry arriving out of order with older clientRevision & weaker authority
    const lateIncoming: MergeableCodingSession = {
      clientRevision: 2,
      startedAt: '2027-01-03T10:00:00Z',
      endedAt: '2027-01-03T10:04:00Z',
      activeDurationMs: 180_000,
      totalDurationMs: 240_000,
      runCount: 1,
      submitCount: 0,
      solved: false,
      isFinal: false,
      executionAuthority: 'client_sandbox',
      outcomeAuthority: 'client_sandbox',
      processedEventKeys: ['evt-run-1', 'evt-life-close'],
      firstSubmittedAttempt: {
        eventKey: 'evt-sub-overwritten',
        recordedAt: '2027-01-03T10:04:00Z',
        verdict: 'accepted',
        outcomeAuthority: 'self_reported',
        code: 'SHOULD NOT OVERWRITE',
      },
      firstRun: {
        eventKey: 'evt-run-overwritten',
        recordedAt: '2027-01-03T10:04:00Z',
        elapsedMs: 240_000,
        verdict: 'accepted',
        outcomeAuthority: 'self_reported',
      },
      helpTimeline: [
        {
          eventKey: 'evt-help-1',
          type: 'hint',
          helpLevel: 'hint',
          occurredAt: '2027-01-03T10:06:00Z',
          elapsedMs: 360_000,
          beforeFirstPass: false,
        },
      ],
      lifecycleEvents: [
        {
          eventKey: 'evt-life-pause',
          type: 'pause',
          occurredAt: '2027-01-03T10:03:30Z',
          activeMsSnapshot: 150_000,
        },
        {
          eventKey: 'evt-life-close',
          type: 'tab_close',
          occurredAt: '2027-01-03T10:05:30Z',
          activeMsSnapshot: 240_000,
        },
      ],
    }

    const { merged, isLateRevision, outcomePreserved } = mergeCodingSessionMonotonic(
      initial,
      lateIncoming,
    )

    assert.equal(isLateRevision, true)
    assert.equal(outcomePreserved, true)
    assert.equal(merged.solved, true)
    assert.equal(merged.isFinal, true)
    assert.equal(merged.clientRevision, 5)
    assert.equal(merged.activeDurationMs, 240_000)
    assert.equal(merged.outcomeAuthority, 'server_verified')
    assert.equal(merged.firstSubmittedAttempt?.code, 'function original() { return 1 }')
    assert.equal(merged.firstRun?.eventKey, 'evt-run-1')
    assert.equal(merged.firstPass?.submissionId, 'sub-pass-1')
    assert.equal(merged.helpTimeline?.length, 1)
    assert.equal(merged.lifecycleEvents?.length, 2)
    assert.equal(merged.runCount, 2)
    assert.equal(merged.submitCount, 1)
  })

  test('separately compares first failure, assisted completion, and later independent retry per variant', () => {
    const comparisons = classifyAttemptProgression([
      {
        submissionId: 'sub-fail-1',
        problemId: 'sql-order-totals',
        variantId: 'primary',
        submittedAt: '2027-01-03T10:00:00Z',
        verdict: 'wrong-answer',
        outcomeAuthority: 'server_verified',
      },
      {
        submissionId: 'sub-assisted-2',
        problemId: 'sql-order-totals',
        variantId: 'primary',
        submittedAt: '2027-01-03T10:10:00Z',
        verdict: 'accepted',
        usedHint: true,
        outcomeAuthority: 'server_verified',
      },
      {
        submissionId: 'sub-retry-3',
        problemId: 'sql-order-totals',
        variantId: 'primary',
        submittedAt: '2027-01-04T10:00:00Z',
        verdict: 'accepted',
        usedHint: false,
        viewedSolution: false,
        usedMentor: false,
        outcomeAuthority: 'server_verified',
      },
      {
        submissionId: 'sub-transfer-1',
        problemId: 'sql-order-totals',
        variantId: 'transfer-subscriptions',
        submittedAt: '2027-01-05T10:00:00Z',
        verdict: 'accepted',
        outcomeAuthority: 'server_verified',
      },
    ])

    const primary = comparisons.find((c) => c.variantId === 'primary')!
    assert.equal(primary.firstFailure?.submissionId, 'sub-fail-1')
    assert.equal(primary.assistedCompletion?.submissionId, 'sub-assisted-2')
    assert.equal(primary.assistedCompletion?.helpLevel, 'hint')
    assert.equal(primary.laterIndependentRetry?.submissionId, 'sub-retry-3')
    assert.equal(primary.firstTryIndependent, null)

    const transfer = comparisons.find((c) => c.variantId === 'transfer-subscriptions')!
    assert.equal(transfer.firstTryIndependent?.submissionId, 'sub-transfer-1')
    assert.equal(transfer.firstFailure, null)
  })

  test('buildBranchbookSafeAttemptAggregates omits all source code, SQL queries, files, and free text', () => {
    const safe = buildBranchbookSafeAttemptAggregates(
      [
        {
          runCount: 3,
          submitCount: 2,
          outcomeAuthority: 'server_verified',
          declaredExternalHelp: { declared: true, sources: ['stack-overflow'] },
          firstSubmittedAttempt: {
            eventKey: 'k1',
            recordedAt: '2027-01-03T10:00:00Z',
            verdict: 'wrong-answer',
            outcomeAuthority: 'server_verified',
            code: 'SECRET_SOURCE_CODE_TOKEN',
            query: 'SELECT * FROM secret_table',
            files: [{ path: 'src/app.ts', content: 'SECRET_FILE_CONTENT' }],
          },
          helpTimeline: [
            {
              eventKey: 'h1',
              type: 'hint',
              helpLevel: 'hint',
              occurredAt: '2027-01-03T10:01:00Z',
              elapsedMs: 60_000,
              beforeFirstPass: true,
              detail: 'SECRET_FREE_TEXT_DETAIL',
            },
          ],
        },
      ],
      [
        {
          submissionId: 'sub-1',
          problemId: 'p1',
          variantId: 'primary',
          submittedAt: '2027-01-03T10:02:00Z',
          verdict: 'accepted',
          usedHint: true,
          outcomeAuthority: 'server_verified',
        },
      ],
    )

    const serialized = JSON.stringify(safe)
    assert.equal(serialized.includes('SECRET_SOURCE_CODE_TOKEN'), false)
    assert.equal(serialized.includes('SELECT * FROM secret_table'), false)
    assert.equal(serialized.includes('SECRET_FILE_CONTENT'), false)
    assert.equal(serialized.includes('SECRET_FREE_TEXT_DETAIL'), false)
    assert.equal(serialized.includes('stack-overflow'), false)
    assert.equal(safe.runsTotal, 3)
    assert.equal(safe.submitsTotal, 2)
    assert.equal(safe.externalHelpDeclaredCount, 1)
    assert.equal(safe.authorityCounts.runner, 1)
    assert.equal(safe.assistedCompletionsCount, 1)
  })
})

describe('YC03 MongoDB integration (idempotency, frozen snapshots & retry comparison)', () => {
  const mongoUri = process.env.JSM_TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/yeetcode_test'
  const testUser = `yc03-user-${Date.now()}`
  const testProblemId = `yc03-sql-prob-${Date.now()}`

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
  })

  beforeEach(async () => {
    await Promise.all([
      Problem.deleteMany({ id: testProblemId }),
      CodingSession.deleteMany({ userId: testUser }),
      Submission.deleteMany({ userId: testUser }),
      Progress.deleteMany({ userId: testUser }),
      UserProblemProgress.deleteMany({ userId: testUser }),
    ])

    await Problem.create({
      id: testProblemId,
      title: `YC03 Test Problem ${testProblemId}`,
      type: 'ui',
      category: 'sql-practice',
      difficulty: 'Medium',
      patternTag: 'joins',
      patternExplanation: 'Use LEFT JOIN.',
      estimatedMinutes: 15,
      status: 'published',
    })
  })

  after(async () => {
    await Promise.all([
      Problem.deleteMany({ id: testProblemId }),
      CodingSession.deleteMany({ userId: testUser }),
      Submission.deleteMany({ userId: testUser }),
      Progress.deleteMany({ userId: testUser }),
      UserProblemProgress.deleteMany({ userId: testUser }),
    ])
    await mongoose.disconnect()
  })

  test('retries with same eventKey do not double-count or overwrite frozen first attempt; conflicts return 409', async () => {
    const sessionId = randomUUID()
    await telemetryService.recordSession(
      sessionId,
      {
        problemId: testProblemId,
        problemType: 'coding',
        mode: 'practice',
        variantId: 'primary',
        executionAuthority: 'client_sandbox',
        outcomeAuthority: 'client_sandbox',
        clientRevision: 1,
        startedAt: '2027-01-03T10:00:00Z',
        endedAt: '2027-01-03T10:01:00Z',
        activeDurationMs: 60_000,
        totalDurationMs: 60_000,
        keystrokeCount: 10,
        charsTyped: 10,
        charsDeleted: 0,
        undoCount: 0,
        pasteCount: 0,
        pasteCharsTotal: 0,
        resetCount: 0,
        formatCount: 0,
        copyCount: 0,
        finalCodeLines: 1,
        finalCodeChars: 20,
        peakCodeChars: 20,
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
        submitCount: 0,
        runsPassedCount: 0,
        runsFailedCount: 1,
        verdicts: ['wrong-answer'],
        errorTypes: ['WrongAnswer'],
        runPassCurve: [0],
        errorRecoveryMsList: [],
        jsIdioms: [],
        solved: false,
        solvedIndependently: false,
        isFinal: false,
        followUpUnlocked: false,
        followUpAttempts: 0,
        followUpPassedCount: 0,
        followUpSolved: false,
      },
      testUser,
    )

    const failEventKey = `${sessionId}:fail-1`
    const first = await submissionService.createSubmission(
      {
        problemId: testProblemId,
        sessionId,
        eventKey: failEventKey,
        variantId: 'primary',
        query: 'SELECT * FROM orders',
        verdict: 'wrong-answer',
        outcomeAuthority: 'client_sandbox',
        solveDurationMs: 60_000,
      },
      testUser,
    )

    // Exact retry with same eventKey returns the original submission without double-counting
    const replay = await submissionService.createSubmission(
      {
        problemId: testProblemId,
        sessionId,
        eventKey: failEventKey,
        variantId: 'primary',
        query: 'SELECT * FROM orders',
        verdict: 'wrong-answer',
        outcomeAuthority: 'client_sandbox',
        solveDurationMs: 60_000,
      },
      testUser,
    )
    assert.equal(replay.submissionId, first.submissionId)

    // Conflicting retry with same eventKey rejects with 409
    await assert.rejects(
      () =>
        submissionService.createSubmission(
          {
            problemId: testProblemId,
            sessionId,
            eventKey: failEventKey,
            variantId: 'primary',
            query: 'SELECT 1 FROM customers',
            verdict: 'accepted',
            outcomeAuthority: 'client_sandbox',
            solveDurationMs: 60_000,
          },
          testUser,
        ),
      /Event key already used/,
    )

    // Assisted pass and later independent retry on same variant
    await submissionService.createSubmission(
      {
        problemId: testProblemId,
        sessionId,
        eventKey: `${sessionId}:assisted-pass`,
        variantId: 'primary',
        query: 'SELECT customer_id FROM customers LEFT JOIN orders USING (customer_id)',
        verdict: 'accepted',
        usedHint: true,
        outcomeAuthority: 'client_sandbox',
        solveDurationMs: 120_000,
      },
      testUser,
    )

    await submissionService.createSubmission(
      {
        problemId: testProblemId,
        sessionId,
        eventKey: `${sessionId}:independent-retry`,
        variantId: 'primary',
        query: 'SELECT c.customer_id FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id',
        verdict: 'accepted',
        usedHint: false,
        viewedSolution: false,
        usedMentor: false,
        outcomeAuthority: 'server_verified',
        solveDurationMs: 90_000,
      },
      testUser,
    )

    const sessionDoc = await CodingSession.findOne({ userId: testUser, sessionId }).lean()
    assert.ok(sessionDoc)
    assert.equal(sessionDoc.submitCount, 3)
    assert.equal(sessionDoc.firstSubmittedAttempt?.query, 'SELECT * FROM orders')
    assert.equal(sessionDoc.firstPass?.wasAssisted, true)

    const history = await telemetryService.getProblemAttemptHistory(testProblemId, testUser, 'primary')
    assert.equal(history.submissions.length, 3)
    assert.equal(history.progression.length, 1)
    assert.equal(history.progression[0]?.firstFailure?.submissionId, first.submissionId)
    assert.ok(history.progression[0]?.assistedCompletion)
    assert.ok(history.progression[0]?.laterIndependentRetry)
    assert.equal(
      JSON.stringify(history.aggregates).includes('SELECT * FROM orders'),
      false,
    )
  })
})
