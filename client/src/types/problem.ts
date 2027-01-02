export type Difficulty = 'Beginner' | 'Easy' | 'Medium' | 'Hard'

export type ProblemType = 'coding' | 'mcq' | 'trick' | 'debug' | 'ui'

export type CompanyRecency = '30d' | '3m' | '6m' | '1y'

export type CompanyFrequency = 1 | 2 | 3 | 4 | 5

export interface CompanyStat {
  readonly slug: string
  readonly frequency: CompanyFrequency
  readonly recency: CompanyRecency
}

export type CompanySlug =
  | 'google'
  | 'amazon'
  | 'meta'
  | 'apple'
  | 'netflix'
  | 'microsoft'
  | 'uber'
  | 'airbnb'
  | 'stripe'
  | 'bloomberg'

export type CategorySlug =
  | 'basic-loops'
  | 'reverse-loops'
  | 'for-in-for-of'
  | 'nested-loops'
  | 'array-building'
  | 'object-loops'
  | 'array-methods'
  | 'two-pointer'
  | 'prefix-suffix'
  | 'sliding-window'
  | 'polyfills'
  | 'tricky-patterns'
  | 'arrays'
  | 'strings'
  | 'linked-lists'
  | 'trees'
  | 'graphs'
  | 'dp'
  | 'intervals'
  | 'matrix'
  | 'binary'
  | 'heaps'
  | 'objects-and-classes'
  | 'maps-and-sets'
  | 'functions-and-closures'
  | 'ui-components'

export interface TraceTable {
  readonly inputLabel: string
  readonly columns: readonly string[]
  readonly rows: readonly Record<string, string | number>[]
}

export interface TestCase {
  readonly input: unknown
  readonly expected: unknown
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
  readonly custom?: boolean
}

export interface ProblemSummary {
  readonly id: string
  readonly title: string
  readonly category: CategorySlug
  readonly difficulty: Difficulty
  readonly patternTag: string
  readonly estimatedMinutes: number
  readonly type?: ProblemType
  readonly collectionId?: string
  readonly companies?: readonly string[]
  readonly companyStats?: readonly CompanyStat[]
}

export interface LogicStep {
  readonly text: string
  readonly pattern?: string
}

export interface ProblemFollowUp {
  readonly prompt: string
  readonly constraintHint: string
  readonly tests: readonly TestCase[]
  readonly optimalComplexity: string
  readonly functionName?: string
  readonly testRunnerWrapper?: string
  readonly solution?: string
}

export interface SolutionApproach {
  readonly name: string
  readonly intuition: string
  readonly timeComplexity: string
  readonly spaceComplexity: string
  readonly code: string
  readonly keyInvariant: string
}

export type ProgressiveHintKind =
  | 'guiding_question'
  | 'concept'
  | 'api_pointer'
  | 'pseudocode'
  | 'worked_solution'

export interface ProgressiveHintAuthorStep {
  readonly level: 1 | 2 | 3 | 4 | 5
  readonly kind: ProgressiveHintKind
  readonly title?: string
  readonly content: string
}

export interface Problem {
  readonly id: string
  readonly title: string
  readonly type?: 'coding' | 'debug'
  readonly category: CategorySlug
  readonly difficulty: Difficulty
  readonly functionName: string
  readonly description: string
  readonly whatShouldHappen: readonly (string | LogicStep)[]
  readonly starterCode: string
  readonly traceTable: TraceTable
  readonly skeletonHint: string
  readonly progressiveHints?: readonly ProgressiveHintAuthorStep[]
  readonly testRunnerWrapper?: string
  readonly solution: string
  readonly approaches?: readonly SolutionApproach[]
  readonly tests: readonly TestCase[]
  readonly followUps?: readonly ProblemFollowUp[]
  readonly optimalTimeComplexity?: string
  readonly optimalSpaceComplexity?: string
  readonly complexityExplanation?: string
  readonly patternTag: string
  readonly patternExplanation: string
  readonly estimatedMinutes: number
  readonly collectionId?: string
  readonly companies?: readonly string[]
  readonly companyStats?: readonly CompanyStat[]
}

export interface McqProblem {
  readonly id: string
  readonly title: string
  readonly type: 'mcq'
  readonly category: CategorySlug
  readonly difficulty: Difficulty
  readonly description: string
  readonly options: readonly string[]
  readonly correctIndex: number
  readonly explanation: string
  readonly patternTag: string
  readonly patternExplanation: string
  readonly estimatedMinutes: number
  readonly collectionId?: string
  readonly companies?: readonly string[]
  readonly companyStats?: readonly CompanyStat[]
}

export interface TrickProblem {
  readonly id: string
  readonly title: string
  readonly type: 'trick'
  readonly category: CategorySlug
  readonly difficulty: Difficulty
  readonly description?: string
  readonly codeSnippet: string
  readonly options: readonly string[]
  readonly correctIndex: number
  readonly gotchaExplanation: string
  readonly patternTag: string
  readonly patternExplanation: string
  readonly estimatedMinutes: number
  readonly collectionId?: string
  readonly companies?: readonly string[]
  readonly companyStats?: readonly CompanyStat[]
}

export interface UiCheck {
  readonly id: string
  readonly label: string
  readonly testCode: string
}

export interface UiProblem {
  readonly id: string
  readonly title: string
  readonly type: 'ui'
  readonly category: CategorySlug
  readonly difficulty: Difficulty
  readonly description: string
  readonly whatShouldHappen: readonly (string | LogicStep)[]
  readonly starterHtml: string
  readonly starterCss: string
  readonly starterJs: string
  readonly solutionHtml: string
  readonly solutionCss: string
  readonly solutionJs: string
  readonly uiChecks: readonly UiCheck[]
  readonly patternTag: string
  readonly patternExplanation: string
  readonly estimatedMinutes: number
  readonly collectionId?: string
  readonly companies?: readonly string[]
  readonly companyStats?: readonly CompanyStat[]
}

export type AnyProblem = Problem | McqProblem | TrickProblem | UiProblem

export const isMcqProblem = (p: AnyProblem): p is McqProblem => p.type === 'mcq'
export const isTrickProblem = (p: AnyProblem): p is TrickProblem => p.type === 'trick'
export const isDebugProblem = (p: AnyProblem): p is Problem => p.type === 'debug'
export const isUiProblem = (p: AnyProblem): p is UiProblem => p.type === 'ui'

export interface Pagination {
  readonly page: number
  readonly limit: number
  readonly total: number
  readonly totalPages: number
}

export interface PatternSummary {
  readonly tag:   string
  readonly count: number
}
