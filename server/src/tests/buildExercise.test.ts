import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, beforeEach, describe, test } from 'node:test'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import mongoose from 'mongoose'
import { app } from '../app'
import { BuildExercise } from '../models/BuildExercise'
import { BuildExerciseReferenceSolution } from '../models/BuildExerciseReferenceSolution'
import { Problem } from '../models/Problem'
import * as buildExerciseService from '../services/buildExerciseService'
import {
  BB02_CONTRACT_VERSION,
  BB02_DEFAULT_TIMEZONE,
  isValidBb02Id,
  mapDifficultyToBb02,
  toCalendarDay,
} from '../utils/bb02Contract'
import {
  detectPrerequisiteCycles,
  sanitizePublicBuildExercise,
  validateBuildExercise,
  validateReferenceSolution,
  validateSafeRelativePath,
} from '../utils/buildExerciseValidation'
import { validateProblem } from '../utils/problem-validation'

const FIXTURES_DIR = path.resolve(__dirname, '../../data/build-exercises')

const readFixture = (relativePath: string): Record<string, unknown> =>
  JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, relativePath), 'utf8')) as Record<string, unknown>

describe('BB02 contract utilities', () => {
  test('validates opaque IDs, difficulty mapping, and Asia/Kolkata calendar days', () => {
    assert.equal(BB02_CONTRACT_VERSION, 1)
    assert.equal(BB02_DEFAULT_TIMEZONE, 'Asia/Kolkata')
    assert.equal(isValidBb02Id('react.components'), true)
    assert.equal(isValidBb02Id('sql-order-totals'), true)
    assert.equal(isValidBb02Id('React_Bad'), false)
    assert.equal(isValidBb02Id('-leading-dash'), false)
    assert.equal(isValidBb02Id('has/slash'), false)
    assert.equal(isValidBb02Id(''), false)

    assert.equal(mapDifficultyToBb02('Beginner'), 'easy')
    assert.equal(mapDifficultyToBb02('Easy'), 'easy')
    assert.equal(mapDifficultyToBb02('Medium'), 'medium')
    assert.equal(mapDifficultyToBb02('Hard'), 'hard')
    assert.equal(mapDifficultyToBb02('unknown-tier'), 'unknown')

    // 2027-01-02T18:31:00Z is 2027-01-03 00:01 IST
    assert.equal(toCalendarDay('2027-01-02T18:31:00Z'), '2027-01-03')
    assert.equal(toCalendarDay('2027-01-02T18:29:00Z'), '2027-01-02')
  })
})

describe('YC02 Build exercise validation & fixtures', () => {
  test('validates the multi-file React fixture and its separate reference solution', () => {
    const reactFixture = readFixture('react-task-filter.fixture.json')
    const reactSolution = readFixture('reference-solutions/react-task-filter.solution.json')

    const res = validateBuildExercise(reactFixture)
    assert.equal(res.valid, true, JSON.stringify(res.issues))
    assert.ok(res.data)
    assert.equal(res.data.runtime, 'react')
    assert.ok(res.data.editableFiles.length >= 2)
    assert.equal(res.data.transferFamily, 'ui.list-filtering')

    const solRes = validateReferenceSolution(reactSolution, res.data)
    assert.equal(solRes.valid, true, JSON.stringify(solRes.issues))
    assert.equal(solRes.data?.files.length, 2)
  })

  test('validates the PostgreSQL SQL fixture and its separate reference solution', () => {
    const sqlFixture = readFixture('sql-order-totals.fixture.json')
    const sqlSolution = readFixture('reference-solutions/sql-order-totals.solution.json')

    const res = validateBuildExercise(sqlFixture)
    assert.equal(res.valid, true, JSON.stringify(res.issues))
    assert.ok(res.data)
    assert.equal(res.data.runtime, 'postgresql')
    assert.ok(res.data.privateChecks.every((c) => c.kind === 'sql_result' && Boolean(c.sqlFixture)))

    const solRes = validateReferenceSolution(sqlSolution, res.data)
    assert.equal(solRes.valid, true, JSON.stringify(solRes.issues))
  })

  test('rejects unsafe and malformed file paths', () => {
    const invalidPaths = [
      '',
      '../secret.ts',
      'src/../../etc/passwd',
      '/etc/passwd',
      'C:\\windows\\system32\\config',
      'src\\Component.tsx',
      'src//double.ts',
      './relative.ts',
      'src/.env',
      'config/.env.local',
      '.git/config',
      'node_modules/pkg/index.js',
      'src/dir/',
      ' leading.ts',
      'trailing.ts ',
      'bad\x00char.ts',
      `a/${'x'.repeat(245)}.ts`,
    ]
    for (const p of invalidPaths) {
      const check = validateSafeRelativePath(p)
      assert.equal(check.valid, false, `expected path "${p}" to be rejected`)
    }
    assert.equal(validateSafeRelativePath('src/components/TaskFilter.tsx').valid, true)
    assert.equal(validateSafeRelativePath('query.sql').valid, true)
  })

  test('rejects colliding editable/fixed paths, missing checks, bad rubric weights, and self-prerequisites', () => {
    const base = readFixture('react-task-filter.fixture.json')

    // 1. Path collision between editableFiles and fixedSetupFiles
    const colliding = structuredClone(base)
    ;(colliding.fixedSetupFiles as Array<Record<string, unknown>>).push({
      path: 'src/useFilteredTasks.ts',
      language: 'typescript',
      content: 'export {}',
      readOnly: true,
      purpose: 'types',
    })
    assert.equal(validateBuildExercise(colliding).valid, false)

    // 2. Missing privateChecks
    const noChecks = structuredClone(base)
    noChecks.privateChecks = []
    assert.equal(validateBuildExercise(noChecks).valid, false)

    // 3. Rubric weights do not sum to 100
    const badWeights = structuredClone(base)
    ;(badWeights.rubric as { criteria: Array<{ weight: number }> }).criteria[0]!.weight = 50
    assert.equal(validateBuildExercise(badWeights).valid, false)

    // 4. Private check references unknown rubric criterion
    const badCriterion = structuredClone(base)
    ;(badCriterion.privateChecks as Array<{ criterionId: string }>)[0]!.criterionId = 'crit-missing'
    assert.equal(validateBuildExercise(badCriterion).valid, false)

    // 5. Missing primary variant
    const noPrimary = structuredClone(base)
    noPrimary.variants = [
      {
        variantId: 'only-transfer',
        kind: 'transfer',
        title: 'Transfer only',
        promptDelta: 'delta',
      },
    ]
    assert.equal(validateBuildExercise(noPrimary).valid, false)

    // 6. Direct self-prerequisite loop
    const selfPrereq = structuredClone(base)
    selfPrereq.prerequisiteExerciseIds = ['react-task-filter']
    assert.equal(validateBuildExercise(selfPrereq).valid, false)

    // 7. Invalid BB02 ID
    const badId = structuredClone(base)
    badId.id = 'Invalid_ID!'
    assert.equal(validateBuildExercise(badId).valid, false)
  })

  test('detects self, 2-node, and 3-node circular prerequisite chains', () => {
    assert.deepEqual(
      detectPrerequisiteCycles([
        { id: 'a', prerequisiteExerciseIds: [] },
        { id: 'b', prerequisiteExerciseIds: ['a'] },
        { id: 'c', prerequisiteExerciseIds: ['b'] },
      ]),
      [],
    )

    const selfCycle = detectPrerequisiteCycles([{ id: 'a', prerequisiteExerciseIds: ['a'] }])
    assert.equal(selfCycle.length, 1)

    const twoNodeCycle = detectPrerequisiteCycles([
      { id: 'a', prerequisiteExerciseIds: ['b'] },
      { id: 'b', prerequisiteExerciseIds: ['a'] },
    ])
    assert.equal(twoNodeCycle.length, 1)

    const threeNodeCycle = detectPrerequisiteCycles([
      { id: 'a', prerequisiteExerciseIds: ['b'] },
      { id: 'b', prerequisiteExerciseIds: ['c'] },
      { id: 'c', prerequisiteExerciseIds: ['a'] },
    ])
    assert.equal(threeNodeCycle.length, 1)
  })

  test('sanitizePublicBuildExercise strips privateChecks, overrides, hints, and reference solutions', () => {
    const reactFixture = readFixture('react-task-filter.fixture.json')
    const leaked = {
      ...reactFixture,
      referenceSolution: { files: [{ path: 'src/useFilteredTasks.ts', content: 'SECRET' }] },
      variants: [
        ...(reactFixture.variants as Array<Record<string, unknown>>).map((v, idx) =>
          idx === 0
            ? {
                ...v,
                privateCheckOverrides: [{ id: 'secret-override', criterionId: 'crit-filtering' }],
                referenceSolution: { content: 'SECRET_VARIANT' },
              }
            : v,
        ),
      ],
    }

    const sanitized = sanitizePublicBuildExercise(leaked) as unknown as Record<string, unknown>
    assert.equal('privateChecks' in sanitized, false)
    assert.equal('hints' in sanitized, false)
    assert.equal('referenceSolution' in sanitized, false)
    assert.equal('referenceSolutions' in sanitized, false)
    assert.equal(sanitized.privateCheckCount, 3)

    const variants = sanitized.variants as Array<Record<string, unknown>>
    assert.equal('privateCheckOverrides' in variants[0]!, false)
    assert.equal('referenceSolution' in variants[0]!, false)
    assert.equal(variants[0]!.privateCheckOverrideCount, 1)
  })
})

describe('YC02 API & MongoDB integration (disposable test db)', () => {
  const mongoUri = process.env.JSM_TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/yeetcode_test'
  const testPrefix = `yc02-test-${Date.now()}`
  let server: ReturnType<typeof app.listen>
  let baseUrl = ''
  let publicRouterServer: ReturnType<typeof app.listen>
  let publicRouterBaseUrl = ''

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
    server = app.listen(0)
    await once(server, 'listening')
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    const express = (await import('express')).default
    const { buildExercisesRouter } = await import('../routes/buildExercises')
    const { errorHandler } = await import('../middleware/errorHandler')
    const publicApp = express()
    publicApp.use(express.json())
    publicApp.use('/api/exercises', buildExercisesRouter)
    publicApp.use(errorHandler)
    publicRouterServer = publicApp.listen(0, '127.0.0.1')
    await once(publicRouterServer, 'listening')
    publicRouterBaseUrl = `http://127.0.0.1:${(publicRouterServer.address() as AddressInfo).port}`
  })

  beforeEach(async () => {
    await BuildExercise.deleteMany({ id: new RegExp(`^${testPrefix}`) })
    await BuildExerciseReferenceSolution.deleteMany({ exerciseId: new RegExp(`^${testPrefix}`) })
  })

  after(async () => {
    await BuildExercise.deleteMany({ id: new RegExp(`^${testPrefix}`) })
    await BuildExerciseReferenceSolution.deleteMany({ exerciseId: new RegExp(`^${testPrefix}`) })
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    if (publicRouterServer) {
      await new Promise<void>((resolve) => publicRouterServer.close(() => resolve()))
    }
    await mongoose.disconnect()
  })

  test('stores exercises and reference solutions separately, rejects cycles, and omits secrets from public API', async () => {
    const reactId = `${testPrefix}-react`
    const sqlId = `${testPrefix}-sql`

    const reactExercise = {
      ...readFixture('react-task-filter.fixture.json'),
      id: reactId,
    }
    const sqlExercise = {
      ...readFixture('sql-order-totals.fixture.json'),
      id: sqlId,
      prerequisiteExerciseIds: [reactId],
    }

    await buildExerciseService.createOrReplaceExercise(reactExercise)
    await buildExerciseService.createOrReplaceExercise(sqlExercise)

    // Store reference solution in separate collection
    const reactSolution = {
      ...readFixture('reference-solutions/react-task-filter.solution.json'),
      exerciseId: reactId,
    }
    await buildExerciseService.upsertReferenceSolution(reactId, 'primary', reactSolution)

    // Reject circular prerequisite: react -> sql -> react
    const cyclicReact = {
      ...reactExercise,
      prerequisiteExerciseIds: [sqlId],
    }
    await assert.rejects(
      () => buildExerciseService.createOrReplaceExercise(cyclicReact, reactId),
      /Circular prerequisite link detected/,
    )

    // Main app gates /api/exercises behind ownerAuth
    const unauthRes = await fetch(`${baseUrl}/api/exercises?runtime=react`)
    assert.equal(unauthRes.status, 401)

    // Public list & detail endpoints omit privateChecks, hints, and reference solutions
    const listRes = await fetch(`${publicRouterBaseUrl}/api/exercises?runtime=react`)
    assert.equal(listRes.status, 200)
    const listJson = (await listRes.json()) as {
      success: boolean
      data: Array<Record<string, unknown>>
    }
    assert.equal(listJson.success, true)
    const foundReact = listJson.data.find((e) => e.id === reactId)
    assert.ok(foundReact)
    assert.equal('privateChecks' in foundReact, false)
    assert.equal('hints' in foundReact, false)
    assert.equal('referenceSolution' in foundReact, false)
    assert.equal(foundReact.privateCheckCount, 3)

    const detailRes = await fetch(`${publicRouterBaseUrl}/api/exercises/${reactId}`)
    assert.equal(detailRes.status, 200)
    const detailJson = (await detailRes.json()) as {
      success: boolean
      data: Record<string, unknown>
    }
    assert.equal(detailJson.success, true)
    assert.equal('privateChecks' in detailJson.data, false)
    assert.equal('referenceSolution' in detailJson.data, false)
    assert.equal(detailJson.data.privateCheckCount, 3)

    // Reference solution exists separately in its own collection
    const storedSol = await buildExerciseService.getReferenceSolution(reactId, 'primary')
    assert.equal(storedSol.exerciseId, reactId)
    assert.equal(storedSol.files.length, 2)
  })

  test('existing Problem schema and records remain valid and unaffected', () => {
    const codingSample = {
      id: 'legacy-sum-check',
      title: 'Legacy Sum Check',
      category: 'basic-loops',
      difficulty: 'Easy',
      patternTag: 'accumulator',
      patternExplanation: 'Accumulate sum across array elements.',
      estimatedMinutes: 5,
      description: 'Return the sum of numbers.',
      functionName: 'sumNums',
      whatShouldHappen: ['Sums all elements'],
      starterCode: 'function sumNums(arr) {}',
      solution: 'function sumNums(arr) { return arr.reduce((a, b) => a + b, 0) }',
      skeletonHint: 'Use a running total',
      traceTable: { inputLabel: 'arr', columns: ['i', 'total'], rows: [[0, 1]] },
      tests: [
        { input: [[1, 2]], expected: 3 },
        { input: [[]], expected: 0 },
        { input: [[-1, 1]], expected: 0 },
        { input: [[5]], expected: 5 },
      ],
    }
    const errors = validateProblem(codingSample)
    assert.deepEqual(errors, [])

    const uiSample = {
      id: 'legacy-ui-check',
      title: 'Legacy UI Check',
      type: 'ui',
      category: 'ui-components',
      difficulty: 'Medium',
      patternTag: 'dom-events',
      patternExplanation: 'Handle button clicks.',
      estimatedMinutes: 15,
      description: 'Toggle counter.',
      whatShouldHappen: ['Increments counter on click'],
      starterHtml: '<button id="btn">0</button>',
      starterCss: '',
      starterJs: '// wire click handler',
      solutionHtml: '<button id="btn">0</button>',
      solutionCss: '',
      solutionJs: 'document.getElementById("btn").onclick = (e) => e.target.textContent = "1"',
      uiChecks: [
        { id: 'c1', label: 'renders button', testCode: 'assert(true)' },
        { id: 'c2', label: 'increments on click', testCode: 'assert(true)' },
      ],
    }
    assert.deepEqual(validateProblem(uiSample), [])
    assert.ok(Problem.schema.path('id'))
  })
})
