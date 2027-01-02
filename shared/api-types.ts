/**
 * Unified API request/response contracts shared between server and client.
 *
 * Canonical source: `shared/api-types.ts`.
 * Note: Because `server/Dockerfile` and `client/Dockerfile` build from isolated
 * contexts (`./server` and `./client`), `server/src/types/api.ts` and
 * `client/src/types/api.ts` mirror this file verbatim so builds remain
 * self-contained while staying strictly in sync (verified by `openapi.test.ts`).
 */

// ---------------------------------------------------------------------------
// Common envelopes & pagination
// ---------------------------------------------------------------------------

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ApiSuccess<T> {
  success: true
  data: T
}

export interface ApiPaginated<T> {
  success: true
  data: T[]
  pagination: PaginationMeta
}

export interface ApiErrorResponse {
  error: string
}

// ---------------------------------------------------------------------------
// Health & metrics
// ---------------------------------------------------------------------------

export type DbStatus = 'connected' | 'disconnected'

export interface HealthResponse {
  ok: boolean
  db: DbStatus
  uptime: number
  timestamp: string
}

export interface MetricsResponse extends HealthResponse {
  process: {
    pid: number
    nodeVersion: string
  }
  metrics: {
    memory: {
      rssMb: number
      heapUsedMb: number
      heapTotalMb: number
      externalMb: number
    }
    cpu: {
      userMicroseconds: number
      systemMicroseconds: number
    }
  }
}

// ---------------------------------------------------------------------------
// Auth / owner session & tracker
// ---------------------------------------------------------------------------

export interface OwnerSessionStatusResponse {
  authenticated: boolean
  configured: boolean
}

export interface OwnerSignInRequest {
  email: string
  password: string
}

export interface TrackerStatusResponse {
  paired: boolean
}

export interface TrackerPairRequest {
  code: string
}

// ---------------------------------------------------------------------------
// Problems
// ---------------------------------------------------------------------------

export type ProblemTypeValue = 'coding' | 'mcq' | 'trick' | 'debug' | 'ui'
export type ProblemDifficultyValue = 'Beginner' | 'Easy' | 'Medium' | 'Hard'
export type EvaluateProblemMode = 'submit' | 'oa' | 'mock_interview'

export interface EvaluateProblemRequest {
  code: string
  followUpIndex?: number
  mode?: EvaluateProblemMode
}

export interface ProblemListQueryParams {
  page?: string
  limit?: string
  category?: string
  difficulty?: string
  search?: string
  type?: 'coding' | 'mcq' | 'trick' | 'debug' | 'quiz' | 'ui' | 'practice'
  patternTag?: string
  collectionId?: string
  company?: string
  recency?: '30d' | '3m' | '6m' | '1y' | 'all'
  minFrequency?: '1' | '2' | '3' | '4' | '5'
  sort?: 'default' | 'frequency' | 'recency'
  studyListId?: string
  status?: 'all' | 'solved' | 'unsolved'
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

export interface RunTiming {
  ms: number
  accepted: boolean
}

export interface SolvedEntry {
  solvedAt: string
  attempts: number
  title?: string
  category?: string
  difficulty?: string
  reviewInterval: number
  lastReviewedAt?: string
  nextReviewDue?: string
  executionTimeMs?: number
  runCount: number
  runTimings: RunTiming[]
  acceptedCode?: string
}

export interface ProgressState {
  solvedProblems: Record<string, SolvedEntry>
  lastActiveDate: string
  currentStreak: number
  longestStreak: number
  dismissedBackupMilestone: number
  dailyStreak: number
  longestDailyStreak: number
  completedDailies: string[]
}

export interface SolveProblemRequest {
  title?: string
  category?: string
  difficulty?: string
  type?: ProblemTypeValue
  executionTimeMs?: number
  memoryBytes?: number
  memoryUsageMb?: number
  acceptedCode?: string
  solveDurationMs?: number
}

export interface AttemptProblemRequest {
  title?: string
  category?: string
  difficulty?: string
  type?: ProblemTypeValue
  executionTimeMs?: number
  memoryBytes?: number
  memoryUsageMb?: number
}

export interface FollowUpProgressRequest {
  followUpIndex: number
  passed: boolean
  executionTimeMs?: number
  memoryUsageMb?: number
}

// ---------------------------------------------------------------------------
// Submissions
// ---------------------------------------------------------------------------

export type SubmissionVerdict =
  | 'accepted'
  | 'wrong-answer'
  | 'error'
  | 'time-limit-exceeded'
  | 'memory-limit-exceeded'

export interface CreateSubmissionRequest {
  submissionId?: string
  sessionId?: string
  recall?: boolean
  clientFallback?: boolean
  verdict?: SubmissionVerdict
  code: string
  executionTimeMs?: number
  cpuTimeMs?: number
  memoryBytes?: number
  memoryUsageMb?: number
  passedTests?: number
  totalTests?: number
  firstFailedTestIndex?: number | null
  errorType?: string
  errorMessage?: string
  codeLines?: number
  codeChars?: number
  diffLines?: number
  solveDurationMs?: number
  timeToDiagnoseMs?: number
  usedHint?: boolean
  viewedSolution?: boolean
  usedMentor?: boolean
}

export interface SubmissionReflectionRequest {
  confidence?: 'shaky' | 'solid' | 'mastered'
  perceivedDifficulty?: 'easy' | 'fair' | 'hard'
  approach?: 'optimal' | 'brute-force' | 'needed-hint'
}

export interface SubmissionComplexityRequest {
  selectedTimeComplexity: string
  selectedSpaceComplexity: string
}

// ---------------------------------------------------------------------------
// Notes & study lists
// ---------------------------------------------------------------------------

export interface SaveNoteRequest {
  content: string
  tags?: string[]
}

export type StudyListColorValue = 'blue' | 'green' | 'amber' | 'red' | 'purple'

export interface CreateStudyListRequest {
  name: string
  description?: string
  color?: StudyListColorValue
  problemIds?: string[]
}

export interface UpdateStudyListRequest {
  name?: string
  description?: string
  color?: StudyListColorValue
}

export interface ModifyListProblemRequest {
  problemId: string
}

// ---------------------------------------------------------------------------
// Articles
// ---------------------------------------------------------------------------

export type ArticleDomainValue =
  | 'javascript-v8'
  | 'distributed-systems'
  | 'frontend-performance'
  | 'architecture-design'
  | 'databases-caching'
  | 'reliability-security'

export interface ArticleQueryParams {
  company?: string
  region?: 'Global' | 'India'
  tag?: string
  difficulty?: 'Intro' | 'Intermediate' | 'Advanced'
  domain?: ArticleDomainValue
  search?: string
  page?: number
  limit?: number
}

export interface ArticleNoteRequest {
  note: string
}

export interface ArticleQuizSubmissionRequest {
  answers: number[]
}

// ---------------------------------------------------------------------------
// AI mentor, pitch grader & code review
// ---------------------------------------------------------------------------

export type AiProvider = 'auto' | 'ollama' | 'gemini' | 'fallback'

export interface SocraticMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface SocraticRequest {
  problemId: string
  problemTitle?: string
  problemDescription?: string
  patternTag?: string
  difficulty?: string
  userMessage: string
  history?: SocraticMessage[]
  hintLevel?: number
  codeSnippet?: string
  provider?: AiProvider
}

export interface SocraticResponse {
  reply: string
  nudgeLevel: number
  followUpQuestion: string
  guardrailTriggered: boolean
  provider: AiProvider
  model: string | null
  fallback: boolean
  fallbackReason?: string
}

export interface PitchGradeRequest {
  problemId: string
  problemTitle?: string
  problemDescription?: string
  patternTag?: string
  difficulty?: string
  optimalTimeComplexity?: string
  optimalSpaceComplexity?: string
  pitch: string
  provider?: AiProvider
}

export interface PitchGradeResponse {
  clarityScore: number
  summary: string
  strengths: string[]
  potentialFlaws: string[]
  clarifyingQuestion: string
  suggestedNextStep: string
  provider: AiProvider
  model: string | null
  fallback: boolean
  fallbackReason?: string
}

export interface CodeReviewRequest {
  problemId: string
  problemTitle?: string
  problemDescription?: string
  patternTag?: string
  difficulty?: string
  optimalTimeComplexity?: string
  optimalSpaceComplexity?: string
  code: string
  accepted?: boolean
  executionTimeMs?: number
  memoryUsageMb?: number
  provider?: AiProvider
}

export interface CodeReviewResponse {
  overallSummary: string
  readabilityScore: number
  readabilityNotes: string[]
  variableNaming: string[]
  missedEdgeCases: string[]
  bigOTradeoffs: {
    estimatedTime: string
    estimatedSpace: string
    assessment: string
  }
  concreteImprovements: string[]
  provider: AiProvider
  model: string | null
  fallback: boolean
  fallbackReason?: string
}

export interface AiStatusResponse {
  defaultProvider: AiProvider
  socraticGuardrailsEnabled: true
  providers: {
    ollama: {
      configured: boolean
      reachable: boolean
      model: string
      baseUrlHost: string | null
    }
    gemini: {
      configured: boolean
      model: string
    }
    fallback: {
      configured: true
    }
  }
}

// ---------------------------------------------------------------------------
// Mock sessions
// ---------------------------------------------------------------------------

export type MockSessionModeValue = 'mock_interview' | 'oa'

export interface StartMockSessionRequest {
  mode: MockSessionModeValue
  durationMinutes?: number
  problemCount?: number
  company?: string
  difficulty?: ProblemDifficultyValue
  patternTag?: string
  preferUnseen?: boolean
}

export interface MockChecklistPatchRequest {
  clarify?: boolean
  bruteForce?: boolean
  optimize?: boolean
  code?: boolean
  edgeCases?: boolean
  dryRun?: boolean
}

export interface MockTelemetryPatchRequest {
  firstKeystrokeMs?: number | null
  timeToFirstRunMs?: number | null
  timeToFirstPassMs?: number | null
  activeDurationMs?: number
  keystrokeCount?: number
  pasteCount?: number
  runCount?: number
  runsPassedCount?: number
  runsFailedCount?: number
  tabSwitchCount?: number
  customTestCasesAdded?: number
  usedHint?: boolean
  viewedSolution?: boolean
  usedMentor?: boolean
  errorTypes?: string[]
}

export interface MockResultPatchRequest {
  submitted?: boolean
  verdict?: SubmissionVerdict | 'not-submitted'
  passedTests?: number
  totalTests?: number
  hiddenTestsPassed?: number
  hiddenTestsTotal?: number
  executionTimeMs?: number | null
}

export interface CheckpointMockSessionRequest {
  problemId: string
  code?: string
  codingSessionId?: string | null
  checklist?: MockChecklistPatchRequest
  telemetry?: MockTelemetryPatchRequest
  result?: MockResultPatchRequest
}

export interface SubmitMockSessionRequest {
  endedReason?: 'submitted' | 'expired' | 'abandoned'
  problems?: CheckpointMockSessionRequest[]
}

// ---------------------------------------------------------------------------
// Custom target study plans
// ---------------------------------------------------------------------------

export type StudyPlanTrackValue = 'swe' | 'frontend' | 'fullstack'

export interface CreateTargetStudyPlanRequest {
  title?: string
  targetDate?: string
  presetWeeks?: 4 | 8 | 12
  hoursPerWeek: number
  track: StudyPlanTrackValue
  targetCompany?: string | null
}

export interface UpdateTargetStudyPlanRequest {
  title?: string
  targetDate?: string
  presetWeeks?: 4 | 8 | 12 | null
  hoursPerWeek?: number
  track?: StudyPlanTrackValue
  targetCompany?: string | null
}

export interface RebalanceTargetStudyPlanRequest {
  reason?: 'manual' | 'missed_days' | 'ahead_of_schedule'
}

// ---------------------------------------------------------------------------
// Behavioral stories
// ---------------------------------------------------------------------------

export type BehavioralThemeValue =
  | 'Conflict'
  | 'Ambiguity'
  | 'Failure'
  | 'Ownership'
  | 'Trade-off'
  | 'Mentorship'

export type RecallOutcomeValue = 'again' | 'good' | 'easy'

export interface CreateBehavioralStoryRequest {
  title: string
  prompt?: string
  situation: string
  task: string
  action: string
  result: string
  metrics?: string
  themes: BehavioralThemeValue[]
  companies?: string[]
}

export interface UpdateBehavioralStoryRequest {
  title?: string
  prompt?: string
  situation?: string
  task?: string
  action?: string
  result?: string
  metrics?: string
  themes?: BehavioralThemeValue[]
  companies?: string[]
}

export interface PracticeBehavioralStoryRequest {
  outcome: RecallOutcomeValue
  durationSeconds?: number
}
