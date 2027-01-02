import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  INDEPENDENCE_RULE_VERSION,
  evaluateIndependence,
  isLegacyIndependenceSession,
} from '../utils/independenceRule'
import { UpsertCodingSessionSchema } from '../types/schemas/telemetrySchemas'
import {
  buildTelemetryDashboard,
  shouldApplySessionUpdate,
  type TelemetrySessionDoc,
} from '../services/telemetryService'
import { serializeProgress } from '../utils/serializeProgress'

const basePassingInput = {
  mode: 'practice',
  problemType: 'coding',
  solved: true,
  qualifyingVerdict: 'Accepted',
  verdicts: ['Accepted'],
  executionAuthority: 'client_sandbox',
  declaredNoOutsideHelp: true,
  viewedSolution: false,
  viewedSolutionBeforeSolve: false,
  openedSkeletonHint: false,
  openedSkeletonHintBeforeSolve: false,
  openedMentorCount: 0,
  openedMentorBeforeSolve: false,
  viewedThinking: false,
  viewedThinkingBeforeSolve: false,
  viewedSimulation: false,
  viewedSimulationBeforeSolve: false,
  openedNotes: false,
  openedNotesBeforeSolve: false,
  pasteCount: 0,
  pasteCharsTotal: 0,
  evaluatedAt: '2027-01-02T19:00:00.000Z',
}

describe('Independence Rule v1 (evaluateIndependence)', () => {
  it('marks a clean passing coding session with declaration and authoritative execution as independent', () => {
    const res = evaluateIndependence(basePassingInput)
    assert.equal(res.ruleVersion, INDEPENDENCE_RULE_VERSION)
    assert.equal(res.status, 'independent')
    assert.equal(res.allowedMode, true)
    assert.equal(res.qualifyingVerdict, true)
    assert.equal(res.disallowedAidBeforePass, false)
    assert.equal(res.declaredNoOutsideHelp, true)
    assert.equal(res.executionAuthority, 'client_sandbox')
    assert.equal(res.pasteObserved, false)
    assert.ok(res.reasons.includes('qualified_independent'))
  })

  it('marks pre-pass hints (solution, skeleton, mentor, thinking, simulation, notes) as assisted', () => {
    const cases: Array<[string, Record<string, unknown>, string]> = [
      ['solution', { viewedSolution: true, viewedSolutionBeforeSolve: true }, 'viewed_solution_before_pass'],
      ['skeleton', { openedSkeletonHint: true, openedSkeletonHintBeforeSolve: true }, 'used_skeleton_hint_before_pass'],
      ['mentor', { openedMentorCount: 1, openedMentorBeforeSolve: true }, 'used_mentor_before_pass'],
      ['thinking', { viewedThinking: true, viewedThinkingBeforeSolve: true }, 'viewed_thinking_before_pass'],
      ['simulation', { viewedSimulation: true, viewedSimulationBeforeSolve: true }, 'viewed_simulation_before_pass'],
      ['notes', { openedNotes: true, openedNotesBeforeSolve: true }, 'opened_notes_before_pass'],
    ]

    for (const [label, patch, expectedReason] of cases) {
      const res = evaluateIndependence({ ...basePassingInput, ...patch })
      assert.equal(res.status, 'assisted', `${label} before pass should be assisted`)
      assert.equal(res.disallowedAidBeforePass, true, `${label} should set disallowedAidBeforePass`)
      assert.ok(res.reasons.includes(expectedReason as never), `${label} missing reason ${expectedReason}`)
    }
  })

  it('keeps attempt independent when solution or hints are opened strictly AFTER passing', () => {
    const res = evaluateIndependence({
      ...basePassingInput,
      viewedSolution: true,
      viewedSolutionBeforeSolve: false,
      openedSkeletonHint: true,
      openedSkeletonHintBeforeSolve: false,
      openedMentorCount: 2,
      openedMentorBeforeSolve: false,
      viewedThinking: true,
      viewedThinkingBeforeSolve: false,
    })

    assert.equal(res.status, 'independent')
    assert.equal(res.disallowedAidBeforePass, false)
    assert.ok(res.reasons.includes('post_pass_aid_ignored'))
    assert.ok(!res.reasons.includes('viewed_solution_before_pass'))
  })

  it('uses timestamp fallback to ignore solution peeks strictly after first pass when *BeforeSolve is omitted', () => {
    const res = evaluateIndependence({
      mode: 'practice',
      problemType: 'coding',
      solved: true,
      qualifyingVerdict: 'Accepted',
      executionAuthority: 'server_verified',
      declaredNoOutsideHelp: true,
      timeToFirstPassMs: 120_000,
      solutionPeekAtMs: 180_000,
      viewedSolution: true,
    })

    assert.equal(res.status, 'independent')
    assert.equal(res.disallowedAidBeforePass, false)
    assert.ok(res.reasons.includes('post_pass_aid_ignored'))
  })

  it('surfaces paste signals transparently without falsely marking as AI-assisted', () => {
    const res = evaluateIndependence({
      ...basePassingInput,
      pasteCount: 2,
      pasteCharsTotal: 140,
    })

    assert.equal(res.status, 'independent')
    assert.equal(res.pasteObserved, true)
    assert.ok(res.reasons.includes('paste_observed'))
  })

  it('keeps missing outside-help declarations as unknown (never assumed true)', () => {
    const missingNull = evaluateIndependence({
      ...basePassingInput,
      declaredNoOutsideHelp: null,
    })
    assert.equal(missingNull.status, 'unknown')
    assert.equal(missingNull.declaredNoOutsideHelp, null)
    assert.ok(missingNull.reasons.includes('missing_outside_help_declaration'))

    const missingUndefined = evaluateIndependence({
      ...basePassingInput,
      declaredNoOutsideHelp: undefined,
    })
    assert.equal(missingUndefined.status, 'unknown')
    assert.equal(missingUndefined.declaredNoOutsideHelp, null)
  })

  it('marks explicit outside help used as assisted', () => {
    const res = evaluateIndependence({
      ...basePassingInput,
      declaredNoOutsideHelp: false,
    })
    assert.equal(res.status, 'assisted')
    assert.ok(res.reasons.includes('declared_outside_help'))
  })

  it('marks learn/drill modes and flash_drill/mcq/trick problem types as ineligible_mode', () => {
    assert.equal(evaluateIndependence({ ...basePassingInput, mode: 'learn' }).status, 'ineligible_mode')
    assert.equal(evaluateIndependence({ ...basePassingInput, mode: 'drill' }).status, 'ineligible_mode')
    assert.equal(
      evaluateIndependence({ ...basePassingInput, problemType: 'flash_drill' }).status,
      'ineligible_mode',
    )
    assert.equal(
      evaluateIndependence({ ...basePassingInput, problemType: 'mcq' }).status,
      'ineligible_mode',
    )
    assert.equal(
      evaluateIndependence({ ...basePassingInput, problemType: 'trick' }).status,
      'ineligible_mode',
    )
  })

  it('handles mock, OA, and UI sessions honestly according to authority and declaration', () => {
    assert.equal(
      evaluateIndependence({
        ...basePassingInput,
        mode: 'mock',
        executionAuthority: 'server_verified',
        declaredNoOutsideHelp: true,
      }).status,
      'independent',
    )
    assert.equal(
      evaluateIndependence({
        ...basePassingInput,
        mode: 'oa',
        executionAuthority: 'server_verified',
        declaredNoOutsideHelp: null,
      }).status,
      'unknown',
    )
    assert.equal(
      evaluateIndependence({
        ...basePassingInput,
        mode: 'practice',
        problemType: 'ui',
        executionAuthority: 'client_sandbox',
        declaredNoOutsideHelp: true,
      }).status,
      'independent',
    )
  })

  it('separates execution authority (self_reported -> unverified, unknown -> unknown) and non-passing verdicts', () => {
    assert.equal(
      evaluateIndependence({ ...basePassingInput, executionAuthority: 'self_reported' }).status,
      'unverified',
    )
    assert.equal(
      evaluateIndependence({ ...basePassingInput, executionAuthority: 'unknown' }).status,
      'unknown',
    )
    assert.equal(
      evaluateIndependence({ ...basePassingInput, executionAuthority: undefined }).status,
      'unknown',
    )
    assert.equal(
      evaluateIndependence({ ...basePassingInput, solved: false }).status,
      'not_passed',
    )
    assert.equal(
      evaluateIndependence({
        ...basePassingInput,
        solved: true,
        qualifyingVerdict: 'Wrong Answer',
        verdicts: ['Wrong Answer'],
      }).status,
      'not_passed',
    )
  })
})

describe('Offline Retry Revision Guard & Schema Validation', () => {
  it('rejects stale clientRevision payloads from overwriting newer outcomes', () => {
    assert.equal(shouldApplySessionUpdate(null, { clientRevision: 1 }), true)
    assert.equal(shouldApplySessionUpdate({ clientRevision: 3 }, { clientRevision: 2 }), false)
    assert.equal(shouldApplySessionUpdate({ clientRevision: 3 }, { clientRevision: 3 }), true)
    assert.equal(shouldApplySessionUpdate({ clientRevision: 3 }, { clientRevision: 4 }), true)
    assert.equal(shouldApplySessionUpdate({}, { clientRevision: 1 }), true)
  })

  it('validates extended YC01 telemetry schema fields cleanly', () => {
    const parsed = UpsertCodingSessionSchema.parse({
      problemId: 'two-sum',
      mode: 'oa',
      executionAuthority: 'server_verified',
      declaredNoOutsideHelp: null,
      qualifyingVerdict: 'Accepted',
      clientRevision: 5,
      openedSkeletonHintBeforeSolve: false,
      openedMentorBeforeSolve: false,
      viewedThinkingBeforeSolve: false,
      viewedSimulationBeforeSolve: false,
      openedNotesBeforeSolve: false,
      startedAt: '2027-01-02T19:00:00.000Z',
      endedAt: '2027-01-02T19:10:00.000Z',
      solved: true,
      solvedIndependently: false,
    })

    assert.equal(parsed.mode, 'oa')
    assert.equal(parsed.executionAuthority, 'server_verified')
    assert.equal(parsed.declaredNoOutsideHelp, null)
    assert.equal(parsed.clientRevision, 5)
  })
})

describe('Legacy Session & Review Schedule Compatibility', () => {
  it('preserves legacy solvedIndependently as historical only and never promotes to honest v1 independent', () => {
    const legacySession: TelemetrySessionDoc = {
      sessionId: 'legacy-1',
      problemId: 'two-sum',
      problemTitle: 'Two Sum',
      category: 'hash-map',
      difficulty: 'Easy',
      patternTag: 'Hash Map',
      problemType: 'coding',
      mode: 'practice',
      startedAt: '2026-12-20T10:00:00.000Z',
      endedAt: '2026-12-20T10:05:00.000Z',
      activeDurationMs: 300_000,
      totalDurationMs: 300_000,
      keystrokeCount: 150,
      pasteCount: 0,
      pasteCharsTotal: 0,
      resetCount: 0,
      formatCount: 0,
      copyCount: 0,
      finalCodeLines: 10,
      finalCodeChars: 200,
      peakCodeChars: 200,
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
      verdicts: ['Accepted'],
      errorTypes: [],
      solved: true,
      solvedIndependently: true,
    }

    const v1IndependentAssessment = evaluateIndependence(basePassingInput)
    const v1Session: TelemetrySessionDoc = {
      ...legacySession,
      sessionId: 'v1-1',
      startedAt: '2027-01-02T10:00:00.000Z',
      endedAt: '2027-01-02T10:05:00.000Z',
      executionAuthority: 'server_verified',
      declaredNoOutsideHelp: true,
      independenceRuleVersion: v1IndependentAssessment.ruleVersion,
      independenceAssessment: v1IndependentAssessment,
    }

    const v1UnknownAssessment = evaluateIndependence({
      ...basePassingInput,
      declaredNoOutsideHelp: null,
    })
    const v1UnknownSession: TelemetrySessionDoc = {
      ...legacySession,
      sessionId: 'v1-unknown',
      startedAt: '2027-01-02T11:00:00.000Z',
      endedAt: '2027-01-02T11:05:00.000Z',
      executionAuthority: 'client_sandbox',
      declaredNoOutsideHelp: null,
      solvedIndependently: false,
      independenceRuleVersion: v1UnknownAssessment.ruleVersion,
      independenceAssessment: v1UnknownAssessment,
    }

    assert.equal(isLegacyIndependenceSession(legacySession), true)
    assert.equal(isLegacyIndependenceSession(v1Session), false)

    const dashboard = buildTelemetryDashboard([v1UnknownSession, v1Session, legacySession], [])
    assert.equal(dashboard.independence.ruleVersion, INDEPENDENCE_RULE_VERSION)
    // Legacy compatibility fields remain intact
    assert.equal(dashboard.independence.independent, 2)
    // Honest v1 counts isolate legacy and unknown strictly
    assert.equal(dashboard.independence.honest.independent, 1)
    assert.equal(dashboard.independence.honest.unknown, 1)
    assert.equal(dashboard.independence.honest.legacyHistorical, 1)

    const legacyRecent = dashboard.recentSessions.find((s) => s.sessionId === 'legacy-1')
    assert.equal(legacyRecent?.isLegacyIndependence, true)
    assert.equal(legacyRecent?.independenceStatus, 'legacy_historical')
    assert.equal(legacyRecent?.solvedIndependently, true)
  })

  it('keeps earlier UserProblemProgress review schedules readable without mutation', () => {
    const serialized = serializeProgress(
      {
        currentStreak: 5,
        longestStreak: 9,
        lastActiveDate: '2026-12-28',
        solvedProblems: {
          'two-sum': {
            solvedAt: '2026-12-20T10:05:00.000Z',
            attempts: 2,
            reviewCount: 3,
            reviewInterval: 7,
            nextReviewDue: '2027-01-05',
            reviewHistory: [{ date: '2026-12-27', outcome: 'good' }],
          },
        },
      },
    ) as {
      currentStreak: number
      solvedProblems: Record<string, { nextReviewDue?: string; reviewInterval?: number }>
    }

    assert.equal(serialized.solvedProblems['two-sum']?.nextReviewDue, '2027-01-05')
    assert.equal(serialized.solvedProblems['two-sum']?.reviewInterval, 7)
    assert.equal(serialized.currentStreak, 5)
  })
})
