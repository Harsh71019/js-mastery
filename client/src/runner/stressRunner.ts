import type { FuzzCase, FuzzCaseCategory, InferredArgSpec } from './fuzzer'

export type StressVerdict =
  | 'Passed'
  | 'Counterexample Found'
  | 'TLE Warning'
  | 'Time Limit Exceeded'
  | 'Error'
  | 'Unsupported'

export interface StressCounterexample {
  readonly caseId: string
  readonly label: string
  readonly category: FuzzCaseCategory
  readonly input: readonly unknown[]
  readonly expected: unknown
  readonly actual: unknown
  readonly error: string | null
  readonly sizeHint: number
  readonly userDurationMs: number
}

export interface TleWarningInfo {
  readonly caseId: string
  readonly label: string
  readonly sizeHint: number
  readonly userDurationMs: number
  readonly refDurationMs: number
  readonly slowdownRatio: number
  readonly timedOut: boolean
}

export interface StressCaseOutcome {
  readonly caseId: string
  readonly label: string
  readonly category: FuzzCaseCategory
  readonly sizeHint: number
  readonly passed: boolean
  readonly skipped: boolean
  readonly error: string | null
  readonly userDurationMs: number
  readonly refDurationMs: number
  readonly input?: readonly unknown[]
  readonly expected?: unknown
  readonly actual?: unknown
}

export interface StressTestReport {
  readonly verdict: StressVerdict
  readonly argSpecs: readonly InferredArgSpec[]
  readonly totalEdgeCases: number
  readonly passedEdgeCases: number
  readonly totalStressCases: number
  readonly passedStressCases: number
  readonly skippedCases: number
  readonly maxUserStressMs: number
  readonly maxRefStressMs: number
  readonly totalDurationMs: number
  readonly smallestCounterexample: StressCounterexample | null
  readonly tleWarning: TleWarningInfo | null
  readonly errorMessage: string | null
  readonly unsupportedReason?: string
}

export const TLE_WARN_MIN_MS = 180
export const TLE_WARN_HARD_MS = 450
export const TLE_SLOWDOWN_RATIO = 6
const HARD_TIMEOUT_MS = 5500

const DEEP_EQUAL_FN = `function deepEqual(a, b) {
  if (a === b) return true;
  if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  if (typeof a === 'number' && typeof b === 'number' && isNaN(a) && isNaN(b)) return true;
  if (typeof a !== typeof b) return false;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (a instanceof RegExp && b instanceof RegExp) return a.source === b.source && a.flags === b.flags;
  if (a instanceof Set && b instanceof Set) {
    if (a.size !== b.size) return false;
    for (var sa of a) {
      var found = false;
      for (var sb of b) {
        if (deepEqual(sa, sb)) { found = true; break; }
      }
      if (!found) return false;
    }
    return true;
  }
  if (a instanceof Map && b instanceof Map) {
    if (a.size !== b.size) return false;
    for (var [mk, mv] of a) {
      if (!b.has(mk) || !deepEqual(mv, b.get(mk))) return false;
    }
    return true;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (var di = 0; di < a.length; di++) {
      if (!deepEqual(a[di], b[di])) return false;
    }
    return true;
  }
  if (typeof a === 'object') {
    var ak = Object.keys(a).sort(), bk = Object.keys(b).sort();
    if (ak.length !== bk.length) return false;
    for (var di = 0; di < ak.length; di++) {
      if (ak[di] !== bk[di]) return false;
      if (!deepEqual(a[ak[di]], b[bk[di]])) return false;
    }
    return true;
  }
  return false;
}`

export const selectSmallestCounterexample = (
  outcomes: readonly StressCaseOutcome[],
): StressCounterexample | null => {
  const failures = outcomes.filter((o) => !o.skipped && !o.passed && o.input !== undefined)
  if (failures.length === 0) return null

  const ranked = [...failures].sort((a, b) => {
    const aStress = a.category === 'stress' ? 1 : 0
    const bStress = b.category === 'stress' ? 1 : 0
    if (aStress !== bStress) return aStress - bStress
    if (a.sizeHint !== b.sizeHint) return a.sizeHint - b.sizeHint
    const aStrLen = safeJsonLength(a.input)
    const bStrLen = safeJsonLength(b.input)
    return aStrLen - bStrLen
  })

  const best = ranked[0]!
  return {
    caseId: best.caseId,
    label: best.label,
    category: best.category,
    input: best.input ?? [],
    expected: best.expected,
    actual: best.actual,
    error: best.error,
    sizeHint: best.sizeHint,
    userDurationMs: best.userDurationMs,
  }
}

const safeJsonLength = (val: unknown): number => {
  try {
    return JSON.stringify(val)?.length ?? 999999
  } catch {
    return 999999
  }
}

export const detectTleWarning = (
  outcomes: readonly StressCaseOutcome[],
): TleWarningInfo | null => {
  let worst: TleWarningInfo | null = null

  for (const o of outcomes) {
    if (o.skipped) continue
    const refMs = Math.max(0.05, o.refDurationMs)
    const ratio = +(o.userDurationMs / refMs).toFixed(1)
    const isSlow =
      o.userDurationMs >= TLE_WARN_HARD_MS ||
      (o.userDurationMs >= TLE_WARN_MIN_MS && ratio >= TLE_SLOWDOWN_RATIO)

    if (isSlow && (!worst || o.userDurationMs > worst.userDurationMs)) {
      worst = {
        caseId: o.caseId,
        label: o.label,
        sizeHint: o.sizeHint,
        userDurationMs: +o.userDurationMs.toFixed(1),
        refDurationMs: +o.refDurationMs.toFixed(2),
        slowdownRatio: ratio,
        timedOut: false,
      }
    }
  }

  return worst
}

export const summarizeStressOutcomes = (
  outcomes: readonly StressCaseOutcome[],
  argSpecs: readonly InferredArgSpec[],
  totalDurationMs: number,
  compileOrRuntimeError: string | null = null,
): StressTestReport => {
  if (compileOrRuntimeError) {
    return {
      verdict: 'Error',
      argSpecs,
      totalEdgeCases: 0,
      passedEdgeCases: 0,
      totalStressCases: 0,
      passedStressCases: 0,
      skippedCases: 0,
      maxUserStressMs: 0,
      maxRefStressMs: 0,
      totalDurationMs,
      smallestCounterexample: null,
      tleWarning: null,
      errorMessage: compileOrRuntimeError,
    }
  }

  const activeEdge = outcomes.filter((o) => !o.skipped && o.category !== 'stress')
  const activeStress = outcomes.filter((o) => !o.skipped && o.category === 'stress')
  const skippedCases = outcomes.filter((o) => o.skipped).length

  const passedEdgeCases = activeEdge.filter((o) => o.passed).length
  const passedStressCases = activeStress.filter((o) => o.passed).length

  const maxUserStressMs = activeStress.reduce((m, o) => Math.max(m, o.userDurationMs), 0)
  const maxRefStressMs = activeStress.reduce((m, o) => Math.max(m, o.refDurationMs), 0)

  const smallestCounterexample = selectSmallestCounterexample(outcomes)
  const tleWarning = detectTleWarning(outcomes)

  let verdict: StressVerdict = 'Passed'
  if (smallestCounterexample) {
    verdict = 'Counterexample Found'
  } else if (tleWarning) {
    verdict = 'TLE Warning'
  }

  return {
    verdict,
    argSpecs,
    totalEdgeCases: activeEdge.length,
    passedEdgeCases,
    totalStressCases: activeStress.length,
    passedStressCases,
    skippedCases,
    maxUserStressMs: +maxUserStressMs.toFixed(1),
    maxRefStressMs: +maxRefStressMs.toFixed(2),
    totalDurationMs: +totalDurationMs.toFixed(1),
    smallestCounterexample,
    tleWarning,
    errorMessage: null,
  }
}

export const buildStressSandboxHtml = (
  userCode: string,
  referenceSolution: string,
  functionName: string,
  cases: readonly FuzzCase[],
  problemTestRunnerWrapper?: string,
): string => {
  const serializedCases = JSON.stringify(cases)
  const safeFnName = JSON.stringify(functionName)
  const safeProblemWrapper = JSON.stringify(problemTestRunnerWrapper ?? null)
  const safeUserCode = userCode.replace(/<\/script/gi, '<\\/script')
  const safeRefCode = JSON.stringify(referenceSolution)
  const closeScript = '</' + 'script>'

  return `<!doctype html><html><body>
<script>
window.__stressCases__ = ${serializedCases};
window.__fnName__ = ${safeFnName};
window.__problemWrapper__ = ${safeProblemWrapper};
window.__userError__ = null;

window.onerror = function(msg, url, line, col, err) {
  if (!window.__userError__) {
    window.__userError__ = err ? (err.message || String(err)) : String(msg);
  }
};

function ListNode(val, next) {
  this.val = (val === undefined ? 0 : val);
  this.next = (next === undefined ? null : next);
}
function TreeNode(val, left, right) {
  this.val = (val === undefined ? 0 : val);
  this.left = (left === undefined ? null : left);
  this.right = (right === undefined ? null : right);
}
window.ListNode = ListNode;
window.TreeNode = TreeNode;

console.log = function() {};
console.info = function() {};
console.warn = function() {};
console.error = function() {};
${closeScript}
<script>
try {
${safeUserCode}
  try {
    if (typeof ${functionName} === 'function') {
      window[${safeFnName}] = ${functionName};
    }
  } catch (_) {}
} catch (e) {
  window.__userError__ = e ? (e.message || String(e)) : 'Execution failed';
}
${closeScript}
<script>
${DEEP_EQUAL_FN}
(async function () {
  var cases = window.__stressCases__;
  var fnName = window.__fnName__;
  var problemWrapper = window.__problemWrapper__;

  if (window.__userError__) {
    window.parent.postMessage({
      type: 'stress_results',
      outcomes: [],
      totalDurationMs: 0,
      errorMessage: window.__userError__
    }, '*');
    return;
  }

  var userFn = typeof window[fnName] === 'function' ? window[fnName] : null;
  var isPrototypeMethod = false;
  var protoHost = null;
  if (!userFn) {
    var protoHosts = [Array.prototype, String.prototype, Function.prototype, Object.prototype, Promise];
    for (var pi = 0; pi < protoHosts.length; pi++) {
      if (protoHosts[pi] && typeof protoHosts[pi][fnName] === 'function') {
        userFn = protoHosts[pi][fnName];
        protoHost = protoHosts[pi];
        isPrototypeMethod = protoHosts[pi] !== Promise;
        break;
      }
    }
  }

  if (!userFn) {
    window.parent.postMessage({
      type: 'stress_results',
      outcomes: [],
      totalDurationMs: 0,
      errorMessage: 'Function "' + fnName + '" is not defined. Check that your function name matches the starter code.'
    }, '*');
    return;
  }

  // Compile reference solution strictly inside this private closure so it is never exposed on window or leaked
  var refFn = null;
  try {
    var refSource = ${safeRefCode};
    var savedProtoProp = protoHost ? protoHost[fnName] : undefined;
    var refFactory = new Function(
      'ListNode',
      'TreeNode',
      refSource + '\\ntry { if (typeof ' + fnName + ' === "function") return ' + fnName + '; } catch (_) {}\\nreturn null;'
    );
    refFn = refFactory(ListNode, TreeNode);
    if (!refFn && protoHost && typeof protoHost[fnName] === 'function' && protoHost[fnName] !== savedProtoProp) {
      refFn = protoHost[fnName];
      protoHost[fnName] = savedProtoProp;
    } else if (protoHost && savedProtoProp !== undefined) {
      protoHost[fnName] = savedProtoProp;
    }
  } catch (_) {
    refFn = null;
  }

  if (typeof refFn !== 'function') {
    window.parent.postMessage({
      type: 'stress_results',
      outcomes: [],
      totalDurationMs: 0,
      errorMessage: 'Reference oracle could not be initialized for this problem.'
    }, '*');
    return;
  }

  var cloneArgs = function(rawArgs) {
    try {
      return typeof structuredClone === 'function'
        ? structuredClone(rawArgs)
        : JSON.parse(JSON.stringify(rawArgs));
    } catch (_) {
      return rawArgs.slice();
    }
  };

  var invokeTarget = async function(fn, args) {
    if (problemWrapper) {
      var wrapper = new Function('fn', 'input', problemWrapper + '\\nreturn runner(fn, input);');
      return await wrapper(fn, args);
    }
    if (isPrototypeMethod) {
      return await fn.apply(args[0], args.slice(1));
    }
    return await fn.apply(null, args);
  };

  var truncateForDisplay = function(val) {
    if (Array.isArray(val) && val.length > 24) {
      return val.slice(0, 8).concat(['… (' + (val.length - 8) + ' more items)']);
    }
    if (typeof val === 'string' && val.length > 140) {
      return val.slice(0, 120) + '… (' + val.length + ' chars)';
    }
    return val;
  };

  var outcomes = [];
  var totalStart = performance.now();
  var SOFT_BUDGET_MS = 3800;
  var REF_MAX_SINGLE_MS = 600;

  for (var i = 0; i < cases.length; i++) {
    var c = cases[i];
    if (c.category === 'stress' && (performance.now() - totalStart) > SOFT_BUDGET_MS) {
      break;
    }

    if (c.category === 'stress') {
      window.parent.postMessage({
        type: 'stress_progress',
        caseId: c.id,
        label: c.label,
        category: c.category,
        sizeHint: c.sizeHint
      }, '*');
    }

    var refArgs = cloneArgs(c.input);
    var refExpected;
    var refDurationMs = 0;
    var refFailed = false;

    try {
      var refStart = performance.now();
      refExpected = await invokeTarget(refFn, refArgs);
      refDurationMs = Math.max(0.01, +(performance.now() - refStart).toFixed(2));
      if (refDurationMs > REF_MAX_SINGLE_MS) {
        refFailed = true;
      }
    } catch (_) {
      refFailed = true;
    }

    if (refFailed) {
      outcomes.push({
        caseId: c.id,
        label: c.label,
        category: c.category,
        sizeHint: c.sizeHint,
        passed: true,
        skipped: true,
        error: null,
        userDurationMs: 0,
        refDurationMs: refDurationMs
      });
      continue;
    }

    var userArgs = cloneArgs(c.input);
    var userStart = performance.now();
    try {
      var userActual = await invokeTarget(userFn, userArgs);
      var userDurationMs = Math.max(0.01, +(performance.now() - userStart).toFixed(2));
      var passed = deepEqual(userActual, refExpected);
      var outcome = {
        caseId: c.id,
        label: c.label,
        category: c.category,
        sizeHint: c.sizeHint,
        passed: passed,
        skipped: false,
        error: null,
        userDurationMs: userDurationMs,
        refDurationMs: refDurationMs
      };
      if (!passed) {
        if (c.category === 'stress') {
          outcome.input = ['[Stress input: ' + c.label + ']'];
          outcome.expected = truncateForDisplay(refExpected);
          outcome.actual = truncateForDisplay(userActual);
        } else {
          outcome.input = c.input;
          outcome.expected = refExpected;
          outcome.actual = userActual;
        }
      }
      outcomes.push(outcome);
    } catch (userErr) {
      var errDurationMs = Math.max(0.01, +(performance.now() - userStart).toFixed(2));
      var errMsg = userErr ? (userErr.message || String(userErr)) : 'Runtime error';
      outcomes.push({
        caseId: c.id,
        label: c.label,
        category: c.category,
        sizeHint: c.sizeHint,
        passed: false,
        skipped: false,
        error: errMsg,
        userDurationMs: errDurationMs,
        refDurationMs: refDurationMs,
        input: c.category === 'stress' ? ['[Stress input: ' + c.label + ']'] : c.input,
        expected: c.category === 'stress' ? truncateForDisplay(refExpected) : refExpected,
        actual: null
      });
    }
  }

  var totalDurationMs = Math.max(0.05, +(performance.now() - totalStart).toFixed(2));
  window.parent.postMessage({
    type: 'stress_results',
    outcomes: outcomes,
    totalDurationMs: totalDurationMs,
    errorMessage: null
  }, '*');
})();
${closeScript}
</body></html>`
}

export interface RunStressTestParams {
  readonly userCode: string
  readonly referenceSolution: string
  readonly functionName: string
  readonly cases: readonly FuzzCase[]
  readonly argSpecs: readonly InferredArgSpec[]
  readonly problemTestRunnerWrapper?: string
}

export const runStressTest = ({
  userCode,
  referenceSolution,
  functionName,
  cases,
  argSpecs,
  problemTestRunnerWrapper,
}: RunStressTestParams): Promise<StressTestReport> =>
  new Promise((resolve) => {
    const iframe = document.createElement('iframe')
    iframe.setAttribute('sandbox', 'allow-scripts')
    iframe.style.display = 'none'

    let settled = false
    let timeoutId: ReturnType<typeof setTimeout> | null = null
    let lastProgress: { caseId: string; label: string; sizeHint: number } | null = null

    const cleanup = (): void => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
      window.removeEventListener('message', onMessage)
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe)
      }
    }

    const settle = (report: StressTestReport): void => {
      if (settled) return
      settled = true
      cleanup()
      resolve(report)
    }

    const onMessage = (event: MessageEvent): void => {
      const source = iframe.contentWindow
      if (source === null || event.source !== (source as unknown)) return
      if (event.data?.type === 'stress_progress') {
        lastProgress = {
          caseId: String(event.data.caseId ?? 'stress'),
          label: String(event.data.label ?? 'Large-N Stress Input'),
          sizeHint: typeof event.data.sizeHint === 'number' ? event.data.sizeHint : 0,
        }
        return
      }
      if (event.data?.type !== 'stress_results') return

      const rawOutcomes = (event.data.outcomes as StressCaseOutcome[]) || []
      const totalDurationMs =
        typeof event.data.totalDurationMs === 'number' ? event.data.totalDurationMs : 0
      const errorMessage =
        typeof event.data.errorMessage === 'string' && event.data.errorMessage.length > 0
          ? event.data.errorMessage
          : null

      settle(summarizeStressOutcomes(rawOutcomes, argSpecs, totalDurationMs, errorMessage))
    }

    timeoutId = setTimeout(() => {
      const edgeCount = cases.filter((c) => c.category !== 'stress').length
      const stressCount = cases.filter((c) => c.category === 'stress').length
      settle({
        verdict: 'Time Limit Exceeded',
        argSpecs,
        totalEdgeCases: edgeCount,
        passedEdgeCases: lastProgress ? edgeCount : 0,
        totalStressCases: stressCount,
        passedStressCases: 0,
        skippedCases: 0,
        maxUserStressMs: HARD_TIMEOUT_MS,
        maxRefStressMs: 0,
        totalDurationMs: HARD_TIMEOUT_MS,
        smallestCounterexample: null,
        tleWarning: {
          caseId: lastProgress?.caseId ?? 'timeout',
          label: lastProgress?.label ?? 'Boundary / Stress Suite',
          sizeHint: lastProgress?.sizeHint ?? 0,
          userDurationMs: HARD_TIMEOUT_MS,
          refDurationMs: 0,
          slowdownRatio: 0,
          timedOut: true,
        },
        errorMessage: null,
      })
    }, HARD_TIMEOUT_MS)

    window.addEventListener('message', onMessage)
    document.body.appendChild(iframe)
    iframe.srcdoc = buildStressSandboxHtml(
      userCode,
      referenceSolution,
      functionName,
      cases,
      problemTestRunnerWrapper,
    )
  })
