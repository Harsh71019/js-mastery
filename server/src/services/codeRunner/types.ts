import { Verdict, type Verdict as ServerVerdictType } from '../../constants'

export type UiVerdict =
  | 'Accepted'
  | 'Wrong Answer'
  | 'Runtime Error'
  | 'Compile Error'
  | 'Time Limit Exceeded'
  | 'Memory Limit Exceeded'

export type ServerVerdict = ServerVerdictType

export interface RunnerTestCase {
  readonly input: unknown
  readonly expected?: unknown
  readonly label?: string
  readonly hidden?: boolean
  readonly isEval?: boolean
  readonly isGenerator?: boolean
  readonly isIterable?: boolean
  readonly isAsyncGenerator?: boolean
  readonly isAsyncIterable?: boolean
  readonly take?: number
  readonly testRunnerWrapper?: string
  readonly spreadInput?: boolean
}

export interface RunnerTestResult {
  readonly input: unknown
  readonly expected: unknown
  readonly actual: unknown
  readonly passed: boolean
  readonly error: string | null
  readonly durationMs: number
  readonly memoryBytes: number
  readonly logs: readonly string[]
  readonly hidden: boolean
  readonly label?: string
}

export interface SanitizedTestResult {
  readonly input: unknown
  readonly expected: unknown
  readonly actual: unknown
  readonly passed: boolean
  readonly error: string | null
  readonly durationMs: number
  readonly memoryBytes: number
  readonly logs: readonly string[]
  readonly hidden: boolean
  readonly label?: string
}

export interface RunnerRequest {
  readonly code: string
  readonly functionName: string
  readonly tests: readonly RunnerTestCase[]
  readonly testRunnerWrapper?: string
  readonly timeoutMs?: number
  readonly memoryLimitMb?: number
}

export interface RunnerExecutionResult {
  readonly results: readonly RunnerTestResult[]
  readonly timedOut: boolean
  readonly memoryExceeded: boolean
  readonly executionTimeMs: number
  readonly cpuTimeMs: number
  readonly memoryBytes: number
  readonly memoryUsageMb: number
  readonly verdict: UiVerdict
  readonly serverVerdict: ServerVerdict
  readonly passedTests: number
  readonly totalTests: number
  readonly hiddenTestsPassed: number
  readonly hiddenTestsTotal: number
  readonly firstFailedTestIndex: number | null
  readonly errorType?: string
  readonly errorMessage?: string
}

export interface SanitizedExecutionResult {
  readonly results: readonly SanitizedTestResult[]
  readonly timedOut: boolean
  readonly memoryExceeded: boolean
  readonly executionTimeMs: number
  readonly cpuTimeMs: number
  readonly memoryBytes: number
  readonly memoryUsageMb: number
  readonly verdict: UiVerdict
  readonly serverVerdict: ServerVerdict
  readonly passedTests: number
  readonly totalTests: number
  readonly hiddenTestsPassed: number
  readonly hiddenTestsTotal: number
  readonly firstFailedTestIndex: number | null
  readonly errorType?: string
  readonly errorMessage?: string
  readonly verifiedByServer: true
}

export interface CodeExecutionBackend {
  readonly name: string
  execute(request: RunnerRequest): Promise<RunnerExecutionResult>
}

export const toServerVerdict = (verdict: UiVerdict): ServerVerdict => {
  switch (verdict) {
    case 'Accepted':
      return Verdict.Accepted
    case 'Wrong Answer':
      return Verdict.WrongAnswer
    case 'Time Limit Exceeded':
      return Verdict.TimeLimitExceeded
    case 'Memory Limit Exceeded':
      return Verdict.MemoryLimitExceeded
    case 'Compile Error':
    case 'Runtime Error':
    default:
      return Verdict.Error
  }
}

export const deriveUiVerdict = (
  results: readonly Pick<RunnerTestResult, 'passed' | 'error'>[],
  timedOut: boolean,
  memoryExceeded: boolean,
): UiVerdict => {
  if (timedOut) return 'Time Limit Exceeded'
  if (memoryExceeded) return 'Memory Limit Exceeded'
  if (results.length === 0) return 'Wrong Answer'
  if (results.every((r) => r.passed)) return 'Accepted'
  const errored = results.filter((r) => r.error !== null)
  if (errored.length === 0) return 'Wrong Answer'
  const isCompileError = results.every((r) => r.error === errored[0]?.error)
  return isCompileError ? 'Compile Error' : 'Runtime Error'
}

export const extractErrorType = (
  verdict: UiVerdict,
  results: readonly Pick<RunnerTestResult, 'error'>[],
): string | undefined => {
  if (verdict === 'Time Limit Exceeded') return 'TimeoutError'
  if (verdict === 'Memory Limit Exceeded') return 'MemoryLimitError'
  const firstError = results.find((r) => r.error)?.error
  if (!firstError) return undefined
  const match = firstError.match(/^([A-Z][a-zA-Z]+Error)\b/)
  if (match?.[1]) return match[1]
  if (verdict === 'Compile Error') return 'SyntaxError'
  return 'RuntimeError'
}

export const sanitizeExecutionResult = (
  execution: RunnerExecutionResult,
): SanitizedExecutionResult => ({
  ...execution,
  results: execution.results.map((r) =>
    r.hidden
      ? {
          ...r,
          expected: null,
        }
      : r,
  ),
  verifiedByServer: true,
})
