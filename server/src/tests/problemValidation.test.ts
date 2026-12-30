import test, { describe } from 'node:test'
import assert from 'node:assert'
import { validateProblem } from '../utils/problem-validation'
import { CreateProblemSchema, PatchProblemSchema, ProblemListQuerySchema } from '../types/schemas/problemSchemas'
import { SolveBodySchema, AttemptBodySchema } from '../types/schemas/progressSchemas'
import { CreateSubmissionSchema } from '../types/schemas/submissionSchemas'
import { Problem } from '../models/Problem'

describe('Problem Validation (validateProblem)', () => {
  test('validates valid coding problem successfully', () => {
    const validCoding = {
      id: 'sum-numbers',
      title: 'Sum Numbers',
      type: 'coding',
      category: 'basic-loops',
      difficulty: 'Easy',
      description: 'Sum all numbers in array',
      patternTag: 'Accumulator',
      patternExplanation: 'Accumulate sum in a variable',
      estimatedMinutes: 10,
      functionName: 'sumNumbers',
      starterCode: 'function sumNumbers(arr) {}',
      solution: 'function sumNumbers(arr) { return arr.reduce((a, b) => a + b, 0); }',
      skeletonHint: 'Initialize sum to 0',
      whatShouldHappen: ['Return total sum of array'],
      traceTable: {
        inputLabel: 'arr = [1, 2, 3]',
        columns: ['i', 'sum'],
        rows: [[0, 1], [1, 3], [2, 6]],
      },
      tests: [
        { input: [[]], expected: 0 },
        { input: [[1, 2]], expected: 3 },
        { input: [[-1, 1]], expected: 0 },
        { input: [[10, 20, 30]], expected: 60 },
      ],
    }

    const errors = validateProblem(validCoding)
    assert.strictEqual(errors.length, 0)
  })

  test('rejects coding problem with fewer than 4 test cases', () => {
    const invalid = {
      id: 'test-prob',
      title: 'Test',
      type: 'coding',
      category: 'basic-loops',
      difficulty: 'Easy',
      description: 'Desc',
      patternTag: 'Tag',
      patternExplanation: 'Expl',
      estimatedMinutes: 5,
      functionName: 'fn',
      starterCode: 'code',
      solution: 'sol',
      skeletonHint: 'hint',
      whatShouldHappen: ['action'],
      traceTable: { inputLabel: 'in', columns: ['a'], rows: [[1]] },
      tests: [{ input: [1], expected: 1 }],
    }

    const errors = validateProblem(invalid)
    const testError = errors.find((e) => e.field === 'tests')
    assert.ok(testError)
  })

  test('validates valid MCQ problem successfully', () => {
    const validMcq = {
      id: 'mcq-1',
      title: 'What does typeof null return?',
      type: 'mcq',
      category: 'js-pro',
      difficulty: 'Easy',
      description: 'Understanding JS types',
      patternTag: 'Type Coercion',
      patternExplanation: 'JS typeof quirks',
      estimatedMinutes: 2,
      options: ['"null"', '"undefined"', '"object"', '"number"'],
      correctIndex: 2,
      explanation: 'In JavaScript, typeof null returns "object" due to a legacy bug in first JS implementation.',
    }

    const errors = validateProblem(validMcq)
    assert.strictEqual(errors.length, 0)
  })

  test('rejects MCQ problem with out-of-bounds correctIndex', () => {
    const invalidMcq = {
      id: 'mcq-2',
      title: 'MCQ out of bounds',
      type: 'mcq',
      category: 'js-pro',
      difficulty: 'Easy',
      description: 'Desc',
      patternTag: 'Tag',
      patternExplanation: 'Expl',
      estimatedMinutes: 2,
      options: ['Option A', 'Option B'],
      correctIndex: 5,
      explanation: 'Explanation',
    }

    const errors = validateProblem(invalidMcq)
    const idxError = errors.find((e) => e.field === 'correctIndex')
    assert.ok(idxError)
  })

  test('validates valid Trick problem successfully', () => {
    const validTrick = {
      id: 'trick-1',
      title: 'Array sorting gotcha',
      type: 'trick',
      category: 'tricky-patterns',
      difficulty: 'Medium',
      patternTag: 'Array Sorting',
      patternExplanation: 'Default array sort coerces elements to strings',
      estimatedMinutes: 3,
      codeSnippet: '[10, 2, 5].sort();',
      options: ['[2, 5, 10]', '[10, 2, 5]', '[2, 10, 5]', 'TypeError'],
      correctIndex: 1,
      gotchaExplanation: 'Default sort converts elements to strings, and "10" comes before "2".',
    }

    const errors = validateProblem(validTrick)
    assert.strictEqual(errors.length, 0)
  })

  test('validates coding problem with multi-approach progression and preserves approaches in Mongoose + Zod', () => {
    const withApproaches = {
      id: 'two-sum-demo',
      title: 'Two Sum Demo',
      type: 'coding' as const,
      category: 'arrays',
      difficulty: 'Easy' as const,
      description: 'Find two indices that sum to target',
      patternTag: 'Hash Map',
      patternExplanation: 'Use hash map for O(1) complement lookup',
      estimatedMinutes: 10,
      functionName: 'twoSum',
      starterCode: 'function twoSum(nums, target) {}',
      solution: 'function twoSum(nums, target) { return []; }',
      skeletonHint: 'Use a Map',
      whatShouldHappen: ['Return matching pair of indices'],
      traceTable: {
        inputLabel: 'nums = [2, 7], target = 9',
        columns: ['i', 'map'],
        rows: [[0, '{2:0}']],
      },
      tests: [
        { input: [[2, 7], 9], expected: [0, 1] },
        { input: [[3, 2, 4], 6], expected: [1, 2] },
        { input: [[3, 3], 6], expected: [0, 1] },
        { input: [[1, 5, 9], 10], expected: [0, 2] },
      ],
      approaches: [
        {
          name: 'Brute Force',
          intuition: 'Check all pairs with nested loops.',
          timeComplexity: 'O(n^2)',
          spaceComplexity: 'O(1)',
          keyInvariant: 'Tests all pairs (i, j) with i < j.',
          code: 'function twoSum(nums, target) { return []; }',
        },
        {
          name: 'Optimal (Hash Map)',
          intuition: 'Store seen values in a Map.',
          timeComplexity: 'O(n)',
          spaceComplexity: 'O(n)',
          keyInvariant: 'Map contains all previously seen elements.',
          code: 'function twoSum(nums, target) { return []; }',
        },
      ],
    }

    assert.strictEqual(validateProblem(withApproaches).length, 0)
    assert.strictEqual(CreateProblemSchema.safeParse(withApproaches).success, true)
    assert.strictEqual(
      PatchProblemSchema.safeParse({ approaches: withApproaches.approaches }).success,
      true,
    )

    const doc = new Problem(withApproaches)
    const obj = doc.toObject()
    assert.strictEqual(obj.approaches?.length, 2)
    assert.strictEqual(obj.approaches?.[0]?.name, 'Brute Force')
    assert.strictEqual(obj.approaches?.[1]?.timeComplexity, 'O(n)')

    // Backward compatibility: omitting approaches leaves it undefined
    const { approaches: _omit, ...singleSolution } = withApproaches
    const singleDoc = new Problem(singleSolution)
    assert.strictEqual(singleDoc.toObject().approaches, undefined)
  })

  test('rejects invalid approaches entries in validateProblem and Zod', () => {
    const base = {
      id: 'bad-approaches',
      title: 'Bad Approaches',
      type: 'coding',
      category: 'arrays',
      difficulty: 'Easy',
      description: 'Desc',
      patternTag: 'Hash Map',
      patternExplanation: 'Expl',
      estimatedMinutes: 10,
      functionName: 'fn',
      starterCode: 'function fn() {}',
      solution: 'function fn() {}',
      skeletonHint: 'hint',
      whatShouldHappen: ['step'],
      traceTable: { inputLabel: 'in', columns: ['i'], rows: [[0]] },
      tests: [
        { input: [1], expected: 1 },
        { input: [2], expected: 2 },
        { input: [3], expected: 3 },
        { input: [4], expected: 4 },
      ],
    }

    const emptyErrors = validateProblem({ ...base, approaches: [] })
    assert.ok(emptyErrors.some((e) => e.field === 'approaches'))
    assert.strictEqual(CreateProblemSchema.safeParse({ ...base, approaches: [] }).success, false)

    const badFieldsErrors = validateProblem({
      ...base,
      approaches: [
        {
          name: '',
          intuition: 'Valid intuition',
          timeComplexity: 'quadratic',
          spaceComplexity: 'constant',
          keyInvariant: '',
          code: 'function fn() {}',
        },
      ],
    })
    assert.ok(badFieldsErrors.some((e) => e.field === 'approaches[0].name'))
    assert.ok(badFieldsErrors.some((e) => e.field === 'approaches[0].timeComplexity'))
    assert.ok(badFieldsErrors.some((e) => e.field === 'approaches[0].spaceComplexity'))
    assert.ok(badFieldsErrors.some((e) => e.field === 'approaches[0].keyInvariant'))
  })

  test('validates debug problem type across validateProblem, Zod schemas, and Mongoose', () => {
    const validDebug = {
      id: 'debug-demo-bug',
      title: 'Debug Demo Bug',
      type: 'debug' as const,
      category: 'sliding-window',
      difficulty: 'Medium' as const,
      description: 'Fix the off-by-one bug.',
      patternTag: 'Off-by-One',
      patternExplanation: 'Boundary condition check.',
      estimatedMinutes: 12,
      functionName: 'fixMe',
      starterCode: 'function fixMe(n) {\n  return n + 1;\n}',
      solution: 'function fixMe(n) {\n  return n;\n}',
      skeletonHint: 'Check the return value.',
      whatShouldHappen: ['Return n without adding 1'],
      traceTable: {
        inputLabel: 'n = 5',
        columns: ['n', 'result'],
        rows: [[5, 5]],
      },
      tests: [
        { input: [1], expected: 1 },
        { input: [2], expected: 2 },
        { input: [3], expected: 3 },
        { input: [4], expected: 4 },
      ],
    }

    assert.strictEqual(validateProblem(validDebug).length, 0)
    assert.strictEqual(CreateProblemSchema.safeParse(validDebug).success, true)
    assert.strictEqual(ProblemListQuerySchema.safeParse({ type: 'debug' }).success, true)
    assert.strictEqual(SolveBodySchema.safeParse({ type: 'debug' }).success, true)
    assert.strictEqual(AttemptBodySchema.safeParse({ type: 'debug' }).success, true)
    assert.strictEqual(
      CreateSubmissionSchema.safeParse({
        verdict: 'accepted',
        code: validDebug.solution,
        diffLines: 1,
        timeToDiagnoseMs: 42_000,
      }).success,
      true,
    )

    const doc = new Problem(validDebug)
    assert.strictEqual(doc.type, 'debug')
    assert.strictEqual(doc.validateSync(), undefined)

    // Rejects debug problem where starterCode equals solution
    const identicalErrors = validateProblem({
      ...validDebug,
      starterCode: validDebug.solution,
    })
    assert.ok(identicalErrors.some((e) => e.field === 'starterCode'))
  })

  test('validates UI sandbox problem in validateProblem, Zod, and Mongoose round-trip', () => {
    const validUi = {
      id: 'ui-demo-tabs',
      title: 'Demo Accessible Tabs',
      type: 'ui' as const,
      category: 'ui-components',
      difficulty: 'Easy' as const,
      description: 'Build accessible tabs',
      patternTag: 'ARIA Tabs',
      patternExplanation: 'Manage aria-selected and roving tabindex',
      estimatedMinutes: 15,
      whatShouldHappen: ['Clicking a tab reveals its panel'],
      starterHtml: '<div role="tablist"></div>',
      starterCss: '.tab { color: white; }',
      starterJs: 'console.log("starter");',
      solutionHtml: '<div role="tablist"></div>',
      solutionCss: '.tab { color: white; }',
      solutionJs: 'console.log("solution");',
      uiChecks: [
        { id: 'c1', label: 'Tab exists', testCode: 'if (!document.querySelector("[role=tablist]")) throw new Error("missing");' },
        { id: 'c2', label: 'Renders cleanly', testCode: 'if (!document.body) throw new Error("no body");' },
      ],
    }

    assert.strictEqual(validateProblem(validUi).length, 0)
    assert.strictEqual(CreateProblemSchema.safeParse(validUi).success, true)
    assert.strictEqual(ProblemListQuerySchema.safeParse({ type: 'ui' }).success, true)
    assert.strictEqual(ProblemListQuerySchema.safeParse({ type: 'practice' }).success, true)

    const doc = new Problem(validUi)
    const obj = doc.toObject()
    assert.strictEqual(obj.type, 'ui')
    assert.strictEqual(obj.uiChecks?.length, 2)
    assert.strictEqual(obj.starterHtml, validUi.starterHtml)
  })

  test('rejects invalid UI sandbox problem missing HTML/JS or insufficient uiChecks', () => {
    const invalidUi = {
      id: 'ui-bad',
      title: 'Bad UI',
      type: 'ui',
      category: 'ui-components',
      difficulty: 'Easy',
      description: 'Desc',
      patternTag: 'Tag',
      patternExplanation: 'Expl',
      estimatedMinutes: 10,
      whatShouldHappen: ['step'],
      starterHtml: '',
      starterJs: 'const x = 1;',
      solutionHtml: '<div></div>',
      solutionJs: '',
      uiChecks: [{ id: 'only-one', label: 'One', testCode: 'return true;' }],
    }

    const errors = validateProblem(invalidUi)
    assert.ok(errors.some((e) => e.field === 'starterHtml'))
    assert.ok(errors.some((e) => e.field === 'solutionJs'))
    assert.ok(errors.some((e) => e.field === 'uiChecks'))
  })
})
