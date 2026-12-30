import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  PATTERN_ROADMAP_NODES,
  UNLOCK_THRESHOLD_PCT,
  MASTERY_THRESHOLD_PCT,
  classifyProblemToPatternNode,
  buildPatternRoadmap,
  buildFlashDrillDeck,
  type PatternNodeId,
  type RoadmapProblemInput,
  type RoadmapProgressInput,
} from '../utils/patternRoadmap'

const NOW = new Date('2026-06-15T12:00:00.000Z')
const TODAY = '2026-06-15'

const daysAgoIso = (days: number): string =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString()

const SAMPLE_PROBLEMS: readonly RoadmapProblemInput[] = [
  {
    id: 'two-sum',
    title: 'Two Sum',
    category: 'arrays',
    difficulty: 'Easy',
    patternTag: 'Hash Map',
    description: 'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
    patternExplanation: 'Store seen numbers in a Hash Map so each complement lookup takes O(1) time.',
    optimalTimeComplexity: 'O(n)',
    optimalSpaceComplexity: 'O(n)',
    tests: [{ input: [[2, 7, 11, 15], 9], expected: [0, 1] }],
  },
  {
    id: 'contains-duplicate',
    title: 'Contains Duplicate',
    category: 'arrays',
    difficulty: 'Easy',
    patternTag: 'Hash Set',
    description: 'Given an integer array nums, return true if any value appears at least twice in the array.',
    patternExplanation: 'Track seen elements in a Set to detect duplicates in a single O(n) pass.',
  },
  {
    id: 'two-pointer-1',
    title: 'Two Sum (Sorted)',
    category: 'two-pointer',
    difficulty: 'Easy',
    patternTag: 'Two Pointer (Converging)',
    description: 'Given a sorted array of numbers and a target, return indices of the two numbers summing to target.',
    patternExplanation: 'Move left and right pointers inward based on whether the sum is too small or too large.',
  },
  {
    id: 'sliding-window-1',
    title: 'Max Sum Subarray of Size K',
    category: 'sliding-window',
    difficulty: 'Easy',
    patternTag: 'Fixed Sliding Window',
    description: 'Given an array of numbers and an integer k, return the maximum sum of any contiguous subarray of length k.',
    patternExplanation: 'Reuse the previous window sum by adding the incoming element and subtracting the outgoing one.',
  },
  {
    id: 'valid-parentheses',
    title: 'Valid Parentheses',
    category: 'strings',
    difficulty: 'Easy',
    patternTag: 'Stack',
    description: 'Given a string s containing brackets, determine if the input string is valid with matching pairs.',
    patternExplanation: 'Push opening brackets onto a stack and verify each closing bracket matches the top of the stack.',
  },
  {
    id: 'search-in-rotated-sorted-array',
    title: 'Search in Rotated Sorted Array',
    category: 'arrays',
    difficulty: 'Medium',
    patternTag: 'Binary Search',
    description: 'Given a rotated sorted array of distinct integers and a target, return its index in O(log n) time.',
    patternExplanation: 'At every midpoint, at least one half is strictly sorted; discard the half that cannot contain target.',
    optimalTimeComplexity: 'O(log n)',
  },
  {
    id: 'reverse-linked-list',
    title: 'Reverse Linked List',
    category: 'linked-lists',
    difficulty: 'Easy',
    patternTag: 'Linked List Reversal',
    description: 'Given the head of a singly linked list, reverse the list in-place and return the new head.',
    patternExplanation: 'Track prev, curr, and next pointers to reverse each node link in a single pass.',
  },
  {
    id: 'invert-binary-tree',
    title: 'Invert Binary Tree',
    category: 'trees',
    difficulty: 'Easy',
    patternTag: 'DFS / Recursion',
    description: 'Given the root of a binary tree, invert the tree by swapping left and right subtrees and return its root.',
    patternExplanation: 'Recursively swap left and right children at every node using DFS.',
  },
  {
    id: 'number-of-islands',
    title: 'Number of Islands',
    category: 'graphs',
    difficulty: 'Medium',
    patternTag: 'Graph BFS/DFS',
    description: 'Given an m x n 2D binary grid representing land and water, return the number of islands.',
    patternExplanation: 'Traverse each unvisited land cell with BFS/DFS and mark the entire connected component visited.',
  },
  {
    id: 'kth-largest',
    title: 'Kth Largest Element',
    category: 'heaps',
    difficulty: 'Medium',
    patternTag: 'Min Heap',
    description: 'Given an integer array nums and an integer k, return the kth largest element in the array.',
    patternExplanation: 'Maintain a min-heap of size k so the root always holds the kth largest element.',
  },
  {
    id: 'climbing-stairs',
    title: 'Climbing Stairs',
    category: 'dp',
    difficulty: 'Easy',
    patternTag: 'Dynamic Programming',
    description: 'You are climbing a staircase of n steps. Each time you can climb 1 or 2 steps. Count distinct ways to reach the top.',
    patternExplanation: 'Ways to reach step i equals ways(i-1) + ways(i-2), solvable in O(n) with rolling DP state.',
  },
]

describe('Pattern Roadmap DAG & 60-Second Flash Drill Engine', () => {
  test('DAG definition is strictly acyclic and matches the FAANG progression chain', () => {
    const byId = new Map(PATTERN_ROADMAP_NODES.map((n) => [n.id, n]))
    assert.strictEqual(PATTERN_ROADMAP_NODES.length, 10)

    // Verify all prerequisites exist and point strictly to lower tiers (guarantees DAG / no cycles)
    for (const node of PATTERN_ROADMAP_NODES) {
      for (const prereqId of node.prerequisites) {
        const prereq = byId.get(prereqId)
        assert.ok(prereq, `Missing prerequisite ${prereqId} for ${node.id}`)
        assert.ok(prereq.tier < node.tier, `${prereqId} must be in a lower tier than ${node.id}`)
      }
    }

    assert.deepStrictEqual(byId.get('arrays-hashing')?.prerequisites, [])
    assert.deepStrictEqual(byId.get('two-pointers')?.prerequisites, ['arrays-hashing'])
    assert.deepStrictEqual(byId.get('sliding-window')?.prerequisites, ['arrays-hashing'])
    assert.deepStrictEqual(byId.get('stack')?.prerequisites, ['arrays-hashing'])
    assert.deepStrictEqual(byId.get('binary-search')?.prerequisites, ['two-pointers'])
    assert.deepStrictEqual(byId.get('linked-lists')?.prerequisites, ['two-pointers'])
    assert.deepStrictEqual(byId.get('trees')?.prerequisites, ['binary-search', 'linked-lists'])
    assert.deepStrictEqual(byId.get('graphs')?.prerequisites, ['trees'])
    assert.deepStrictEqual(byId.get('heaps')?.prerequisites, ['trees'])
    assert.deepStrictEqual(byId.get('dp')?.prerequisites, ['graphs', 'heaps'])
  })

  test('classifyProblemToPatternNode maps specific signatures before generic categories', () => {
    const expected: Record<string, PatternNodeId> = {
      'two-sum': 'arrays-hashing',
      'two-pointer-1': 'two-pointers',
      'sliding-window-1': 'sliding-window',
      'valid-parentheses': 'stack',
      'search-in-rotated-sorted-array': 'binary-search',
      'reverse-linked-list': 'linked-lists',
      'invert-binary-tree': 'trees',
      'number-of-islands': 'graphs',
      'kth-largest': 'heaps',
      'climbing-stairs': 'dp',
    }

    for (const p of SAMPLE_PROBLEMS) {
      if (expected[p.id]) {
        assert.strictEqual(classifyProblemToPatternNode(p), expected[p.id], `Misclassified ${p.id}`)
      }
    }
  })

  test('buildPatternRoadmap computes mastery %, unlock progression, and FSRS memory health', () => {
    // 1. Fresh user: only Arrays & Hashing is unlocked
    const emptyRoadmap = buildPatternRoadmap(SAMPLE_PROBLEMS, [], [], NOW, TODAY)
    const emptyById = new Map(emptyRoadmap.nodes.map((n) => [n.id, n]))
    assert.strictEqual(emptyById.get('arrays-hashing')?.unlockState, 'unlocked')
    assert.strictEqual(emptyById.get('two-pointers')?.unlockState, 'locked')
    assert.strictEqual(emptyById.get('dp')?.unlockState, 'locked')
    assert.strictEqual(emptyRoadmap.summary.unlockedNodes, 1)
    assert.strictEqual(emptyRoadmap.summary.averageRetrievability, null)

    // 2. Solve both Arrays & Hashing problems (100% -> mastered) and Two Pointers (100% -> mastered)
    const progress: RoadmapProgressInput[] = [
      { problemId: 'two-sum', solvedAt: daysAgoIso(0.1), reviewInterval: 4, attempts: 1 },
      { problemId: 'contains-duplicate', solvedAt: daysAgoIso(0.1), reviewInterval: 4, attempts: 1 },
      { problemId: 'two-pointer-1', solvedAt: daysAgoIso(40), reviewInterval: 1, attempts: 3 }, // old -> critical FSRS!
    ]

    const roadmap = buildPatternRoadmap(SAMPLE_PROBLEMS, progress, [], NOW, TODAY)
    const byId = new Map(roadmap.nodes.map((n) => [n.id, n]))

    const arraysNode = byId.get('arrays-hashing')!
    assert.strictEqual(arraysNode.masteryPct, 100)
    assert.strictEqual(arraysNode.unlockState, 'mastered')
    assert.strictEqual(arraysNode.fsrsHealth.status, 'healthy')
    assert.ok((arraysNode.fsrsHealth.averageRetrievability ?? 0) >= 90)

    // Children of arrays-hashing unlock because arrays-hashing >= UNLOCK_THRESHOLD_PCT
    assert.ok(arraysNode.masteryPct >= UNLOCK_THRESHOLD_PCT)
    assert.ok(arraysNode.masteryPct >= MASTERY_THRESHOLD_PCT)
    assert.strictEqual(byId.get('sliding-window')?.unlockState, 'unlocked')
    assert.strictEqual(byId.get('stack')?.unlockState, 'unlocked')

    // Two Pointers is mastered (1/1) AND its FSRS health is critical (40 days ago)
    const tpNode = byId.get('two-pointers')!
    assert.strictEqual(tpNode.masteryPct, 100)
    assert.strictEqual(tpNode.unlockState, 'mastered')
    assert.strictEqual(tpNode.fsrsHealth.status, 'critical')
    assert.strictEqual(tpNode.fsrsHealth.dueForReviewCount, 1)

    // Binary Search & Linked Lists unlock because Two Pointers >= 25%
    assert.strictEqual(byId.get('binary-search')?.unlockState, 'unlocked')
    assert.strictEqual(byId.get('linked-lists')?.unlockState, 'unlocked')

    // Trees stays locked because neither Binary Search nor Linked Lists is >= 25%
    const treesNode = byId.get('trees')!
    assert.strictEqual(treesNode.unlockState, 'locked')
    assert.strictEqual(treesNode.missingPrerequisites.length, 2)
  })

  test('buildFlashDrillDeck generates 4 unique pattern & data structure options including the right answer', () => {
    const deck = buildFlashDrillDeck(SAMPLE_PROBLEMS, { count: 6, seed: 42 })
    assert.strictEqual(deck.length, 6)

    for (const card of deck) {
      assert.strictEqual(card.patternOptions.length, 4)
      assert.strictEqual(card.dataStructureOptions.length, 4)

      const patternIds = new Set(card.patternOptions.map((o) => o.id))
      assert.strictEqual(patternIds.size, 4, 'Pattern options must be unique')
      assert.ok(patternIds.has(card.correctPatternId), 'Pattern options must include correct pattern')

      const dsSet = new Set(card.dataStructureOptions)
      assert.strictEqual(dsSet.size, 4, 'Data structure options must be unique')
      assert.ok(dsSet.has(card.correctDataStructure), 'Data structure options must include correct DS')

      assert.ok(card.description.length > 0)
      assert.ok(card.explanation.length > 0)
      assert.ok(card.constraints.length > 0)
    }

    // Pattern-filtered deck
    const dpDeck = buildFlashDrillDeck(SAMPLE_PROBLEMS, { count: 5, patternId: 'dp', seed: 7 })
    assert.strictEqual(dpDeck.length, 1)
    assert.strictEqual(dpDeck[0]!.correctPatternId, 'dp')
  })
})
