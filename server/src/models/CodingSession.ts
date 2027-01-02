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
