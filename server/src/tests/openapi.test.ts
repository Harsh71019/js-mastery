import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import { app } from '../app'
import { buildOpenApiSpec, type OpenApiSpec } from '../openapi/spec'

const containsKey = (value: unknown, targetKey: string): boolean => {
  if (Array.isArray(value)) {
    return value.some((item) => containsKey(item, targetKey))
  }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === targetKey || containsKey(v, targetKey)) {
        return true
      }
    }
  }
  return false
}

const collectRefs = (value: unknown, refs: string[] = []): string[] => {
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, refs)
    return refs
  }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '$ref' && typeof v === 'string') {
        refs.push(v)
      } else {
        collectRefs(v, refs)
      }
    }
  }
  return refs
}

const startServer = (
  listener: http.RequestListener,
): Promise<{ server: http.Server; baseUrl: string }> =>
  new Promise((resolve, reject) => {
    const server = http.createServer(listener)
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` })
    })
  })

const closeServer = (server: http.Server): Promise<void> =>
  new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()))
  })

describe('OpenAPI 3.0.3 Spec & Docs Routes', () => {
  it('builds a valid OpenAPI 3.0.3 document from Zod schemas without disallowed $schema keys', () => {
    const spec: OpenApiSpec = buildOpenApiSpec()

    assert.equal(spec.openapi, '3.0.3')
    assert.ok(spec.info.title.length > 0)
    assert.ok(spec.info.version.length > 0)
    assert.ok(spec.paths && typeof spec.paths === 'object')
    assert.ok(spec.components?.schemas && typeof spec.components.schemas === 'object')

    const schemaEntries = Object.entries(spec.components.schemas)
    assert.ok(schemaEntries.length >= 25, `Expected >= 25 schemas, got ${schemaEntries.length}`)

    for (const [name, schema] of schemaEntries) {
      assert.ok(schema !== null && typeof schema === 'object' && !Array.isArray(schema), `Schema ${name} must be an object`)
      assert.equal(
        containsKey(schema, '$schema'),
        false,
        `Component schema "${name}" must not contain disallowed "$schema" key`,
      )
    }

    const prefix = '#/components/schemas/'
    for (const ref of collectRefs(spec)) {
      assert.ok(ref.startsWith(prefix), `Unexpected $ref format: ${ref}`)
      const schemaName = ref.slice(prefix.length)
      assert.ok(
        Object.prototype.hasOwnProperty.call(spec.components.schemas, schemaName),
        `Broken $ref "${ref}" — missing from components.schemas`,
      )
    }
  })

  it('includes all core API route groups in paths', () => {
    const spec = buildOpenApiSpec()
    const requiredPaths = [
      '/api/health',
      '/api/metrics',
      '/api/problems',
      '/api/problems/{id}',
      '/api/problems/categories/counts',
      '/api/problems/collections/counts',
      '/api/problems/companies/counts',
      '/api/problems/patterns',
      '/api/problems/{id}/evaluate',
      '/api/progress',
      '/api/submissions/{problemId}',
      '/api/telemetry/dashboard',
      '/api/telemetry/sessions/{sessionId}',
      '/api/mock-sessions',
      '/api/study-plans/custom',
      '/api/behavioral-stories',
      '/api/ai/status',
      '/api/ai/socratic',
      '/api/ai/pitch-grade',
      '/api/ai/code-review',
      '/api/notes',
      '/api/notes/{problemId}',
      '/api/lists',
      '/api/articles',
      '/api/daily',
    ]

    for (const routePath of requiredPaths) {
      assert.ok(
        Object.prototype.hasOwnProperty.call(spec.paths, routePath),
        `Expected OpenAPI spec to include path "${routePath}"`,
      )
    }
  })

  it('serves GET /api/openapi.json and GET /api/docs with 200 in non-production', async () => {
    const { server, baseUrl } = await startServer(app)
    try {
      const jsonRes = await fetch(`${baseUrl}/api/openapi.json`)
      assert.equal(jsonRes.status, 200)
      assert.match(jsonRes.headers.get('content-type') ?? '', /application\/json/i)
      const spec = (await jsonRes.json()) as OpenApiSpec
      assert.equal(spec.openapi, '3.0.3')
      assert.ok(spec.paths['/api/health'])

      const docsRes = await fetch(`${baseUrl}/api/docs`)
      assert.equal(docsRes.status, 200)
      assert.match(docsRes.headers.get('content-type') ?? '', /text\/html/i)
      const html = await docsRes.text()
      assert.match(html, /\/api\/openapi\.json/)
      assert.match(html, /API Explorer/)
    } finally {
      await closeServer(server)
    }
  })

  it('returns 404 for GET /api/openapi.json and GET /api/docs when NODE_ENV=production', () => {
    const appPath = path.resolve(__dirname, '../app.js')
    const script = `
      const http = require('node:http');
      const { app } = require(${JSON.stringify(appPath)});
      const server = http.createServer(app);
      server.listen(0, '127.0.0.1', async () => {
        const port = server.address().port;
        try {
          const [openapi, docs] = await Promise.all([
            fetch('http://127.0.0.1:' + port + '/api/openapi.json'),
            fetch('http://127.0.0.1:' + port + '/api/docs'),
          ]);
          process.stdout.write('\\n__OPENAPI_STATUS__' + JSON.stringify({ openapi: openapi.status, docs: docs.status }) + '\\n');
        } finally {
          server.close();
        }
      });
    `
    const raw = execFileSync(process.execPath, ['-e', script], {
      env: {
        ...process.env,
        NODE_ENV: 'production',
        MONGODB_URI: process.env.MONGODB_URI || process.env.JSM_TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/yeetcode_test',
      },
      encoding: 'utf8',
    })
    const markerLine = raw
      .split(/\r?\n/)
      .find((line) => line.startsWith('__OPENAPI_STATUS__'))
    assert.ok(markerLine, `Expected status marker in child output, got: ${raw}`)
    const statuses = JSON.parse(markerLine.slice('__OPENAPI_STATUS__'.length)) as {
      openapi: number
      docs: number
    }
    assert.equal(statuses.openapi, 404)
    assert.equal(statuses.docs, 404)
  })

  it('keeps shared/api-types.ts mirrored identically in server and client', () => {
    const repoRoot = path.resolve(__dirname, '../../..')
    const sharedPath = path.join(repoRoot, 'shared/api-types.ts')
    const serverPath = path.join(repoRoot, 'server/src/types/api.ts')
    const clientPath = path.join(repoRoot, 'client/src/types/api.ts')

    if (!fs.existsSync(sharedPath)) {
      return
    }

    const shared = fs.readFileSync(sharedPath, 'utf8')
    assert.equal(fs.readFileSync(serverPath, 'utf8'), shared, 'server/src/types/api.ts drifted from shared/api-types.ts')
    assert.equal(fs.readFileSync(clientPath, 'utf8'), shared, 'client/src/types/api.ts drifted from shared/api-types.ts')
  })
})
