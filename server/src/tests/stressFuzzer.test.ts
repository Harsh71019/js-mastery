import test, { describe } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import ts from 'typescript'

const REPO_ROOT = path.resolve(__dirname, '../../..')
const FUZZER_PATH = path.join(REPO_ROOT, 'client/src/runner/fuzzer.ts')
const STRESS_RUNNER_PATH = path.join(REPO_ROOT, 'client/src/runner/stressRunner.ts')

function loadClientTsModule<T>(filePath: string): T {
  const source = fs.readFileSync(filePath, 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  })
  const mod = { exports: {} as T }
  const fn = new Function('exports', 'require', 'module', outputText)
  fn(mod.exports, require, mod)
  return mod.exports
}

interface FuzzerModule {
  inferArgumentSpecs: (visibleTests: ReadonlyArray<Record<string, unknown>>) => ReadonlyArray<{
    index: number
    kind: string
    allNonNegative?: boolean
    matrixElementKind?: string
    sampleKeys?: readonly string[]
  }>
  generateFuzzSuite: (
    tests: ReadonlyArray<Record<string, unknown>>,
    hasReferenceSolution: boolean,
    options?: { seed?: number; randomCaseCount?: number },
  ) => {
    supported: boolean
    reason?: string
    argSpecs: ReadonlyArray<{ index: number; kind: string }>
    edgeCases: ReadonlyArray<{
      id: string
      label: string
      category: string
      input: readonly unknown[]
      sizeHint: number
    }>
    stressCases: ReadonlyArray<{
      id: string
      label: string
      category: string
      input: readonly unknown[]
      sizeHint: number
    }>
  }
}

interface StressRunnerModule {
  selectSmallestCounterexample: (outcomes: ReadonlyArray<Record<string, unknown>>) => {
    caseId: string
    label: string
    input: readonly unknown[]
    expected: unknown
    actual: unknown
    error: string | null
  } | null
  detectTleWarning: (outcomes: ReadonlyArray<Record<string, unknown>>) => {
    caseId: string
    label: string
    userDurationMs: number
    refDurationMs: number
    slowdownRatio: number
    timedOut: boolean
  } | null
  summarizeStressOutcomes: (
    outcomes: ReadonlyArray<Record<string, unknown>>,
    argSpecs: ReadonlyArray<Record<string, unknown>>,
    totalDurationMs: number,
    compileOrRuntimeError?: string | null,
  ) => {
    verdict: string
    passedEdgeCases: number
    totalEdgeCases: number
    passedStressCases: number
    totalStressCases: number
    skippedCases: number
    smallestCounterexample: Record<string, unknown> | null
    tleWarning: Record<string, unknown> | null
    errorMessage: string | null
  }
  buildStressSandboxHtml: (
    userCode: string,
    referenceSolution: string,
    functionName: string,
    cases: ReadonlyArray<Record<string, unknown>>,
    problemTestRunnerWrapper?: string,
  ) => string
}

const fuzzer = loadClientTsModule<FuzzerModule>(FUZZER_PATH)
const stressRunner = loadClientTsModule<StressRunnerModule>(STRESS_RUNNER_PATH)

async function executeSandboxHtmlInVm(html: string): Promise<{
  messages: Array<Record<string, unknown>>
  windowKeys: string[]
}> {
  const scriptMatches = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/gi)).map((m) => m[1]!)
  const messages: Array<Record<string, unknown>> = []

  const sandboxWindow: Record<string, unknown> = {
    parent: {
      postMessage: (data: Record<string, unknown>) => {
        messages.push(JSON.parse(JSON.stringify(data)) as Record<string, unknown>)
      },
    },
    performance: {
      now: () => performance.now(),
    },
    console: {
      log: () => undefined,
      info: () => undefined,
      warn: () => undefined,
      error: () => undefined,
    },
    structuredClone,
  }
  sandboxWindow.window = sandboxWindow

  const context = vm.createContext(sandboxWindow)
  for (const code of scriptMatches) {
    vm.runInContext(code, context, { timeout: 4000 })
  }

  // Wait briefly for async IIFE in the last script to settle
  for (let i = 0; i < 40; i++) {
    if (messages.some((m) => m.type === 'stress_results')) break
    await new Promise((r) => setTimeout(r, 15))
  }

  return { messages, windowKeys: Object.keys(sandboxWindow) }
}

describe('Edge-Case Fuzzer & Input Shape Inference (fuzzer.ts)', () => {
  test('infers number_array + number multi-arg shape and generates boundary & stress cases', () => {
    const visibleTests = [
      { input: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { input: [[3, 2, 4], 6], expected: [1, 2] },
      { input: [[3, 3], 6], expected: [0, 1] },
    ]

    const suite = fuzzer.generateFuzzSuite(visibleTests, true)
    assert.strictEqual(suite.supported, true)
    assert.strictEqual(suite.argSpecs.length, 2)
    assert.strictEqual(suite.argSpecs[0]?.kind, 'number_array')
    assert.strictEqual(suite.argSpecs[1]?.kind, 'number')

    const labels = suite.edgeCases.map((c) => c.label)
    assert.ok(labels.some((l) => /Empty Array/i.test(l)), 'should include Empty Array')
    assert.ok(labels.some((l) => /Single Element/i.test(l)), 'should include Single Element')
    assert.ok(labels.some((l) => /All Duplicates/i.test(l)), 'should include All Duplicates')
    assert.ok(labels.some((l) => /Negative/i.test(l)), 'should include Negative/Zero')
    assert.ok(labels.some((l) => /Already Sorted/i.test(l)), 'should include Already Sorted')
    assert.ok(labels.some((l) => /Reverse Sorted/i.test(l)), 'should include Reverse Sorted')

    assert.ok(suite.stressCases.length >= 2, 'should generate large-N stress cases')
    assert.ok(
      suite.stressCases.some((c) => c.sizeHint >= 10_000),
      'should include an N >= 10,000 stress input to catch O(N²) TLEs',
    )
  })

  test('infers string, matrix, object, and scalar number shapes accurately', () => {
    const strSpecs = fuzzer.inferArgumentSpecs([
      { input: ['abacaba'], expected: 7 },
      { input: ['racecar'], expected: 7 },
    ])
    assert.strictEqual(strSpecs[0]?.kind, 'string')

    const matSpecs = fuzzer.inferArgumentSpecs([
      {
        input: [
          [
            [1, 2],
            [3, 4],
          ],
        ],
        expected: 10,
      },
    ])
    assert.strictEqual(matSpecs[0]?.kind, 'matrix')
    assert.strictEqual(matSpecs[0]?.matrixElementKind, 'number')

    const objSpecs = fuzzer.inferArgumentSpecs([
      { input: [{ a: 1, b: 2 }], expected: 3 },
      { input: [{ x: 10, y: 20, z: 30 }], expected: 60 },
    ])
    assert.strictEqual(objSpecs[0]?.kind, 'object')

    const numSuite = fuzzer.generateFuzzSuite(
      [
        { input: [5], expected: 15 },
        { input: [10], expected: 55 },
      ],
      true,
    )
    assert.strictEqual(numSuite.supported, true)
    assert.strictEqual(numSuite.argSpecs[0]?.kind, 'number')
    assert.ok(numSuite.stressCases.length >= 1)
  })

  test('ignores hidden tests when inferring input shapes and rejects unsupported problem types', () => {
    const noRef = fuzzer.generateFuzzSuite([{ input: [[1, 2]], expected: 3 }], false)
    assert.strictEqual(noRef.supported, false)

    const evalSuite = fuzzer.generateFuzzSuite(
      [{ input: ['() => 1'], expected: 1, isEval: true }],
      true,
    )
    assert.strictEqual(evalSuite.supported, false)

    const hiddenOnly = fuzzer.generateFuzzSuite(
      [{ input: [[1, 2, 3]], expected: 6, hidden: true }],
      true,
    )
    assert.strictEqual(hiddenOnly.supported, false)
  })
})

describe('Stress Runner Oracle, Counterexample Selection & TLE Detection (stressRunner.ts)', () => {
  test('selectSmallestCounterexample prefers non-stress and smallest input', () => {
    const ce = stressRunner.selectSmallestCounterexample([
      {
        caseId: 'stress-1',
        label: 'Stress Array',
        category: 'stress',
        sizeHint: 15000,
        passed: false,
        skipped: false,
        error: null,
        userDurationMs: 25,
        refDurationMs: 2,
        input: ['[Stress]'],
        expected: 1,
        actual: 0,
      },
      {
        caseId: 'rand-5',
        label: 'Random Fuzz (Size 10)',
        category: 'random',
        sizeHint: 10,
        passed: false,
        skipped: false,
        error: null,
        userDurationMs: 0.2,
        refDurationMs: 0.1,
        input: [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
        expected: 55,
        actual: 54,
      },
      {
        caseId: 'edge-0',
        label: 'Empty Array',
        category: 'boundary',
        sizeHint: 0,
        passed: false,
        skipped: false,
        error: null,
        userDurationMs: 0.1,
        refDurationMs: 0.1,
        input: [[]],
        expected: 0,
        actual: -1,
      },
    ])

    assert.ok(ce)
    assert.strictEqual(ce.caseId, 'edge-0')
    assert.strictEqual(ce.label, 'Empty Array')
  })

  test('detectTleWarning flags quadratic slowdown vs fast reference and ignores fast runs', () => {
    const fast = stressRunner.detectTleWarning([
      {
        caseId: 'stress-1',
        label: 'Stress Array (N = 15,000)',
        category: 'stress',
        sizeHint: 15000,
        passed: true,
        skipped: false,
        error: null,
        userDurationMs: 4.5,
        refDurationMs: 3.0,
      },
    ])
    assert.strictEqual(fast, null)

    const slow = stressRunner.detectTleWarning([
      {
        caseId: 'stress-1',
        label: 'Stress Array (N = 15,000)',
        category: 'stress',
        sizeHint: 15000,
        passed: true,
        skipped: false,
        error: null,
        userDurationMs: 320,
        refDurationMs: 3.2,
      },
    ])
    assert.ok(slow)
    assert.strictEqual(slow.caseId, 'stress-1')
    assert.strictEqual(slow.slowdownRatio, 100)
    assert.strictEqual(slow.timedOut, false)
  })

  test('sandbox executes user vs reference solution, finds smallest counterexample, and never leaks reference code', async () => {
    const secretToken = 'SECRET_REFERENCE_SOLUTION_MARKER_987654'
    const refSolution = `
      // ${secretToken}
      function sumPositive(nums) {
        let total = 0;
        for (let i = 0; i < nums.length; i++) {
          if (nums[i] > 0) total += nums[i];
        }
        return total;
      }
    `
    // Buggy user code: forgets to handle negative numbers (sums everything instead)
    const buggyUserCode = `
      function sumPositive(nums) {
        return nums.reduce((a, b) => a + b, 0);
      }
    `

    const suite = fuzzer.generateFuzzSuite(
      [
        { input: [[1, 2, 3]], expected: 6 },
        { input: [[4, 5]], expected: 9 },
      ],
      true,
      { randomCaseCount: 3 },
    )

    const html = stressRunner.buildStressSandboxHtml(
      buggyUserCode,
      refSolution,
      'sumPositive',
      suite.edgeCases,
    )
    const { messages, windowKeys } = await executeSandboxHtmlInVm(html)
    const resultMsg = messages.find((m) => m.type === 'stress_results')
    assert.ok(resultMsg, 'sandbox should post stress_results')

    // Verify zero reference solution leakage in messages or global window
    const serializedMessages = JSON.stringify(messages)
    assert.strictEqual(
      serializedMessages.includes(secretToken),
      false,
      'reference solution source must never appear in postMessage output',
    )
    assert.strictEqual(
      windowKeys.some((k) => k.toLowerCase().includes('ref')),
      false,
      'reference function must not be attached to window',
    )

    const report = stressRunner.summarizeStressOutcomes(
      resultMsg.outcomes as ReadonlyArray<Record<string, unknown>>,
      suite.argSpecs,
      resultMsg.totalDurationMs as number,
      resultMsg.errorMessage as string | null,
    )

    assert.strictEqual(report.verdict, 'Counterexample Found')
    assert.ok(report.smallestCounterexample)
    assert.deepStrictEqual(report.smallestCounterexample.input, [[-1]])
    assert.strictEqual(report.smallestCounterexample.expected, 0)
    assert.strictEqual(report.smallestCounterexample.actual, -1)
  })

  test('sandbox skips cases where reference oracle throws on precondition violation', async () => {
    const refSolution = `
      function firstElement(nums) {
        if (nums.length === 0) throw new Error('non-empty required');
        return nums[0];
      }
    `
    const userCode = `
      function firstElement(nums) {
        return nums[0];
      }
    `
    const suite = fuzzer.generateFuzzSuite(
      [{ input: [[10, 20, 30]], expected: 10 }],
      true,
      { randomCaseCount: 2 },
    )
    const html = stressRunner.buildStressSandboxHtml(
      userCode,
      refSolution,
      'firstElement',
      suite.edgeCases,
    )
    const { messages } = await executeSandboxHtmlInVm(html)
    const resultMsg = messages.find((m) => m.type === 'stress_results')
    assert.ok(resultMsg)

    const report = stressRunner.summarizeStressOutcomes(
      resultMsg.outcomes as ReadonlyArray<Record<string, unknown>>,
      suite.argSpecs,
      resultMsg.totalDurationMs as number,
      resultMsg.errorMessage as string | null,
    )

    assert.strictEqual(report.verdict, 'Passed')
    assert.ok(report.skippedCases >= 1, 'empty array case should be skipped when ref throws')
  })
})
