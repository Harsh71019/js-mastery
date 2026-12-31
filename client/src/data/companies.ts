export interface CompanyMeta {
  readonly slug: string
  readonly name: string
  readonly accentColor: string
  readonly tier: 'FAANG' | 'Big Tech' | 'India Tech' | 'IT Services'
  readonly focus: string
}

export const COMPANIES: readonly CompanyMeta[] = [
  {
    slug: 'google',
    name: 'Google',
    accentColor: '#4285f4',
    tier: 'FAANG',
    focus: 'Algorithms, graphs, DP & core JS internals',
  },
  {
    slug: 'amazon',
    name: 'Amazon',
    accentColor: '#ff9900',
    tier: 'FAANG',
    focus: 'Arrays, trees, sliding window & leadership scale',
  },
  {
    slug: 'meta',
    name: 'Meta',
    accentColor: '#0866ff',
    tier: 'FAANG',
    focus: 'DOM/JS polyfills, trees, strings & fast iteration',
  },
  {
    slug: 'apple',
    name: 'Apple',
    accentColor: '#d4d4d8',
    tier: 'FAANG',
    focus: 'Clean data structures, bit manipulation & UI rigor',
  },
  {
    slug: 'netflix',
    name: 'Netflix',
    accentColor: '#e50914',
    tier: 'FAANG',
    focus: 'Async JS, streaming patterns, caching & performance',
  },
  {
    slug: 'microsoft',
    name: 'Microsoft',
    accentColor: '#00a4ef',
    tier: 'Big Tech',
    focus: 'Classic DSA, linked lists, trees & string parsing',
  },
  {
    slug: 'uber',
    name: 'Uber',
    accentColor: '#a1a1aa',
    tier: 'Big Tech',
    focus: 'Async queues, intervals, graphs & real-time JS',
  },
  {
    slug: 'airbnb',
    name: 'Airbnb',
    accentColor: '#ff5a5f',
    tier: 'Big Tech',
    focus: 'Frontend JS architecture, polyfills & recursion',
  },
  {
    slug: 'stripe',
    name: 'Stripe',
    accentColor: '#635bff',
    tier: 'Big Tech',
    focus: 'Practical data parsing, retries, maps & edge cases',
  },
  {
    slug: 'bloomberg',
    name: 'Bloomberg',
    accentColor: '#f59e0b',
    tier: 'Big Tech',
    focus: 'Intervals, linked lists, heaps & event-driven logic',
  },
  {
    slug: 'tcs',
    name: 'TCS',
    accentColor: '#ec4899',
    tier: 'IT Services',
    focus: 'TCS NQT arrays, strings, number logic & edge cases',
  },
  {
    slug: 'infosys',
    name: 'Infosys',
    accentColor: '#007cc3',
    tier: 'IT Services',
    focus: 'HackWithInfy greedy, DP, strings & matrices',
  },
  {
    slug: 'wipro',
    name: 'Wipro',
    accentColor: '#a855f7',
    tier: 'IT Services',
    focus: 'NLTH prefix sums, sliding window & array logic',
  },
  {
    slug: 'cognizant',
    name: 'Cognizant',
    accentColor: '#06b6d4',
    tier: 'IT Services',
    focus: 'GenC sorting, majority voting & string transforms',
  },
  {
    slug: 'zoho',
    name: 'Zoho',
    accentColor: '#ef4444',
    tier: 'India Tech',
    focus: 'Matrix patterns, decoding, brackets & custom logic',
  },
  {
    slug: 'flipkart',
    name: 'Flipkart',
    accentColor: '#facc15',
    tier: 'India Tech',
    focus: 'Intervals, heaps, supply-chain DSA & machine coding',
  },
  {
    slug: 'swiggy',
    name: 'Swiggy',
    accentColor: '#fc8019',
    tier: 'India Tech',
    focus: 'Scheduling, balance simplification & logistics',
  },
  {
    slug: 'razorpay',
    name: 'Razorpay',
    accentColor: '#3395ff',
    tier: 'India Tech',
    focus: 'Rate limiters, LRU cache & fintech data structures',
  },
  {
    slug: 'phonepe',
    name: 'PhonePe',
    accentColor: '#7c3aed',
    tier: 'India Tech',
    focus: 'Caching, ledger settlement & reliable systems',
  },
  {
    slug: 'atlassian',
    name: 'Atlassian',
    accentColor: '#2684ff',
    tier: 'India Tech',
    focus: 'Clean extensible code, voting, rate limits & sets',
  },
] as const

export const GLOBAL_COMPANIES: readonly CompanyMeta[] = COMPANIES.filter(
  (c) => c.tier === 'FAANG' || c.tier === 'Big Tech',
)

export const INDIA_COMPANIES: readonly CompanyMeta[] = COMPANIES.filter(
  (c) => c.tier === 'India Tech' || c.tier === 'IT Services',
)

const COMPANY_MAP = new Map<string, CompanyMeta>(COMPANIES.map((c) => [c.slug, c]))

export const getCompanyMeta = (slug: string): CompanyMeta =>
  COMPANY_MAP.get(slug) ?? {
    slug,
    name: slug.charAt(0).toUpperCase() + slug.slice(1),
    accentColor: '#94a3b8',
    tier: 'Big Tech',
    focus: 'Technical interview track',
  }
