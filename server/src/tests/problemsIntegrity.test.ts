import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { Problem } from '../models/Problem'
import { isValidBigOString } from '../utils/complexity'
import { validateProblem } from '../utils/problem-validation'
import { CreateProblemSchema } from '../types/schemas/problemSchemas'

interface RawTestCase {
  input: unknown
  expected?: unknown
  label?: string
  hidden?: boolean
  isEval?: boolean
  isGenerator?: boolean
  isIterable?: boolean
  isAsyncGenerator?: boolean
  isAsyncIterable?: boolean
  take?: number
  testRunnerWrapper?: string
  spreadInput?: boolean
}

interface RawFollowUp {
  prompt: string
  constraintHint: string
  tests: RawTestCase[]
  optimalComplexity: string
  functionName?: string
  testRunnerWrapper?: string
  solution?: string
}

interface RawApproach {
  name: string
  intuition: string
  timeComplexity: string
  spaceComplexity: string
  code: string
  keyInvariant: string
}

interface RawUiCheck {
  id: string
  label: string
  testCode: string
}

interface RawProblem {
  id: string
  title: string
  type?: 'coding' | 'mcq' | 'trick' | 'debug' | 'ui'
  functionName?: string
  starterCode?: string
  solution?: string
  approaches?: RawApproach[]
  testRunnerWrapper?: string
  tests?: RawTestCase[]
  followUps?: RawFollowUp[]
  options?: string[]
  correctIndex?: number
  optimalTimeComplexity?: string
  optimalSpaceComplexity?: string
  complexityExplanation?: string
  starterHtml?: string
  starterCss?: string
  starterJs?: string
  solutionHtml?: string
  solutionCss?: string
  solutionJs?: string
  uiChecks?: RawUiCheck[]
}

const PROBLEMS_DIR = path.resolve(__dirname, '../../data/problems')

const getAllJsonFiles = (dir: string): string[] => {
  let results: string[] = []
  for (const file of fs.readdirSync(dir)) {
    const filePath = path.join(dir, file)
    if (fs.statSync(filePath).isDirectory()) {
      results = results.concat(getAllJsonFiles(filePath))
    } else if (file.endsWith('.json')) {
      results.push(filePath)
    }
  }
  return results.sort()
}

const deepEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) return true
  if ((a === null || a === undefined) && (b === null || b === undefined)) return true
  if (a === null || a === undefined || b === null || b === undefined) return false
  if (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)) return true
  if (typeof a !== typeof b) return false
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
  if (a instanceof RegExp && b instanceof RegExp) return a.source === b.source && a.flags === b.flags
  if (a instanceof Set && b instanceof Set) {
    if (a.size !== b.size) return false
    for (const sa of a) {
      let found = false
      for (const sb of b) {
        if (deepEqual(sa, sb)) {
          found = true
          break
        }
      }
      if (!found) return false
    }
    return true
  }
  if (a instanceof Map && b instanceof Map) {
    if (a.size !== b.size) return false
    for (const [mk, mv] of a) {
      if (!b.has(mk) || !deepEqual(mv, b.get(mk))) return false
    }
    return true
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false
    }
    return true
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const recA = a as Record<string, unknown>
    const recB = b as Record<string, unknown>
    const ak = Object.keys(recA).sort()
    const bk = Object.keys(recB).sort()
    if (ak.length !== bk.length) return false
    for (let i = 0; i < ak.length; i++) {
      const k = ak[i]!
      if (k !== bk[i]) return false
      if (!deepEqual(recA[k], recB[k])) return false
    }
    return true
  }
  return false
}

function ListNode(this: { val: unknown; next: unknown }, val?: unknown, next?: unknown) {
  this.val = val === undefined ? 0 : val
  this.next = next === undefined ? null : next
}

function TreeNode(
  this: { val: unknown; left: unknown; right: unknown },
  val?: unknown,
  left?: unknown,
  right?: unknown,
) {
  this.val = val === undefined ? 0 : val
  this.left = left === undefined ? null : left
  this.right = right === undefined ? null : right
}

const createFakeTimers = () => {
  let now = 0
  let nextId = 1
  let stopped = false
  let scheduled = false
  const timers = new Map<number, { id: number; dueAt: number; cb: () => void }>()

  const pump = () => {
    scheduled = false
    if (stopped || timers.size === 0) return

    let earliest: { id: number; dueAt: number; cb: () => void } | null = null
    for (const entry of timers.values()) {
      if (
        !earliest ||
        entry.dueAt < earliest.dueAt ||
        (entry.dueAt === earliest.dueAt && entry.id < earliest.id)
      ) {
        earliest = entry
      }
    }
    if (!earliest) return

    timers.delete(earliest.id)
    now = earliest.dueAt
    earliest.cb()

    if (!stopped && timers.size > 0 && !scheduled) {
      scheduled = true
      setImmediate(pump)
    }
  }

  const fakeSetTimeout = (cb: (...args: unknown[]) => void, delay = 0, ...args: unknown[]): number => {
    const id = nextId++
    const ms = Math.max(0, Number(delay) || 0)
    timers.set(id, { id, dueAt: now + ms, cb: () => cb(...args) })
    if (!stopped && !scheduled) {
      scheduled = true
      setImmediate(pump)
    }
    return id
  }

  const fakeClearTimeout = (id: unknown) => {
    if (typeof id === 'number') timers.delete(id)
  }

  const stop = () => {
    stopped = true
    timers.clear()
  }

  return { setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout, stop }
}

const executeProblemTests = async (
  problem: RawProblem,
  tests: RawTestCase[],
  codeOverride?: string,
): Promise<string[]> => {
  const failures: string[] = []
  const fnName = problem.functionName!
  const code = codeOverride ?? problem.solution!
  const fakeTimers = problem.id === 'js-p20-custom-setinterval' ? createFakeTimers() : null

  const sandbox: Record<string, unknown> = {
    console: { log() {}, info() {}, warn() {}, error() {} },
    ListNode,
    TreeNode,
    setTimeout: fakeTimers ? fakeTimers.setTimeout : setTimeout,
    clearTimeout: fakeTimers ? fakeTimers.clearTimeout : clearTimeout,
    AbortController,
    structuredClone,
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox

  const ctx = vm.createContext(sandbox)

  try {
    vm.runInContext(
      `${code}\ntry { if (typeof ${fnName} === 'function') window[${JSON.stringify(fnName)}] = ${fnName}; } catch (_) {}`,
      ctx,
      { timeout: 3000 },
    )

    let targetFn: ((...args: unknown[]) => unknown) | null =
      typeof sandbox[fnName] === 'function' ? (sandbox[fnName] as (...args: unknown[]) => unknown) : null
    let isPrototypeMethod = false

    if (!targetFn) {
      const protoHosts: unknown[] = [
        vm.runInContext('Array.prototype', ctx),
        vm.runInContext('String.prototype', ctx),
        vm.runInContext('Function.prototype', ctx),
        vm.runInContext('Object.prototype', ctx),
        vm.runInContext('Promise', ctx),
      ]
      for (let i = 0; i < protoHosts.length; i++) {
        const host = protoHosts[i] as Record<string, unknown> | undefined
        if (host && typeof host[fnName] === 'function') {
          targetFn = host[fnName] as (...args: unknown[]) => unknown
          isPrototypeMethod = i < 4
          break
        }
      }
    }

    if (!targetFn) {
      failures.push(`Function "${fnName}" is not defined by solution`)
      return failures
    }

    for (let i = 0; i < tests.length; i++) {
      const t = tests[i]!
      try {
        const rawArgs = Array.isArray(t.input) ? t.input : [t.input]
        let args: unknown[]
        try {
          args = vm.runInContext(`JSON.parse(${JSON.stringify(JSON.stringify(rawArgs))})`, ctx) as unknown[]
        } catch {
          args = rawArgs.slice()
        }

        if (t.isEval) {
          args = args.map((arg) => {
            if (typeof arg === 'string') {
              try {
                return vm.runInContext(`(${arg})`, ctx, { timeout: 1000 })
              } catch {
                return arg
              }
            }
            return arg
          })
        }

        if (t.spreadInput && args.length === 1 && Array.isArray(args[0])) {
          args = args[0]
        }

        const activeWrapper = t.testRunnerWrapper || problem.testRunnerWrapper
        let actual: unknown
        if (activeWrapper) {
          const runner = vm.runInContext(
            `(function(fn, input) { ${activeWrapper}\nreturn runner(fn, input); })`,
            ctx,
            { timeout: 3000 },
          ) as (fn: unknown, input: unknown[]) => unknown
          actual = await Promise.race([
            Promise.resolve(runner(targetFn, args)),
            new Promise((_, rej) => setTimeout(() => rej(new Error('Timeout')), 3000)),
          ])
        } else if (isPrototypeMethod) {
          actual = await Promise.race([
            Promise.resolve(targetFn.apply(args[0], args.slice(1))),
            new Promise((_, rej) => setTimeout(() => rej(new Error('Timeout')), 3000)),
          ])
        } else {
          actual = await Promise.race([
            Promise.resolve(targetFn.apply(null, args)),
            new Promise((_, rej) => setTimeout(() => rej(new Error('Timeout')), 3000)),
          ])
        }

        if (actual && typeof actual === 'object') {
          const obj = actual as Record<PropertyKey, unknown>
          const isGen = Boolean(t.isGenerator)
          const isIter =
            Boolean(t.isIterable) ||
            (typeof obj[Symbol.iterator] === 'function' && (isGen || Boolean(t.take)))
          const isAsyncGen = Boolean(t.isAsyncGenerator)
          const isAsyncIter =
            Boolean(t.isAsyncIterable) ||
            (typeof obj[Symbol.asyncIterator] === 'function' && (isAsyncGen || Boolean(t.take)))

          if (isGen || isIter) {
            const iterArr: unknown[] = []
            const iterLimit = t.take || 100
            for (const item of actual as Iterable<unknown>) {
              iterArr.push(item)
              if (iterArr.length >= iterLimit) break
            }
            actual = iterArr
          } else if (isAsyncGen || isAsyncIter) {
            const iterArr: unknown[] = []
            const iterLimit = t.take || 100
            for await (const item of actual as AsyncIterable<unknown>) {
              iterArr.push(item)
              if (iterArr.length >= iterLimit) break
            }
            actual = iterArr
          }
        }

        if (!deepEqual(actual, t.expected)) {
          failures.push(
            `Test[${i}] failed: expected=${JSON.stringify(t.expected)}, actual=${JSON.stringify(actual)}`,
          )
        }
      } catch (err) {
        failures.push(`Test[${i}] threw: ${err instanceof Error ? err.message : String(err)}`)
      }
    }
  } finally {
    fakeTimers?.stop()
  }

  return failures
}

describe('Problems Dataset Integrity (Run & Submit)', () => {
  const files = getAllJsonFiles(PROBLEMS_DIR)
  const allProblems: Array<{ file: string; problem: RawProblem }> = []

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(file, 'utf-8')) as RawProblem | RawProblem[]
    const list = Array.isArray(raw) ? raw : [raw]
    const rel = path.relative(PROBLEMS_DIR, file)
    for (const problem of list) {
      allProblems.push({ file: rel, problem })
    }
  }

  it('has unique problem IDs and unique titles across all dataset files', () => {
    const ids = new Map<string, string>()
    const titles = new Map<string, string>()
    const errors: string[] = []

    for (const { file, problem } of allProblems) {
      if (ids.has(problem.id)) {
        errors.push(`Duplicate id "${problem.id}" in ${file} and ${ids.get(problem.id)}`)
      } else {
        ids.set(problem.id, file)
      }
      if (titles.has(problem.title)) {
        errors.push(`Duplicate title "${problem.title}" in ${file} and ${titles.get(problem.title)}`)
      } else {
        titles.set(problem.title, file)
      }
    }

    assert.deepEqual(errors, [])
  })

  it('preserves all test case metadata fields in Mongoose Problem schema', () => {
    const testsSchema = Problem.schema.path('tests') as unknown as {
      schema: { paths: Record<string, unknown> }
    }
    const allowedTestFields = new Set(Object.keys(testsSchema.schema.paths))
    const strippedErrors: string[] = []

    for (const { file, problem } of allProblems) {
      if (problem.type === 'mcq' || problem.type === 'trick' || problem.type === 'ui') continue
      for (const [i, t] of (problem.tests ?? []).entries()) {
        for (const key of Object.keys(t)) {
          if (!allowedTestFields.has(key)) {
            strippedErrors.push(`[${file}] ${problem.id} test[${i}] has unmapped key "${key}"`)
          }
        }
      }
    }

    assert.deepEqual(strippedErrors, [])
  })

  it('includes valid optimalTimeComplexity, optimalSpaceComplexity, and complexityExplanation on all coding problems', () => {
    const errors: string[] = []

    for (const { file, problem } of allProblems) {
      if (problem.type === 'mcq' || problem.type === 'trick' || problem.type === 'ui') continue
      if (!isValidBigOString(problem.optimalTimeComplexity)) {
        errors.push(`[${file}] ${problem.id}: invalid optimalTimeComplexity "${String(problem.optimalTimeComplexity)}"`)
      }
      if (!isValidBigOString(problem.optimalSpaceComplexity)) {
        errors.push(`[${file}] ${problem.id}: invalid optimalSpaceComplexity "${String(problem.optimalSpaceComplexity)}"`)
      }
      if (typeof problem.complexityExplanation !== 'string' || !problem.complexityExplanation.trim()) {
        errors.push(`[${file}] ${problem.id}: missing complexityExplanation`)
      }
    }

    assert.deepEqual(errors, [])
  })

  it('passes all visible (Run) and full (Submit) tests for every coding problem solution', async () => {
    const failures: string[] = []

    for (const { file, problem } of allProblems) {
      if (problem.type === 'ui') continue
      if (problem.type === 'mcq' || problem.type === 'trick') {
        if (!Array.isArray(problem.options) || problem.options.length < 2) {
          failures.push(`[${file}] ${problem.id}: invalid options`)
        }
        if (
          typeof problem.correctIndex !== 'number' ||
          problem.correctIndex < 0 ||
          (problem.options && problem.correctIndex >= problem.options.length)
        ) {
          failures.push(`[${file}] ${problem.id}: invalid correctIndex`)
        }
        continue
      }

      const fullTests = problem.tests ?? []
      const visibleTests = fullTests.filter((t) => !t.hidden)

      if (fullTests.length === 0) {
        failures.push(`[${file}] ${problem.id}: has no submit tests`)
        continue
      }
      if (visibleTests.length === 0) {
        failures.push(`[${file}] ${problem.id}: has no visible run tests`)
        continue
      }

      // Simulate Mongoose round-trip on tests + testRunnerWrapper to verify Submit & Run parity
      const doc = new Problem(problem)
      const persisted = doc.toObject() as unknown as RawProblem
      const persistedFullTests = persisted.tests ?? []
      const persistedVisibleTests = persistedFullTests.filter((t) => !t.hidden)

      const runFailures = await executeProblemTests(persisted, persistedVisibleTests)
      if (runFailures.length > 0) {
        failures.push(`[${file}] ${problem.id} (RUN): ${runFailures.join(' | ')}`)
      }

      const submitFailures = await executeProblemTests(persisted, persistedFullTests)
      if (submitFailures.length > 0) {
        failures.push(`[${file}] ${problem.id} (SUBMIT): ${submitFailures.join(' | ')}`)
      }

      if (Array.isArray(persisted.followUps) && persisted.followUps.length > 0) {
        for (let fi = 0; fi < persisted.followUps.length; fi++) {
          const fu = persisted.followUps[fi]!
          if (!fu.prompt?.trim() || !fu.constraintHint?.trim() || !fu.optimalComplexity?.trim()) {
            failures.push(`[${file}] ${problem.id} followUp[${fi}]: missing required metadata`)
            continue
          }
          if (!Array.isArray(fu.tests) || fu.tests.length === 0) {
            failures.push(`[${file}] ${problem.id} followUp[${fi}]: has no tests`)
            continue
          }
          const fuProblem: RawProblem = {
            ...persisted,
            functionName: fu.functionName ?? persisted.functionName,
            testRunnerWrapper: fu.testRunnerWrapper ?? persisted.testRunnerWrapper,
            solution: fu.solution ?? persisted.solution,
          }
          const fuFailures = await executeProblemTests(fuProblem, fu.tests)
          if (fuFailures.length > 0) {
            failures.push(`[${file}] ${problem.id} (FOLLOW-UP ${fi + 1}): ${fuFailures.join(' | ')}`)
          }
          // Verify follow-up solution remains backward-compatible with Part 1 tests
          if (fu.solution && !fu.functionName) {
            const compatFailures = await executeProblemTests(fuProblem, persistedFullTests)
            if (compatFailures.length > 0) {
              failures.push(
                `[${file}] ${problem.id} (FOLLOW-UP ${fi + 1} PART-1 COMPAT): ${compatFailures.join(' | ')}`,
              )
            }
          }
        }
      }
    }

    assert.deepEqual(failures, [])
  })

  it('validates and executes every seeded multi-approach progression against all problem tests', async () => {
    const failures: string[] = []
    let multiApproachProblems = 0

    for (const { file, problem } of allProblems) {
      if (!problem.approaches || problem.approaches.length === 0) continue
      multiApproachProblems++

      const doc = new Problem(problem)
      const persisted = doc.toObject() as unknown as RawProblem
      const approaches = persisted.approaches ?? []
      if (approaches.length !== problem.approaches.length) {
        failures.push(`[${file}] ${problem.id}: Mongoose round-trip dropped approaches`)
        continue
      }

      const fullTests = persisted.tests ?? []
      for (const [idx, approach] of approaches.entries()) {
        if (!approach.name?.trim() || !approach.intuition?.trim() || !approach.keyInvariant?.trim() || !approach.code?.trim()) {
          failures.push(`[${file}] ${problem.id} approach[${idx}]: missing required text field`)
          continue
        }
        if (!isValidBigOString(approach.timeComplexity)) {
          failures.push(`[${file}] ${problem.id} approach[${idx}]: invalid timeComplexity "${approach.timeComplexity}"`)
        }
        if (!isValidBigOString(approach.spaceComplexity)) {
          failures.push(`[${file}] ${problem.id} approach[${idx}]: invalid spaceComplexity "${approach.spaceComplexity}"`)
        }

        const approachFailures = await executeProblemTests(persisted, fullTests, approach.code)
        if (approachFailures.length > 0) {
          failures.push(
            `[${file}] ${problem.id} approach[${idx}] ("${approach.name}"): ${approachFailures.join(' | ')}`,
          )
        }
      }
    }

    assert.ok(multiApproachProblems >= 15, `Expected at least 15 multi-approach problems, found ${multiApproachProblems}`)
    assert.deepEqual(failures, [])
  })

  it('validates all debug problems have realistic 30-60 line buggy starterCode that fails tests until fixed', async () => {
    const debugProblems = allProblems.filter(({ problem }) => problem.type === 'debug')
    assert.ok(debugProblems.length >= 5, `Expected at least 5 debug problems, found ${debugProblems.length}`)

    const failures: string[] = []

    for (const { file, problem } of debugProblems) {
      const starterLines = (problem.starterCode ?? '').split('\n').length
      if (starterLines < 30 || starterLines > 60) {
        failures.push(`[${file}] ${problem.id}: starterCode has ${starterLines} lines (expected 30-60)`)
      }

      if ((problem.starterCode ?? '').trim() === (problem.solution ?? '').trim()) {
        failures.push(`[${file}] ${problem.id}: starterCode is identical to solution`)
        continue
      }

      const doc = new Problem(problem)
      const persisted = doc.toObject() as unknown as RawProblem
      const fullTests = persisted.tests ?? []

      const buggyFailures = await executeProblemTests(persisted, fullTests, persisted.starterCode)
      if (buggyFailures.length === 0) {
        failures.push(`[${file}] ${problem.id}: buggy starterCode unexpectedly passed all tests`)
      }

      const fixedFailures = await executeProblemTests(persisted, fullTests, persisted.solution)
      if (fixedFailures.length > 0) {
        failures.push(`[${file}] ${problem.id} (FIXED): ${fixedFailures.join(' | ')}`)
      }
    }

    assert.deepEqual(failures, [])
  })

  it('validates all seeded UI / DOM Sandbox challenges, schemas, and JS syntax', () => {
    const uiProblems = allProblems.filter(({ problem }) => problem.type === 'ui')
    const expectedStarterIds = [
      'ui-autocomplete',
      'ui-debounced-search',
      'ui-tabs',
      'ui-star-rating',
      'ui-accessible-modal',
      'ui-undo-redo',
      'ui-virtualized-list',
    ]
    const seededIds = new Set(uiProblems.map(({ problem }) => problem.id))
    for (const id of expectedStarterIds) {
      assert.ok(seededIds.has(id), `Expected seeded UI sandbox problem "${id}"`)
    }

    const errors: string[] = []
    for (const { file, problem } of uiProblems) {
      const validationErrors = validateProblem(problem as unknown as Record<string, unknown>)
      if (validationErrors.length > 0) {
        errors.push(`[${file}] ${problem.id}: ${validationErrors.map((e) => `${e.field}: ${e.message}`).join(', ')}`)
      }

      const parsed = CreateProblemSchema.safeParse(problem)
      if (!parsed.success) {
        errors.push(`[${file}] ${problem.id} Zod error: ${parsed.error.message}`)
      }

      const doc = new Problem(problem)
      const persisted = doc.toObject() as unknown as RawProblem
      if (!persisted.starterHtml || !persisted.solutionHtml || !persisted.starterJs || !persisted.solutionJs) {
        errors.push(`[${file}] ${problem.id}: Mongoose round-trip dropped UI starter/solution fields`)
      }
      if (!Array.isArray(persisted.uiChecks) || persisted.uiChecks.length < 2) {
        errors.push(`[${file}] ${problem.id}: Mongoose round-trip dropped uiChecks`)
      }

      try {
        new vm.Script(problem.starterJs ?? '')
      } catch (err) {
        errors.push(`[${file}] ${problem.id} starterJs syntax error: ${err instanceof Error ? err.message : String(err)}`)
      }
      try {
        new vm.Script(problem.solutionJs ?? '')
      } catch (err) {
        errors.push(`[${file}] ${problem.id} solutionJs syntax error: ${err instanceof Error ? err.message : String(err)}`)
      }
      for (const check of problem.uiChecks ?? []) {
        try {
          new vm.Script(`async function __check__() {\n${check.testCode}\n}`)
        } catch (err) {
          errors.push(
            `[${file}] ${problem.id} uiCheck "${check.id}" syntax error: ${err instanceof Error ? err.message : String(err)}`,
          )
        }
      }
    }

    assert.deepEqual(errors, [])
  })
})
