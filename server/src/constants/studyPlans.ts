export const STUDY_PLANS = [
  {
    id: 'javascript-foundations',
    title: 'JavaScript Foundations',
    description: 'Build fluency with loops, collection methods, and functions.',
    stages: [
      {
        id: 'loops',
        title: 'Loop fundamentals',
        description: 'Practice keeping a running result as you iterate.',
        problemIds: ['basic-loops-1', 'basic-loops-2', 'array-building-1'],
      },
      {
        id: 'array-methods',
        title: 'Array transformations',
        description: 'Transform, filter, and summarize arrays with built-in methods.',
        problemIds: ['array-methods-map-transform', 'array-methods-filter-active-users', 'array-methods-reduce-sum-basic'],
      },
      {
        id: 'keyed-collections',
        title: 'Objects, Maps, and Sets',
        description: 'Count values, test membership, and track frequencies.',
        problemIds: ['object-loops-6', 'maps-and-sets-1', 'maps-and-sets-3'],
      },
      {
        id: 'functions',
        title: 'Closures and callbacks',
        description: 'Keep state in a closure, pass functions as arguments, then implement map.',
        problemIds: ['fn-1', 'fn-3', 'js-p1-map'],
      },
    ],
  },
  {
    id: 'interview-patterns',
    title: 'Interview Patterns',
    description: 'Practice common strategies for array and string interview problems.',
    stages: [
      {
        id: 'hashing',
        title: 'Hashing and frequency counts',
        description: 'Use fast lookups to detect duplicates, complements, and matching counts.',
        problemIds: ['contains-duplicate', 'valid-anagram', 'two-sum'],
      },
      {
        id: 'two-pointers',
        title: 'Two pointers',
        description: 'Control traversal with two indices and use sorted input to narrow the search.',
        problemIds: ['two-pointer-7', 'two-pointer-1', 'two-pointer-sort-colors'],
      },
      {
        id: 'sliding-window',
        title: 'Sliding window',
        description: 'Maintain a running result over fixed and variable ranges.',
        problemIds: ['sliding-window-1', 'sliding-window-4', 'sliding-window-longest-k-distinct'],
      },
      {
        id: 'prefix-sums',
        title: 'Prefix sums',
        description: 'Answer range queries with cumulative sums, then combine them with frequency counts.',
        problemIds: ['prefix-suffix-1', 'prefix-suffix-5', 'prefix-suffix-4'],
      },
    ],
  },
] as const
