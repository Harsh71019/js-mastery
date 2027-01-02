import { Schema, model } from 'mongoose'
import { Verdict } from '../constants'

const SubmissionSchema = new Schema(
  {
    requestHash: { type: String, select: false },
    archive: { type: Boolean, select: false },
    userId: { type: String, required: true, default: 'default' },
    problemId: { type: String, required: true },
    submissionId: { type: String, required: true, unique: true },
    eventKey: { type: String },
    variantId: { type: String, default: 'primary' },
    attemptNumber: { type: Number },
    verdict: { type: String, required: true, enum: Object.values(Verdict) },
    code: { type: String, required: true },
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
    outcomeAuthority: {
      type: String,
      enum: ['server_verified', 'client_sandbox', 'mock_session', 'self_reported', 'unknown'],
      default: 'unknown',
    },
    practiceMode: {
      type: String,
      enum: ['learn', 'practice', 'independent', 'real_world', 'recall', 'drill', 'mock', 'oa'],
    },
    autocompleteEnabled: { type: Boolean, default: null },
    pasteCount: { type: Number, default: 0 },
    pasteCharsTotal: { type: Number, default: 0 },
    declaredNoOutsideHelp: { type: Boolean, default: null },
    declaredExternalHelp: {
      declared: { type: Boolean, default: null },
      sources: { type: [String], default: [] },
      declaredAt: { type: String },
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
      default: undefined,
    },
    isFirstAttempt: { type: Boolean },
    isFirstPass: { type: Boolean },
    isAssistedCompletion: { type: Boolean },
    isIndependentRetry: { type: Boolean },
    executionTimeMs: { type: Number },
    cpuTimeMs: { type: Number },
    memoryBytes: { type: Number },
    memoryUsageMb: { type: Number },
    beatsRuntime: { type: Number },
    beatsMemory: { type: Number },
    submittedAt: { type: String, required: true },
    // Enriched telemetry fields
    sessionId: { type: String },
    passedTests: { type: Number },
    totalTests: { type: Number },
    firstFailedTestIndex: { type: Number },
    errorType: { type: String },
    errorMessage: { type: String },
    codeLines: { type: Number },
    codeChars: { type: Number },
    diffLines: { type: Number },
    solveDurationMs: { type: Number },
    timeToDiagnoseMs: { type: Number },
    isRecall: { type: Boolean },
    usedHint: { type: Boolean },
    viewedSolution: { type: Boolean },
    usedMentor: { type: Boolean },
    // Optional post-solve self-reflection
    confidence: { type: String, enum: ['shaky', 'solid', 'mastered'] },
    perceivedDifficulty: { type: String, enum: ['easy', 'fair', 'hard'] },
    approach: { type: String, enum: ['optimal', 'brute-force', 'needed-hint'] },
    // Post-solve time & space complexity quiz
    selectedTimeComplexity: { type: String },
    selectedSpaceComplexity: { type: String },
    optimalTimeComplexity: { type: String },
    optimalSpaceComplexity: { type: String },
    timeComplexityCorrect: { type: Boolean },
    spaceComplexityCorrect: { type: Boolean },
    complexityCorrect: { type: Boolean },
  },
  { timestamps: false },
)

SubmissionSchema.index({ userId: 1, problemId: 1 })
SubmissionSchema.index({ userId: 1, problemId: 1, variantId: 1, submittedAt: 1 })
SubmissionSchema.index(
  { userId: 1, eventKey: 1 },
  { unique: true, partialFilterExpression: { eventKey: { $type: 'string' } } },
)
SubmissionSchema.index({ userId: 1, submittedAt: -1 })
SubmissionSchema.index({ submittedAt: -1 })
SubmissionSchema.index({ problemId: 1, verdict: 1, executionTimeMs: 1 })
SubmissionSchema.index({ problemId: 1, verdict: 1, memoryUsageMb: 1 })

export const Submission = model('Submission', SubmissionSchema)
