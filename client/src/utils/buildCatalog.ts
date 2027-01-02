import { appendBranchbookParams } from './branchbookDeepLink'

export const BUILD_EXERCISE_RUNTIMES = [
  'javascript',
  'typescript',
  'react',
  'nextjs',
  'nodejs',
  'nestjs',
  'postgresql',
  'fullstack',
] as const
export type BuildExerciseRuntime = (typeof BUILD_EXERCISE_RUNTIMES)[number]

export const BUILD_DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export type BuildDifficulty = (typeof BUILD_DIFFICULTIES)[number]

export const BUILD_DURATION_BUCKETS = ['quick', 'standard', 'deep'] as const
export type BuildDurationBucket = (typeof BUILD_DURATION_BUCKETS)[number]

export const BUILD_READINESS_FILTERS = [
  'ready',
  'unavailable',
  'needs_review',
  'mastered',
] as const
export type BuildReadinessFilter = (typeof BUILD_READINESS_FILTERS)[number]

export interface BuildTrackDefinition {
  readonly runtime: BuildExerciseRuntime
  readonly label: string
  readonly shortLabel: string
  readonly description: string
  readonly skillDomains: readonly string[]
  readonly accent: string
  readonly defaultAvailable: boolean
  readonly defaultUnavailableReason: string
}

export const BUILD_TRACKS: readonly BuildTrackDefinition[] = [
  {
    runtime: 'javascript',
    label: 'JavaScript',
    shortLabel: 'JS',
    description: 'Core language mechanics, async flows, closures, DOM logic, and ES modules.',
    skillDomains: ['language', 'async', 'closures', 'dom', 'data-structures'],
    accent: '#eab308',
    defaultAvailable: true,
    defaultUnavailableReason: 'JavaScript build sandbox is disabled on this host.',
  },
  {
    runtime: 'typescript',
    label: 'TypeScript',
    shortLabel: 'TS',
    description: 'Strict typing, generics, discriminated unions, and type-safe module design.',
    skillDomains: ['types', 'generics', 'type-safety', 'refactoring'],
    accent: '#3b82f6',
    defaultAvailable: true,
    defaultUnavailableReason: 'TypeScript compiler sandbox is disabled on this host.',
  },
  {
    runtime: 'react',
    label: 'React',
    shortLabel: 'React',
    description: 'Multi-file components, hooks, state management, forms, and interactive UI flows.',
    skillDomains: ['components', 'hooks', 'state', 'forms', 'accessibility'],
    accent: '#38bdf8',
    defaultAvailable: true,
    defaultUnavailableReason: 'React build runner is disabled on this host.',
  },
  {
    runtime: 'nextjs',
    label: 'Next.js',
    shortLabel: 'Next',
    description: 'App Router layouts, server/client boundaries, route handlers, and caching.',
    skillDomains: ['routing', 'ssr', 'rsc', 'caching', 'data-fetching'],
    accent: '#a3a3a3',
    defaultAvailable: false,
    defaultUnavailableReason: 'Next.js runtime is not enabled on this host (requires dedicated container runner).',
  },
  {
    runtime: 'nodejs',
    label: 'Node.js',
    shortLabel: 'Node',
    description: 'HTTP services, streams, filesystem safety, concurrency, and Express APIs.',
    skillDomains: ['http', 'streams', 'express', 'concurrency', 'security'],
    accent: '#22c55e',
    defaultAvailable: false,
    defaultUnavailableReason: 'Node.js isolated execution runtime is not enabled on this host.',
  },
  {
    runtime: 'nestjs',
    label: 'NestJS',
    shortLabel: 'Nest',
    description: 'Modules, providers, DTO validation, guards, interceptors, and DI testing.',
    skillDomains: ['di', 'controllers', 'guards', 'dto-validation', 'architecture'],
    accent: '#ef4444',
    defaultAvailable: false,
    defaultUnavailableReason: 'NestJS runtime is not enabled on this host (requires dedicated container runner).',
  },
  {
    runtime: 'postgresql',
    label: 'PostgreSQL',
    shortLabel: 'SQL',
    description: 'Relational schemas, joins, CTEs, window functions, indexing, and transactions.',
    skillDomains: ['sql', 'joins', 'aggregations', 'window-functions', 'indexing'],
    accent: '#60a5fa',
    defaultAvailable: true,
    defaultUnavailableReason: 'PostgreSQL query runner is disabled on this host.',
  },
  {
    runtime: 'fullstack',
    label: 'Full-stack',
    shortLabel: 'Full',
    description: 'End-to-end features spanning UI, API contracts, validation, and persistence.',
    skillDomains: ['api-contracts', 'frontend', 'backend', 'database', 'testing'],
    accent: '#a855f7',
    defaultAvailable: false,
    defaultUnavailableReason: 'Full-stack multi-service runtime is not enabled on this host.',
  },
] as const

export const BUILD_TRACK_MAP: Readonly<Record<BuildExerciseRuntime, BuildTrackDefinition>> =
  BUILD_TRACKS.reduce(
    (acc, track) => {
      acc[track.runtime] = track
      return acc
    },
    {} as Record<BuildExerciseRuntime, BuildTrackDefinition>,
  )

export const isBuildRuntime = (value: string | undefined): value is BuildExerciseRuntime =>
  Boolean(value && (BUILD_EXERCISE_RUNTIMES as readonly string[]).includes(value))

export const DURATION_LABELS: Readonly<Record<BuildDurationBucket, string>> = {
  quick: 'Quick (≤15m)',
  standard: 'Standard (16–35m)',
  deep: 'Deep (>35m)',
}

export const READINESS_LABELS: Readonly<Record<BuildReadinessFilter, string>> = {
  ready: 'Ready',
  unavailable: 'Unavailable',
  needs_review: 'Needs review',
  mastered: 'Mastered',
}

export interface BuildFilterState {
  runtime?: BuildExerciseRuntime
  difficulty?: BuildDifficulty
  skill?: string
  duration?: BuildDurationBucket
  readiness?: BuildReadinessFilter
  q?: string
}

const RUNTIME_SET = new Set<string>(BUILD_EXERCISE_RUNTIMES)
const DIFFICULTY_SET = new Set<string>(BUILD_DIFFICULTIES)
const DURATION_SET = new Set<string>(BUILD_DURATION_BUCKETS)
const READINESS_SET = new Set<string>(BUILD_READINESS_FILTERS)

export const parseBuildFilters = (search: string): BuildFilterState => {
  const params = new URLSearchParams(search)
  const state: BuildFilterState = {}

  const runtime = params.get('runtime')?.trim().toLowerCase()
  if (runtime && RUNTIME_SET.has(runtime)) {
    state.runtime = runtime as BuildExerciseRuntime
  }

  const difficulty = params.get('difficulty')?.trim().toLowerCase()
  if (difficulty && DIFFICULTY_SET.has(difficulty)) {
    state.difficulty = difficulty as BuildDifficulty
  }

  const skill = (params.get('skill') ?? params.get('skillId'))?.trim()
  if (skill) {
    state.skill = skill
  }

  const duration = params.get('duration')?.trim().toLowerCase()
  if (duration && DURATION_SET.has(duration)) {
    state.duration = duration as BuildDurationBucket
  }

  const readiness = params.get('readiness')?.trim().toLowerCase()
  if (readiness && READINESS_SET.has(readiness)) {
    state.readiness = readiness as BuildReadinessFilter
  }

  const q = (params.get('q') ?? params.get('search'))?.trim()
  if (q) {
    state.q = q
  }

  return state
}

export const serializeBuildFilters = (
  filters: BuildFilterState,
  preserveSearch?: string,
): URLSearchParams => {
  const params = new URLSearchParams()
  if (preserveSearch) {
    const existing = new URLSearchParams(preserveSearch)
    const source = existing.get('source')
    const returnTo = existing.get('returnTo')
    if (source === 'branchbook') {
      params.set('source', 'branchbook')
      if (returnTo) params.set('returnTo', returnTo)
    }
  }
  if (filters.runtime) params.set('runtime', filters.runtime)
  if (filters.difficulty) params.set('difficulty', filters.difficulty)
  if (filters.skill) params.set('skill', filters.skill)
  if (filters.duration) params.set('duration', filters.duration)
  if (filters.readiness) params.set('readiness', filters.readiness)
  if (filters.q) params.set('q', filters.q)
  return params
}

export const buildDurationBucket = (minutes: number): BuildDurationBucket => {
  if (!Number.isFinite(minutes) || minutes <= 15) return 'quick'
  if (minutes <= 35) return 'standard'
  return 'deep'
}

export const buildExerciseHref = (
  id: string,
  currentSearch: string,
  mode?: string,
): string => appendBranchbookParams(`/build/exercise/${id}`, currentSearch, mode ? { mode } : undefined)

export interface RuntimeDescriptorResponse {
  readonly runtime: BuildExerciseRuntime
  readonly label: string
  readonly shortLabel: string
  readonly description: string
  readonly skillDomains: readonly string[]
  readonly available: boolean
  readonly availabilityStatus: 'available' | 'unavailable'
  readonly unavailableReason: string | null
  readonly publishedCount?: number
}

export interface BuildExerciseEditableFile {
  readonly path: string
  readonly language: string
  readonly starterContent: string
  readonly independentBlankContent?: string
  readonly description?: string
}

export interface BuildExerciseFixedSetupFile {
  readonly path: string
  readonly language: string
  readonly content: string
  readonly readOnly: true
  readonly purpose: string
}

export interface BuildExerciseVisibleExample {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly inputSummary: string
  readonly expectedSummary: string
  readonly datasetName?: string
}

export interface BuildExerciseRubricCriterion {
  readonly id: string
  readonly label: string
  readonly description: string
  readonly weight: number
  readonly required?: boolean
}

export interface BuildExerciseVariantSummary {
  readonly variantId: string
  readonly kind: 'primary' | 'transfer' | 'reassessment'
  readonly title: string
  readonly promptDelta: string
  readonly targetTimeMinutes?: number
}

export interface PublicBuildExerciseSummary {
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly prompt: string
  readonly difficulty: BuildDifficulty
  readonly runtime: BuildExerciseRuntime
  readonly frameworkVersion?: string
  readonly skillIds: readonly string[]
  readonly transferFamily: string
  readonly targetTimeMinutes: number
  readonly allowedTools: {
    readonly modes: readonly string[]
    readonly docsAllowed: boolean
    readonly progressiveHintsAllowed: boolean
    readonly aiAssistanceAllowed: boolean
    readonly externalPackages: readonly string[]
  }
  readonly editableFiles: readonly BuildExerciseEditableFile[]
  readonly fixedSetupFiles: readonly BuildExerciseFixedSetupFile[]
  readonly visibleExamples: readonly BuildExerciseVisibleExample[]
  readonly privateCheckCount: number
  readonly rubric: {
    readonly passingScore: number
    readonly criteria: readonly BuildExerciseRubricCriterion[]
  }
  readonly variants: readonly BuildExerciseVariantSummary[]
}
