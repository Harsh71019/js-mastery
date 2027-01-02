import { Router, type Request, type Response } from 'express'
import { env } from '../config/env'
import { buildOpenApiSpec, type OpenApiSpec } from '../openapi/spec'

const router = Router()

let cachedSpec: OpenApiSpec | null = null

const getSpec = (): OpenApiSpec => {
  if (!cachedSpec) {
    cachedSpec = buildOpenApiSpec()
  }
  return cachedSpec
}

const renderExplorerHtml = (): string => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>JS Mastery API Explorer</title>
  <style>
    :root {
      --bg-primary: #0a0a0a;
      --bg-secondary: #111111;
      --bg-tertiary: #1a1a1a;
      --border: #262626;
      --text-primary: #f5f5f5;
      --text-secondary: #a3a3a3;
      --accent-blue: #3b82f6;
      --accent-green: #22c55e;
      --accent-amber: #f59e0b;
      --accent-red: #ef4444;
      --accent-purple: #a855f7;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg-primary);
      color: var(--text-primary);
      line-height: 1.5;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 10;
      background: var(--bg-secondary);
      border-bottom: 1px solid var(--border);
      padding: 16px 24px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    header h1 { margin: 0; font-size: 18px; font-weight: 600; }
    .meta { color: var(--text-secondary); font-size: 13px; }
    .controls { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    input[type="search"], select {
      background: var(--bg-tertiary);
      color: var(--text-primary);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 7px 12px;
      font-size: 13px;
    }
    input[type="search"] { width: 240px; }
    a.btn {
      color: var(--text-primary);
      text-decoration: none;
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 13px;
    }
    a.btn:hover { border-color: var(--accent-blue); }
    main { max-width: 1120px; margin: 0 auto; padding: 24px; }
    .error {
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.4);
      color: #fca5a5;
      padding: 12px 16px;
      border-radius: 8px;
    }
    .tag-group { margin-bottom: 28px; }
    .tag-title {
      font-size: 15px;
      font-weight: 600;
      margin: 0 0 10px;
      color: var(--text-primary);
      border-bottom: 1px solid var(--border);
      padding-bottom: 6px;
    }
    details.op {
      background: var(--bg-secondary);
      border: 1px solid var(--border);
      border-radius: 8px;
      margin-bottom: 8px;
      overflow: hidden;
    }
    details.op[open] { border-color: #3a3a3a; }
    summary.op-head {
      list-style: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      font-size: 13px;
    }
    summary.op-head::-webkit-details-marker { display: none; }
    .method {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
      font-size: 11px;
      text-transform: uppercase;
      min-width: 58px;
      text-align: center;
      padding: 3px 6px;
      border-radius: 4px;
    }
    .m-get { background: rgba(59, 130, 246, 0.18); color: #93c5fd; }
    .m-post { background: rgba(34, 197, 94, 0.18); color: #86efac; }
    .m-put, .m-patch { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
    .m-delete { background: rgba(239, 68, 68, 0.18); color: #fca5a5; }
    .path { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--text-primary); }
    .summary { color: var(--text-secondary); margin-left: auto; text-align: right; }
    .op-body {
      border-top: 1px solid var(--border);
      padding: 12px 16px;
      background: #0d0d0d;
      font-size: 13px;
    }
    .section-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-secondary);
      margin: 10px 0 6px;
    }
    .section-label:first-child { margin-top: 0; }
    pre {
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 10px;
      overflow-x: auto;
      font-size: 12px;
      margin: 0;
    }
    .schemas {
      margin-top: 36px;
      padding-top: 20px;
      border-top: 1px solid var(--border);
    }
    .badge {
      display: inline-block;
      font-size: 11px;
      padding: 2px 6px;
      border-radius: 4px;
      background: rgba(168, 85, 247, 0.18);
      color: #d8b4fe;
      margin-right: 6px;
    }
    .empty { color: var(--text-secondary); padding: 24px 0; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1 id="title">API Explorer</h1>
      <div class="meta" id="meta">Loading OpenAPI specification...</div>
    </div>
    <div class="controls">
      <input type="search" id="search" placeholder="Filter paths or summaries..." />
      <select id="tagFilter"><option value="">All tags</option></select>
      <a class="btn" href="/api/openapi.json" target="_blank" rel="noreferrer">openapi.json</a>
    </div>
  </header>
  <main id="app"><p class="meta">Fetching /api/openapi.json...</p></main>
  <script>
    (function () {
      const appEl = document.getElementById('app');
      const titleEl = document.getElementById('title');
      const metaEl = document.getElementById('meta');
      const searchEl = document.getElementById('search');
      const tagFilterEl = document.getElementById('tagFilter');

      function esc(str) {
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function resolveRef(spec, schema) {
        if (!schema || typeof schema !== 'object') return schema;
        if (schema.$ref && typeof schema.$ref === 'string') {
          const prefix = '#/components/schemas/';
          if (schema.$ref.startsWith(prefix)) {
            const name = schema.$ref.slice(prefix.length);
            return spec.components && spec.components.schemas && spec.components.schemas[name]
              ? spec.components.schemas[name]
              : schema;
          }
        }
        return schema;
      }

      function render(spec) {
        const query = (searchEl.value || '').trim().toLowerCase();
        const selectedTag = tagFilterEl.value;
        const groups = new Map();

        Object.entries(spec.paths || {}).forEach(([path, methods]) => {
          Object.entries(methods || {}).forEach(([method, op]) => {
            const tags = Array.isArray(op.tags) && op.tags.length > 0 ? op.tags : ['Other'];
            const tag = tags[0];
            if (selectedTag && !tags.includes(selectedTag)) return;
            const hay = (method + ' ' + path + ' ' + (op.summary || '') + ' ' + tags.join(' ')).toLowerCase();
            if (query && !hay.includes(query)) return;
            if (!groups.has(tag)) groups.set(tag, []);
            groups.get(tag).push({ method, path, op });
          });
        });

        let html = '';
        if (groups.size === 0) {
          html = '<p class="empty">No matching endpoints found.</p>';
        } else {
          groups.forEach((items, tag) => {
            html += '<section class="tag-group"><h2 class="tag-title">' + esc(tag) + ' (' + items.length + ')</h2>';
            items.forEach(({ method, path, op }) => {
              const secBadges = (op.security || [])
                .map((s) => '<span class="badge">' + esc(Object.keys(s).join(', ')) + '</span>')
                .join('');
              let body = '';
              if (secBadges) {
                body += '<div class="section-label">Security</div><div>' + secBadges + '</div>';
              }
              if (Array.isArray(op.parameters) && op.parameters.length > 0) {
                body += '<div class="section-label">Parameters</div><pre>' +
                  esc(JSON.stringify(op.parameters, null, 2)) + '</pre>';
              }
              if (op.requestBody && op.requestBody.content && op.requestBody.content['application/json']) {
                const rawSchema = op.requestBody.content['application/json'].schema;
                const resolved = resolveRef(spec, rawSchema);
                body += '<div class="section-label">Request Body Schema</div><pre>' +
                  esc(JSON.stringify(resolved, null, 2)) + '</pre>';
              }
              body += '<div class="section-label">Responses</div><pre>' +
                esc(JSON.stringify(op.responses || {}, null, 2)) + '</pre>';

              html += '<details class="op">' +
                '<summary class="op-head">' +
                '<span class="method m-' + esc(method.toLowerCase()) + '">' + esc(method) + '</span>' +
                '<span class="path">' + esc(path) + '</span>' +
                '<span class="summary">' + esc(op.summary || '') + '</span>' +
                '</summary>' +
                '<div class="op-body">' + body + '</div>' +
                '</details>';
            });
            html += '</section>';
          });
        }

        const schemaNames = Object.keys((spec.components && spec.components.schemas) || {}).sort();
        if (!query && !selectedTag && schemaNames.length > 0) {
          html += '<section class="schemas"><h2 class="tag-title">Component Schemas (' + schemaNames.length + ')</h2>';
          schemaNames.forEach((name) => {
            html += '<details class="op"><summary class="op-head"><span class="path">' + esc(name) + '</span></summary>' +
              '<div class="op-body"><pre>' + esc(JSON.stringify(spec.components.schemas[name], null, 2)) + '</pre></div></details>';
          });
          html += '</section>';
        }

        appEl.innerHTML = html;
      }

      fetch('/api/openapi.json')
        .then((res) => {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then((spec) => {
          titleEl.textContent = (spec.info && spec.info.title) || 'API Explorer';
          const pathCount = Object.keys(spec.paths || {}).length;
          const schemaCount = Object.keys((spec.components && spec.components.schemas) || {}).length;
          metaEl.textContent = 'OpenAPI ' + spec.openapi + ' · v' + (spec.info && spec.info.version) +
            ' · ' + pathCount + ' paths · ' + schemaCount + ' schemas';

          const tags = new Set();
          Object.values(spec.paths || {}).forEach((methods) => {
            Object.values(methods || {}).forEach((op) => {
              (op.tags || []).forEach((t) => tags.add(t));
            });
          });
          Array.from(tags).sort().forEach((tag) => {
            const opt = document.createElement('option');
            opt.value = tag;
            opt.textContent = tag;
            tagFilterEl.appendChild(opt);
          });

          searchEl.addEventListener('input', () => render(spec));
          tagFilterEl.addEventListener('change', () => render(spec));
          render(spec);
        })
        .catch((err) => {
          metaEl.textContent = 'Failed to load specification';
          appEl.innerHTML = '<div class="error">Could not load /api/openapi.json: ' + esc(err.message) + '</div>';
        });
    })();
  </script>
</body>
</html>`

const guardNonProduction = (_req: Request, res: Response): boolean => {
  if (env.NODE_ENV === 'production') {
    res.status(404).json({ error: 'Route not found' })
    return false
  }
  return true
}

router.get('/openapi.json', (_req: Request, res: Response) => {
  if (!guardNonProduction(_req, res)) return
  res.set('Cache-Control', 'no-store').status(200).json(getSpec())
})

router.get('/docs', (_req: Request, res: Response) => {
  if (!guardNonProduction(_req, res)) return
  res
    .setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:",
    )
    .type('html')
    .status(200)
    .send(renderExplorerHtml())
})

export default router
