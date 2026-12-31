import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { UpsertCodingSessionSchema } from '../types/schemas/telemetrySchemas'
import { CreateSubmissionSchema, SubmissionReflectionSchema } from '../types/schemas/submissionSchemas'
import {
  buildTelemetryDashboard,
  type TelemetrySessionDoc,
  type TelemetrySubmissionDoc,
} from '../services/telemetryService'

describe('Telemetry & Submission Schemas', () => {
  it('validates a coding session payload and applies defaults', () => {
    const parsed = UpsertCodingSessionSchema.parse({
      problemId: 'valid-anagram',
      problemTitle: 'Valid Anagram',
      category: 'frequency-map',
      difficulty: 'Easy',
      patternTag: 'Frequency Map',
      startedAt: '2026-12-28T10:00:00.000Z',
      endedAt: '2026-12-28T10:05:00.000Z',
      activeDurationMs: 180000,
      totalDurationMs: 300000,
      firstKeystrokeMs: 12000,
      keystrokeCount: 240,
      runCount: 3,
      submitCount: 1,
      solved: true,
      solvedIndependently: true,
    })

    assert.equal(parsed.problemId, 'valid-anagram')
    assert.equal(parsed.pasteCount, 0)
    assert.equal(parsed.viewedSolution, false)
    assert.deepEqual(parsed.errorTypes, [])
  })

  it('rejects negative durations or invalid timestamps in coding session', () => {
    assert.throws(() =>
      UpsertCodingSessionSchema.parse({
        problemId: 'valid-anagram',
        startedAt: 'not-a-date',
        endedAt: '2026-12-28T10:05:00.000Z',
        activeDurationMs: -10,
      }),
    )
  })

  it('validates enriched submission payload and reflection payload', () => {
    const sub = CreateSubmissionSchema.parse({
      verdict: 'accepted',
      code: 'function isAnagram(s, t) { return true; }',
      executionTimeMs: 0.42,
      passedTests: 8,
      totalTests: 8,
      usedHint: false,
      viewedSolution: false,
    })
    assert.equal(sub.executionTimeMs, 0.42)
    assert.equal(sub.passedTests, 8)

    const reflection = SubmissionReflectionSchema.parse({
      confidence: 'solid',
      perceivedDifficulty: 'fair',
      approach: 'optimal',
    })
    assert.equal(reflection.confidence, 'solid')

    assert.throws(() => SubmissionReflectionSchema.parse({}))
  })
})

describe('Telemetry Dashboard Aggregation (buildTelemetryDashboard)', () => {
  it('handles empty sessions and submissions cleanly', () => {
    const dashboard = buildTelemetryDashboard([], [])
    assert.equal(dashboard.overview.totalSessions, 0)
    assert.equal(dashboard.overview.independentSolveRate, 0)
    assert.equal(dashboard.overview.focusScore, 0)
    assert.deepEqual(dashboard.errorDna, [])
    assert.deepEqual(dashboard.patternBreakdown, [])
    assert.equal(dashboard.hourlyPerformance.length, 24)
  })

  it('computes overview KPIs, struggle scores, error DNA, and independence accurately', () => {
    const sessions: TelemetrySessionDoc[] = [
      {
        sessionId: 's1',
        problemId: 'valid-anagram',
        problemTitle: 'Valid Anagram',
        category: 'object-loops',
        difficulty: 'Easy',
        patternTag: 'Frequency Map',
        mode: 'practice',
        startedAt: '2026-12-27T10:00:00.000Z',
        endedAt: '2026-12-27T10:04:00.000Z',
        activeDurationMs: 180000,
        totalDurationMs: 240000,
        firstKeystrokeMs: 10000,
        timeToFirstRunMs: 90000,
        timeToFirstPassMs: 150000,
        keystrokeCount: 200,
        pasteCount: 0,
        pasteCharsTotal: 0,
        resetCount: 0,
        formatCount: 1,
        copyCount: 0,
        finalCodeLines: 14,
        finalCodeChars: 280,
        peakCodeChars: 300,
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
        customTestCasesAdded: 1,
        tabSwitchCount: 0,
        runCount: 2,
        submitCount: 1,
        runsPassedCount: 2,
        runsFailedCount: 0,
        verdicts: ['accepted'],
        errorTypes: [],
        bestRuntimeMs: 0.45,
        bestMemoryMb: 44.1,
        solved: true,
        solvedIndependently: true,
        confidence: 'mastered',
      },
      {
        sessionId: 's2',
        problemId: 'min-window-substring',
        problemTitle: 'Min Window Substring',
        category: 'sliding-window',
        difficulty: 'Hard',
        patternTag: 'Sliding Window',
        mode: 'practice',
        startedAt: '2026-12-28T14:00:00.000Z',
        endedAt: '2026-12-28T14:20:00.000Z',
        activeDurationMs: 900000,
        totalDurationMs: 1200000,
        firstKeystrokeMs: 45000,
        timeToFirstRunMs: 300000,
        timeToFirstPassMs: 850000,
        keystrokeCount: 600,
        pasteCount: 1,
        pasteCharsTotal: 50,
        resetCount: 1,
        formatCount: 2,
        copyCount: 0,
        finalCodeLines: 32,
        finalCodeChars: 800,
        peakCodeChars: 820,
        viewedThinking: true,
        thinkingTimeMs: 60000,
        viewedSimulation: true,
        simulationTimeMs: 45000,
        viewedSolution: true,
        solutionTimeMs: 120000,
        viewedSolutionBeforeSolve: true,
        openedSkeletonHint: true,
        openedMentorCount: 1,
        openedNotes: true,
        customTestCasesAdded: 2,
        tabSwitchCount: 3,
        runCount: 6,
        submitCount: 3,
        runsPassedCount: 1,
        runsFailedCount: 5,
        verdicts: ['wrong-answer', 'error', 'accepted'],
        errorTypes: ['TypeError', 'Wrong Answer', 'TypeError'],
        bestRuntimeMs: 4.2,
        bestMemoryMb: 46.5,
        solved: true,
        solvedIndependently: false,
        confidence: 'shaky',
      },
    ]

    const submissions: TelemetrySubmissionDoc[] = [
      {
        problemId: 'min-window-substring',
        submissionId: 'sub-3',
        verdict: 'accepted',
        executionTimeMs: 4.2,
        submittedAt: '2026-12-28T14:18:00.000Z',
        confidence: 'shaky',
        perceivedDifficulty: 'hard',
        approach: 'needed-hint',
      },
      {
        problemId: 'min-window-substring',
        submissionId: 'sub-2',
        verdict: 'wrong-answer',
        errorType: 'Wrong Answer',
        submittedAt: '2026-12-28T14:10:00.000Z',
      },
      {
        problemId: 'valid-anagram',
        submissionId: 'sub-1',
        verdict: 'accepted',
        executionTimeMs: 0.45,
        submittedAt: '2026-12-27T10:03:00.000Z',
        confidence: 'mastered',
        perceivedDifficulty: 'easy',
        approach: 'optimal',
      },
    ]

    const dashboard = buildTelemetryDashboard(sessions, submissions)

    assert.equal(dashboard.overview.totalSessions, 2)
    assert.equal(dashboard.overview.independentSolveRate, 50)
    assert.equal(dashboard.overview.firstTryRate, 50)
    assert.equal(dashboard.overview.acceptanceRate, 66.7)
    assert.equal(dashboard.independence.independent, 1)
    assert.equal(dashboard.independence.solutionPeeked, 1)
    assert.equal(dashboard.errorDna[0]?.type, 'TypeError')
    assert.equal(dashboard.errorDna[0]?.count, 2)
    // Sliding Window had higher struggle score than Frequency Map
    assert.equal(dashboard.patternBreakdown[0]?.patternTag, 'Sliding Window')
    assert.ok(dashboard.patternBreakdown[0]!.struggleScore > dashboard.patternBreakdown[1]!.struggleScore)
    assert.equal(dashboard.dailyTrend.length, 2)
    assert.equal(dashboard.reflections.confidence.mastered, 1)
    assert.equal(dashboard.reflections.confidence.shaky, 1)
  })

  it('computes comprehensive diagnostics, filters, mock readiness, weekly digest, and coach recommendations', () => {
    const nowMs = Date.parse('2026-12-28T18:00:00.000Z')
    const sessions: TelemetrySessionDoc[] = [
      {
        sessionId: 's-practice',
        problemId: 'two-sum',
        problemTitle: 'Two Sum',
        category: 'hash-map',
        difficulty: 'Easy',
        patternTag: 'Hash Map',
        problemType: 'coding',
        mode: 'practice',
        startedAt: '2026-12-27T10:00:00.000Z',
        endedAt: '2026-12-27T10:06:00.000Z',
        activeDurationMs: 300000,
        totalDurationMs: 360000,
        firstKeystrokeMs: 30000,
        timeToFirstRunMs: 180000,
        timeToFirstPassMs: 260000,
        keystrokeCount: 400,
        charsTyped: 320,
        charsDeleted: 80,
        undoCount: 4,
        pasteCount: 0,
        pasteCharsTotal: 0,
        resetCount: 0,
        formatCount: 1,
        copyCount: 0,
        finalCodeLines: 12,
        finalCodeChars: 200,
        peakCodeChars: 250,
        longestPauseMs: 32000,
        stallCount: 1,
        viewedThinking: false,
        thinkingTimeMs: 0,
        viewedSimulation: false,
        simulationTimeMs: 0,
        viewedSolution: false,
        solutionTimeMs: 0,
        viewedSolutionBeforeSolve: false,
        firstHintAtMs: null,
        solutionPeekAtMs: null,
        openedSkeletonHint: false,
        openedMentorCount: 0,
        openedNotes: true,
        customTestCasesAdded: 2,
        tabSwitchCount: 0,
        runCount: 2,
        submitCount: 1,
        runsPassedCount: 2,
        runsFailedCount: 0,
        verdicts: ['accepted'],
        errorTypes: [],
        runPassCurve: [50, 100],
        errorRecoveryMsList: [],
        jsIdioms: ['Map', 'for-loop', 'console-log-left'],
        bestRuntimeMs: 1.1,
        bestMemoryMb: 42,
        solved: true,
        solvedIndependently: true,
        confidence: 'shaky', // under-confident (solo + 1st try)
      },
      {
        sessionId: 's-recall',
        problemId: 'two-sum',
        problemTitle: 'Two Sum',
        category: 'hash-map',
        difficulty: 'Easy',
        patternTag: 'Hash Map',
        problemType: 'coding',
        mode: 'recall',
        startedAt: '2026-12-28T10:00:00.000Z',
        endedAt: '2026-12-28T10:02:30.000Z',
        activeDurationMs: 130000,
        totalDurationMs: 150000,
        firstKeystrokeMs: 10000,
        timeToFirstRunMs: 90000,
        timeToFirstPassMs: 130000,
        keystrokeCount: 220,
        charsTyped: 200,
        charsDeleted: 20,
        undoCount: 1,
        pasteCount: 0,
        pasteCharsTotal: 0,
        resetCount: 0,
        formatCount: 0,
        copyCount: 0,
        finalCodeLines: 11,
        finalCodeChars: 190,
        peakCodeChars: 200,
        longestPauseMs: 10000,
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
        runPassCurve: [100],
        errorRecoveryMsList: [],
        jsIdioms: ['Map', 'for-of'],
        solved: true,
        solvedIndependently: true,
        confidence: 'mastered',
      },
      {
        sessionId: 's-abandoned',
        problemId: 'sliding-window-max',
        problemTitle: 'Sliding Window Maximum',
        category: 'sliding-window',
        difficulty: 'Hard',
        patternTag: 'Sliding Window',
        problemType: 'coding',
        mode: 'practice',
        startedAt: '2026-12-28T11:00:00.000Z',
        endedAt: '2026-12-28T11:12:00.000Z',
        activeDurationMs: 420000,
        totalDurationMs: 720000,
        firstKeystrokeMs: 60000,
        timeToFirstRunMs: 240000,
        keystrokeCount: 500,
        charsTyped: 350,
        charsDeleted: 150,
        undoCount: 6,
        pasteCount: 0,
        pasteCharsTotal: 0,
        resetCount: 1,
        formatCount: 0,
        copyCount: 0,
        finalCodeLines: 25,
        finalCodeChars: 450,
        peakCodeChars: 600,
        longestPauseMs: 45000,
        stallCount: 2,
        viewedThinking: true,
        thinkingTimeMs: 40000,
        viewedSimulation: false,
        simulationTimeMs: 0,
        viewedSolution: true,
        solutionTimeMs: 60000,
        viewedSolutionBeforeSolve: true,
        firstHintAtMs: 180000,
        solutionPeekAtMs: 240000,
        openedSkeletonHint: true,
        openedMentorCount: 1,
        openedNotes: false,
        customTestCasesAdded: 0,
        tabSwitchCount: 2,
        runCount: 4,
        submitCount: 2,
        runsPassedCount: 0,
        runsFailedCount: 4,
        verdicts: ['wrong-answer', 'wrong-answer'],
        errorTypes: ['WrongAnswer', 'WrongAnswer'],
        runPassCurve: [60, 40, 60, 20],
        errorRecoveryMsList: [45000],
        jsIdioms: [],
        solved: false,
        solvedIndependently: false,
      },
      {
        sessionId: 's-mcq',
        problemId: 'closure-mcq-1',
        problemTitle: 'Closure Loop Output',
        category: 'closures',
        difficulty: 'Easy',
        patternTag: 'Closures',
        problemType: 'mcq',
        mode: 'practice',
        startedAt: '2026-12-18T10:00:00.000Z', // Previous week window
        endedAt: '2026-12-18T10:01:00.000Z',
        activeDurationMs: 60000,
        totalDurationMs: 60000,
        keystrokeCount: 0,
        pasteCount: 0,
        pasteCharsTotal: 0,
        resetCount: 0,
        formatCount: 0,
        copyCount: 0,
        finalCodeLines: 0,
        finalCodeChars: 0,
        peakCodeChars: 0,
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
        runPassCurve: [100],
        solved: true,
        solvedIndependently: true,
      },
    ]

    const submissions: TelemetrySubmissionDoc[] = [
      {
        problemId: 'sliding-window-max',
        submissionId: 'sub-edge',
        sessionId: 's-abandoned',
        verdict: 'wrong-answer',
        passedTests: 9,
        totalTests: 10,
        firstFailedTestIndex: 9,
        submittedAt: '2026-12-28T11:10:00.000Z',
      },
      {
        problemId: 'sliding-window-max',
        submissionId: 'sub-core',
        sessionId: 's-abandoned',
        verdict: 'wrong-answer',
        passedTests: 1,
        totalTests: 10,
        firstFailedTestIndex: 1,
        submittedAt: '2026-12-28T11:05:00.000Z',
      },
    ]

    const dashboard = buildTelemetryDashboard(sessions, submissions, { nowMs })

    // 3-phase timing
    assert.ok(dashboard.phaseTiming.overall.sampleCount >= 2)
    assert.equal(
      dashboard.phaseTiming.overall.planPct +
        dashboard.phaseTiming.overall.draftPct +
        dashboard.phaseTiming.overall.debugPct,
      100,
    )

    // Failure split (1 edge-case, 1 core-logic)
    assert.equal(dashboard.failureSplit.classifiedTotal, 2)
    assert.equal(dashboard.failureSplit.edgeCaseCount, 1)
    assert.equal(dashboard.failureSplit.coreLogicCount, 1)
    assert.equal(dashboard.failureSplit.edgeCaseRate, 50)

    // Confidence calibration (1 under-confident shaky, 1 calibrated mastered)
    assert.equal(dashboard.confidenceCalibration.underConfidentCount, 1)
    assert.equal(dashboard.confidenceCalibration.calibratedCount, 1)

    // Code churn & editing
    assert.equal(dashboard.codeChurn.totalUndos, 11)
    assert.ok(dashboard.codeChurn.avgBacktrackPct > 0)

    // Learning aid ROI
    assert.equal(dashboard.learningAidRoi.customTestSessionsCount, 1)
    assert.equal(dashboard.learningAidRoi.firstTryRateWithCustomTests, 100)

    // Practice vs Recall speedup (practice 260s -> recall 130s = +50% faster)
    assert.equal(dashboard.practiceVsRecall.speedupPct, 50)

    // Abandoned queue
    assert.equal(dashboard.abandonedQueue.length, 1)
    assert.equal(dashboard.abandonedQueue[0]?.problemId, 'sliding-window-max')

    // Persistence & convergence
    assert.equal(dashboard.persistence.medianSolutionPeekMs, 240000)
    assert.equal(dashboard.persistence.totalStalls, 3)
    assert.equal(dashboard.persistence.avgErrorRecoveryMs, 45000)
    assert.equal(dashboard.convergence.oneShotCount, 2)
    assert.equal(dashboard.convergence.steadyCount, 1)
    assert.equal(dashboard.convergence.thrashingCount, 1)

    // JS idioms & modes
    assert.equal(dashboard.jsIdioms[0]?.idiom, 'Map')
    assert.equal(dashboard.jsIdioms[0]?.count, 2)
    assert.equal(dashboard.consoleLogsLeftCount, 1)
    assert.ok(dashboard.modeBreakdown.some((m) => m.problemType === 'mcq'))

    // Weekly digest & coach
    assert.equal(dashboard.weeklyDigest.current.sessions, 3)
    assert.ok(dashboard.nextFocusCoach.length >= 1)

    // Filtering by difficulty & range
    const filtered = buildTelemetryDashboard(sessions, submissions, {
      nowMs,
      filters: { range: '7d', difficulty: 'Hard' },
    })
    assert.equal(filtered.overview.totalSessions, 1)
    assert.equal(filtered.availableFilters.difficulties.includes('Easy'), true)
  })
})
