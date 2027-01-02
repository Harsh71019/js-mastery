export const COMPANY_RECENCY_VALUES = ['30d', '3m', '6m', '1y'] as const
export type CompanyRecency = (typeof COMPANY_RECENCY_VALUES)[number]

export type CompanyFrequency = 1 | 2 | 3 | 4 | 5

export interface CompanyStat {
  slug: string
  frequency: CompanyFrequency
  recency: CompanyRecency
}

export const RECENCY_RANK: Record<CompanyRecency, number> = {
  '30d': 1,
  '3m': 2,
  '6m': 3,
  '1y': 4,
}

/**
 * Cumulative recency windows (matching LeetCode-style filters):
 * - '30d' -> ['30d']
 * - '3m'  -> ['30d', '3m']
 * - '6m'  -> ['30d', '3m', '6m']
 * - '1y'  -> ['30d', '3m', '6m', '1y']
 */
export const RECENCY_WINDOW_BUCKETS: Record<CompanyRecency, readonly CompanyRecency[]> = {
  '30d': ['30d'],
  '3m': ['30d', '3m'],
  '6m': ['30d', '3m', '6m'],
  '1y': ['30d', '3m', '6m', '1y'],
}

export const isValidCompanyRecency = (value: unknown): value is CompanyRecency =>
  typeof value === 'string' && (COMPANY_RECENCY_VALUES as readonly string[]).includes(value)

export const isValidCompanyFrequency = (value: unknown): value is CompanyFrequency =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5

export const getAllowedRecencies = (recency?: string): readonly CompanyRecency[] | null => {
  if (!recency || recency === 'all') return null
  if (isValidCompanyRecency(recency)) return RECENCY_WINDOW_BUCKETS[recency]
  return null
}

export const getCompanyStatForSlug = (
  companyStats: readonly CompanyStat[] | undefined,
  slug: string,
): CompanyStat | undefined => companyStats?.find((stat) => stat.slug === slug)

export const compareCompanyProblemPriority = (
  a: { frequency: number; recency: CompanyRecency; title?: string },
  b: { frequency: number; recency: CompanyRecency; title?: string },
  mode: 'frequency' | 'recency' = 'frequency',
): number => {
  if (mode === 'recency') {
    const recencyDiff = RECENCY_RANK[a.recency] - RECENCY_RANK[b.recency]
    if (recencyDiff !== 0) return recencyDiff
    const freqDiff = b.frequency - a.frequency
    if (freqDiff !== 0) return freqDiff
  } else {
    const freqDiff = b.frequency - a.frequency
    if (freqDiff !== 0) return freqDiff
    const recencyDiff = RECENCY_RANK[a.recency] - RECENCY_RANK[b.recency]
    if (recencyDiff !== 0) return recencyDiff
  }
  return (a.title ?? '').localeCompare(b.title ?? '')
}

export interface CompanyPlaybookDefinition {
  readonly id: string
  readonly companySlug: string
  readonly title: string
  readonly subtitle: string
  readonly description: string
  readonly focusAreas: readonly string[]
  readonly targetCount: number
  readonly includeUi?: boolean
  readonly includeDebug?: boolean
}

export const COMPANY_PLAYBOOKS: readonly CompanyPlaybookDefinition[] = [
  {
    id: 'meta-top-high-frequency',
    companySlug: 'meta',
    title: 'Meta Top High-Frequency',
    subtitle: 'Top 35 most asked in Meta JS & SWE loops',
    description:
      'Prioritizes Meta’s highest-frequency DOM/JS polyfills, tree/string traversals, and fast-iteration coding rounds from the last 30–90 days.',
    focusAreas: ['JS Polyfills', 'UI Sandbox', 'Trees & Strings', 'Two Pointers'],
    targetCount: 35,
    includeUi: true,
    includeDebug: true,
  },
  {
    id: 'google-high-signal',
    companySlug: 'google',
    title: 'Google High-Signal',
    subtitle: 'Top 35 algorithmic & JS internals problems',
    description:
      'Curated around Google’s highest-signal graph, DP, binary search, sliding window, and optimal complexity follow-up questions.',
    focusAreas: ['Graphs & DP', 'Sliding Window', 'Trees & Tries', 'Intervals'],
    targetCount: 35,
    includeUi: false,
    includeDebug: true,
  },
  {
    id: 'amazon-core',
    companySlug: 'amazon',
    title: 'Amazon Core',
    subtitle: 'Top 35 OA & onsite essentials',
    description:
      'Covers Amazon’s bread-and-butter array, sliding window, heap, tree, and graph patterns frequently tested in OAs and onsite loops.',
    focusAreas: ['Arrays & Maps', 'Trees & Graphs', 'Heaps', 'Sliding Window'],
    targetCount: 35,
    includeUi: false,
    includeDebug: true,
  },
  {
    id: 'stripe-practical-js',
    companySlug: 'stripe',
    title: 'Stripe Practical JS',
    subtitle: 'Top 30 real-world parsing, async & API problems',
    description:
      'Focuses on Stripe-style practical engineering tasks: data parsing, async retries, rate limiters, object transformations, and clean edge-case handling.',
    focusAreas: ['Practical JS', 'Async & Retries', 'Data Parsing', 'Object Loops'],
    targetCount: 30,
    includeUi: true,
    includeDebug: true,
  },
  {
    id: 'apple-systems-ui',
    companySlug: 'apple',
    title: 'Apple Systems & UI',
    subtitle: 'Top 25 data structures, bit ops & UI craft',
    description:
      'Balances clean data-structure design, binary/matrix manipulation, and polished interactive UI components.',
    focusAreas: ['Data Structures', 'Bit Manipulation', 'UI Components', 'Matrices'],
    targetCount: 25,
    includeUi: true,
    includeDebug: false,
  },
  {
    id: 'microsoft-classic-dsa',
    companySlug: 'microsoft',
    title: 'Microsoft Classic DSA',
    subtitle: 'Top 30 linked lists, trees & string parsing',
    description:
      'High-frequency Microsoft interview staples across linked lists, binary trees, string parsing, and classic dynamic programming.',
    focusAreas: ['Linked Lists', 'Trees', 'String Parsing', 'Arrays'],
    targetCount: 30,
    includeUi: false,
    includeDebug: true,
  },
  {
    id: 'netflix-async-perf',
    companySlug: 'netflix',
    title: 'Netflix Async & Performance',
    subtitle: 'Top 25 async JS, caching & UI performance',
    description:
      'Targets Netflix’s frontend and platform bar: concurrency control, caching, streaming windows, and interactive UI state.',
    focusAreas: ['Async Concurrency', 'Caching', 'Polyfills', 'UI Performance'],
    targetCount: 25,
    includeUi: true,
    includeDebug: true,
  },
  {
    id: 'airbnb-frontend-arch',
    companySlug: 'airbnb',
    title: 'Airbnb Frontend & Recursion',
    subtitle: 'Top 25 UI architecture, polyfills & recursion',
    description:
      'High-frequency Airbnb coding and frontend rounds covering polyfills, recursive traversal, intervals, and UI components.',
    focusAreas: ['UI Architecture', 'Polyfills', 'Recursion', 'Intervals'],
    targetCount: 25,
    includeUi: true,
    includeDebug: false,
  },
] as const

export const findPlaybookDefinition = (slugOrId: string): CompanyPlaybookDefinition | undefined => {
  const normalized = slugOrId.trim().toLowerCase()
  return COMPANY_PLAYBOOKS.find(
    (p) => p.id === normalized || p.companySlug === normalized,
  )
}
