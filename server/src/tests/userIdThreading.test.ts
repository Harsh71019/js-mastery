import assert from 'node:assert/strict'
import { describe, test, beforeEach } from 'node:test'
import type { Request, Response, NextFunction } from 'express'
import { USER_ID } from '../constants'
import { attachUserId } from '../middleware/ownerAuth'
import { Progress } from '../models/Progress'
import { UserProblemProgress } from '../models/UserProblemProgress'
import { Submission } from '../models/Submission'
import { CodingSession } from '../models/CodingSession'
import { Visit } from '../models/Visit'
import { MockSession } from '../models/MockSession'
import * as progressRepo from '../repositories/progressRepository'
import * as submissionRepo from '../repositories/submissionRepository'
import * as telemetryRepo from '../repositories/telemetryRepository'
import * as visitRepo from '../repositories/visitRepository'
import * as mockSessionRepo from '../repositories/mockSessionRepository'
import * as telemetryService from '../services/telemetryService'
import * as visitService from '../services/visitService'

const createMockReq = (initialUserId?: string): Request =>
  (initialUserId ? { userId: initialUserId } : {}) as Request

describe('userId threading & per-user cache isolation', () => {
  beforeEach(() => {
    telemetryService.invalidateTelemetryDashboardCache()
  })

  test('attachUserId defaults req.userId to USER_ID when unset and preserves existing value', () => {
    const reqDefault = createMockReq()
    let nextCalled = false
    attachUserId(reqDefault, {} as Response, (() => {
      nextCalled = true
    }) as NextFunction)
    assert.strictEqual(nextCalled, true)
    assert.strictEqual(reqDefault.userId, USER_ID)
    assert.strictEqual(reqDefault.userId, 'default')

    const reqCustom = createMockReq('user-42')
    let customNextCalled = false
    attachUserId(reqCustom, {} as Response, (() => {
      customNextCalled = true
    }) as NextFunction)
    assert.strictEqual(customNextCalled, true)
    assert.strictEqual(reqCustom.userId, 'user-42')
  })

  test('progressRepository threads explicit userId into queries', async (t) => {
    const capturedFilters: Record<string, unknown>[] = []

    t.mock.method(Progress, 'findOne', ((filter: Record<string, unknown>) => {
      capturedFilters.push(filter)
      const q = {
        maxTimeMS: () => q,
        lean: async () => null,
      }
      return q
    }) as never)

    t.mock.method(UserProblemProgress, 'distinct', ((_field: string, filter: Record<string, unknown>) => {
      capturedFilters.push(filter)
      return { maxTimeMS: async () => [] }
    }) as never)

    await progressRepo.findOneLean('alice')
    await progressRepo.findSolvedProblemIds('alice')
    await progressRepo.findOneLean()

    assert.deepStrictEqual(capturedFilters[0], { userId: 'alice' })
    assert.deepStrictEqual(capturedFilters[1], { userId: 'alice', solvedAt: { $nin: ['', null] } })
    assert.deepStrictEqual(capturedFilters[2], { userId: USER_ID })
  })

  test('submissionRepository and visitRepository thread explicit userId into queries', async (t) => {
    const captured: Array<{ op: string; filter: Record<string, unknown> }> = []

    t.mock.method(Submission, 'distinct', ((_field: string, filter: Record<string, unknown>) => {
      captured.push({ op: 'sub.distinct', filter })
      return { maxTimeMS: async () => [] }
    }) as never)

    t.mock.method(Visit, 'create', (async (doc: Record<string, unknown>) => {
      captured.push({ op: 'visit.create', filter: doc })
      return doc
    }) as never)

    t.mock.method(Visit, 'aggregate', ((pipeline: Array<Record<string, unknown>>) => {
      captured.push({ op: 'visit.aggregate', filter: pipeline[0]! })
      return { option: () => Promise.resolve([]) }
    }) as never)

    await submissionRepo.findAttemptedProblemIds('bob')
    await visitService.recordVisit('two-sum', 'bob')
    await visitRepo.aggregateVisitCounts('bob')

    assert.deepStrictEqual(captured[0], { op: 'sub.distinct', filter: { userId: 'bob' } })
    assert.strictEqual(captured[1]?.op, 'visit.create')
    assert.strictEqual(captured[1]?.filter.userId, 'bob')
    assert.strictEqual(captured[1]?.filter.problemId, 'two-sum')
    assert.deepStrictEqual(captured[2], { op: 'visit.aggregate', filter: { $match: { userId: 'bob' } } })
  })

  test('telemetryService dashboard cache isolates users and invalidates per-user without prefix collisions', async (t) => {
    const sessionCalls: string[] = []
    const submissionCalls: string[] = []
    const progressCalls: string[] = []
    const mockSessionCalls: string[] = []

    const makeSession = (userId: string) => ({
      sessionId: `sess-${userId}`,
      problemId: 'p-1',
      problemTitle: 'Problem 1',
      category: 'loops',
      difficulty: 'Easy',
      patternTag: 'loop',
      problemType: 'coding',
      mode: 'practice',
      startedAt: '2026-01-01T10:00:00.000Z',
      endedAt: '2026-01-01T10:05:00.000Z',
      activeDurationMs: userId === 'user-1' ? 120_000 : 240_000,
      totalDurationMs: 300_000,
      keystrokeCount: 100,
      pasteCount: 0,
      pasteCharsTotal: 0,
      resetCount: 0,
      formatCount: 0,
      copyCount: 0,
      finalCodeLines: 10,
      finalCodeChars: 200,
      peakCodeChars: 220,
      viewedThinking: false,
      thinkingTimeMs: 0,
      viewedSimulation: false,
      simulationTimeMs: 0,
      viewedSolution: false,
      solutionTimeMs: 0,
      viewedSolutionBeforeSolve: false,
      openedSkeletonHint: false,
      openedMentorCount: 0,
      openedNotes: false,
      customTestCasesAdded: 0,
      tabSwitchCount: 0,
      runCount: 1,
      submitCount: 1,
      runsPassedCount: 1,
      runsFailedCount: 0,
      verdicts: ['accepted'],
      errorTypes: [],
      solved: true,
      solvedIndependently: true,
    })

    t.mock.method(telemetryRepo, 'findAllSessions', (async (_limit?: number, _signal?: AbortSignal, userId = USER_ID) => {
      sessionCalls.push(userId)
      return [makeSession(userId)]
    }) as never)

    t.mock.method(submissionRepo, 'findAllByUserForTelemetry', (async (_limit?: number, _signal?: AbortSignal, userId = USER_ID) => {
      submissionCalls.push(userId)
      return []
    }) as never)

    t.mock.method(progressRepo, 'findOneLean', (async (userId = USER_ID) => {
      progressCalls.push(userId)
      return { solvedProblems: {} }
    }) as never)

    t.mock.method(mockSessionRepo, 'findAll', (async (userId = USER_ID) => {
      mockSessionCalls.push(userId)
      return []
    }) as never)

    // Also silence unused import checks if any
    assert.ok(CodingSession && MockSession)

    const dash1 = await telemetryService.getTelemetryDashboard({ range: 'all' }, undefined, 'user-1')
    const dash10 = await telemetryService.getTelemetryDashboard({ range: 'all' }, undefined, 'user-10')

    assert.strictEqual(dash1.overview.totalActiveMs, 120_000)
    assert.strictEqual(dash10.overview.totalActiveMs, 240_000)
    assert.strictEqual(telemetryService.getTelemetryDashboardCacheSize(), 2)
    assert.deepStrictEqual(sessionCalls, ['user-1', 'user-10'])
    assert.deepStrictEqual(submissionCalls, ['user-1', 'user-10'])
    assert.deepStrictEqual(progressCalls, ['user-1', 'user-10'])
    assert.deepStrictEqual(mockSessionCalls, ['user-1', 'user-10'])

    // Second call hits per-user cache
    await telemetryService.getTelemetryDashboard({ range: 'all' }, undefined, 'user-1')
    await telemetryService.getTelemetryDashboard({ range: 'all' }, undefined, 'user-10')
    assert.strictEqual(sessionCalls.length, 2)

    // Invalidating user-1 must NOT evict user-10 (prefix collision check)
    telemetryService.invalidateTelemetryDashboardCache('user-1')
    assert.strictEqual(telemetryService.getTelemetryDashboardCacheSize(), 1)

    await telemetryService.getTelemetryDashboard({ range: 'all' }, undefined, 'user-10')
    assert.strictEqual(sessionCalls.length, 2)

    await telemetryService.getTelemetryDashboard({ range: 'all' }, undefined, 'user-1')
    assert.strictEqual(sessionCalls.length, 3)
    assert.strictEqual(sessionCalls[2], 'user-1')

    // Clearing all removes remaining entries
    telemetryService.invalidateTelemetryDashboardCache()
    assert.strictEqual(telemetryService.getTelemetryDashboardCacheSize(), 0)
  })
})
