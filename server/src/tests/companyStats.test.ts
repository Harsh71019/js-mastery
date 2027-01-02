import { describe, it, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import mongoose from 'mongoose'
import {
  COMPANY_PLAYBOOKS,
  compareCompanyProblemPriority,
  findPlaybookDefinition,
  getAllowedRecencies,
  getCompanyStatForSlug,
} from '../utils/companyStats'
import { validateProblem } from '../utils/problem-validation'
import {
  CompanyStatSchema,
  CreateProblemSchema,
  ProblemListQuerySchema,
} from '../types/schemas/problemSchemas'
import { Problem } from '../models/Problem'
import { setOwner } from '../models/Owner'

const makeValidProblem = (overrides: Record<string, unknown> = {}) => ({
  id: 'test-company-stat-problem',
  title: 'Test Company Stat Problem',
  category: 'arrays',
  difficulty: 'Medium',
  description: 'A test coding problem.',
  patternTag: 'Hash Map',
  patternExplanation: 'Use a hash map for O(1) lookup.',
  estimatedMinutes: 15,
  functionName: 'solveTest',
  whatShouldHappen: ['Returns expected value'],
  starterCode: 'function solveTest(arr) {}',
  solution: 'function solveTest(arr) { return arr.length }',
  skeletonHint: 'Use a map',
  traceTable: { inputLabel: '[1,2]', columns: ['i'], rows: [{ i: 0 }] },
  tests: [
    { input: [[1]], expected: 1 },
    { input: [[1, 2]], expected: 2 },
    { input: [[1, 2, 3]], expected: 3 },
    { input: [[]], expected: 0 },
  ],
  ...overrides,
})

describe('companyStats validation & utilities', () => {
  it('accepts valid companyStats in Zod and validateProblem', () => {
    const doc = makeValidProblem({
      companies: ['meta', 'google'],
      companyStats: [
        { slug: 'meta', frequency: 5, recency: '30d' },
        { slug: 'google', frequency: 4, recency: '3m' },
      ],
    })
    assert.equal(CreateProblemSchema.safeParse(doc).success, true)
    assert.deepEqual(validateProblem(doc), [])
  })

  it('preserves backward compatibility when companyStats is omitted', () => {
    const doc = makeValidProblem({ companies: ['amazon', 'stripe'] })
    assert.equal(CreateProblemSchema.safeParse(doc).success, true)
    assert.deepEqual(validateProblem(doc), [])
  })

  it('rejects out-of-range frequency, invalid recency, and duplicate slugs', () => {
    assert.equal(
      CompanyStatSchema.safeParse({ slug: 'meta', frequency: 6, recency: '30d' }).success,
      false,
    )
    assert.equal(
      CompanyStatSchema.safeParse({ slug: 'meta', frequency: 0, recency: '30d' }).success,
      false,
    )
    assert.equal(
      CompanyStatSchema.safeParse({ slug: 'meta', frequency: 3, recency: '2w' }).success,
      false,
    )

    const errors = validateProblem(
      makeValidProblem({
        companyStats: [
          { slug: 'meta', frequency: 5, recency: '30d' },
          { slug: 'meta', frequency: 4, recency: '3m' },
          { slug: 'google', frequency: 9, recency: '7d' },
        ],
      }),
    )
    assert.ok(errors.some((e) => e.field === 'companyStats[1].slug'))
    assert.ok(errors.some((e) => e.field === 'companyStats[2].frequency'))
    assert.ok(errors.some((e) => e.field === 'companyStats[2].recency'))
  })

  it('validates ProblemListQuerySchema with recency, minFrequency, and sort', () => {
    const ok = ProblemListQuerySchema.safeParse({
      company: 'meta',
      recency: '3m',
      minFrequency: '4',
      sort: 'frequency',
    })
    assert.equal(ok.success, true)

    assert.equal(
      ProblemListQuerySchema.safeParse({ company: 'meta', recency: '90d' }).success,
      false,
    )
    assert.equal(
      ProblemListQuerySchema.safeParse({ company: 'meta', minFrequency: '6' }).success,
      false,
    )
    assert.equal(
      ProblemListQuerySchema.safeParse({ company: 'meta', sort: 'invalid' }).success,
      false,
    )
  })

  it('computes cumulative recency windows accurately', () => {
    assert.deepEqual(getAllowedRecencies('30d'), ['30d'])
    assert.deepEqual(getAllowedRecencies('3m'), ['30d', '3m'])
    assert.deepEqual(getAllowedRecencies('6m'), ['30d', '3m', '6m'])
    assert.deepEqual(getAllowedRecencies('1y'), ['30d', '3m', '6m', '1y'])
    assert.equal(getAllowedRecencies('all'), null)
    assert.equal(getAllowedRecencies(undefined), null)
  })

  it('sorts company problems by frequency and recency priority', () => {
    const items = [
      { id: 'a', title: 'Alpha', frequency: 4, recency: '6m' as const },
      { id: 'b', title: 'Beta', frequency: 5, recency: '3m' as const },
      { id: 'c', title: 'Gamma', frequency: 5, recency: '30d' as const },
      { id: 'd', title: 'Delta', frequency: 3, recency: '30d' as const },
    ]

    const byFreq = [...items].sort((a, b) => compareCompanyProblemPriority(a, b, 'frequency'))
    assert.deepEqual(
      byFreq.map((x) => x.id),
      ['c', 'b', 'a', 'd'],
    )

    const byRecency = [...items].sort((a, b) => compareCompanyProblemPriority(a, b, 'recency'))
    assert.deepEqual(
      byRecency.map((x) => x.id),
      ['c', 'd', 'b', 'a'],
    )
  })

  it('resolves curated company playbooks by id or companySlug', () => {
    assert.ok(COMPANY_PLAYBOOKS.length >= 4)
    assert.equal(findPlaybookDefinition('meta')?.id, 'meta-top-high-frequency')
    assert.equal(findPlaybookDefinition('meta-top-high-frequency')?.companySlug, 'meta')
    assert.equal(findPlaybookDefinition('stripe')?.id, 'stripe-practical-js')
    assert.equal(findPlaybookDefinition('unknown-company'), undefined)
    assert.equal(
      getCompanyStatForSlug([{ slug: 'meta', frequency: 5, recency: '30d' }], 'meta')?.frequency,
      5,
    )
  })
})

describe('seed data companyStats integrity', () => {
  const PROBLEMS_DIR = path.resolve(__dirname, '../../data/problems')

  const getAllJsonFiles = (dir: string): string[] => {
    let out: string[] = []
    for (const file of fs.readdirSync(dir)) {
      const full = path.join(dir, file)
      if (fs.statSync(full).isDirectory()) out = out.concat(getAllJsonFiles(full))
      else if (file.endsWith('.json')) out.push(full)
    }
    return out.sort()
  }

  it('backfills valid companyStats for all company-tagged seed problems across core companies', () => {
    const coreCompanies = ['meta', 'google', 'amazon', 'apple', 'microsoft', 'netflix', 'stripe', 'airbnb']
    const counts = new Map<string, number>()

    for (const file of getAllJsonFiles(PROBLEMS_DIR)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf-8')) as unknown
      const items = (Array.isArray(parsed) ? parsed : [parsed]) as Array<{
        id: string
        companies?: string[]
        companyStats?: Array<{ slug: string; frequency: number; recency: string }>
      }>

      for (const problem of items) {
        if (!Array.isArray(problem.companies) || problem.companies.length === 0) continue

        assert.ok(
          Array.isArray(problem.companyStats) && problem.companyStats.length > 0,
          `Problem ${problem.id} has companies but is missing companyStats`,
        )

        const statSlugs = new Set<string>()
        for (const stat of problem.companyStats) {
          const parsedStat = CompanyStatSchema.safeParse(stat)
          assert.ok(
            parsedStat.success,
            `Problem ${problem.id} has invalid companyStat: ${JSON.stringify(stat)}`,
          )
          assert.ok(!statSlugs.has(stat.slug), `Problem ${problem.id} has duplicate companyStat slug ${stat.slug}`)
          statSlugs.add(stat.slug)
          counts.set(stat.slug, (counts.get(stat.slug) ?? 0) + 1)
        }

        for (const slug of problem.companies) {
          assert.ok(
            statSlugs.has(slug),
            `Problem ${problem.id} is missing companyStats entry for "${slug}"`,
          )
        }
      }
    }

    for (const slug of coreCompanies) {
      assert.ok((counts.get(slug) ?? 0) >= 20, `Expected at least 20 backfilled problems for ${slug}`)
    }
  })
})

const mongoUri = process.env.JSM_TEST_MONGO_URI

test('companyStats API filtering, sorting, and playbooks', { skip: !mongoUri }, async (t) => {
  process.env.NODE_ENV = 'production'
  process.env.MONGODB_URI = mongoUri
  process.env.TRUST_PROXY_HOPS = '1'
  const { app } = await import('../app')
  const database = 'jsm_company_stats_' + randomUUID().replace(/-/g, '')
  await mongoose.connect(mongoUri!, { dbName: database })
  t.after(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })

  await Problem.init()
  const email = 'owner@example.org'
  const password = randomUUID()
  await setOwner(email, password)

  await Problem.insertMany([
    {
      id: 'meta-freq-5-30d',
      title: 'Meta Freq 5 30d',
      category: 'arrays',
      difficulty: 'Medium',
      patternTag: 'Hash Map',
      patternExplanation: 'Test',
      estimatedMinutes: 15,
      status: 'published',
      companies: ['meta'],
      companyStats: [{ slug: 'meta', frequency: 5, recency: '30d' }],
    },
    {
      id: 'meta-freq-5-3m',
      title: 'Meta Freq 5 3m',
      category: 'strings',
      difficulty: 'Medium',
      patternTag: 'Sliding Window',
      patternExplanation: 'Test',
      estimatedMinutes: 20,
      status: 'published',
      companies: ['meta'],
      companyStats: [{ slug: 'meta', frequency: 5, recency: '3m' }],
    },
    {
      id: 'meta-freq-3-6m',
      title: 'Meta Freq 3 6m',
      category: 'trees',
      difficulty: 'Easy',
      patternTag: 'DFS',
      patternExplanation: 'Test',
      estimatedMinutes: 10,
      status: 'published',
      companies: ['meta'],
      companyStats: [{ slug: 'meta', frequency: 3, recency: '6m' }],
    },
    {
      id: 'meta-legacy-only',
      title: 'Meta Legacy Only',
      category: 'arrays',
      difficulty: 'Easy',
      patternTag: 'Loop',
      patternExplanation: 'Test',
      estimatedMinutes: 10,
      status: 'published',
      companies: ['meta'],
    },
  ])

  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port

  const loginRes = await fetch(`${base}/api/owner-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const cookie = (loginRes.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
  const get = (p: string) => fetch(`${base}/api${p}`, { headers: { Cookie: cookie } })

  const sortedRes = await (await get('/problems?company=meta&sort=frequency')).json() as {
    data: Array<{ id: string }>
  }
  assert.deepEqual(
    sortedRes.data.map((p) => p.id),
    ['meta-freq-5-30d', 'meta-freq-5-3m', 'meta-freq-3-6m', 'meta-legacy-only'],
  )

  const recent30d = await (await get('/problems?company=meta&recency=30d')).json() as {
    data: Array<{ id: string }>
  }
  assert.deepEqual(
    recent30d.data.map((p) => p.id),
    ['meta-freq-5-30d'],
  )

  const recent3m = await (await get('/problems?company=meta&recency=3m&sort=frequency')).json() as {
    data: Array<{ id: string }>
  }
  assert.deepEqual(
    recent3m.data.map((p) => p.id),
    ['meta-freq-5-30d', 'meta-freq-5-3m'],
  )

  const playbooksRes = await (await get('/problems/company-playbooks')).json() as {
    data: Array<{ id: string; companySlug: string; totalProblems: number }>
  }
  const metaSummary = playbooksRes.data.find((p) => p.companySlug === 'meta')
  assert.ok(metaSummary)
  assert.equal(metaSummary.totalProblems, 4)

  const metaPlaybook = await (await get('/problems/company-playbooks/meta?recency=3m')).json() as {
    data: { recencyCounts: { all: number; '30d': number; '3m': number }; problems: Array<{ id: string }> }
  }
  assert.equal(metaPlaybook.data.recencyCounts.all, 4)
  assert.equal(metaPlaybook.data.recencyCounts['30d'], 1)
  assert.equal(metaPlaybook.data.recencyCounts['3m'], 2)
  assert.deepEqual(
    metaPlaybook.data.problems.map((p) => p.id),
    ['meta-freq-5-30d', 'meta-freq-5-3m'],
  )

  const missing = await get('/problems/company-playbooks/nonexistent')
  assert.equal(missing.status, 404)
})
