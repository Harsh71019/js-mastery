import { Schema, model } from 'mongoose'

export type MockSessionMode = 'mock_interview' | 'oa'
export type MockSessionStatus = 'active' | 'completed' | 'abandoned' | 'expired'
export type HireRecommendation = 'Strong Hire' | 'Hire' | 'Lean Hire' | 'No Hire'

export interface MockPhaseChecklist {
  clarify: boolean
  bruteForce: boolean
  optimize: boolean
  code: boolean
  edgeCases: boolean
  dryRun: boolean
}

export interface MockProblemTelemetry {
  firstKeystrokeMs: number | null
  timeToFirstRunMs: number | null
  timeToFirstPassMs: number | null
  activeDurationMs: number
  keystrokeCount: number
  pasteCount: number
  runCount: number
  runsPassedCount: number
  runsFailedCount: number
  tabSwitchCount: number
  customTestCasesAdded: number
  usedHint: boolean
  viewedSolution: boolean
  usedMentor: boolean
  errorTypes: string[]
}

export interface MockProblemResult {
  submitted: boolean
  verdict: string
  passedTests: number
  totalTests: number
  hiddenTestsPassed: number
  hiddenTestsTotal: number
  executionTimeMs: number | null
}

export interface MockSessionProblemEntry {
  problemId: string
  title: string
  difficulty: string
  category: string
  patternTag: string
  companies: string[]
  estimatedMinutes: number
  codingSessionId: string | null
  code: string
  checklist: MockPhaseChecklist
  telemetry: MockProblemTelemetry
  result: MockProblemResult
}

export interface MockScorecardProblemBreakdown {
  problemId: string
  title: string
  difficulty: string
  patternTag: string
  verdict: string
  passedTests: number
  totalTests: number
  hiddenTestsPassed: number
  hiddenTestsTotal: number
  timeToFirstKeystrokeMs: number | null
  activeDurationMs: number
  runCount: number
  runsFailedCount: number
  runFailRatio: number
  independenceScore: number
  edgeCaseCoveragePct: number
  checklistCompleted: number
  checklistTotal: number
}

export interface MockScorecard {
  overallScore: number
  hireRecommendation: HireRecommendation
  problemsSolved: number
  totalProblems: number
  totalDurationMs: number
  timeUsedPct: number
  metrics: {
    passRatePct: number
    avgTimeToFirstKeystrokeMs: number | null
    independenceScore: number
    edgeCaseCoveragePct: number
    runFailRatio: number
    checklistCompletionPct: number
    focusScore: number
  }
  rubric: {
    problemSolving: number
    codingExecution: number
    edgeCaseRigor: number
    independence: number
    timeManagement: number
  }
  perProblem: MockScorecardProblemBreakdown[]
  strengths: string[]
  improvements: string[]
}

export interface IMockSession {
  userId: string
  sessionId: string
  mode: MockSessionMode
  status: MockSessionStatus
  durationMinutes: number
  filters: {
    company?: string | null
    difficulty?: string | null
    patternTag?: string | null
    problemCount: number
    preferUnseen: boolean
  }
  startedAt: string
  expiresAt: string
  endedAt: string | null
  problems: MockSessionProblemEntry[]
  scorecard: MockScorecard | null
}

const ChecklistSchema = new Schema(
  {
    clarify: { type: Boolean, default: false },
    bruteForce: { type: Boolean, default: false },
    optimize: { type: Boolean, default: false },
    code: { type: Boolean, default: false },
    edgeCases: { type: Boolean, default: false },
    dryRun: { type: Boolean, default: false },
  },
  { _id: false },
)

const ProblemTelemetrySchema = new Schema(
  {
    firstKeystrokeMs: { type: Number, default: null },
    timeToFirstRunMs: { type: Number, default: null },
    timeToFirstPassMs: { type: Number, default: null },
    activeDurationMs: { type: Number, default: 0 },
    keystrokeCount: { type: Number, default: 0 },
    pasteCount: { type: Number, default: 0 },
    runCount: { type: Number, default: 0 },
    runsPassedCount: { type: Number, default: 0 },
    runsFailedCount: { type: Number, default: 0 },
    tabSwitchCount: { type: Number, default: 0 },
    customTestCasesAdded: { type: Number, default: 0 },
    usedHint: { type: Boolean, default: false },
    viewedSolution: { type: Boolean, default: false },
    usedMentor: { type: Boolean, default: false },
    errorTypes: { type: [String], default: [] },
  },
  { _id: false },
)

const ProblemResultSchema = new Schema(
  {
    submitted: { type: Boolean, default: false },
    verdict: { type: String, default: 'not-submitted' },
    passedTests: { type: Number, default: 0 },
    totalTests: { type: Number, default: 0 },
    hiddenTestsPassed: { type: Number, default: 0 },
    hiddenTestsTotal: { type: Number, default: 0 },
    executionTimeMs: { type: Number, default: null },
  },
  { _id: false },
)

const MockSessionProblemSchema = new Schema(
  {
    problemId: { type: String, required: true },
    title: { type: String, required: true },
    difficulty: { type: String, required: true },
    category: { type: String, required: true },
    patternTag: { type: String, required: true },
    companies: { type: [String], default: [] },
    estimatedMinutes: { type: Number, default: 15 },
    codingSessionId: { type: String, default: null },
    code: { type: String, default: '' },
    checklist: { type: ChecklistSchema, default: () => ({}) },
    telemetry: { type: ProblemTelemetrySchema, default: () => ({}) },
    result: { type: ProblemResultSchema, default: () => ({}) },
  },
  { _id: false },
)

const MockSessionSchema = new Schema<IMockSession>(
  {
    userId: { type: String, required: true, default: 'default' },
    sessionId: { type: String, required: true, unique: true },
    mode: { type: String, enum: ['mock_interview', 'oa'], required: true },
    status: {
      type: String,
      enum: ['active', 'completed', 'abandoned', 'expired'],
      default: 'active',
    },
    durationMinutes: { type: Number, required: true },
    filters: {
      company: { type: String, default: null },
      difficulty: { type: String, default: null },
      patternTag: { type: String, default: null },
      problemCount: { type: Number, required: true },
      preferUnseen: { type: Boolean, default: true },
    },
    startedAt: { type: String, required: true },
    expiresAt: { type: String, required: true },
    endedAt: { type: String, default: null },
    problems: { type: [MockSessionProblemSchema], default: [] },
    scorecard: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true, minimize: false },
)

MockSessionSchema.index({ userId: 1, startedAt: -1 })
MockSessionSchema.index({ userId: 1, status: 1, startedAt: -1 })

export const MockSession = model<IMockSession>('MockSession', MockSessionSchema)
