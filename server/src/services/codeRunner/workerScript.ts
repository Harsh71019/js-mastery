/**
 * Self-contained CommonJS worker script executed inside a Node `worker_threads` Worker.
 *
 * Security & isolation layers:
 * 1. Separate V8 isolate/thread with `resourceLimits` (strict old/young gen + stack limits)
 *    and empty `env: {}` so no host secrets are present in `process.env`.
 * 2. User code runs inside a `node:vm` context backed by a null-prototype global object
 *    with `codeGeneration: { strings: false, wasm: false }` (blocks `eval` / `new Function` / Wasm).
 * 3. No host objects (`process`, `require`, `Buffer`, `fs`, `fetch`, `global`) are exposed.
 *    Minimal timer & console bridges are injected privately into a VM-compiled bootstrap IIFE
 *    with null-prototype host functions so user code cannot walk `.constructor.constructor`.
 * 4. All test inputs are JSON-parsed inside the VM realm, and all outputs/logs are bounded
 *    and converted to plain JSON-safe primitives inside the VM before `postMessage`.
 */
export const WORKER_SCRIPT_SOURCE = `'use strict';
const { parentPort, workerData } = require('node:worker_threads');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');

const MAX_TIMERS = 500;
const MAX_LOGS_PER_TEST = 100;
const MAX_LOG_CHARS = 1000;
const MAX_SERIALIZE_DEPTH = 12;
const MAX_SERIALIZE_KEYS = 200;
const MAX_SERIALIZE_ARRAY = 2000;
const MAX_STRING_CHARS = 20000;

const activeTimeouts = new Map();
const activeIntervals = new Map();
let timerIdCounter = 1;
let totalTimersCreated = 0;

function clearAllTimers() {
  for (const handle of activeTimeouts.values()) clearTimeout(handle);
  for (const handle of activeIntervals.values()) clearInterval(handle);
  activeTimeouts.clear();
  activeIntervals.clear();
}

const VM_BOOTSTRAP = \`(function(__bridge) {
  'use strict';
  const __origSetTimeout = __bridge.setTimeout;
  const __origClearTimeout = __bridge.clearTimeout;
  const __origSetInterval = __bridge.setInterval;
  const __origClearInterval = __bridge.clearInterval;
  const __origLog = __bridge.log;

  function ListNode(val, next) {
    this.val = (val === undefined ? 0 : val);
    this.next = (next === undefined ? null : next);
  }
  function TreeNode(val, left, right) {
    this.val = (val === undefined ? 0 : val);
    this.left = (left === undefined ? null : left);
    this.right = (right === undefined ? null : right);
  }
  function AbortSignal() {
    this.aborted = false;
    this.reason = undefined;
    this._listeners = [];
  }
  AbortSignal.prototype.addEventListener = function(type, fn) {
    if (type === 'abort' && typeof fn === 'function') this._listeners.push(fn);
  };
  AbortSignal.prototype.removeEventListener = function(type, fn) {
    if (type === 'abort') this._listeners = this._listeners.filter(function(l) { return l !== fn; });
  };
  function AbortController() {
    this.signal = new AbortSignal();
  }
  AbortController.prototype.abort = function(reason) {
    if (this.signal.aborted) return;
    this.signal.aborted = true;
    var err = reason !== undefined ? reason : new Error('This operation was aborted');
    if (err && typeof err === 'object' && !err.name) err.name = 'AbortError';
    if (reason === undefined) err.name = 'AbortError';
    this.signal.reason = err;
    var listeners = this.signal._listeners.slice();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i]({ type: 'abort', target: this.signal }); } catch (_) {}
    }
  };

  function __formatArg(arg) {
    if (arg === null) return 'null';
    if (arg === undefined) return 'undefined';
    if (typeof arg === 'string') return arg;
    if (typeof arg === 'number' || typeof arg === 'boolean' || typeof arg === 'bigint') return String(arg);
    if (typeof arg === 'symbol') return arg.toString();
    try {
      return JSON.stringify(arg);
    } catch (_) {
      return String(arg);
    }
  }

  function __emitLog(type, args) {
    try {
      var prefix = type === 'log' ? '' : '[' + type.toUpperCase() + '] ';
      var parts = [];
      for (var i = 0; i < args.length; i++) parts.push(__formatArg(args[i]));
      __origLog(prefix + parts.join(' '));
    } catch (_) {}
  }

  globalThis.ListNode = ListNode;
  globalThis.TreeNode = TreeNode;
  globalThis.AbortController = AbortController;
  globalThis.AbortSignal = AbortSignal;
  globalThis.console = {
    log: function() { __emitLog('log', arguments); },
    info: function() { __emitLog('info', arguments); },
    warn: function() { __emitLog('warn', arguments); },
    error: function() { __emitLog('error', arguments); },
  };
  globalThis.setTimeout = function(cb, delay) {
    if (typeof cb !== 'function') throw new TypeError('Callback must be a function');
    var extraArgs = Array.prototype.slice.call(arguments, 2);
    return __origSetTimeout(function() { cb.apply(undefined, extraArgs); }, delay);
  };
  globalThis.clearTimeout = function(id) {
    __origClearTimeout(id);
  };
  globalThis.setInterval = function(cb, delay) {
    if (typeof cb !== 'function') throw new TypeError('Callback must be a function');
    var extraArgs = Array.prototype.slice.call(arguments, 2);
    return __origSetInterval(function() { cb.apply(undefined, extraArgs); }, delay);
  };
  globalThis.clearInterval = function(id) {
    __origClearInterval(id);
  };
  globalThis.queueMicrotask = function(cb) {
    if (typeof cb !== 'function') throw new TypeError('Callback must be a function');
    Promise.resolve().then(cb);
  };
  globalThis.structuredClone = function(val) {
    if (val === undefined) return undefined;
    return JSON.parse(JSON.stringify(val));
  };
  globalThis.window = globalThis;

  function __deepEqual(a, b) {
    if (a === b) return true;
    if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
    if (a === null || a === undefined || b === null || b === undefined) return false;
    if (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)) return true;
    if (typeof a !== typeof b) return false;
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
    if (a instanceof RegExp && b instanceof RegExp) return a.source === b.source && a.flags === b.flags;
    if (a instanceof Set && b instanceof Set) {
      if (a.size !== b.size) return false;
      for (var sa of a) {
        var found = false;
        for (var sb of b) {
          if (__deepEqual(sa, sb)) { found = true; break; }
        }
        if (!found) return false;
      }
      return true;
    }
    if (a instanceof Map && b instanceof Map) {
      if (a.size !== b.size) return false;
      for (var entry of a) {
        if (!b.has(entry[0]) || !__deepEqual(entry[1], b.get(entry[0]))) return false;
      }
      return true;
    }
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) {
      if (a.length !== b.length) return false;
      for (var di = 0; di < a.length; di++) {
        if (!__deepEqual(a[di], b[di])) return false;
      }
      return true;
    }
    if (typeof a === 'object') {
      var ak = Object.keys(a).sort(), bk = Object.keys(b).sort();
      if (ak.length !== bk.length) return false;
      for (var ki = 0; ki < ak.length; ki++) {
        if (ak[ki] !== bk[ki]) return false;
        if (!__deepEqual(a[ak[ki]], b[bk[ki]])) return false;
      }
      return true;
    }
    return false;
  }

  function __toPlain(val, depth, seen) {
    if (val === null || val === undefined) return val;
    var t = typeof val;
    if (t === 'boolean' || t === 'number') {
      if (t === 'number' && !Number.isFinite(val)) return String(val);
      return val;
    }
    if (t === 'string') {
      return val.length > \${MAX_STRING_CHARS} ? val.slice(0, \${MAX_STRING_CHARS}) + '…[truncated]' : val;
    }
    if (t === 'bigint') return val.toString();
    if (t === 'symbol' || t === 'function') return String(val);
    if (depth > \${MAX_SERIALIZE_DEPTH}) return '[Max Depth]';
    if (val instanceof Date) return val.toISOString();
    if (val instanceof RegExp) return val.toString();
    if (seen.has(val)) return '[Circular]';
    seen.add(val);
    try {
      if (val instanceof Set) {
        var setArr = [];
        var sc = 0;
        for (var sv of val) {
          if (sc++ >= \${MAX_SERIALIZE_ARRAY}) { setArr.push('[Truncated]'); break; }
          setArr.push(__toPlain(sv, depth + 1, seen));
        }
        return setArr;
      }
      if (val instanceof Map) {
        var mapObj = {};
        var mc = 0;
        for (var me of val) {
          if (mc++ >= \${MAX_SERIALIZE_KEYS}) break;
          mapObj[String(me[0])] = __toPlain(me[1], depth + 1, seen);
        }
        return mapObj;
      }
      if (Array.isArray(val)) {
        var outArr = [];
        var limit = Math.min(val.length, \${MAX_SERIALIZE_ARRAY});
        for (var i = 0; i < limit; i++) {
          outArr.push(__toPlain(val[i], depth + 1, seen));
        }
        if (val.length > limit) outArr.push('[Truncated ' + (val.length - limit) + ' items]');
        return outArr;
      }
      var keys = Object.keys(val);
      var outObj = {};
      var keyLimit = Math.min(keys.length, \${MAX_SERIALIZE_KEYS});
      for (var k = 0; k < keyLimit; k++) {
        var key = keys[k];
        outObj[key] = __toPlain(val[key], depth + 1, seen);
      }
      return outObj;
    } finally {
      seen.delete(val);
    }
  }

  return {
    deepEqual: __deepEqual,
    parseJson: function(str) { return JSON.parse(str); },
    serializePlain: function(val) {
      var plain = __toPlain(val, 0, new Set());
      try {
        return JSON.stringify(plain);
      } catch (_) {
        return JSON.stringify(String(val));
      }
    },
    resolveTarget: function(fnName) {
      if (typeof globalThis[fnName] === 'function') {
        return { fn: globalThis[fnName], isPrototypeMethod: false };
      }
      var protoHosts = [Array.prototype, String.prototype, Function.prototype, Object.prototype, Promise];
      for (var pi = 0; pi < protoHosts.length; pi++) {
        if (protoHosts[pi] && typeof protoHosts[pi][fnName] === 'function') {
          return { fn: protoHosts[pi][fnName], isPrototypeMethod: protoHosts[pi] !== Promise };
        }
      }
      return { fn: null, isPrototypeMethod: false };
    },
    consumeIterable: async function(actual, opts) {
      if (!actual || typeof actual !== 'object') return actual;
      var isGen = Boolean(opts.isGenerator);
      var isIter = Boolean(opts.isIterable) || (typeof actual[Symbol.iterator] === 'function' && (isGen || Boolean(opts.take)));
      var isAsyncGen = Boolean(opts.isAsyncGenerator);
      var isAsyncIter = Boolean(opts.isAsyncIterable) || (typeof actual[Symbol.asyncIterator] === 'function' && (isAsyncGen || Boolean(opts.take)));
      var limit = typeof opts.take === 'number' && opts.take > 0 ? opts.take : 100;
      if (isGen || isIter) {
        var arr = [];
        var c = 0;
        for (var item of actual) {
          arr.push(item);
          if (++c >= limit) break;
        }
        return arr;
      }
      if (isAsyncGen || isAsyncIter) {
        var asyncArr = [];
        var ac = 0;
        for await (var aItem of actual) {
          asyncArr.push(aItem);
          if (++ac >= limit) break;
        }
        return asyncArr;
      }
      return actual;
    }
  };
})\`;

async function run() {
  const { code, functionName, tests, testRunnerWrapper, timeoutMs } = workerData;
  const effectiveTimeout = typeof timeoutMs === 'number' && timeoutMs > 0 ? timeoutMs : 5000;
  let currentLogs = [];

  const bridge = Object.create(null);
  const hostSetTimeout = function(cb, delay) {
    if (++totalTimersCreated > MAX_TIMERS) {
      throw new RangeError('Too many timers scheduled');
    }
    const id = timerIdCounter++;
    const safeDelay = Math.min(Math.max(0, Number(delay) || 0), effectiveTimeout);
    const handle = setTimeout(() => {
      activeTimeouts.delete(id);
      try { cb(); } catch (_) {}
    }, safeDelay);
    activeTimeouts.set(id, handle);
    return id;
  };
  const hostClearTimeout = function(id) {
    const handle = activeTimeouts.get(id);
    if (handle !== undefined) {
      clearTimeout(handle);
      activeTimeouts.delete(id);
    }
  };
  const hostSetInterval = function(cb, delay) {
    if (++totalTimersCreated > MAX_TIMERS) {
      throw new RangeError('Too many timers scheduled');
    }
    const id = timerIdCounter++;
    const safeDelay = Math.min(Math.max(1, Number(delay) || 1), effectiveTimeout);
    const handle = setInterval(() => {
      try { cb(); } catch (_) {}
    }, safeDelay);
    activeIntervals.set(id, handle);
    return id;
  };
  const hostClearInterval = function(id) {
    const handle = activeIntervals.get(id);
    if (handle !== undefined) {
      clearInterval(handle);
      activeIntervals.delete(id);
    }
  };
  const hostLog = function(line) {
    if (currentLogs.length >= MAX_LOGS_PER_TEST) return;
    const str = typeof line === 'string' ? line : String(line);
    currentLogs.push(str.length > MAX_LOG_CHARS ? str.slice(0, MAX_LOG_CHARS) + '…' : str);
  };

  Object.setPrototypeOf(hostSetTimeout, null);
  Object.setPrototypeOf(hostClearTimeout, null);
  Object.setPrototypeOf(hostSetInterval, null);
  Object.setPrototypeOf(hostClearInterval, null);
  Object.setPrototypeOf(hostLog, null);

  bridge.setTimeout = hostSetTimeout;
  bridge.clearTimeout = hostClearTimeout;
  bridge.setInterval = hostSetInterval;
  bridge.clearInterval = hostClearInterval;
  bridge.log = hostLog;

  const context = vm.createContext(Object.create(null), {
    codeGeneration: { strings: false, wasm: false },
  });

  const bootstrapFactory = new vm.Script(VM_BOOTSTRAP, { filename: 'sandbox-bootstrap.js' }).runInContext(context, {
    timeout: 1000,
  });
  const helpers = bootstrapFactory(bridge);

  const safeFnName = JSON.stringify(functionName);
  const isValidIdentifier = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(functionName);
  const bindSnippet = isValidIdentifier
    ? '\\ntry { if (typeof ' + functionName + ' === "function") { globalThis[' + safeFnName + '] = ' + functionName + '; } } catch (_) {}'
    : '';

  const initialMem = process.memoryUsage();
  const initialCpu = process.cpuUsage();
  let peakHeapBytes = initialMem.heapUsed;
  const results = [];

  try {
    const userScript = new vm.Script(code + bindSnippet, { filename: 'solution.js' });
    userScript.runInContext(context, { timeout: effectiveTimeout });
  } catch (compileErr) {
    const errMsg = compileErr && compileErr.message
      ? (compileErr.name ? compileErr.name + ': ' + compileErr.message : compileErr.message)
      : String(compileErr);
    for (const t of tests) {
      results.push({
        input: t.input,
        expected: t.expected,
        actual: null,
        passed: false,
        error: errMsg,
        durationMs: 0,
        memoryBytes: 0,
        logs: currentLogs.slice(),
        hidden: Boolean(t.hidden),
        ...(t.label ? { label: t.label } : {}),
      });
    }
    const endMem = process.memoryUsage();
    const cpuDelta = process.cpuUsage(initialCpu);
    const cpuTimeMs = Number(((cpuDelta.user + cpuDelta.system) / 1000).toFixed(2));
    parentPort.postMessage({
      type: 'results',
      results,
      executionTimeMs: 0,
      cpuTimeMs,
      memoryBytes: Math.max(0, endMem.heapUsed),
      memoryUsageMb: Number((endMem.heapUsed / (1024 * 1024)).toFixed(2)),
      memoryExceeded: false,
    });
    return;
  }

  const resolved = helpers.resolveTarget(functionName);
  if (!resolved.fn) {
    const missingErr = 'Function "' + functionName + '" is not defined. Check the function name matches the starter code.';
    for (const t of tests) {
      results.push({
        input: t.input,
        expected: t.expected,
        actual: null,
        passed: false,
        error: missingErr,
        durationMs: 0,
        memoryBytes: 0,
        logs: currentLogs.slice(),
        hidden: Boolean(t.hidden),
        ...(t.label ? { label: t.label } : {}),
      });
    }
    const endMem = process.memoryUsage();
    const cpuDelta = process.cpuUsage(initialCpu);
    const cpuTimeMs = Number(((cpuDelta.user + cpuDelta.system) / 1000).toFixed(2));
    parentPort.postMessage({
      type: 'results',
      results,
      executionTimeMs: 0,
      cpuTimeMs,
      memoryBytes: Math.max(0, endMem.heapUsed),
      memoryUsageMb: Number((endMem.heapUsed / (1024 * 1024)).toFixed(2)),
      memoryExceeded: false,
    });
    return;
  }

  const targetFn = resolved.fn;
  const isPrototypeMethod = resolved.isPrototypeMethod;
  const execStart = performance.now();
  let memoryExceeded = false;

  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    currentLogs = [];
    const testStart = performance.now();
    const heapBefore = process.memoryUsage().heapUsed;

    try {
      const rawArgs = Array.isArray(t.input) ? t.input : [t.input];
      let args = helpers.parseJson(JSON.stringify(rawArgs));

      if (t.isEval) {
        for (let ai = 0; ai < args.length; ai++) {
          if (typeof args[ai] === 'string') {
            try {
              args[ai] = new vm.Script('(' + args[ai] + ')', { filename: 'test-input.js' })
                .runInContext(context, { timeout: effectiveTimeout });
            } catch (_) {
              // keep original string if not a valid expression
            }
          }
        }
      }

      if (t.spreadInput && args.length === 1 && Array.isArray(args[0])) {
        args = args[0];
      }

      let actual;
      const activeWrapper = t.testRunnerWrapper || testRunnerWrapper;
      if (activeWrapper) {
        const wrapperFn = new vm.Script(
          '(async function(fn, input) { ' + activeWrapper + '\\nreturn await runner(fn, input); })',
          { filename: 'test-wrapper.js' },
        ).runInContext(context, { timeout: effectiveTimeout });
        actual = await wrapperFn(targetFn, args);
      } else if (isPrototypeMethod) {
        actual = await targetFn.apply(args[0], args.slice(1));
      } else {
        actual = await targetFn.apply(null, args);
      }

      actual = await helpers.consumeIterable(actual, {
        isGenerator: t.isGenerator,
        isIterable: t.isIterable,
        isAsyncGenerator: t.isAsyncGenerator,
        isAsyncIterable: t.isAsyncIterable,
        take: t.take,
      });

      const expectedInVm = t.expected === undefined ? undefined : helpers.parseJson(JSON.stringify(t.expected));
      const passed = helpers.deepEqual(actual, expectedInVm);
      const serializedActualJson = helpers.serializePlain(actual);
      const plainActual = serializedActualJson === undefined ? null : JSON.parse(serializedActualJson);

      const testDuration = Math.max(0.01, Number((performance.now() - testStart).toFixed(2)));
      const heapAfter = process.memoryUsage().heapUsed;
      peakHeapBytes = Math.max(peakHeapBytes, heapAfter);
      const testMemoryDelta = Math.max(0, heapAfter - heapBefore);

      results.push({
        input: t.input,
        expected: t.expected,
        actual: plainActual,
        passed,
        error: null,
        durationMs: testDuration,
        memoryBytes: testMemoryDelta,
        logs: currentLogs.slice(),
        hidden: Boolean(t.hidden),
        ...(t.label ? { label: t.label } : {}),
      });
    } catch (runtimeErr) {
      const testDurationErr = Math.max(0.01, Number((performance.now() - testStart).toFixed(2)));
      const errMsg = runtimeErr && runtimeErr.message
        ? (runtimeErr.name ? runtimeErr.name + ': ' + runtimeErr.message : runtimeErr.message)
        : String(runtimeErr);
      if (
        errMsg.includes('Out of memory') ||
        errMsg.includes('heap limit') ||
        errMsg.includes('allocation failed')
      ) {
        memoryExceeded = true;
      }
      results.push({
        input: t.input,
        expected: t.expected,
        actual: null,
        passed: false,
        error: errMsg,
        durationMs: testDurationErr,
        memoryBytes: 0,
        logs: currentLogs.slice(),
        hidden: Boolean(t.hidden),
        ...(t.label ? { label: t.label } : {}),
      });
    }
  }

  const totalTimeMs = Math.max(0.05, Number((performance.now() - execStart).toFixed(2)));
  const cpuDelta = process.cpuUsage(initialCpu);
  const cpuTimeMs = Math.max(0.01, Number(((cpuDelta.user + cpuDelta.system) / 1000).toFixed(2)));
  const finalMem = process.memoryUsage();
  const peakBytes = Math.max(peakHeapBytes, finalMem.heapUsed);
  const memoryUsageMb = Number((peakBytes / (1024 * 1024)).toFixed(2));

  parentPort.postMessage({
    type: 'results',
    results,
    executionTimeMs: totalTimeMs,
    cpuTimeMs,
    memoryBytes: Math.round(peakBytes),
    memoryUsageMb,
    memoryExceeded,
  });
}

const keepAliveTimer = setTimeout(() => {}, (typeof workerData.timeoutMs === 'number' ? workerData.timeoutMs : 5000) + 2000);

run()
  .catch((err) => {
    const msg = err && err.message ? err.message : String(err);
    parentPort.postMessage({ type: 'fatal', error: msg });
  })
  .finally(() => {
    clearTimeout(keepAliveTimer);
    clearAllTimers();
  });
`
