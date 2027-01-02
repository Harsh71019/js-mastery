import { randomUUID } from 'node:crypto'
import { env } from '../config/env'
import { USER_ID } from '../constants'
import { BadRequestError, NotFoundError } from '../middleware/AppError'
import type {
  IMockSession,
  MockSessionProblemEntry,
  MockSessionStatus,
} from '../models/MockSession'
import * as mockSessionRepo from '../repositories/mockSessionRepository'
import * as problemRepo from '../repositories/problemRepository'
import * as progressRepo from '../repositories/progressRepository'
import * as telemetryRepo from '../repositories/telemetryRepository'
import { codeRunnerService, type RunnerTestCase } from './codeRunner'
import type { TelemetrySessionDoc } from './telemetryService'
import type {
  CheckpointMockSessionInput,
  StartMockSessionInput,
  SubmitMockSessionInput,
} from '../types/schemas/mockSessionSchemas'
import {
  computeMockScorecard,
  DEFAULT_PRESETS,
  defaultChecklist,
  defaultTelemetry,
  selectMockProblems,
  type CandidateProblem,
} from '../utils/mockSession'

interface RawProblemDoc {
  id: string
  title: string
  type?: string
  category: string
  difficulty: string
  description?: string
  patternTag: string
  patternExplanation?: string
  estimatedMinutes: number
  companies?: string[]
  functionName?: string
  whatShouldHappen?: string[]
  starterCode?: string
  solution?: string
  traceTable?: unknown
  skeletonHint?: string
  testRunnerWrapper?: string
  tests?: Array<{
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
  }>
  optimalTimeComplexity?: string
  optimalSpaceComplexity?: string
  complexityExplanation?: string
}

/**
 * Strips spoilers (solution, skeletonHint, patternExplanation, traceTable, hidden tests)
 * while a mock session is active so strict interview guards are enforced server-side too.
 */
export const sanitizeProblemForSession = (
  problem: RawProblemDoc,
  isActive: boolean,
): Record<string, unknown> => {
  const visibleTests = Array.isArray(problem.tests)
    ? problem.tests.filter((t) => !t.hidden)
    : []

  if (!isActive) {
    return {
      ...problem,
      visibleTestCount: visibleTests.length,
      totalTestCount: Array.isArray(problem.tests) ? problem.tests.length : 0,
    }
  }

  return {
    id: problem.id,
    title: problem.title,
    type: problem.type ?? 'coding',
    category: problem.category,
    difficulty: problem.difficulty,
    description: problem.description,
    // Hide patternTag / patternExplanation / hints / solution while active
    estimatedMinutes: problem.estimatedMinutes,
    companies: problem.companies ?? [],
    functionName: problem.functionName,
    whatShouldHappen: problem.whatShouldHappen ?? [],
    starterCode: problem.starterCode ?? '',
    testRunnerWrapper: problem.testRunnerWrapper,
    tests: visibleTests,
    visibleTestCount: visibleTests.length,
    totalTestCount: Array.isArray(problem.tests) ? problem.tests.length : 0,
  }
}

const hydrateSession = async (session: IMockSession) => {
  const ids = session.problems.map((p) => p.problemId)
  const rawProblems = (await problemRepo.findPublishedFullByIds(ids)) as unknown as RawProblemDoc[]
  const byId = new Map(rawProblems.map((p) => [p.id, p]))
  const isActive = session.status === 'active'

  const hydratedProblems = session.problems
    .map((entry) => {
      const doc = byId.get(entry.problemId)
      return doc ? sanitizeProblemForSession(doc, isActive) : null
    })
    .filter((p): p is Record<string, unknown> => p !== null)

  return {
    session,
    problems: hydratedProblems,
  }
}

const mergeProblemPatch = (
  existing: MockSessionProblemEntry,
  patch: {
    code?: string
    codingSessionId?: string | null
    checklist?: Partial<MockSessionProblemEntry['checklist']>
    telemetry?: Partial<MockSessionProblemEntry['telemetry']>
    result?: Partial<MockSessionProblemEntry['result']>
  },
): MockSessionProblemEntry => ({
  ...existing,
  ...(patch.code !== undefined ? { code: patch.code } : {}),
  ...(patch.codingSessionId !== undefined ? { codingSessionId: patch.codingSessionId } : {}),
  checklist: patch.checklist
    ? { ...existing.checklist, ...patch.checklist }
    : existing.checklist,
  telemetry: patch.telemetry
    ? {
        ...existing.telemetry,
        ...patch.telemetry,
        // Never allow decreasing monotonic counters on out-of-order checkpoints
        activeDurationMs: Math.max(
          existing.telemetry.activeDurationMs,
          patch.telemetry.activeDurationMs ?? 0,
        ),
        keystrokeCount: Math.max(
          existing.telemetry.keystrokeCount,
          patch.telemetry.keystrokeCount ?? 0,
        ),
        runCount: Math.max(existing.telemetry.runCount, patch.telemetry.runCount ?? 0),
        runsPassedCount: Math.max(
          existing.telemetry.runsPassedCount,
          patch.telemetry.runsPassedCount ?? 0,
        ),
        runsFailedCount: Math.max(
          existing.telemetry.runsFailedCount,
          patch.telemetry.runsFailedCount ?? 0,
        ),
        tabSwitchCount: Math.max(
          existing.telemetry.tabSwitchCount,
          patch.telemetry.tabSwitchCount ?? 0,
        ),
        customTestCasesAdded: Math.max(
          existing.telemetry.customTestCasesAdded,
          patch.telemetry.customTestCasesAdded ?? 0,
        ),
      }
    : existing.telemetry,
  result: patch.result ? { ...existing.result, ...patch.result } : existing.result,
})

export const listMockSessions = async (userId = USER_ID, limit = 30) => {
  const sessions = await mockSessionRepo.findAll(userId, limit)
  return sessions
}

export const getActiveMockSession = async (userId = USER_ID) => {
  const active = await mockSessionRepo.findActive(userId)
  if (!active) return null
  return hydrateSession(active)
}

export const getMockSession = async (sessionId: string, userId = USER_ID) => {
  const session = await mockSessionRepo.findById(sessionId, userId)
  if (!session) throw new NotFoundError('Mock session not found')
  return hydrateSession(session)
}

export const startMockSession = async (
  input: StartMockSessionInput,
  userId = USER_ID,
) => {
  const preset = DEFAULT_PRESETS[input.mode]
  const durationMinutes = input.durationMinutes ?? preset.durationMinutes
  const problemCount = input.problemCount ?? preset.problemCount

  const [candidates, progressDocs] = await Promise.all([
    problemRepo.findPublishedCodingCandidates(),
    progressRepo.findAllProblemProgress({}, userId),
  ])

  const solvedIds = new Set(progressDocs.map((p) => p.problemId))
  const selected = selectMockProblems(
    candidates as unknown as CandidateProblem[],
    solvedIds,
    {
      problemCount,
      preferUnseen: input.preferUnseen ?? true,
      company: input.company,
      difficulty: input.difficulty,
      patternTag: input.patternTag,
    },
  )

  if (selected.length === 0) {
    throw new BadRequestError(
      'No coding problems match the selected filters. Try broadening company, difficulty, or pattern.',
    )
  }

  const now = new Date()
  const expiresAt = new Date(now.getTime() + durationMinutes * 60_000)
  const sessionId = `mock-${randomUUID().slice(0, 10)}`

  const sessionDoc: IMockSession = {
    userId,
    sessionId,
    mode: input.mode,
    status: 'active',
    durationMinutes,
    filters: {
      company: input.company ?? null,
      difficulty: input.difficulty ?? null,
      patternTag: input.patternTag ?? null,
      problemCount: selected.length,
      preferUnseen: input.preferUnseen ?? true,
    },
    startedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    endedAt: null,
    problems: selected.map((p) => ({
      problemId: p.id,
      title: p.title,
      difficulty: p.difficulty,
      category: p.category,
      patternTag: p.patternTag,
      companies: p.companies ?? [],
      estimatedMinutes: p.estimatedMinutes ?? 15,
      codingSessionId: null,
      code: p.starterCode ?? '',
      checklist: defaultChecklist(),
      telemetry: defaultTelemetry(),
      result: {
        submitted: false,
        verdict: 'not-submitted',
        passedTests: 0,
        totalTests: 0,
        hiddenTestsPassed: 0,
        hiddenTestsTotal: 0,
        executionTimeMs: null,
      },
    })),
    scorecard: null,
  }

  const created = await mockSessionRepo.createSession(sessionDoc)
  return hydrateSession(created)
}

export const checkpointMockSession = async (
  sessionId: string,
  input: CheckpointMockSessionInput,
  userId = USER_ID,
) => {
  const existing = await mockSessionRepo.findById(sessionId, userId)
  if (!existing) throw new NotFoundError('Mock session not found')
  if (existing.status !== 'active') {
    throw new BadRequestError('Cannot checkpoint a session that is no longer active')
  }

  const idx = existing.problems.findIndex((p) => p.problemId === input.problemId)
  if (idx === -1) {
    throw new NotFoundError('Problem not found in this mock session')
  }

  const updatedProblems = existing.problems.map((p, i) =>
    i === idx ? mergeProblemPatch(p, input) : p,
  )

  const saved = await mockSessionRepo.saveSessionState(
    sessionId,
    { problems: updatedProblems },
    userId,
  )
  if (!saved) throw new NotFoundError('Mock session not found')
  return saved
}

export const submitMockSession = async (
  sessionId: string,
  input: SubmitMockSessionInput,
  userId = USER_ID,
) => {
  const existing = await mockSessionRepo.findById(sessionId, userId)
  if (!existing) throw new NotFoundError('Mock session not found')

  // Idempotent return if already graded
  if (existing.status !== 'active' && existing.scorecard) {
    return hydrateSession(existing)
  }

  const patchMap = new Map((input.problems ?? []).map((p) => [p.problemId, p]))
  const mergedProblems = existing.problems.map((p) => {
    const patch = patchMap.get(p.problemId)
    return patch ? mergeProblemPatch(p, patch) : p
  })

  // Authoritative server-side evaluation for all executable problems in the session
  // so hidden test cases and verdicts are never trusted from the browser.
  const useClientFallback =
    env.ALLOW_CLIENT_SUBMIT_FALLBACK === 'true' && env.NODE_ENV !== 'production'
  const rawProblems = (await problemRepo.findPublishedFullByIds(
    mergedProblems.map((p) => p.problemId),
  )) as unknown as RawProblemDoc[]
  const problemDocMap = new Map(rawProblems.map((doc) => [doc.id, doc]))

  const finalProblems: MockSessionProblemEntry[] = []
  for (const entry of mergedProblems) {
    const doc = problemDocMap.get(entry.problemId)
    const tests = Array.isArray(doc?.tests) ? (doc.tests as unknown as RunnerTestCase[]) : []
    const canServerGrade = Boolean(!useClientFallback && doc?.functionName && tests.length > 0)

    if (!canServerGrade) {
      finalProblems.push(entry)
      continue
    }

    const codeToGrade = entry.code ?? ''
    if (!codeToGrade.trim()) {
      const hiddenTestsTotal = tests.filter((t) => Boolean(t.hidden)).length
      finalProblems.push({
        ...entry,
        result: {
          submitted: false,
          verdict: 'not-submitted',
          passedTests: 0,
          totalTests: tests.length,
          hiddenTestsPassed: 0,
          hiddenTestsTotal,
          executionTimeMs: null,
        },
      })
      continue
    }

    const execution = await codeRunnerService.evaluateCode({
      code: codeToGrade,
      functionName: doc!.functionName!,
      tests,
      testRunnerWrapper: doc?.testRunnerWrapper ?? undefined,
    })

    const mergedErrorTypes = execution.errorType
      ? [...entry.telemetry.errorTypes, execution.errorType]
      : entry.telemetry.errorTypes

    finalProblems.push({
      ...entry,
      telemetry: {
        ...entry.telemetry,
        errorTypes: mergedErrorTypes,
      },
      result: {
        submitted: true,
        verdict: execution.serverVerdict,
        passedTests: execution.passedTests,
        totalTests: execution.totalTests,
        hiddenTestsPassed: execution.hiddenTestsPassed,
        hiddenTestsTotal: execution.hiddenTestsTotal,
        executionTimeMs: Number(execution.executionTimeMs.toFixed(2)),
      },
    })
  }

  const codingSessionIds = finalProblems
    .map((p) => p.codingSessionId)
    .filter((id): id is string => Boolean(id))

  const linkedCodingSessions = (await telemetryRepo.findSessionsByIds(
    codingSessionIds,
    undefined,
    userId,
  )) as unknown as TelemetrySessionDoc[]
  const codingSessionsMap = new Map(linkedCodingSessions.map((s) => [s.sessionId, s]))

  const endedAt = new Date().toISOString()
  const finalStatus: MockSessionStatus =
    input.endedReason === 'expired'
      ? 'expired'
      : input.endedReason === 'abandoned'
        ? 'abandoned'
        : 'completed'

  const scorecard = computeMockScorecard(
    {
      durationMinutes: existing.durationMinutes,
      startedAt: existing.startedAt,
      endedAt,
      problems: finalProblems,
    },
    codingSessionsMap,
  )

  const saved = await mockSessionRepo.saveSessionState(
    sessionId,
    {
      status: finalStatus,
      endedAt,
      problems: finalProblems,
      scorecard,
    },
    userId,
  )
  if (!saved) throw new NotFoundError('Mock session not found')
  return hydrateSession(saved)
}

export const abandonMockSession = async (sessionId: string, userId = USER_ID) =>
  submitMockSession(sessionId, { endedReason: 'abandoned' }, userId)
