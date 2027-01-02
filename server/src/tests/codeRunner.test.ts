import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  codeRunnerService,
  sanitizeExecutionResult,
  WorkerCodeExecutionBackend,
  type CodeExecutionBackend,
  type RunnerTestCase,
} from '../services/codeRunner'
import { EvaluateProblemSchema } from '../types/schemas/problemSchemas'
import { CreateSubmissionSchema } from '../types/schemas/submissionSchemas'
import { Problem } from '../models/Problem'
import { Progress } from '../models/Progress'
import { UserProblemProgress } from '../models/UserProblemProgress'
import { Submission } from '../models/Submission'
import { MockSession } from '../models/MockSession'
import { CodingSession } from '../models/CodingSession'
import * as problemService from '../services/problemService'
import * as submissionService from '../services/submissionService'
import * as mockSessionService from '../services/mockSessionService'

const TWO_SUM_TESTS: RunnerTestCase[] = [
  { input: [[2, 7, 11, 15], 9], expected: [0, 1], hidden: false },
  { input: [[3, 2, 4], 6], expected: [1, 2], hidden: false },
  { input: [[3, 3], 6], expected: [0, 1], hidden: true, label: 'Duplicate values' },
  { input: [[-1, -2, -3, -4, -5], -8], expected: [2, 4], hidden: true, label: 'Negative numbers' },
]

describe('Sandboxed Server Code Execution Worker', () => {
  const backend = new WorkerCodeExecutionBackend({
    defaultTimeoutMs: 2500,
    defaultMemoryLimitMb: 64,
    maxConcurrency: 2,
  })

  it('executes valid JS solutions and computes authoritative metrics', async () => {
    const res = await backend.execute({
      code: `
        const twoSum = (nums, target) => {
          console.log('checking', target);
          const map = new Map();
          for (let i = 0; i < nums.length; i++) {
            const complement = target - nums[i];
            if (map.has(complement)) return [map.get(complement), i];
            map.set(nums[i], i);
          }
          return [];
        };
      `,
      functionName: 'twoSum',
      tests: TWO_SUM_TESTS,
    })

    assert.equal(res.verdict, 'Accepted')
    assert.equal(res.serverVerdict, 'accepted')
    assert.equal(res.passedTests, 4)
    assert.equal(res.totalTests, 4)
    assert.equal(res.hiddenTestsPassed, 2)
    assert.equal(res.hiddenTestsTotal, 2)
    assert.equal(res.firstFailedTestIndex, null)
    assert.equal(res.timedOut, false)
    assert.equal(res.memoryExceeded, false)
    assert.ok(res.executionTimeMs > 0)
    assert.ok(res.cpuTimeMs > 0)
    assert.ok(res.memoryBytes > 0)
    assert.ok(res.memoryUsageMb > 0)
    assert.deepEqual(res.results[0]?.logs, ['checking 9'])
  })

  it('detects wrong answer on hidden tests while keeping hidden expected values strippable', async () => {
    // Hardcodes visible cases only, fails hidden cases
    const res = await backend.execute({
      code: `
        function twoSum(nums, target) {
          if (target === 9) return [0, 1];
          if (target === 6 && nums[0] === 3 && nums[1] === 2) return [1, 2];
          return [0, 0];
        }
      `,
      functionName: 'twoSum',
      tests: TWO_SUM_TESTS,
    })

    assert.equal(res.verdict, 'Wrong Answer')
    assert.equal(res.serverVerdict, 'wrong-answer')
    assert.equal(res.passedTests, 2)
    assert.equal(res.hiddenTestsPassed, 0)
    assert.equal(res.hiddenTestsTotal, 2)
    assert.equal(res.firstFailedTestIndex, 2)

    const sanitized = sanitizeExecutionResult(res)
    assert.equal(sanitized.verifiedByServer, true)
    assert.deepEqual(sanitized.results[0]?.expected, [0, 1])
    assert.deepEqual(sanitized.results[1]?.expected, [1, 2])
    assert.equal(sanitized.results[2]?.expected, null)
    assert.equal(sanitized.results[3]?.expected, null)
    assert.equal(sanitized.results[2]?.hidden, true)
  })

  it('handles compile errors, missing functions, and runtime errors', async () => {
    const compileErr = await backend.execute({
      code: 'function twoSum(nums, target { return [0, 1]; }',
      functionName: 'twoSum',
      tests: TWO_SUM_TESTS.slice(0, 2),
    })
    assert.equal(compileErr.verdict, 'Compile Error')
    assert.equal(compileErr.serverVerdict, 'error')
    assert.ok(compileErr.errorMessage?.includes('SyntaxError'))

    const missingFn = await backend.execute({
      code: 'function wrongName() { return [0, 1]; }',
      functionName: 'twoSum',
      tests: TWO_SUM_TESTS.slice(0, 2),
    })
    assert.equal(missingFn.verdict, 'Compile Error')
    assert.ok(missingFn.errorMessage?.includes('is not defined'))

    const runtimeErr = await backend.execute({
      code: `
        function twoSum(nums, target) {
          if (target === 6) throw new TypeError('boom on case 2');
          return [0, 1];
        }
      `,
      functionName: 'twoSum',
      tests: TWO_SUM_TESTS.slice(0, 2),
    })
    assert.equal(runtimeErr.verdict, 'Runtime Error')
    assert.equal(runtimeErr.serverVerdict, 'error')
    assert.equal(runtimeErr.passedTests, 1)
    assert.equal(runtimeErr.errorType, 'TypeError')
  })

  it('supports async/timers, generators, isEval polyfills, testRunnerWrapper, and ListNode/AbortController', async () => {
    // Async + setTimeout + AbortController
    const asyncRes = await backend.execute({
      code: `
        async function delayedDouble(n) {
          const ctrl = new AbortController();
          return new Promise((resolve) => {
            setTimeout(() => resolve(ctrl.signal.aborted ? -1 : n * 2), 15);
          });
        }
      `,
      functionName: 'delayedDouble',
      tests: [{ input: [21], expected: 42 }],
    })
    assert.equal(asyncRes.verdict, 'Accepted')

    // Generator + take
    const genRes = await backend.execute({
      code: `
        function* naturals(start) {
          let n = start;
          while (true) yield n++;
        }
      `,
      functionName: 'naturals',
      tests: [{ input: [5], expected: [5, 6, 7, 8], isGenerator: true, take: 4 }],
    })
    assert.equal(genRes.verdict, 'Accepted')

    // Prototype method + isEval callback
    const polyfillRes = await backend.execute({
      code: `
        Array.prototype.myMap = function(cb) {
          const out = [];
          for (let i = 0; i < this.length; i++) out.push(cb(this[i], i, this));
          return out;
        };
      `,
      functionName: 'myMap',
      tests: [{ input: [[1, 2, 3], '(x) => x * 10'], expected: [10, 20, 30], isEval: true }],
    })
    assert.equal(polyfillRes.verdict, 'Accepted')
    assert.equal('myMap' in Array.prototype, false, 'Prototype mutation must not leak to host')

    // testRunnerWrapper + ListNode
    const wrapperRes = await backend.execute({
      code: `
        function reverseList(head) {
          let prev = null, cur = head;
          while (cur) { const next = cur.next; cur.next = prev; prev = cur; cur = next; }
          return prev;
        }
      `,
      functionName: 'reverseList',
      testRunnerWrapper: `
        function runner(fn, input) {
          let head = null;
          for (let i = input[0].length - 1; i >= 0; i--) head = new ListNode(input[0][i], head);
          let res = fn(head);
          const out = [];
          while (res) { out.push(res.val); res = res.next; }
          return out;
        }
      `,
      tests: [{ input: [[1, 2, 3]], expected: [3, 2, 1] }],
    })
    assert.equal(wrapperRes.verdict, 'Accepted')
  })

  it('blocks sandbox escape attempts (process, require, eval, Function, prototype walks, dynamic import)', async () => {
    const escapeSnippets = [
      'function exploit() { return process.env; }',
      'function exploit() { return require("fs").readFileSync("/etc/passwd", "utf8"); }',
      'function exploit() { return global.process.exit(1); }',
      'function exploit() { return eval("1 + 1"); }',
      'function exploit() { return new Function("return process")(); }',
      'function exploit() { return ({}).constructor.constructor("return process")(); }',
      'function exploit() { return (() => {}).constructor("return process")(); }',
      'function exploit() { return console.log.constructor.constructor("return process")(); }',
      'function exploit() { return setTimeout.constructor.constructor("return process")(); }',
      'async function exploit() { return await import("node:fs"); }',
      'function exploit() { return Buffer.from("secret"); }',
      'function exploit() { return fetch("http://127.0.0.1:3001/api/health"); }',
    ]

    for (const snippet of escapeSnippets) {
      const res = await backend.execute({
        code: snippet,
        functionName: 'exploit',
        tests: [{ input: [], expected: 'nope' }],
        timeoutMs: 1500,
      })
      assert.notEqual(res.verdict, 'Accepted', `Escape snippet should fail: ${snippet}`)
      assert.equal(res.passedTests, 0)
      assert.ok(res.results[0]?.error, `Expected an error for snippet: ${snippet}`)
    }

    // globalThis.process must be undefined
    const globalCheck = await backend.execute({
      code: 'function check() { return typeof globalThis.process; }',
      functionName: 'check',
      tests: [{ input: [], expected: 'undefined' }],
    })
    assert.equal(globalCheck.verdict, 'Accepted')
  })

  it('terminates synchronous and asynchronous infinite loops within timeoutMs', async () => {
    const syncLoop = await backend.execute({
      code: 'function spin() { while (true) {} }',
      functionName: 'spin',
      tests: [{ input: [], expected: 1 }],
      timeoutMs: 400,
    })
    assert.equal(syncLoop.timedOut, true)
    assert.equal(syncLoop.verdict, 'Time Limit Exceeded')
    assert.equal(syncLoop.serverVerdict, 'time-limit-exceeded')

    const topLevelLoop = await backend.execute({
      code: 'while (true) {} function spin() { return 1; }',
      functionName: 'spin',
      tests: [{ input: [], expected: 1 }],
      timeoutMs: 400,
    })
    assert.equal(topLevelLoop.timedOut, true)
    assert.equal(topLevelLoop.verdict, 'Time Limit Exceeded')

    const asyncLoop = await backend.execute({
      code: 'async function spin() { while (true) { await Promise.resolve(); } }',
      functionName: 'spin',
      tests: [{ input: [], expected: 1 }],
      timeoutMs: 400,
    })
    assert.equal(asyncLoop.timedOut, true)
    assert.equal(asyncLoop.verdict, 'Time Limit Exceeded')

    const hangingPromise = await backend.execute({
      code: 'function spin() { return new Promise(() => {}); }',
      functionName: 'spin',
      tests: [{ input: [], expected: 1 }],
      timeoutMs: 400,
    })
    assert.equal(hangingPromise.timedOut, true)
    assert.equal(hangingPromise.verdict, 'Time Limit Exceeded')
  })

  it('enforces memory ceiling on heap allocation bombs without crashing host', async () => {
    const memBomb = await backend.execute({
      code: `
        function blowUp() {
          const chunks = [];
          while (true) {
            chunks.push('x'.repeat(1024 * 1024));
          }
        }
      `,
      functionName: 'blowUp',
      tests: [{ input: [], expected: 1 }],
      timeoutMs: 5000,
      memoryLimitMb: 32,
    })
    assert.equal(memBomb.memoryExceeded, true)
    assert.equal(memBomb.verdict, 'Memory Limit Exceeded')
    assert.equal(memBomb.serverVerdict, 'memory-limit-exceeded')
  })

  it('blocks excessive timer spam cleanly', async () => {
    const timerSpam = await backend.execute({
      code: `
        function spam() {
          for (let i = 0; i < 600; i++) setTimeout(() => {}, 10);
          return 1;
        }
      `,
      functionName: 'spam',
      tests: [{ input: [], expected: 1 }],
      timeoutMs: 1500,
    })
    assert.equal(timerSpam.verdict, 'Compile Error')
    assert.ok(timerSpam.errorMessage?.includes('Too many timers'))
  })

  it('allows swapping execution backends via codeRunnerService', async () => {
    const mockBackend: CodeExecutionBackend = {
      name: 'mock_remote',
      execute: async (req) => ({
        results: req.tests.map((t) => ({
          input: t.input,
          expected: t.expected,
          actual: t.expected,
          passed: true,
          error: null,
          durationMs: 1,
          memoryBytes: 1024,
          logs: [],
          hidden: Boolean(t.hidden),
        })),
        timedOut: false,
        memoryExceeded: false,
        executionTimeMs: 1,
        cpuTimeMs: 1,
        memoryBytes: 1024,
        memoryUsageMb: 0.01,
        verdict: 'Accepted',
        serverVerdict: 'accepted',
        passedTests: req.tests.length,
        totalTests: req.tests.length,
        hiddenTestsPassed: req.tests.filter((t) => t.hidden).length,
        hiddenTestsTotal: req.tests.filter((t) => t.hidden).length,
        firstFailedTestIndex: null,
      }),
    }

    codeRunnerService.setBackend(mockBackend)
    try {
      assert.equal(codeRunnerService.getBackendName(), 'mock_remote')
      const res = await codeRunnerService.evaluateCode({
        code: 'function f() {}',
        functionName: 'f',
        tests: [{ input: [1], expected: 2, hidden: true }],
      })
      assert.equal(res.verdict, 'Accepted')
    } finally {
      codeRunnerService.resetBackend()
    }
  })
})

describe('Server-Verified Problem, Submission, and Mock OA Flows', () => {
  it('validates EvaluateProblemSchema and optional verdict on CreateSubmissionSchema', () => {
    assert.equal(
      EvaluateProblemSchema.safeParse({ code: 'function f() { return 1 }' }).success,
      true,
    )
    assert.equal(
      EvaluateProblemSchema.safeParse({ code: '', followUpIndex: 0 }).success,
      false,
    )
    assert.equal(
      CreateSubmissionSchema.safeParse({ code: 'function twoSum() { return [0, 1] }' }).success,
      true,
    )
  })

  it('strips hidden expected values from getSubmitTests and evaluateProblemCode', async (t) => {
    const sampleProblem = {
      id: 'two-sum-test',
      title: 'Two Sum',
      type: 'coding',
      category: 'arrays',
      difficulty: 'Easy',
      functionName: 'twoSum',
      tests: TWO_SUM_TESTS,
      followUps: [
        {
          prompt: 'Sorted input',
          constraintHint: 'O(1) space',
          optimalComplexity: 'O(n)',
          tests: [
            { input: [[1, 2, 3, 4], 6], expected: [1, 3], hidden: false },
            { input: [[2, 5, 9, 11], 11], expected: [0, 2], hidden: true },
          ],
        },
      ],
    }

    const findOneMock = t.mock.method(Problem, 'findOne', () => ({
      lean: async () => sampleProblem,
    }) as unknown as ReturnType<typeof Problem.findOne>)

    try {
      const submitTests = await problemService.getSubmitTests('two-sum-test')
      assert.ok(submitTests)
      assert.deepEqual(submitTests.tests[0]?.expected, [0, 1])
      assert.equal(submitTests.tests[2]?.expected, null)
      assert.equal(submitTests.followUpTests?.[0]?.tests[1]?.expected, null)

      const evalRes = await problemService.evaluateProblemCode('two-sum-test', {
        code: `
          function twoSum(nums, target) {
            const seen = new Map();
            for (let i = 0; i < nums.length; i++) {
              if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];
              seen.set(nums[i], i);
            }
            return [];
          }
        `,
        mode: 'submit',
      })
      assert.equal(evalRes.verdict, 'Accepted')
      assert.equal(evalRes.hiddenTestsPassed, 2)
      assert.equal(evalRes.hiddenTestsTotal, 2)
      assert.equal(evalRes.results[2]?.expected, null)
      assert.equal(evalRes.results[3]?.expected, null)

      const fuRes = await problemService.evaluateProblemCode('two-sum-test', {
        code: `
          function twoSum(nums, target) {
            let l = 0, r = nums.length - 1;
            while (l < r) {
              const s = nums[l] + nums[r];
              if (s === target) return [l, r];
              if (s < target) l++; else r--;
            }
            return [];
          }
        `,
        followUpIndex: 0,
        mode: 'submit',
      })
      assert.equal(fuRes.verdict, 'Accepted')
      assert.equal(fuRes.results[1]?.expected, null)
    } finally {
      findOneMock.mock.restore()
    }
  })

  it('overrides spoofed client verdict and metrics in createSubmission', async (t) => {
    const sampleProblem = {
      id: 'two-sum-verify',
      title: 'Two Sum',
      type: 'coding',
      category: 'arrays',
      difficulty: 'Easy',
      functionName: 'twoSum',
      tests: TWO_SUM_TESTS,
    }

    const captured: { doc?: Record<string, unknown> } = {}
    const findProblemMock = t.mock.method(Problem, 'findOne', () => ({
      lean: async () => sampleProblem,
    }) as unknown as ReturnType<typeof Problem.findOne>)
    const createSubMock = t.mock.method(Submission, 'create', (async (docs: unknown) => {
      const doc = Array.isArray(docs) ? docs[0] : docs
      captured.doc = doc as Record<string, unknown>
      return Array.isArray(docs) ? [doc] : doc
    }) as unknown as typeof Submission.create)
    const countSubMock = t.mock.method(Submission, 'countDocuments', (async () => 0) as unknown as typeof Submission.countDocuments)
    const findSubMock = t.mock.method(Submission, 'find', () => {
      const chain = {
        select: () => chain,
        sort: () => chain,
        limit: () => chain,
        maxTimeMS: () => chain,
        lean: async () => [],
      }
      return chain as unknown as ReturnType<typeof Submission.find>
    })
    const findProgressMock = t.mock.method(Progress, 'findOne', () => ({
      lean: async () => null,
    }) as unknown as ReturnType<typeof Progress.findOne>)
    const findUppMock = t.mock.method(UserProblemProgress, 'find', () => ({
      lean: async () => [],
    }) as unknown as ReturnType<typeof UserProblemProgress.find>)

    try {
      // Client attempts to spoof verdict='accepted' and executionTimeMs=0.01 with broken code
      const res = await submissionService.createSubmission({
        problemId: 'two-sum-verify',
        verdict: 'accepted',
        executionTimeMs: 0.01,
        memoryUsageMb: 1.0,
        code: 'function twoSum() { return [0, 0]; }',
      })

      assert.equal(res.verdict, 'wrong-answer')
      assert.equal(captured.doc?.verdict, 'wrong-answer')
      assert.equal(res.passedTests, 0)
      assert.equal(res.totalTests, 4)
      assert.ok(res.evaluation)
      assert.equal(res.evaluation?.verifiedByServer, true)
      assert.equal(res.evaluation?.results[2]?.expected, null)
      assert.notEqual(res.executionTimeMs, 0.01)
    } finally {
      findProblemMock.mock.restore()
      createSubMock.mock.restore()
      countSubMock.mock.restore()
      findSubMock.mock.restore()
      findProgressMock.mock.restore()
      findUppMock.mock.restore()
    }
  })

  it('authoritatively grades Timed Mock/OA submissions on the server regardless of client result payload', async (t) => {
    const activeSession = {
      userId: 'default',
      sessionId: 'mock-auth-1',
      mode: 'oa' as const,
      status: 'active' as const,
      durationMinutes: 45,
      filters: {
        company: null,
        difficulty: null,
        patternTag: null,
        problemCount: 1,
        preferUnseen: true,
      },
      startedAt: new Date(Date.now() - 60_000).toISOString(),
      expiresAt: new Date(Date.now() + 2_640_000).toISOString(),
      endedAt: null,
      problems: [
        {
          problemId: 'two-sum-oa',
          title: 'Two Sum',
          difficulty: 'Easy',
          category: 'arrays',
          patternTag: 'Hash Map',
          companies: ['google'],
          estimatedMinutes: 15,
          codingSessionId: null,
          code: 'function twoSum(nums, target) { return [0, 1]; }',
          checklist: {
            clarify: false,
            bruteForce: false,
            optimize: false,
            code: false,
            edgeCases: false,
            dryRun: false,
          },
          telemetry: {
            firstKeystrokeMs: 1000,
            timeToFirstRunMs: 2000,
            timeToFirstPassMs: null,
            activeDurationMs: 5000,
            keystrokeCount: 20,
            pasteCount: 0,
            runCount: 1,
            runsPassedCount: 0,
            runsFailedCount: 1,
            tabSwitchCount: 0,
            customTestCasesAdded: 0,
            usedHint: false,
            viewedSolution: false,
            usedMentor: false,
            errorTypes: [],
          },
          result: {
            submitted: false,
            verdict: 'not-submitted' as const,
            passedTests: 0,
            totalTests: 0,
            hiddenTestsPassed: 0,
            hiddenTestsTotal: 0,
            executionTimeMs: null,
          },
        },
      ],
      scorecard: null,
    }

    const sampleProblem = {
      id: 'two-sum-oa',
      title: 'Two Sum',
      type: 'coding',
      category: 'arrays',
      difficulty: 'Easy',
      patternTag: 'Hash Map',
      estimatedMinutes: 15,
      functionName: 'twoSum',
      tests: TWO_SUM_TESTS,
    }

    let savedState: Record<string, unknown> | null = null
    const findMockSession = t.mock.method(MockSession, 'findOne', () => ({
      lean: async () => activeSession,
    }) as unknown as ReturnType<typeof MockSession.findOne>)
    const updateMockSession = t.mock.method(MockSession, 'findOneAndUpdate', (_filter: unknown, update: unknown) => {
      savedState = (update as { $set: Record<string, unknown> }).$set
      return {
        lean: async () => ({ ...activeSession, ...savedState }),
      } as unknown as ReturnType<typeof MockSession.findOneAndUpdate>
    })
    const findProblemsMock = t.mock.method(Problem, 'find', () => ({
      lean: async () => [sampleProblem],
    }) as unknown as ReturnType<typeof Problem.find>)
    const findCodingSessionsMock = t.mock.method(CodingSession, 'find', () => ({
      lean: async () => [],
    }) as unknown as ReturnType<typeof CodingSession.find>)

    try {
      // Client tries to spoof accepted 4/4 on OA submit, while code only passes test 0
      const graded = await mockSessionService.submitMockSession('mock-auth-1', {
        endedReason: 'submitted',
        problems: [
          {
            problemId: 'two-sum-oa',
            code: 'function twoSum(nums, target) { return [0, 1]; }',
            result: {
              submitted: true,
              verdict: 'accepted',
              passedTests: 4,
              totalTests: 4,
              hiddenTestsPassed: 2,
              hiddenTestsTotal: 2,
              executionTimeMs: 0.1,
            },
          },
        ],
      })

      const gradedProblem = graded.session.problems[0]!
      assert.equal(gradedProblem.result.verdict, 'wrong-answer')
      assert.equal(gradedProblem.result.passedTests, 2) // [0,1] matches case 0 and hidden case 2
      assert.equal(gradedProblem.result.totalTests, 4)
      assert.equal(gradedProblem.result.hiddenTestsPassed, 1)
      assert.equal(gradedProblem.result.hiddenTestsTotal, 2)
      assert.ok(typeof gradedProblem.result.executionTimeMs === 'number')
    } finally {
      findMockSession.mock.restore()
      updateMockSession.mock.restore()
      findProblemsMock.mock.restore()
      findCodingSessionsMock.mock.restore()
    }
  })
})
