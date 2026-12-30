import type { UiCheck } from '@/types/problem'

export type SandboxConsoleLevel = 'log' | 'info' | 'warn' | 'error'

export interface SandboxConsoleEntry {
  readonly id: string
  readonly level: SandboxConsoleLevel
  readonly message: string
  readonly timestamp: number
}

export interface UiCheckResult {
  readonly id: string
  readonly label: string
  readonly passed: boolean
  readonly error: string | null
  readonly durationMs: number
}

export interface UiCheckRunSummary {
  readonly results: readonly UiCheckResult[]
  readonly allPassed: boolean
  readonly timedOut: boolean
  readonly totalDurationMs: number
}

const CHECK_TIMEOUT_MS = 6000

const escapeClosingTag = (source: string, tag: 'script' | 'style'): string =>
  source.replace(new RegExp(`</${tag}`, 'gi'), `<\\/${tag}`)

const BASE_SANDBOX_CSS = `
*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: #06070b;
  color: #f2f3f7;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  -webkit-font-smoothing: antialiased;
}
body {
  padding: 16px;
}
button, input, textarea, select {
  font-family: inherit;
}
`

const CONSOLE_BRIDGE_SCRIPT = `
(function () {
  var formatArg = function (arg) {
    if (arg === null) return 'null';
    if (arg === undefined) return 'undefined';
    if (typeof arg === 'string') return arg;
    if (typeof arg === 'number' || typeof arg === 'boolean' || typeof arg === 'bigint') return String(arg);
    if (arg instanceof Error) return arg.message || String(arg);
    try { return JSON.stringify(arg); } catch (_) { return String(arg); }
  };
  var emit = function (level, args) {
    try {
      var message = Array.prototype.slice.call(args).map(formatArg).join(' ');
      window.parent.postMessage({ type: 'dom-sandbox-console', level: level, message: message }, '*');
    } catch (_) {}
  };
  ['log', 'info', 'warn', 'error'].forEach(function (level) {
    var orig = console[level];
    console[level] = function () {
      emit(level, arguments);
      if (typeof orig === 'function') {
        try { orig.apply(console, arguments); } catch (_) {}
      }
    };
  });
  window.addEventListener('error', function (event) {
    var msg = event && event.message ? event.message : 'Uncaught script error';
    emit('error', [msg]);
  });
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason ? (event.reason.message || String(event.reason)) : 'Unhandled promise rejection';
    emit('error', [reason]);
  });
})();
`

export const buildDomPreviewSrcDoc = (html: string, css: string, js: string): string => {
  const safeCss = escapeClosingTag(css, 'style')
  const safeJs = escapeClosingTag(js, 'script')
  const closeScript = '</' + 'script>'
  const closeStyle = '</' + 'style>'

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>${BASE_SANDBOX_CSS}${closeStyle}
<style>${safeCss}${closeStyle}
</head>
<body>
${html}
<script>${CONSOLE_BRIDGE_SCRIPT}${closeScript}
<script>
try {
${safeJs}
} catch (err) {
  console.error(err && err.message ? err.message : String(err));
}
${closeScript}
</body>
</html>`
}

const buildUiChecksSrcDoc = (
  html: string,
  css: string,
  js: string,
  checks: readonly UiCheck[],
  runId: string,
): string => {
  const safeCss = escapeClosingTag(css, 'style')
  const safeJs = escapeClosingTag(js, 'script')
  const serializedChecks = JSON.stringify(checks)
  const serializedRunId = JSON.stringify(runId)
  const closeScript = '</' + 'script>'
  const closeStyle = '</' + 'style>'

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>${BASE_SANDBOX_CSS}${closeStyle}
<style>${safeCss}${closeStyle}
</head>
<body>
${html}
<script>
window.__uiSandboxInitError__ = null;
window.onerror = function (msg, url, line, col, err) {
  if (!window.__uiSandboxInitError__) {
    window.__uiSandboxInitError__ = err ? (err.message || String(err)) : String(msg);
  }
};
try {
${safeJs}
} catch (err) {
  window.__uiSandboxInitError__ = err && err.message ? err.message : String(err);
}
${closeScript}
<script>
(async function () {
  var checks = ${serializedChecks};
  var runId = ${serializedRunId};
  var results = [];
  var totalStart = performance.now();

  if (window.__uiSandboxInitError__) {
    checks.forEach(function (c) {
      results.push({
        id: c.id,
        label: c.label,
        passed: false,
        error: 'Init error: ' + window.__uiSandboxInitError__,
        durationMs: 0
      });
    });
    window.parent.postMessage({
      type: 'dom-sandbox-check-results',
      runId: runId,
      results: results,
      totalDurationMs: 0
    }, '*');
    return;
  }

  var AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  for (var i = 0; i < checks.length; i++) {
    var check = checks[i];
    var start = performance.now();
    try {
      var runner = new AsyncFunction(check.testCode);
      await runner();
      results.push({
        id: check.id,
        label: check.label,
        passed: true,
        error: null,
        durationMs: Math.max(0.1, +(performance.now() - start).toFixed(2))
      });
    } catch (err) {
      results.push({
        id: check.id,
        label: check.label,
        passed: false,
        error: err && err.message ? err.message : String(err),
        durationMs: Math.max(0.1, +(performance.now() - start).toFixed(2))
      });
    }
  }

  window.parent.postMessage({
    type: 'dom-sandbox-check-results',
    runId: runId,
    results: results,
    totalDurationMs: Math.max(0.1, +(performance.now() - totalStart).toFixed(2))
  }, '*');
})();
${closeScript}
</body>
</html>`
}

export const runUiChecks = (
  html: string,
  css: string,
  js: string,
  checks: readonly UiCheck[],
): Promise<UiCheckRunSummary> =>
  new Promise((resolve) => {
    const runId = `ui-check-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const iframe = document.createElement('iframe')
    // Strictly sandboxed: scripts only, NO allow-same-origin or top-navigation
    iframe.setAttribute('sandbox', 'allow-scripts')
    iframe.style.position = 'fixed'
    iframe.style.left = '-99999px'
    iframe.style.top = '0'
    iframe.style.width = '1024px'
    iframe.style.height = '768px'
    iframe.style.opacity = '0'
    iframe.style.pointerEvents = 'none'

    let settled = false
    let timeoutId: ReturnType<typeof setTimeout> | null = null

    const cleanup = (): void => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
      window.removeEventListener('message', onMessage)
      if (document.body.contains(iframe)) document.body.removeChild(iframe)
    }

    const settle = (summary: UiCheckRunSummary): void => {
      if (settled) return
      settled = true
      cleanup()
      resolve(summary)
    }

    const onMessage = (event: MessageEvent): void => {
      const source = iframe.contentWindow
      if (source === null || event.source !== (source as unknown)) return
      if (event.data?.type !== 'dom-sandbox-check-results' || event.data?.runId !== runId) return

      const results = (event.data.results as UiCheckResult[]) || []
      const totalDurationMs =
        typeof event.data.totalDurationMs === 'number' ? event.data.totalDurationMs : 0

      settle({
        results,
        allPassed: results.length > 0 && results.every((r) => r.passed),
        timedOut: false,
        totalDurationMs,
      })
    }

    timeoutId = setTimeout(() => {
      settle({
        results: checks.map((c) => ({
          id: c.id,
          label: c.label,
          passed: false,
          error: 'Check timed out — check for an infinite loop or unresolved promise',
          durationMs: CHECK_TIMEOUT_MS,
        })),
        allPassed: false,
        timedOut: true,
        totalDurationMs: CHECK_TIMEOUT_MS,
      })
    }, CHECK_TIMEOUT_MS)

    window.addEventListener('message', onMessage)
    document.body.appendChild(iframe)
    iframe.srcdoc = buildUiChecksSrcDoc(html, css, js, checks, runId)
  })
