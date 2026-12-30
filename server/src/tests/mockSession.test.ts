import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  StartMockSessionSchema,
  CheckpointMockSessionSchema,
  SubmitMockSessionSchema,
} from '../types/schemas/mockSessionSchemas'
import {
  computeMockScorecard,
  defaultChecklist,
  defaultTelemetry,
  selectMockProblems,
  type CandidateProblem,
} from '../utils/mockSession'
import { sanitizeProblemForSession } from '../services/mockSessionService'
import type { IMockSession } from '../models/MockSession'
import type { TelemetrySessionDoc } from '../services/telemetryService'

const sampleCandidates: CandidateProblem[] = [
  {
    id: 'two-sum',
    title: 'Two Sum',
    type: 'coding',
    category: 'arrays',
    difficulty: 'Easy',
    patternTag: 'Hash Map',
    companies: ['google', 'amazon'],
    estimatedMinutes: 15,
  },
  {
    id: 'lru-cache',
    title: 'LRU Cache',
    type: 'coding',
    category: 'design',
    difficulty: 'Medium',
    patternTag: 'Hash Map',
    companies: ['meta', 'google'],
    estimatedMinutes: 25,
  },
  {
    id: 'sliding-window-max',
    title: 'Sliding Window Maximum',
    type: 'coding',
    category: 'sliding-window',
    difficulty: 'Hard',
    patternTag: 'Sliding Window',
    companies: ['amazon'],
    estimatedMinutes: 35,
  },
  {
    id: 'js-closure-mcq',
    title: 'Closure MCQ',
    type: 'mcq',
    category: 'js-core',
    difficulty: 'Easy',
    patternTag: 'Closures',
    companies: ['google'],
    estimatedMinutes: 5,
  },
]

describe('MockSession Schemas', () => {
  test('validates StartMockSessionSchema with defaults and bounds', () => {
    const ok = StartMockSessionSchema.safeParse({
      mode: 'mock_interview',
      company: 'google',
      difficulty: 'Medium',
      problemCount: 2,
    })
    assert.equal(ok.success, true)
    if (ok.success) {
      assert.equal(ok.data.preferUnseen, true)
    }

    const invalidMode = StartMockSessionSchema.safeParse({ mode: 'speedrun' })
    assert.equal(invalidMode.success, false)

    const tooMany = StartMockSessionSchema.safeParse({ mode: 'oa', problemCount: 10 })
    assert.equal(tooMany.success, false)
  })

  test('validates CheckpointMockSessionSchema and rejects unknown telemetry keys', () => {
    const ok = CheckpointMockSessionSchema.safeParse({
      problemId: 'two-sum',
      code: 'function twoSum(nums, target) { return [0, 1] }',
      checklist: { clarify: true, bruteForce: true },
      telemetry: { firstKeystrokeMs: 25000, runCount: 2, runsPassedCount: 1, runsFailedCount: 1 },
    })
    assert.equal(ok.success, true)

    const bad = CheckpointMockSessionSchema.safeParse({
      problemId: 'two-sum',
      telemetry: { unknownField: 123 },
    })
    assert.equal(bad.success, false)
  })

  test('validates SubmitMockSessionSchema with optional problems array', () => {
    const ok = SubmitMockSessionSchema.safeParse({
      endedReason: 'submitted',
      problems: [
        {
          problemId: 'two-sum',
          result: {
            submitted: true,
            verdict: 'accepted',
            passedTests: 8,
            totalTests: 8,
            hiddenTestsPassed: 5,
            hiddenTestsTotal: 5,
            executionTimeMs: 4.2,
          },
        },
      ],
    })
    assert.equal(ok.success, true)
  })
})

describe('MockSession Problem Selection', () => {
  test('filters out non-coding problems and matches company/difficulty/patternTag', () => {
    const selected = selectMockProblems(sampleCandidates, new Set(), {
      problemCount: 3,
      preferUnseen: true,
      company: 'Google',
      rng: () => 0.1,
    })
    assert.equal(selected.length, 2)
    assert.ok(selected.every((p) => p.type === 'coding'))
    assert.ok(selected.every((p) => p.companies?.includes('google')))
  })

  test('prioritizes unseen problems and backfills from solved problems if needed', () => {
    const solvedIds = new Set(['two-sum'])
    const oneProblem = selectMockProblems(sampleCandidates, solvedIds, {
      problemCount: 1,
      preferUnseen: true,
      company: 'google',
      rng: () => 0.5,
    })
    assert.equal(oneProblem.length, 1)
    assert.equal(oneProblem[0]?.id, 'lru-cache')

    const twoProblems = selectMockProblems(sampleCandidates, solvedIds, {
      problemCount: 2,
      preferUnseen: true,
      company: 'google',
      rng: () => 0.5,
    })
    assert.equal(twoProblems.length, 2)
    assert.equal(twoProblems[0]?.id, 'lru-cache')
    assert.equal(twoProblems[1]?.id, 'two-sum')
  })
})

describe('MockSession Strict Spoiler Sanitization', () => {
  test('strips solution, skeletonHint, patternTag, traceTable, and hidden tests while active', () => {
    const raw = {
      id: 'two-sum',
      title: 'Two Sum',
      type: 'coding',
      category: 'arrays',
      difficulty: 'Easy',
      description: 'Find indices',
      patternTag: 'Hash Map',
      patternExplanation: 'Use a map',
      estimatedMinutes: 15,
      starterCode: 'function twoSum() {}',
      solution: 'function twoSum() { return [0,1] }',
      skeletonHint: 'const map = new Map()',
      traceTable: { inputLabel: 'x', columns: ['i'], rows: [[0]] },
      tests: [
        { input: [[2, 7], 9], expected: [0, 1], hidden: false },
        { input: [[3, 3], 6], expected: [0, 1], hidden: true },
      ],
    }

    const active = sanitizeProblemForSession(raw, true)
    assert.equal(active.solution, undefined)
    assert.equal(active.skeletonHint, undefined)
    assert.equal(active.patternTag, undefined)
    assert.equal(active.patternExplanation, undefined)
    assert.equal(active.traceTable, undefined)
    assert.equal((active.tests as unknown[]).length, 1)
    assert.equal(active.visibleTestCount, 1)
    assert.equal(active.totalTestCount, 2)

    const completed = sanitizeProblemForSession(raw, false)
    assert.equal(completed.solution, raw.solution)
    assert.equal(completed.skeletonHint, raw.skeletonHint)
    assert.equal(completed.patternTag, 'Hash Map')
    assert.equal((completed.tests as unknown[]).length, 2)
  })
})

describe('MockSession FAANG Scorecard Grading Engine', () => {
  test('awards Strong Hire for clean independent solve with strong edge cases and checklist', () => {
    const startedAt = '2026-12-29T10:00:00.000Z'
    const endedAt = '2026-12-29T10:32:00.000Z'

    const session: Pick<IMockSession, 'durationMinutes' | 'startedAt' | 'endedAt' | 'problems'> = {
      durationMinutes: 45,
      startedAt,
      endedAt,
      problems: [
        {
          problemId: 'lru-cache',
          title: 'LRU Cache',
          difficulty: 'Medium',
          category: 'design',
          patternTag: 'Hash Map',
          companies: ['google'],
          estimatedMinutes: 25,
          codingSessionId: 'cs-1',
          code: 'class LRUCache {}',
          checklist: {
            clarify: true,
            bruteForce: true,
            optimize: true,
            code: true,
            edgeCases: true,
            dryRun: true,
          },
          telemetry: {
            ...defaultTelemetry(),
            firstKeystrokeMs: 45_000,
            activeDurationMs: 1_800_000,
            runCount: 4,
            runsPassedCount: 3,
            runsFailedCount: 1,
            customTestCasesAdded: 2,
          },
          result: {
            submitted: true,
            verdict: 'accepted',
            passedTests: 10,
            totalTests: 10,
            hiddenTestsPassed: 6,
            hiddenTestsTotal: 6,
            executionTimeMs: 3.5,
          },
        },
      ],
    }

    const scorecard = computeMockScorecard(session)
    assert.equal(scorecard.problemsSolved, 1)
    assert.equal(scorecard.totalProblems, 1)
    assert.equal(scorecard.hireRecommendation, 'Strong Hire')
    assert.ok(scorecard.overallScore >= 85, `Expected >= 85, got ${scorecard.overallScore}`)
    assert.equal(scorecard.metrics.passRatePct, 100)
    assert.equal(scorecard.metrics.independenceScore, 100)
    assert.equal(scorecard.metrics.edgeCaseCoveragePct, 100)
    assert.equal(scorecard.metrics.runFailRatio, 0.25)
    assert.equal(scorecard.metrics.checklistCompletionPct, 100)
    assert.ok(scorecard.strengths.length > 0)
  })

  test('enriches metrics from linked CodingSession telemetry and grades weak performance as No Hire', () => {
    const startedAt = '2026-12-29T10:00:00.000Z'
    const endedAt = '2026-12-29T11:00:00.000Z'

    const linkedSession: TelemetrySessionDoc = {
      sessionId: 'cs-oa-1',
      problemId: 'sliding-window-max',
      startedAt,
      endedAt,
      activeDurationMs: 3_000_000,
      totalDurationMs: 3_600_000,
      firstKeystrokeMs: 2_000,
      keystrokeCount: 180,
      pasteCount: 4,
      pasteCharsTotal: 300,
      resetCount: 1,
      formatCount: 0,
      copyCount: 0,
      finalCodeLines: 20,
      finalCodeChars: 500,
      peakCodeChars: 500,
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
      tabSwitchCount: 5,
      runCount: 5,
      submitCount: 1,
      runsPassedCount: 1,
      runsFailedCount: 4,
      verdicts: ['Wrong Answer'],
      errorTypes: ['WrongAnswer'],
      solved: false,
      solvedIndependently: false,
    }

    const session: Pick<IMockSession, 'durationMinutes' | 'startedAt' | 'endedAt' | 'problems'> = {
      durationMinutes: 60,
      startedAt,
      endedAt,
      problems: [
        {
          problemId: 'sliding-window-max',
          title: 'Sliding Window Maximum',
          difficulty: 'Hard',
          category: 'sliding-window',
          patternTag: 'Sliding Window',
          companies: ['amazon'],
          estimatedMinutes: 35,
          codingSessionId: 'cs-oa-1',
          code: 'function maxSlidingWindow() { return [] }',
          checklist: defaultChecklist(),
          telemetry: defaultTelemetry(),
          result: {
            submitted: true,
            verdict: 'wrong-answer',
            passedTests: 2,
            totalTests: 10,
            hiddenTestsPassed: 0,
            hiddenTestsTotal: 6,
            executionTimeMs: 12.1,
          },
        },
      ],
    }

    const scorecard = computeMockScorecard(session, new Map([['cs-oa-1', linkedSession]]))
    assert.equal(scorecard.problemsSolved, 0)
    assert.equal(scorecard.hireRecommendation, 'No Hire')
    assert.ok(scorecard.overallScore < 55)
    assert.equal(scorecard.metrics.avgTimeToFirstKeystrokeMs, 2_000)
    assert.equal(scorecard.metrics.runFailRatio, 0.8)
    assert.ok(scorecard.metrics.independenceScore < 80)
    assert.ok(scorecard.improvements.length >= 3)
  })
})
