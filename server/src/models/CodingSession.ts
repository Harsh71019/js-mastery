import { Schema, model } from 'mongoose'

const CodingSessionSchema = new Schema(
  {
    userId: { type: String, required: true, default: 'default' },
    sessionId: { type: String, required: true, unique: true },
    problemId: { type: String, required: true },
    problemTitle: { type: String },
    category: { type: String },
    difficulty: { type: String },
    patternTag: { type: String },
    problemType: {
      type: String,
      enum: ['coding', 'debug', 'mcq', 'trick', 'ui', 'flash_drill'],
      default: 'coding',
    },
    mode: {
      type: String,
      enum: ['practice', 'recall', 'drill', 'learn', 'independent', 'real_world', 'mock', 'oa'],
      default: 'practice',
    },
    executionAuthority: {
      type: String,
      enum: ['server_verified', 'client_sandbox', 'mock_session', 'self_reported', 'unknown'],
      default: 'unknown',
    },
    declaredNoOutsideHelp: { type: Boolean, default: null },
    qualifyingVerdict: { type: String },
    clientRevision: { type: Number },
    // YC03: attempt identity, variant metadata, frozen snapshots & assistance timeline
    eventKey: { type: String },
    attemptNumber: { type: Number },
    exerciseKind: { type: String, enum: ['problem', 'build', 'sql'], default: 'problem' },
    variantId: { type: String, default: 'primary' },
    transferFamily: { type: String },
    skillIds: { type: [String], default: [] },
    outcomeAuthority: {
      type: String,
      enum: ['server_verified', 'client_sandbox', 'mock_session', 'self_reported', 'unknown'],
      default: 'unknown',
    },
    declaredExternalHelp: {
      declared: { type: Boolean, default: null },
      sources: { type: [String], default: [] },
      declaredAt: { type: String },
    },
    outcomeLockedAt: { type: String },
    initialMode: { type: String },
    preservedAttemptSessionId: { type: String },
    modeContractAcknowledgedAt: { type: String },
    autocompleteEnabled: { type: Boolean, default: null },
    modeTransitions: {
      type: [
        {
          _id: false,
          eventKey: { type: String, required: true },
          fromMode: { type: String, required: true },
          toMode: { type: String, required: true },
          occurredAt: { type: String, required: true },
          elapsedMs: { type: Number, required: true },
          preservedAttemptSessionId: { type: String },
          reason: { type: String },
        },
      ],
      default: [],
    },
    bb02Revision: { type: Number, default: 1 },
    firstSubmittedAttempt: {
      eventKey: { type: String },
      recordedAt: { type: String },
      verdict: { type: String },
      outcomeAuthority: {
        type: String,
        enum: ['server_verified', 'client_sandbox', 'mock_session', 'self_reported', 'unknown'],
      },
      code: { type: String },
      query: { type: String },
      files: {
        type: [
          {
            _id: false,
            path: { type: String, required: true },
            content: { type: String, required: true },
            language: { type: String },
          },
        ],
        default: undefined,
      },
      passedTests: { type: Number },
      totalTests: { type: Number },
      errorType: { type: String },
      activeMsAtAttempt: { type: Number },
    },
    firstRun: {
      eventKey: { type: String },
      recordedAt: { type: String },
      elapsedMs: { type: Number },
      verdict: { type: String },
      passedTests: { type: Number },
      totalTests: { type: Number },
      outcomeAuthority: {
        type: String,
        enum: ['server_verified', 'client_sandbox', 'mock_session', 'self_reported', 'unknown'],
      },
    },
    firstPass: {
      eventKey: { type: String },
      recordedAt: { type: String },
      elapsedMs: { type: Number },
      submissionId: { type: String },
      outcomeAuthority: {
        type: String,
        enum: ['server_verified', 'client_sandbox', 'mock_session', 'self_reported', 'unknown'],
      },
      wasAssisted: { type: Boolean },
      helpLevelAtPass: {
        type: String,
        enum: ['none', 'docs', 'hint', 'solution', 'ai', 'unknown'],
      },
      independenceStatusAtPass: {
        type: String,
        enum: ['independent', 'assisted', 'ineligible_mode', 'unverified', 'not_passed', 'unknown'],
      },
    },
    helpTimeline: {
      type: [
        {
          _id: false,
          eventKey: { type: String, required: true },
          type: {
            type: String,
            enum: [
              'hint',
              'skeleton_hint',
              'thinking_tab',
              'simulation_tab',
              'notes',
              'solution_peek',
              'mentor',
              'docs',
              'ai_assistant',
              'external_help_declared',
              'mode_switch_assisted',
            ],
            required: true,
          },
          helpLevel: {
            type: String,
            enum: ['none', 'docs', 'hint', 'solution', 'ai', 'unknown'],
            required: true,
          },
          occurredAt: { type: String, required: true },
          elapsedMs: { type: Number, required: true },
          beforeFirstPass: { type: Boolean, required: true },
          detail: { type: String },
        },
      ],
      default: [],
    },
    lifecycleEvents: {
      type: [
        {
          _id: false,
          eventKey: { type: String, required: true },
          type: {
            type: String,
            enum: ['pause', 'resume', 'tab_hidden', 'tab_visible', 'tab_close'],
            required: true,
          },
          occurredAt: { type: String, required: true },
          activeMsSnapshot: { type: Number, required: true },
        },
      ],
      default: [],
    },
    processedEventKeys: { type: [String], default: [] },

    startedAt: { type: String, required: true },
    endedAt: { type: String, required: true },
    activeDurationMs: { type: Number, default: 0 },
    totalDurationMs: { type: Number, default: 0 },
    firstKeystrokeMs: { type: Number },
    timeToFirstRunMs: { type: Number },
    timeToFirstPassMs: { type: Number },

    // Editor & coding behavior
    keystrokeCount: { type: Number, default: 0 },
    charsTyped: { type: Number, default: 0 },
    charsDeleted: { type: Number, default: 0 },
    undoCount: { type: Number, default: 0 },
    pasteCount: { type: Number, default: 0 },
    pasteCharsTotal: { type: Number, default: 0 },
    resetCount: { type: Number, default: 0 },
    formatCount: { type: Number, default: 0 },
    copyCount: { type: Number, default: 0 },
    finalCodeLines: { type: Number, default: 0 },
    finalCodeChars: { type: Number, default: 0 },
    peakCodeChars: { type: Number, default: 0 },
    longestPauseMs: { type: Number, default: 0 },
    stallCount: { type: Number, default: 0 },

    // Learning & assistance signals
    viewedThinking: { type: Boolean, default: false },
    thinkingTimeMs: { type: Number, default: 0 },
    viewedSimulation: { type: Boolean, default: false },
    simulationTimeMs: { type: Number, default: 0 },
    viewedSolution: { type: Boolean, default: false },
    solutionTimeMs: { type: Number, default: 0 },
    viewedSolutionBeforeSolve: { type: Boolean, default: false },
    firstHintAtMs: { type: Number },
    firstHintLevel: { type: Number, enum: [1, 2, 3, 4, 5] },
    firstHintAt: { type: String },
    revealedHintLevels: { type: [Number], default: [] },
    gaveUpAt: { type: String },
    solutionUnlockReason: { type: String, enum: ['submitted', 'gave_up', 'solved'] },
    independentAttemptSealedAt: { type: String },
    solutionPeekAtMs: { type: Number },
    openedSkeletonHint: { type: Boolean, default: false },
    openedSkeletonHintBeforeSolve: { type: Boolean },
    openedMentorCount: { type: Number, default: 0 },
    openedMentorBeforeSolve: { type: Boolean },
    viewedThinkingBeforeSolve: { type: Boolean },
    viewedSimulationBeforeSolve: { type: Boolean },
    openedNotes: { type: Boolean, default: false },
    openedNotesBeforeSolve: { type: Boolean },
    customTestCasesAdded: { type: Number, default: 0 },
    tabSwitchCount: { type: Number, default: 0 },

    // Execution & outcome signals
    runCount: { type: Number, default: 0 },
    submitCount: { type: Number, default: 0 },
    runsPassedCount: { type: Number, default: 0 },
    runsFailedCount: { type: Number, default: 0 },
    verdicts: { type: [String], default: [] },
    errorTypes: { type: [String], default: [] },
    runPassCurve: { type: [Number], default: [] },
    errorRecoveryMsList: { type: [Number], default: [] },
    jsIdioms: { type: [String], default: [] },
    bestRuntimeMs: { type: Number },
    bestMemoryMb: { type: Number },

    solved: { type: Boolean, default: false },
    // Historical legacy flag preserved as-is; never mutated or promoted to v1 independence.
    solvedIndependently: { type: Boolean, default: false },
    independenceRuleVersion: { type: String },
    independenceAssessment: {
      ruleVersion: { type: String },
      status: {
        type: String,
        enum: ['independent', 'assisted', 'ineligible_mode', 'unverified', 'not_passed', 'unknown'],
      },
      allowedMode: { type: Boolean },
      qualifyingVerdict: { type: Boolean },
      declaredNoOutsideHelp: { type: Boolean, default: null },
      disallowedAidBeforePass: { type: Boolean },
      executionAuthority: {
        type: String,
        enum: ['server_verified', 'client_sandbox', 'mock_session', 'self_reported', 'unknown'],
      },
      pasteObserved: { type: Boolean },
      reasons: { type: [String], default: [] },
      evaluatedAt: { type: String },
    },
    isFinal: { type: Boolean, default: false },

    // Optional post-solve reflection
    confidence: { type: String, enum: ['shaky', 'solid', 'mastered'] },
    perceivedDifficulty: { type: String, enum: ['easy', 'fair', 'hard'] },
    approach: { type: String, enum: ['optimal', 'brute-force', 'needed-hint'] },
    // Post-solve complexity quiz
    selectedTimeComplexity: { type: String },
    selectedSpaceComplexity: { type: String },
    timeComplexityCorrect: { type: Boolean },
    spaceComplexityCorrect: { type: Boolean },
    complexityCorrect: { type: Boolean },
    // Multi-stage follow-up escalation drills
    followUpUnlocked: { type: Boolean, default: false },
    followUpAttempts: { type: Number, default: 0 },
    followUpPassedCount: { type: Number, default: 0 },
    followUpSolved: { type: Boolean, default: false },
  },
  { timestamps: true },
)

CodingSessionSchema.index({ userId: 1, startedAt: -1 })
CodingSessionSchema.index({ userId: 1, problemId: 1, startedAt: -1 })
CodingSessionSchema.index({ userId: 1, patternTag: 1 })
CodingSessionSchema.index({ userId: 1, category: 1 })

export const CodingSession = model('CodingSession', CodingSessionSchema)
