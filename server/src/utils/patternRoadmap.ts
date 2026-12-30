import { practiceDate } from './daily'
import {
  evaluateRetentionCandidate,
  summarizeMemoryHealth,
  type MemoryHealthSummary,
  type MemoryState,
  type RetentionCandidateInput,
  type SolvedTelemetrySignal,
} from './retention'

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

export const UNLOCK_THRESHOLD_PCT = 25
export const MASTERY_THRESHOLD_PCT = 80

export interface PatternNodeDefinition {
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
}

export const PATTERN_ROADMAP_NODES: readonly PatternNodeDefinition[] = [
  {
    id: 'arrays-hashing',
    title: 'Arrays & Hashing',
    shortTitle: 'Arrays & Hashing',
    tier: 0,
    column: 1,
    prerequisites: [],
    description: 'O(1) lookups, frequency maps, prefix sums, and in-place array transforms.',
    dataStructure: 'Hash Map / Hash Set',
    signals: ['Find duplicates or pairs', 'Frequency counting', 'Subarray sum / prefix totals'],
    accentColor: '#4f8dff',
  },
  {
    id: 'two-pointers',
    title: 'Two Pointers',
    shortTitle: 'Two Pointers',
    tier: 1,
    column: 0,
    prerequisites: ['arrays-hashing'],
    description: 'Converging or fast/slow indices to shrink O(n²) pair scans to O(n).',
    dataStructure: 'Two Indices / Sorted Array',
    signals: ['Sorted array pair/triplet sum', 'Palindrome or reversal', 'In-place partitioning'],
    accentColor: '#ec4899',
  },
  {
    id: 'sliding-window',
    title: 'Sliding Window',
    shortTitle: 'Sliding Window',
    tier: 1,
    column: 1,
    prerequisites: ['arrays-hashing'],
    description: 'Maintain a dynamic or fixed contiguous range while expanding and shrinking.',
    dataStructure: 'Window Pointers + Frequency Map',
    signals: ['Longest/shortest contiguous subarray', 'At most K distinct', 'Fixed window size K'],
    accentColor: '#14b8a6',
  },
  {
    id: 'stack',
    title: 'Stack & Monotonic Stack',
    shortTitle: 'Stack',
    tier: 1,
    column: 2,
    prerequisites: ['arrays-hashing'],
    description: 'LIFO matching, expression parsing, and next-greater/smaller monotonic spans.',
    dataStructure: 'Stack / Monotonic Stack',
    signals: ['Nested brackets / expressions', 'Next greater or warmer element', 'Undo / LIFO history'],
    accentColor: '#f59e0b',
  },
  {
    id: 'binary-search',
    title: 'Binary Search',
    shortTitle: 'Binary Search',
    tier: 2,
    column: 0,
    prerequisites: ['two-pointers'],
    description: 'Halve a sorted array or monotonic answer space in O(log n) time.',
    dataStructure: 'Sorted Array / Search Space',
    signals: ['O(log n) required', 'Rotated or sorted array/matrix', 'Minimize max / maximize min'],
    accentColor: '#6366f1',
  },
  {
    id: 'linked-lists',
    title: 'Linked Lists',
    shortTitle: 'Linked Lists',
    tier: 2,
    column: 2,
    prerequisites: ['two-pointers'],
    description: 'Pointer rewiring, dummy heads, reversal, and Floyd fast/slow cycle detection.',
    dataStructure: 'Singly / Doubly Linked List',
    signals: ['In-place node pointer reversal', 'Cycle detection or midpoint', 'Merge sorted lists'],
    accentColor: '#8b5cf6',
  },
  {
    id: 'trees',
    title: 'Trees & BST',
    shortTitle: 'Trees',
    tier: 3,
    column: 1,
    prerequisites: ['binary-search', 'linked-lists'],
    description: 'Recursive DFS, iterative level-order BFS, and Binary Search Tree invariants.',
    dataStructure: 'Binary Tree / BST',
    signals: ['Hierarchical parent-child nodes', 'Root-to-leaf paths or depth', 'Ordered BST validation'],
    accentColor: '#2dd4a0',
  },
  {
    id: 'graphs',
    title: 'Graphs & Grids',
    shortTitle: 'Graphs',
    tier: 4,
    column: 0,
    prerequisites: ['trees'],
    description: 'BFS shortest paths, DFS connected components, topological sort, and 2D grids.',
    dataStructure: 'Adjacency List + Visited Set / Queue',
    signals: ['2D grid islands / flood fill', 'Shortest path in unweighted graph', 'Dependencies / cycles'],
    accentColor: '#fb923c',
  },
  {
    id: 'heaps',
    title: 'Heaps & Intervals',
    shortTitle: 'Heaps',
    tier: 4,
    column: 2,
    prerequisites: ['trees'],
    description: 'Priority queues for top-K streams, scheduling, and sorted interval merging.',
    dataStructure: 'Min-Heap / Max-Heap',
    signals: ['Top K / Kth largest element', 'Merge or schedule intervals', 'Streaming median / min'],
    accentColor: '#a855f7',
  },
  {
    id: 'dp',
    title: 'Dynamic Programming',
    shortTitle: 'Dynamic Programming',
    tier: 5,
    column: 1,
    prerequisites: ['graphs', 'heaps'],
    description: 'Overlapping subproblems, state transitions, memoization, and bottom-up tables.',
    dataStructure: '1D / 2D DP Table / Memo Map',
    signals: ['Count total ways / min cost', 'Optimal substructure choices', 'Knapsack / subsequence'],
    accentColor: '#fb5f78',
  },
] as const

export interface RoadmapProblemInput {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly difficulty: string
  readonly patternTag?: string
  readonly patternExplanation?: string
  readonly description?: string
  readonly whatShouldHappen?: readonly string[]
  readonly companies?: readonly string[]
  readonly estimatedMinutes?: number
  readonly optimalTimeComplexity?: string
  readonly optimalSpaceComplexity?: string
  readonly tests?: ReadonlyArray<{ readonly input?: unknown; readonly expected?: unknown; readonly hidden?: boolean }>
}

export interface RoadmapProgressInput {
  readonly problemId: string
  readonly solvedAt?: string
  readonly attempts?: number
  readonly reviewInterval?: number
  readonly lastReviewedAt?: string
  readonly lastRecalledAt?: string
  readonly nextReviewDue?: string
  readonly recallCount?: number
  readonly recallSkipped?: number
  readonly executionTimeMs?: number
}

export interface RoadmapTelemetryInput extends SolvedTelemetrySignal {
  readonly problemId: string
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

export interface RoadmapMissingPrerequisite {
  readonly id: PatternNodeId
  readonly title: string
  readonly masteryPct: number
  readonly neededPct: number
}

export interface PatternFsrsHealth {
  readonly averageRetrievability: number | null
  readonly dueForReviewCount: number
  readonly status: PatternHealthStatus
  readonly breakdown: MemoryHealthSummary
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

export interface PatternRoadmapResponse {
  readonly nodes: readonly PatternRoadmapNode[]
  readonly edges: readonly PatternRoadmapEdge[]
  readonly summary: {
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

const ARRAYS_HASHING_CATEGORIES = new Set([
  'arrays',
  'maps-and-sets',
  'prefix-suffix',
  'object-loops',
  'array-methods',
  'array-building',
  'strings',
])

/**
 * Classifies a coding problem into one of the 10 canonical DAG pattern nodes.
 * Specific algorithmic signatures (Binary Search, Stack, DP, Heaps, Trees, Graphs, etc.)
 * are checked before broader container categories like Arrays & Hashing.
 */
export const classifyProblemToPatternNode = (
  problem: Pick<RoadmapProblemInput, 'id' | 'title' | 'category' | 'patternTag' | 'patternExplanation'>,
): PatternNodeId | null => {
  const cat = (problem.category ?? '').toLowerCase()
  const tag = (problem.patternTag ?? '').toLowerCase()
  const title = (problem.title ?? '').toLowerCase()
  const id = (problem.id ?? '').toLowerCase()
  const combined = `${tag} ${title} ${id}`

  // 1. Dynamic Programming
  if (cat === 'dp' || tag.includes('dynamic programming') || tag.includes('memoization') || tag.includes('tabulation') || tag.includes('knapsack')) {
    return 'dp'
  }

  // 2. Binary Search (often stored under arrays/matrix)
  if (
    tag.includes('binary search') ||
    id.includes('binary-search') ||
    id.includes('rotated-sorted') ||
    id.includes('search-a-2d-matrix') ||
    id.includes('search-2d-sorted')
  ) {
    return 'binary-search'
  }

  // 3. Stack & Monotonic Stack
  if (
    tag.includes('stack') ||
    tag.includes('lifo') ||
    tag.includes('monotonic') ||
    title.includes('parentheses') ||
    title.includes('reverse polish') ||
    id.includes('evaluate-rpn')
  ) {
    return 'stack'
  }

  // 4. Linked Lists
  if (cat === 'linked-lists' || tag.includes('linked list')) {
    return 'linked-lists'
  }

  // 5. Trees & BST
  if (cat === 'trees' || tag.includes('bst') || tag.includes('binary tree') || tag.includes('trie')) {
    return 'trees'
  }

  // 6. Graphs & 2D Grids
  if (
    cat === 'graphs' ||
    cat === 'matrix' ||
    tag.includes('graph') ||
    tag.includes('topological') ||
    tag.includes('union find') ||
    tag.includes('bipartite') ||
    tag.includes('flood fill') ||
    combined.includes('shortest-path') ||
    combined.includes('word-ladder')
  ) {
    return 'graphs'
  }

  // 7. Heaps & Intervals
  if (
    cat === 'heaps' ||
    cat === 'intervals' ||
    tag.includes('heap') ||
    tag.includes('priority queue') ||
    tag.includes('interval')
  ) {
    return 'heaps'
  }

  // 8. Sliding Window
  if (cat === 'sliding-window' || tag.includes('sliding window')) {
    return 'sliding-window'
  }

  // 9. Two Pointers
  if (cat === 'two-pointer' || tag.includes('two pointer')) {
    return 'two-pointers'
  }

  // 10. Arrays & Hashing (foundational bucket)
  if (
    ARRAYS_HASHING_CATEGORIES.has(cat) ||
    tag.includes('hash') ||
    tag.includes('frequency') ||
    tag.includes('prefix') ||
    tag.includes('set')
  ) {
    return 'arrays-hashing'
  }

  return null
}

const classifyHealthStatus = (
  solvedCount: number,
  averageRetrievability: number | null,
  breakdown: MemoryHealthSummary,
): PatternHealthStatus => {
  if (solvedCount === 0 || averageRetrievability === null) return 'unstarted'
  if (breakdown.critical > 0 || averageRetrievability < 60) return 'critical'
  if (breakdown.optimalWindow > 0 || averageRetrievability < 85) return 'needs-review'
  return 'healthy'
}

export const buildPatternRoadmap = (
  problems: readonly RoadmapProblemInput[],
  progressList: readonly RoadmapProgressInput[],
  telemetryRows: readonly RoadmapTelemetryInput[],
  now: Date = new Date(),
  today: string = practiceDate(now),
): PatternRoadmapResponse => {
  const progressMap = new Map<string, RoadmapProgressInput>()
  for (const p of progressList) {
    if (p.solvedAt) progressMap.set(p.problemId, p)
  }

  const telemetryMap = new Map<string, RoadmapTelemetryInput>()
  for (const t of telemetryRows) {
    telemetryMap.set(t.problemId, t)
  }

  const bucketMap = new Map<PatternNodeId, RoadmapProblemInput[]>()
  for (const def of PATTERN_ROADMAP_NODES) {
    bucketMap.set(def.id, [])
  }

  for (const problem of problems) {
    const nodeId = classifyProblemToPatternNode(problem)
    if (nodeId) {
      bucketMap.get(nodeId)!.push(problem)
    }
  }

  // First pass: compute mastery and FSRS health for every node
  const prelimById = new Map<
    PatternNodeId,
    {
      def: PatternNodeDefinition
      totalProblems: number
      solvedProblems: number
      masteryPct: number
      fsrsHealth: PatternFsrsHealth
      topPatternTags: string[]
      sampleProblems: RoadmapSampleProblem[]
    }
  >()

  const allEvaluatedItems: ReturnType<typeof evaluateRetentionCandidate>[] = []

  for (const def of PATTERN_ROADMAP_NODES) {
    const bucket = bucketMap.get(def.id) ?? []
    const tagCounts = new Map<string, number>()
    const evaluatedInNode: ReturnType<typeof evaluateRetentionCandidate>[] = []
    const evaluatedByProblemId = new Map<string, ReturnType<typeof evaluateRetentionCandidate>>()

    for (const problem of bucket) {
      if (problem.patternTag) {
        tagCounts.set(problem.patternTag, (tagCounts.get(problem.patternTag) ?? 0) + 1)
      }

      const progress = progressMap.get(problem.id)
      if (progress?.solvedAt) {
        const telemetry = telemetryMap.get(problem.id)
        const candidate: RetentionCandidateInput = {
          id: problem.id,
          title: problem.title,
          category: problem.category,
          difficulty: problem.difficulty,
          patternTag: problem.patternTag,
          type: 'coding',
          estimatedMinutes: problem.estimatedMinutes ?? 15,
          solvedAt: progress.solvedAt,
          lastReviewedAt: progress.lastReviewedAt,
          lastRecalledAt: progress.lastRecalledAt,
          nextReviewDue: progress.nextReviewDue,
          reviewInterval: progress.reviewInterval,
          attempts: progress.attempts,
          recallCount: progress.recallCount,
          recallSkipped: progress.recallSkipped,
          executionTimeMs: progress.executionTimeMs,
          telemetry,
        }
        const evaluated = evaluateRetentionCandidate(candidate, now, today)
        evaluatedInNode.push(evaluated)
        evaluatedByProblemId.set(problem.id, evaluated)
        allEvaluatedItems.push(evaluated)
      }
    }

    const totalProblems = bucket.length
    const solvedProblems = evaluatedInNode.length
    const masteryPct = totalProblems > 0 ? Math.round((solvedProblems / totalProblems) * 100) : 0

    const { averageRetrievability: rawAvg, memoryHealth } = summarizeMemoryHealth(evaluatedInNode)
    const averageRetrievability = solvedProblems > 0 ? rawAvg : null
    const dueForReviewCount = memoryHealth.critical + memoryHealth.optimalWindow
    const status = classifyHealthStatus(solvedProblems, averageRetrievability, memoryHealth)

    const topPatternTags = [...tagCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([tag]) => tag)

    // Prioritize unsolved or review-due problems for the node's quick-action sample list
    const difficultyRank: Record<string, number> = { Beginner: 0, Easy: 1, Medium: 2, Hard: 3 }
    const sampleProblems: RoadmapSampleProblem[] = [...bucket]
      .sort((a, b) => {
        const aSolved = evaluatedByProblemId.has(a.id) ? 1 : 0
        const bSolved = evaluatedByProblemId.has(b.id) ? 1 : 0
        if (aSolved !== bSolved) return aSolved - bSolved
        const aDiff = difficultyRank[a.difficulty] ?? 2
        const bDiff = difficultyRank[b.difficulty] ?? 2
        if (aDiff !== bDiff) return aDiff - bDiff
        return a.title.localeCompare(b.title)
      })
      .slice(0, 6)
      .map((p) => {
        const evalItem = evaluatedByProblemId.get(p.id)
        return {
          id: p.id,
          title: p.title,
          difficulty: p.difficulty,
          patternTag: p.patternTag ?? def.title,
          solved: Boolean(evalItem),
          retrievability: evalItem ? evalItem.retrievability : null,
          memoryState: evalItem ? evalItem.memoryState : null,
        }
      })

    prelimById.set(def.id, {
      def,
      totalProblems,
      solvedProblems,
      masteryPct,
      fsrsHealth: {
        averageRetrievability,
        dueForReviewCount,
        status,
        breakdown: memoryHealth,
      },
      topPatternTags,
      sampleProblems,
    })
  }

  // Second pass: compute unlock state based on prerequisites
  const nodes: PatternRoadmapNode[] = []
  const nodeUnlockMap = new Map<PatternNodeId, UnlockState>()

  for (const def of PATTERN_ROADMAP_NODES) {
    const prelim = prelimById.get(def.id)!
    const missingPrerequisites: RoadmapMissingPrerequisite[] = []

    for (const prereqId of def.prerequisites) {
      const prereq = prelimById.get(prereqId)
      if (!prereq) continue
      const satisfied =
        prereq.totalProblems === 0 || prereq.masteryPct >= UNLOCK_THRESHOLD_PCT
      if (!satisfied) {
        missingPrerequisites.push({
          id: prereqId,
          title: prereq.def.title,
          masteryPct: prereq.masteryPct,
          neededPct: UNLOCK_THRESHOLD_PCT,
        })
      }
    }

    let unlockState: UnlockState
    if (missingPrerequisites.length > 0) {
      unlockState = 'locked'
    } else if (prelim.totalProblems > 0 && prelim.masteryPct >= MASTERY_THRESHOLD_PCT) {
      unlockState = 'mastered'
    } else {
      unlockState = 'unlocked'
    }

    nodeUnlockMap.set(def.id, unlockState)
    nodes.push({
      id: def.id,
      title: def.title,
      shortTitle: def.shortTitle,
      tier: def.tier,
      column: def.column,
      prerequisites: def.prerequisites,
      description: def.description,
      dataStructure: def.dataStructure,
      signals: def.signals,
      accentColor: def.accentColor,
      totalProblems: prelim.totalProblems,
      solvedProblems: prelim.solvedProblems,
      masteryPct: prelim.masteryPct,
      unlockState,
      missingPrerequisites,
      fsrsHealth: prelim.fsrsHealth,
      topPatternTags: prelim.topPatternTags,
      sampleProblems: prelim.sampleProblems,
    })
  }

  const edges: PatternRoadmapEdge[] = []
  for (const def of PATTERN_ROADMAP_NODES) {
    for (const prereqId of def.prerequisites) {
      const prereq = prelimById.get(prereqId)
      const edgeUnlocked = Boolean(
        prereq && (prereq.totalProblems === 0 || prereq.masteryPct >= UNLOCK_THRESHOLD_PCT),
      )
      edges.push({
        from: prereqId,
        to: def.id,
        unlocked: edgeUnlocked,
      })
    }
  }

  const totalProblems = nodes.reduce((sum, n) => sum + n.totalProblems, 0)
  const solvedProblems = nodes.reduce((sum, n) => sum + n.solvedProblems, 0)
  const unlockedNodes = nodes.filter((n) => n.unlockState !== 'locked').length
  const masteredNodes = nodes.filter((n) => n.unlockState === 'mastered').length
  const overallMasteryPct =
    totalProblems > 0 ? Math.round((solvedProblems / totalProblems) * 100) : 0
  const overallSummary = summarizeMemoryHealth(allEvaluatedItems)

  return {
    nodes,
    edges,
    summary: {
      totalNodes: nodes.length,
      unlockedNodes,
      masteredNodes,
      totalProblems,
      solvedProblems,
      overallMasteryPct,
      averageRetrievability:
        allEvaluatedItems.length > 0 ? overallSummary.averageRetrievability : null,
      unlockThresholdPct: UNLOCK_THRESHOLD_PCT,
      masteryThresholdPct: MASTERY_THRESHOLD_PCT,
    },
  }
}

const seededShuffle = <T,>(items: readonly T[], seed: number): T[] => {
  const arr = [...items]
  let s = (seed >>> 0) || 1
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    const j = s % (i + 1)
    ;[arr[i], arr[j]] = [arr[j]!, arr[i]!]
  }
  return arr
}

const formatCompactSample = (value: unknown): string => {
  try {
    const str = JSON.stringify(value)
    if (!str) return ''
    return str.length > 72 ? `${str.slice(0, 69)}...` : str
  } catch {
    return ''
  }
}

const buildNonSpoilerConstraints = (problem: RoadmapProblemInput): string[] => {
  const constraints: string[] = []

  if (problem.optimalTimeComplexity) {
    constraints.push(`Target Time Complexity: ${problem.optimalTimeComplexity}`)
  }
  if (problem.optimalSpaceComplexity) {
    constraints.push(`Target Space Complexity: ${problem.optimalSpaceComplexity}`)
  }

  const visibleTest = problem.tests?.find((t) => !t.hidden && t.input !== undefined)
  if (visibleTest) {
    const inp = formatCompactSample(visibleTest.input)
    const exp = formatCompactSample(visibleTest.expected)
    if (inp) constraints.push(`Example Input: ${inp}`)
    if (exp) constraints.push(`Expected Output: ${exp}`)
  }

  if (constraints.length === 0) {
    constraints.push('Optimize beyond brute force — identify the best algorithmic pattern & structure.')
  }

  return constraints.slice(0, 4)
}

export interface FlashDrillOptions {
  readonly count?: number
  readonly patternId?: PatternNodeId
  readonly seed?: number
}

export const buildFlashDrillDeck = (
  problems: readonly RoadmapProblemInput[],
  options: FlashDrillOptions = {},
): FlashDrillCard[] => {
  const count = Math.min(20, Math.max(1, options.count ?? 8))
  const seed = options.seed ?? Date.now()
  const nodeById = new Map(PATTERN_ROADMAP_NODES.map((n) => [n.id, n]))
  const allDataStructures = PATTERN_ROADMAP_NODES.map((n) => n.dataStructure)

  const eligible: Array<{ problem: RoadmapProblemInput; nodeId: PatternNodeId }> = []
  for (const problem of problems) {
    if (!problem.description || problem.description.trim().length < 24) continue
    const nodeId = classifyProblemToPatternNode(problem)
    if (!nodeId) continue
    if (options.patternId && nodeId !== options.patternId) continue
    eligible.push({ problem, nodeId })
  }

  if (eligible.length === 0) return []

  // Balance across patterns when no specific patternId is requested
  let selected: Array<{ problem: RoadmapProblemInput; nodeId: PatternNodeId }>
  if (options.patternId) {
    selected = seededShuffle(eligible, seed).slice(0, count)
  } else {
    const byNode = new Map<PatternNodeId, Array<{ problem: RoadmapProblemInput; nodeId: PatternNodeId }>>()
    for (const item of seededShuffle(eligible, seed)) {
      const list = byNode.get(item.nodeId) ?? []
      list.push(item)
      byNode.set(item.nodeId, list)
    }

    const nodeOrder = seededShuffle([...byNode.keys()], seed + 17)
    selected = []
    let round = 0
    while (selected.length < count) {
      let addedThisRound = false
      for (const nId of nodeOrder) {
        const list = byNode.get(nId)!
        if (round < list.length) {
          selected.push(list[round]!)
          addedThisRound = true
          if (selected.length >= count) break
        }
      }
      if (!addedThisRound) break
      round++
    }
  }

  return selected.map(({ problem, nodeId }, idx) => {
    const correctNode = nodeById.get(nodeId)!
    const cardSeed = seed + idx * 97 + 31

    const otherNodes = seededShuffle(
      PATTERN_ROADMAP_NODES.filter((n) => n.id !== nodeId),
      cardSeed,
    ).slice(0, 3)

    const patternOptions: FlashDrillOption[] = seededShuffle(
      [
        { id: correctNode.id, label: correctNode.title },
        ...otherNodes.map((n) => ({ id: n.id, label: n.title })),
      ],
      cardSeed + 7,
    )

    const distractorStructures = seededShuffle(
      allDataStructures.filter((ds) => ds !== correctNode.dataStructure),
      cardSeed + 13,
    ).slice(0, 3)

    const dataStructureOptions = seededShuffle(
      [correctNode.dataStructure, ...distractorStructures],
      cardSeed + 23,
    )

    const explanation =
      problem.patternExplanation?.trim() ||
      `${correctNode.title} (${correctNode.dataStructure}) fits best: ${correctNode.description}`

    return {
      problemId: problem.id,
      title: problem.title,
      difficulty: problem.difficulty,
      description: problem.description!.trim(),
      constraints: buildNonSpoilerConstraints(problem),
      companies: problem.companies ?? [],
      correctPatternId: correctNode.id,
      correctPatternLabel: correctNode.title,
      correctDataStructure: correctNode.dataStructure,
      patternOptions,
      dataStructureOptions,
      explanation,
      steps: problem.whatShouldHappen ?? [],
      patternTag: problem.patternTag ?? correctNode.title,
      ...(problem.optimalTimeComplexity ? { optimalTimeComplexity: problem.optimalTimeComplexity } : {}),
      ...(problem.optimalSpaceComplexity ? { optimalSpaceComplexity: problem.optimalSpaceComplexity } : {}),
    }
  })
}
