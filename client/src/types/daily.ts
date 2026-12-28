import type { AnyProblem, Difficulty, ProblemType } from './problem'

export interface DailyChallenge {
  readonly problem:          AnyProblem
  readonly date:             string
  readonly alreadyCompleted: boolean
}

export type MemoryState = 'critical' | 'optimal-window' | 'fading' | 'fresh'

export interface RetentionItem {
  readonly id:                    string
  readonly title:                 string
  readonly category:              string
  readonly difficulty:            Difficulty
  readonly patternTag?:           string
  readonly type:                  ProblemType
  readonly estimatedMinutes:      number
  readonly solvedAt:              string
  readonly lastPracticedAt:       string
  readonly attempts:              number
  readonly reviewInterval:        number
  readonly recallCount:           number
  readonly executionTimeMs?:      number
  readonly stabilityDays:         number
  readonly daysSinceLastPractice: number
  readonly retrievability:        number
  readonly retentionPriority:     number
  readonly memoryState:           MemoryState
  readonly optimalReviewInDays:   number
  readonly recommendedMode:       'recall' | 're-solve'
  readonly factors:               readonly string[]
}

export interface MemoryHealthSummary {
  readonly critical:      number
  readonly optimalWindow: number
  readonly fading:        number
  readonly fresh:         number
}

export interface DailyRetentionSummary {
  readonly date:                  string
  readonly totalSolved:           number
  readonly solvedTodayCount:      number
  readonly averageRetrievability: number
  readonly memoryHealth:          MemoryHealthSummary
  readonly lastSolved:            readonly RetentionItem[]
  readonly retentionPick:         RetentionItem | null
  readonly retentionQueue:        readonly RetentionItem[]
  readonly algorithm: {
    readonly model:                string
    readonly targetRetrievability: number
  }
}
