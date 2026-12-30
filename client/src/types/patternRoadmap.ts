export type PatternNodeId =
  | 'arrays-hashing'
  | 'two-pointers'
  | 'sliding-window'
  | 'stack'
  | 'binary-search'
  | 'linked-lists'
  | 'trees'
  | 'graphs'
  | 'heaps'
  | 'dp'

export type UnlockState = 'mastered' | 'unlocked' | 'locked'
export type PatternHealthStatus = 'unstarted' | 'critical' | 'needs-review' | 'healthy'
export type MemoryState = 'critical' | 'optimal-window' | 'fading' | 'fresh'

export interface MemoryHealthBreakdown {
  readonly critical: number
  readonly optimalWindow: number
  readonly fading: number
  readonly fresh: number
}

export interface PatternFsrsHealth {
  readonly averageRetrievability: number | null
  readonly dueForReviewCount: number
  readonly status: PatternHealthStatus
  readonly breakdown: MemoryHealthBreakdown
}

export interface RoadmapMissingPrerequisite {
  readonly id: PatternNodeId
  readonly title: string
  readonly masteryPct: number
  readonly neededPct: number
}

export interface RoadmapSampleProblem {
  readonly id: string
  readonly title: string
  readonly difficulty: string
  readonly patternTag: string
  readonly solved: boolean
  readonly retrievability: number | null
  readonly memoryState: MemoryState | null
}

export interface PatternRoadmapNode {
  readonly id: PatternNodeId
  readonly title: string
  readonly shortTitle: string
  readonly tier: number
  readonly column: number
  readonly prerequisites: readonly PatternNodeId[]
  readonly description: string
  readonly dataStructure: string
  readonly signals: readonly string[]
  readonly accentColor: string
  readonly totalProblems: number
  readonly solvedProblems: number
  readonly masteryPct: number
  readonly unlockState: UnlockState
  readonly missingPrerequisites: readonly RoadmapMissingPrerequisite[]
  readonly fsrsHealth: PatternFsrsHealth
  readonly topPatternTags: readonly string[]
  readonly sampleProblems: readonly RoadmapSampleProblem[]
}

export interface PatternRoadmapEdge {
  readonly from: PatternNodeId
  readonly to: PatternNodeId
  readonly unlocked: boolean
}

export interface PatternRoadmapSummary {
  readonly totalNodes: number
  readonly unlockedNodes: number
  readonly masteredNodes: number
  readonly totalProblems: number
  readonly solvedProblems: number
  readonly overallMasteryPct: number
  readonly averageRetrievability: number | null
  readonly unlockThresholdPct: number
  readonly masteryThresholdPct: number
}

export interface PatternRoadmapData {
  readonly nodes: readonly PatternRoadmapNode[]
  readonly edges: readonly PatternRoadmapEdge[]
  readonly summary: PatternRoadmapSummary
}

export interface FlashDrillOption {
  readonly id: PatternNodeId
  readonly label: string
}

export interface FlashDrillCard {
  readonly problemId: string
  readonly title: string
  readonly difficulty: string
  readonly description: string
  readonly constraints: readonly string[]
  readonly companies: readonly string[]
  readonly correctPatternId: PatternNodeId
  readonly correctPatternLabel: string
  readonly correctDataStructure: string
  readonly patternOptions: readonly FlashDrillOption[]
  readonly dataStructureOptions: readonly string[]
  readonly explanation: string
  readonly steps: readonly string[]
  readonly patternTag: string
  readonly optimalTimeComplexity?: string
  readonly optimalSpaceComplexity?: string
}

export interface FlashDrillDeckResponse {
  readonly cards: readonly FlashDrillCard[]
  readonly totalAvailable: number
  readonly patternId: PatternNodeId | null
  readonly timerSeconds: number
}

export interface PatternRecognitionRecord {
  readonly attempts: number
  readonly patternCorrect: number
  readonly dsCorrect: number
  readonly fullCorrect: number
}

export interface FlashDrillStats {
  readonly totalAttempts: number
  readonly patternCorrect: number
  readonly dsCorrect: number
  readonly fullCorrect: number
  readonly totalElapsedSeconds: number
  readonly currentStreak: number
  readonly bestStreak: number
  readonly byPattern: Readonly<Record<string, PatternRecognitionRecord>>
}
