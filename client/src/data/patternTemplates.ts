export interface PatternTemplate {
  readonly id: 'sliding-window' | 'two-pointers' | 'binary-search' | 'bfs-dfs' | 'monotonic-stack'
  readonly name: string
  readonly subtitle: string
  readonly timeComplexity: string
  readonly spaceComplexity: string
  readonly whenToUse: readonly string[]
  readonly keyInvariant: string
  readonly code: string
  readonly matchKeywords: readonly string[]
}

export const PATTERN_TEMPLATES: readonly PatternTemplate[] = [
  {
    id: 'sliding-window',
    name: 'Sliding Window',
    subtitle: 'Variable & Fixed Contiguous Subarray / Substring Window',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(k)',
    whenToUse: [
      'Contiguous subarray or substring optimization (longest, shortest, max/min sum, count).',
      'Window validity can be maintained incrementally as right expands and left contracts.',
    ],
    keyInvariant:
      'Both left and right move monotonically forward; each element enters and leaves the window at most once.',
    matchKeywords: ['sliding window', 'window', 'subarray', 'substring'],
    code: `function slidingWindowTemplate(arr, constraint) {
  let left = 0;
  let best = 0;
  const freq = new Map(); // or running sum / zero count

  for (let right = 0; right < arr.length; right++) {
    // 1. Expand: include arr[right] into window state
    const incoming = arr[right];
    freq.set(incoming, (freq.get(incoming) || 0) + 1);

    // 2. Contract: shrink while window violates constraint
    while (/* window is invalid */ freq.size > constraint) {
      const outgoing = arr[left];
      freq.set(outgoing, freq.get(outgoing) - 1);
      if (freq.get(outgoing) === 0) freq.delete(outgoing);
      left++;
    }

    // 3. Record answer for valid window [left, right]
    best = Math.max(best, right - left + 1);
  }

  return best;
}`,
  },
  {
    id: 'two-pointers',
    name: 'Two Pointers',
    subtitle: 'Converging Ends & Slow/Fast In-Place Traversal',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    whenToUse: [
      'Sorted arrays or strings searching for pairs/triplets matching a target sum.',
      'In-place partitioning, deduplication, palindrome checks, or inward greedy squeeze.',
    ],
    keyInvariant:
      'Each pointer step permanently eliminates a suboptimal region without revisiting discarded indices.',
    matchKeywords: ['two pointer', 'two-pointer', 'three pointer', 'inward', 'converging', 'slow-fast', 'dutch national'],
    code: `function twoPointersTemplate(nums, target) {
  let left = 0;
  let right = nums.length - 1;

  while (left < right) {
    const current = nums[left] + nums[right];

    if (current === target) {
      return [left, right];
    }
    if (current < target) {
      left++;  // need a larger value
    } else {
      right--; // need a smaller value
    }
  }

  return [];
}`,
  },
  {
    id: 'binary-search',
    name: 'Binary Search',
    subtitle: 'Monotonic Predicate & Boundary Search',
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
    whenToUse: [
      'Sorted array lookup, rotated sorted arrays, or first/last occurrence boundaries.',
      'Search on answer space where feasibility(x) flips monotonically from false to true.',
    ],
    keyInvariant:
      'The target (or first feasible boundary) always remains inside [lo, hi]; midpoint halves the search space each iteration.',
    matchKeywords: ['binary search', 'rotated', 'staircase', 'sorted matrix', 'search'],
    code: `// Lower-bound template: first index where predicate(mid) is true
function binarySearchBoundary(nums, target) {
  let lo = 0;
  let hi = nums.length; // half-open [lo, hi)

  while (lo < hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (nums[mid] >= target) {
      hi = mid;     // mid could be the answer; keep it in [lo, hi)
    } else {
      lo = mid + 1; // mid is strictly too small; discard [lo..mid]
    }
  }

  return lo;
}`,
  },
  {
    id: 'bfs-dfs',
    name: 'BFS / DFS',
    subtitle: 'Shortest-Path Level BFS & Recursive Graph/Tree DFS',
    timeComplexity: 'O(V + E)',
    spaceComplexity: 'O(V)',
    whenToUse: [
      'BFS: unweighted shortest path, multi-source spread (grid/graph), level-order tree traversal.',
      'DFS: connected components, cycle detection, tree post-order aggregation, backtracking.',
    ],
    keyInvariant:
      'Mark nodes visited upon enqueue/entry so every vertex and edge is processed at most once.',
    matchKeywords: ['bfs', 'dfs', 'flood fill', 'graph', 'tree', 'level-order', 'backtracking', 'recursion', 'union find'],
    code: `// Level-Order BFS (unweighted shortest path)
function bfsTemplate(graph, start, target) {
  const queue = [start];
  const visited = new Set([start]);
  let steps = 0;
  let head = 0;

  while (head < queue.length) {
    const levelSize = queue.length - head;
    for (let i = 0; i < levelSize; i++) {
      const node = queue[head++];
      if (node === target) return steps;

      for (const next of graph.get(node) || []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    steps++;
  }
  return -1;
}

// Recursive DFS (traversal / connected components)
function dfsTemplate(graph, node, visited = new Set()) {
  if (visited.has(node)) return;
  visited.add(node);
  for (const next of graph.get(node) || []) {
    dfsTemplate(graph, next, visited);
  }
}`,
  },
  {
    id: 'monotonic-stack',
    name: 'Monotonic Stack',
    subtitle: 'Next Greater / Smaller Element & Histogram Span',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    whenToUse: [
      'Next greater/smaller element to the left or right in linear time.',
      'Stock span, daily temperatures, largest rectangle in histogram, trapping rain water.',
    ],
    keyInvariant:
      'Stack stays strictly monotonic (increasing or decreasing); every index is pushed once and popped at most once.',
    matchKeywords: ['monotonic', 'stack', 'next greater', 'histogram', 'span'],
    code: `function nextGreaterElementTemplate(nums) {
  const res = new Array(nums.length).fill(-1);
  const stack = []; // stores indices with strictly decreasing values

  for (let i = 0; i < nums.length; i++) {
    while (stack.length > 0 && nums[stack[stack.length - 1]] < nums[i]) {
      const prevIdx = stack.pop();
      res[prevIdx] = nums[i];
    }
    stack.push(i);
  }

  return res;
}`,
  },
]

export const matchPatternTemplate = (tag: string): PatternTemplate | null => {
  const normalized = tag.trim().toLowerCase()
  if (!normalized) return null

  for (const template of PATTERN_TEMPLATES) {
    if (template.matchKeywords.some((kw) => normalized.includes(kw))) {
      return template
    }
  }
  return null
}
