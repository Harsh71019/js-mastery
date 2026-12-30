import { Schema, model } from 'mongoose'
import { USER_ID } from '../constants'

export interface UserProblemProgressDoc {
  userId: string
  problemId: string
  solvedAt: string
  attempts: number
  title?: string
  category?: string
  difficulty?: string
  type: 'coding' | 'mcq' | 'trick' | 'debug' | 'ui'
  reviewInterval: number
  lastReviewedAt?: string
  nextReviewDue?: string
  executionTimeMs?: number
  memoryBytes?: number
  memoryUsageMb?: number
  runCount: number
  runTimings: unknown[]
  acceptedCode?: string
  recallCount: number
  recallSkipped: number
  lastRecalledAt?: string
  firstSolveDurationMs?: number
  bestSolveDurationMs?: number
  lastSolveDurationMs?: number
  acceptedSolveCount?: number
  complexityAttempts?: number
  complexityCorrectCount?: number
  lastTimeComplexity?: string
  lastSpaceComplexity?: string
  lastComplexityCorrect?: boolean
  lastComplexityCheckedAt?: string
  followUpAttempts?: number
  followUpPassedCount?: number
  completedFollowUps?: number[]
  lastFollowUpAt?: string
}

const UserProblemProgressSchema = new Schema<UserProblemProgressDoc>(
  {
    userId:          { type: String, required: true, default: USER_ID },
    problemId:       { type: String, required: true },
    solvedAt:        { type: String, default: '' },
    attempts:        { type: Number, default: 0 },
    title:           { type: String },
    category:        { type: String },
    difficulty:      { type: String },
    type:            { type: String, enum: ['coding', 'mcq', 'trick', 'debug', 'ui'], default: 'coding' },
    reviewInterval:  { type: Number, default: 1 },
    lastReviewedAt:  { type: String },
    nextReviewDue:   { type: String },
    executionTimeMs: { type: Number },
    memoryBytes:     { type: Number },
    memoryUsageMb:   { type: Number },
    runCount:        { type: Number, default: 1 },
    runTimings:      { type: [Schema.Types.Mixed], default: [] },
    acceptedCode:    { type: String },
    recallCount:     { type: Number, default: 0 },
    recallSkipped:   { type: Number, default: 0 },
    lastRecalledAt:  { type: String },
    firstSolveDurationMs: { type: Number },
    bestSolveDurationMs:  { type: Number },
    lastSolveDurationMs:  { type: Number },
    acceptedSolveCount:   { type: Number, default: 0 },
    complexityAttempts:      { type: Number, default: 0 },
    complexityCorrectCount:  { type: Number, default: 0 },
    lastTimeComplexity:      { type: String },
    lastSpaceComplexity:     { type: String },
    lastComplexityCorrect:   { type: Boolean },
    lastComplexityCheckedAt: { type: String },
    followUpAttempts:        { type: Number, default: 0 },
    followUpPassedCount:     { type: Number, default: 0 },
    completedFollowUps:      { type: [Number], default: [] },
    lastFollowUpAt:          { type: String },
  },
  { timestamps: true },
)

UserProblemProgressSchema.index({ userId: 1, problemId: 1 }, { unique: true })
UserProblemProgressSchema.index({ userId: 1, nextReviewDue: 1 })

export const UserProblemProgress = model<UserProblemProgressDoc>(
  'UserProblemProgress',
  UserProblemProgressSchema,
)
