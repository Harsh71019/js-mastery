import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  canonicalizeComplexity,
  compareComplexity,
  gradeComplexity,
  isValidBigOString,
  normalizeComplexityKey,
} from '../utils/complexity'
import { SubmissionComplexitySchema } from '../types/schemas/submissionSchemas'
import { validateProblem } from '../utils/problem-validation'
import { buildTelemetryDashboard, type TelemetrySubmissionDoc } from '../services/telemetryService'
import { Verdict } from '../constants'

describe('Complexity Grader Utility', () => {
  test('normalizes unicode superscripts, spacing, and multiplication symbols', () => {
    assert.equal(normalizeComplexityKey('O(n²)'), 'o(n^2)')
    assert.equal(normalizeComplexityKey('O(2ⁿ)'), 'o(2^n)')
    assert.equal(normalizeComplexityKey('O(m × n)'), 'o(m * n)')
    assert.equal(normalizeComplexityKey('O(N * log N)'), 'o(n log n)')
    assert.equal(canonicalizeComplexity('O(n²)'), 'O(n^2)')
    assert.equal(canonicalizeComplexity('O(n * m)'), 'O(m * n)')
  })

  test('validates Big-O format strings', () => {
    assert.equal(isValidBigOString('O(n)'), true)
    assert.equal(isValidBigOString('O(n log n)'), true)
    assert.equal(isValidBigOString('O(V + E)'), true)
    assert.equal(isValidBigOString('linear'), false)
    assert.equal(isValidBigOString(''), false)
    assert.equal(isValidBigOString(null), false)
  })

  test('compares selected vs optimal complexity accurately (correct, suboptimal, incorrect)', () => {
    assert.equal(compareComplexity('O(n)', 'O(n)'), 'correct')
    assert.equal(compareComplexity('O(n²)', 'O(n^2)'), 'correct')
    assert.equal(compareComplexity('O(n * m)', 'O(m * n)'), 'correct')
    assert.equal(compareComplexity('O(n^2)', 'O(n)'), 'suboptimal')
    assert.equal(compareComplexity('O(n log n)', 'O(n)'), 'suboptimal')
    assert.equal(compareComplexity('O(1)', 'O(n)'), 'incorrect')
    assert.equal(compareComplexity('O(log n)', 'O(n)'), 'incorrect')
  })

  test('grades time and space complexity together and includes explanation', () => {
    const exact = gradeComplexity({
      selectedTime: 'O(n)',
      selectedSpace: 'O(1)',
      optimalTime: 'O(n)',
      optimalSpace: 'O(1)',
      explanation: 'Single pass with two pointers.',
    })
    assert.equal(exact.bothCorrect, true)
    assert.equal(exact.timeStatus, 'correct')
    assert.equal(exact.spaceStatus, 'correct')
    assert.equal(exact.explanation, 'Single pass with two pointers.')

    const suboptimal = gradeComplexity({
      selectedTime: 'O(n^2)',
      selectedSpace: 'O(n)',
      optimalTime: 'O(n)',
      optimalSpace: 'O(n)',
    })
    assert.equal(suboptimal.bothCorrect, false)
    assert.equal(suboptimal.timeCorrect, false)
    assert.equal(suboptimal.timeStatus, 'suboptimal')
    assert.equal(suboptimal.spaceCorrect, true)
    assert.equal(suboptimal.spaceStatus, 'correct')
    assert.ok(suboptimal.explanation.includes('O(n)'))
  })
})

describe('Complexity Schemas & Problem Validation', () => {
  test('SubmissionComplexitySchema validates required Big-O selections', () => {
    const ok = SubmissionComplexitySchema.safeParse({
      selectedTimeComplexity: 'O(n)',
      selectedSpaceComplexity: 'O(1)',
    })
    assert.equal(ok.success, true)

    const missing = SubmissionComplexitySchema.safeParse({
      selectedTimeComplexity: '',
      selectedSpaceComplexity: 'O(1)',
    })
    assert.equal(missing.success, false)
  })

  test('validateProblem validates optional complexity fields on coding problems', () => {
    const baseCoding = {
      id: 'two-sum-test',
      title: 'Two Sum Test',
      type: 'coding',
      category: 'arrays',
      difficulty: 'Easy',
      description: 'Find two numbers summing to target',
      patternTag: 'Hash Map',
      patternExplanation: 'Store seen numbers in a map',
      estimatedMinutes: 10,
      functionName: 'twoSum',
      starterCode: 'function twoSum(nums, target) {}',
      solution: 'function twoSum(nums, target) { return [0, 1]; }',
      skeletonHint: 'Use a Map',
      whatShouldHappen: ['Return indices'],
      traceTable: { inputLabel: 'nums = [2,7]', columns: ['i'], rows: [[0]] },
      tests: [
        { input: [[2, 7], 9], expected: [0, 1] },
        { input: [[3, 2, 4], 6], expected: [1, 2] },
        { input: [[3, 3], 6], expected: [0, 1] },
        { input: [[1, 5], 6], expected: [0, 1] },
      ],
    }

    const validErrors = validateProblem({
      ...baseCoding,
      optimalTimeComplexity: 'O(n)',
      optimalSpaceComplexity: 'O(n)',
      complexityExplanation: 'One pass with a hash map.',
    })
    assert.equal(validErrors.length, 0)

    const invalidErrors = validateProblem({
      ...baseCoding,
      optimalTimeComplexity: 'linear',
      optimalSpaceComplexity: 'constant',
      complexityExplanation: '   ',
    })
    assert.ok(invalidErrors.some((e) => e.field === 'optimalTimeComplexity'))
    assert.ok(invalidErrors.some((e) => e.field === 'optimalSpaceComplexity'))
    assert.ok(invalidErrors.some((e) => e.field === 'complexityExplanation'))
  })
})

describe('Telemetry Complexity Accuracy Aggregation', () => {
  test('aggregates time, space, and overall Big-O quiz accuracy', () => {
    const submissions: TelemetrySubmissionDoc[] = [
      {
        problemId: 'p1',
        submissionId: 's1',
        verdict: Verdict.Accepted,
        submittedAt: '2026-12-29T10:00:00.000Z',
        selectedTimeComplexity: 'O(n)',
        selectedSpaceComplexity: 'O(1)',
        timeComplexityCorrect: true,
        spaceComplexityCorrect: true,
        complexityCorrect: true,
      },
      {
        problemId: 'p2',
        submissionId: 's2',
        verdict: Verdict.Accepted,
        submittedAt: '2026-12-29T11:00:00.000Z',
        selectedTimeComplexity: 'O(n^2)',
        selectedSpaceComplexity: 'O(1)',
        timeComplexityCorrect: false,
        spaceComplexityCorrect: true,
        complexityCorrect: false,
      },
      {
        problemId: 'p3',
        submissionId: 's3',
        verdict: Verdict.Accepted,
        submittedAt: '2026-12-29T12:00:00.000Z',
        // Not graded yet
      },
    ]

    const dashboard = buildTelemetryDashboard([], submissions)
    assert.equal(dashboard.complexity.totalGraded, 2)
    assert.equal(dashboard.complexity.bothCorrect, 1)
    assert.equal(dashboard.complexity.timeCorrect, 1)
    assert.equal(dashboard.complexity.spaceCorrect, 2)
    assert.equal(dashboard.complexity.accuracyRate, 50)
    assert.equal(dashboard.complexity.timeAccuracyRate, 50)
    assert.equal(dashboard.complexity.spaceAccuracyRate, 100)
    assert.equal(dashboard.overview.complexityAccuracyRate, 50)
  })
})
