import type { Difficulty, LogicStep, TestCase } from '@/types/problem'

export type MockSessionMode = 'mock_interview' | 'oa'
export type MockSessionStatus = 'active' | 'completed' | 'abandoned' | 'expired'
export type HireRecommendation = 'Strong Hire' | 'Hire' | 'Lean Hire' | 'No Hire'

export type MockPhaseKey =
  | 'clarify'
  | 'bruteForce'
  | 'optimize'
  | 'code'
  | 'edgeCases'
  | 'dryRun'

export interface MockPhaseChecklist {
  clarify: boolean
  bruteForce: boolean
  optimize: boolean
  code: boolean
  edgeCases: boolean
  dryRun: boolean
}

export const MOCK_PHASES: readonly {
  readonly key: MockPhaseKey
  readonly label: string
  readonly hint: string
}[] = [
  { key: 'clarify', label: 'Clarify', hint: 'Confirm constraints, input bounds & return format' },
  { key: 'bruteForce', label: 'Brute Force', hint: 'State naive baseline & time/space complexity' },
  { key: 'optimize', label: 'Optimize', hint: 'Identify optimal data structure or invariant' },
  { key: 'code', label: 'Code', hint: 'Write clean, bug-free implementation' },
  { key: 'edgeCases', label: 'Edge Cases', hint: 'Check empty, single-item, duplicates & extremes' },
  { key: 'dryRun', label: 'Dry Run', hint: 'Trace code line-by-line on a tricky input' },
]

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
  difficulty: Difficulty | string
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

export interface MockSession {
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

export interface MockHydratedProblem {
  id: string
  title: string
  type?: 'coding'
  category: string
  difficulty: Difficulty
  description?: string
  estimatedMinutes: number
  companies?: string[]
  functionName: string
  whatShouldHappen?: readonly (string | LogicStep)[]
  starterCode: string
  testRunnerWrapper?: string
  tests: readonly TestCase[]
  visibleTestCount?: number
  totalTestCount?: number
  // Only populated after session ends
  patternTag?: string
  patternExplanation?: string
  solution?: string
  optimalTimeComplexity?: string
  optimalSpaceComplexity?: string
}

export interface HydratedMockSession {
  session: MockSession
  problems: MockHydratedProblem[]
}

export interface StartMockSessionRequest {
  mode: MockSessionMode
  durationMinutes?: number
  problemCount?: number
  company?: string
  difficulty?: Difficulty
  patternTag?: string
  preferUnseen?: boolean
}

export interface CheckpointMockSessionRequest {
  problemId: string
  code?: string
  codingSessionId?: string | null
  checklist?: Partial<MockPhaseChecklist>
  telemetry?: Partial<MockProblemTelemetry>
  result?: Partial<MockProblemResult>
}

export interface SubmitMockSessionRequest {
  endedReason?: 'submitted' | 'expired' | 'abandoned'
  problems?: CheckpointMockSessionRequest[]
}
