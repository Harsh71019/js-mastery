import { Schema, model } from 'mongoose'
import { Verdict } from '../constants'

const SubmissionSchema = new Schema(
  {
    requestHash: { type: String, select: false },
    archive: { type: Boolean, select: false },
    userId: { type: String, required: true, default: 'default' },
    problemId: { type: String, required: true },
    submissionId: { type: String, required: true, unique: true },
    verdict: { type: String, required: true, enum: Object.values(Verdict) },
    code: { type: String, required: true },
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
SubmissionSchema.index({ userId: 1, submittedAt: -1 })
SubmissionSchema.index({ submittedAt: -1 })
SubmissionSchema.index({ problemId: 1, verdict: 1, executionTimeMs: 1 })
SubmissionSchema.index({ problemId: 1, verdict: 1, memoryUsageMb: 1 })

export const Submission = model('Submission', SubmissionSchema)
