import type {
  CategorySlug,
  CompanyFrequency,
  CompanyRecency,
  CompanyStat,
  Difficulty,
  ProblemType,
} from './problem'

export type RecencyFilter = 'all' | CompanyRecency

export type PlaybookSortMode = 'frequency' | 'recency'

export interface PlaybookProblemItem {
  readonly id: string
  readonly title: string
  readonly category: CategorySlug
  readonly difficulty: Difficulty
  readonly patternTag: string
  readonly estimatedMinutes: number
  readonly type?: ProblemType
  readonly companies?: readonly string[]
  readonly companyStats?: readonly CompanyStat[]
  readonly frequency: CompanyFrequency
  readonly recency: CompanyRecency
}

export interface CompanyPlaybookSummary {
  readonly id: string
  readonly companySlug: string
  readonly title: string
  readonly subtitle: string
  readonly description: string
  readonly focusAreas: readonly string[]
  readonly totalProblems: number
  readonly highFrequencyCount: number
  readonly recent30dCount: number
  readonly problemIds: readonly string[]
}

export interface CompanyPlaybookDetail extends CompanyPlaybookSummary {
  readonly recencyCounts: {
    readonly all: number
    readonly '30d': number
    readonly '3m': number
    readonly '6m': number
    readonly '1y': number
  }
  readonly problems: readonly PlaybookProblemItem[]
}
