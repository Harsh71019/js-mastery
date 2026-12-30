import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { CreateProblemSchema, FollowUpSchema } from '../types/schemas/problemSchemas'
import { FollowUpProgressBodySchema } from '../types/schemas/progressSchemas'
import { UpsertCodingSessionSchema } from '../types/schemas/telemetrySchemas'
import { validateProblem } from '../utils/problem-validation'
import { buildTelemetryDashboard, type TelemetrySessionDoc } from '../services/telemetryService'
import { serializeProgress } from '../utils/serializeProgress'

const baseCodingProblem = {
  id: 'two-sum-followup-test',
  title: 'Two Sum Follow-Up Test',
  type: 'coding' as const,
  category: 'arrays',
  difficulty: 'Easy' as const,
  description: 'Find two numbers that sum to target.',
  patternTag: 'Hash Map',
  patternExplanation: 'Use a Map for O(1) lookup.',
  estimatedMinutes: 10,
  functionName: 'twoSum',
  whatShouldHappen: ['Store seen values in a Map'],
  starterCode: 'function twoSum(nums, target) {}',
  solution: 'function twoSum(nums, target) { return [0, 1]; }',
  skeletonHint: 'const map = new Map()',
  traceTable: { inputLabel: '[2,7], 9', columns: ['i', 'val'], rows: [{ i: 0, val: 2 }] },
  tests: [
    { input: [[2, 7], 9], expected: [0, 1] },
    { input: [[3, 2, 4], 6], expected: [1, 2] },
    { input: [[3, 3], 6], expected: [0, 1] },
    { input: [[1, 2, 3], 5], expected: [1, 2] },
  ],
  optimalTimeComplexity: 'O(n)',
  optimalSpaceComplexity: 'O(n)',
  complexityExplanation: 'Single pass hash map.',
}

const makeSession = (overrides: Partial<TelemetrySessionDoc> = {}): TelemetrySessionDoc => ({
  sessionId: 'sess-1',
  problemId: 'two-sum',
  problemTitle: 'Two Sum',
  category: 'arrays',
  difficulty: 'Easy',
  patternTag: 'Hash Map',
  mode: 'practice',
  startedAt: '2026-04-10T10:00:00.000Z',
  endedAt: '2026-04-10T10:10:00.000Z',
  activeDurationMs: 120_000,
  totalDurationMs: 180_000,
  keystrokeCount: 150,
  pasteCount: 0,
  pasteCharsTotal: 0,
  resetCount: 0,
  formatCount: 0,
  copyCount: 0,
  finalCodeLines: 12,
  finalCodeChars: 240,
  peakCodeChars: 240,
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
  runCount: 2,
  submitCount: 1,
  runsPassedCount: 1,
  runsFailedCount: 1,
  verdicts: ['Accepted'],
  errorTypes: [],
  solved: true,
  solvedIndependently: true,
  ...overrides,
})

describe('Multi-Stage Interviewer Follow-Up Escalation Drills', () => {
  it('validates Problem followUps with Zod and validateProblem', () => {
    const validFollowUp = {
      prompt: 'Now count all duplicate pairs in a single O(n) pass.',
      constraintHint: 'Store frequencies in the Map instead of a single index.',
      optimalComplexity: 'Time: O(n), Space: O(n)',
      tests: [{ input: [[2, 2, 2], 4, true], expected: 3 }],
    }

    assert.equal(FollowUpSchema.safeParse(validFollowUp).success, true)

    const parsedProblem = CreateProblemSchema.safeParse({
      ...baseCodingProblem,
      followUps: [validFollowUp],
    })
    assert.equal(parsedProblem.success, true)

    const validationErrors = validateProblem({
      ...baseCodingProblem,
      followUps: [validFollowUp],
    })
    assert.deepEqual(validationErrors, [])
  })

  it('rejects malformed followUps in Zod and validateProblem', () => {
    const invalidFollowUp = {
      prompt: '',
      constraintHint: 'hint',
      optimalComplexity: 'O(n)',
      tests: [],
    }

    assert.equal(FollowUpSchema.safeParse(invalidFollowUp).success, false)

    const errors = validateProblem({
      ...baseCodingProblem,
      followUps: [invalidFollowUp],
    })
    assert.ok(errors.some((e) => e.field === 'followUps[0].prompt'))
    assert.ok(errors.some((e) => e.field === 'followUps[0].tests'))
  })

  it('validates FollowUpProgressBodySchema and UpsertCodingSessionSchema follow-up fields', () => {
    assert.equal(
      FollowUpProgressBodySchema.safeParse({
        followUpIndex: 0,
        passed: true,
        executionTimeMs: 2.5,
      }).success,
      true,
    )
    assert.equal(
      FollowUpProgressBodySchema.safeParse({
        followUpIndex: -1,
        passed: true,
      }).success,
      false,
    )

    const sessionParsed = UpsertCodingSessionSchema.parse({
      problemId: 'two-sum',
      startedAt: '2026-04-10T10:00:00.000Z',
      endedAt: '2026-04-10T10:05:00.000Z',
      followUpUnlocked: true,
      followUpAttempts: 3,
      followUpPassedCount: 1,
      followUpSolved: true,
    })
    assert.equal(sessionParsed.followUpUnlocked, true)
    assert.equal(sessionParsed.followUpAttempts, 3)
    assert.equal(sessionParsed.followUpPassedCount, 1)
    assert.equal(sessionParsed.followUpSolved, true)
  })

  it('aggregates follow-up pass rate and completion rate in telemetry dashboard', () => {
    const sessions: TelemetrySessionDoc[] = [
      makeSession({
        sessionId: 's1',
        followUpUnlocked: true,
        followUpAttempts: 2,
        followUpPassedCount: 1,
        followUpSolved: true,
      }),
      makeSession({
        sessionId: 's2',
        problemId: 'two-pointer-2',
        followUpUnlocked: true,
        followUpAttempts: 2,
        followUpPassedCount: 0,
        followUpSolved: false,
      }),
      makeSession({
        sessionId: 's3',
        problemId: 'sliding-window-1',
        followUpUnlocked: false,
        followUpAttempts: 0,
        followUpPassedCount: 0,
        followUpSolved: false,
      }),
    ]

    const dashboard = buildTelemetryDashboard(sessions, [])
    assert.equal(dashboard.followUps.totalUnlocked, 2)
    assert.equal(dashboard.followUps.totalAttemptedSessions, 2)
    assert.equal(dashboard.followUps.totalAttempts, 4)
    assert.equal(dashboard.followUps.totalPassed, 1)
    assert.equal(dashboard.followUps.sessionsPassed, 1)
    assert.equal(dashboard.followUps.passRate, 25)
    assert.equal(dashboard.followUps.completionRate, 50)
    assert.equal(dashboard.overview.followUpPassRate, 25)
    assert.equal(dashboard.recentSessions[0]?.followUpSolved, true)
    assert.equal(dashboard.recentSessions[0]?.followUpAttempts, 2)
  })

  it('preserves follow-up progress fields in serializeProgress', () => {
    const serialized = serializeProgress(
      { currentStreak: 3, longestStreak: 5 },
      [
        {
          problemId: 'two-sum',
          solvedAt: '2026-04-10T10:00:00.000Z',
          attempts: 2,
          followUpAttempts: 3,
          followUpPassedCount: 1,
          completedFollowUps: [0],
          lastFollowUpAt: '2026-04-10T10:08:00.000Z',
        },
      ],
    ) as {
      solvedProblems: Record<string, Record<string, unknown>>
    }

    const entry = serialized.solvedProblems['two-sum']!
    assert.equal(entry.followUpAttempts, 3)
    assert.equal(entry.followUpPassedCount, 1)
    assert.deepEqual(entry.completedFollowUps, [0])
    assert.equal(entry.lastFollowUpAt, '2026-04-10T10:08:00.000Z')
  })
})
