import type {
  BuildExerciseDifficulty,
  BuildExerciseRuntime,
} from '../types/schemas/buildExerciseSchemas'
import { BUILD_EXERCISE_DIFFICULTIES, BUILD_EXERCISE_RUNTIMES } from '../types/schemas/buildExerciseSchemas'

export const DEFAULT_BUILD_ENABLED_RUNTIMES = 'javascript,typescript,react,postgresql'

export const DEFAULT_BRANCHBOOK_ALLOWED_RETURN_ORIGINS: readonly string[] = [
  'https://branchbook.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]

export const BUILD_DURATION_BUCKETS = ['quick', 'standard', 'deep'] as const
export type BuildDurationBucket = (typeof BUILD_DURATION_BUCKETS)[number]

export const BUILD_READINESS_FILTERS = [
  'ready',
  'unavailable',
  'needs_review',
  'mastered',
] as const
export type BuildReadinessFilter = (typeof BUILD_READINESS_FILTERS)[number]

export type RuntimeAvailabilityStatus = 'available' | 'unavailable'

export interface BuildRuntimeMeta {
  readonly runtime: BuildExerciseRuntime
  readonly label: string
  readonly shortLabel: string
  readonly description: string
  readonly skillDomains: readonly string[]
  readonly defaultUnavailableReason: string
}

export interface BuildRuntimeDescriptor {
  readonly runtime: BuildExerciseRuntime
  readonly label: string
  readonly shortLabel: string
  readonly description: string
  readonly skillDomains: readonly string[]
  readonly available: boolean
  readonly availabilityStatus: RuntimeAvailabilityStatus
  readonly unavailableReason: string | null
  readonly publishedCount?: number
}

export const BUILD_RUNTIME_CATALOG: readonly BuildRuntimeMeta[] = [
  {
    runtime: 'javascript',
    label: 'JavaScript',
    shortLabel: 'JS',
    description: 'Core language mechanics, async flows, closures, DOM logic, and ES modules.',
    skillDomains: ['language', 'async', 'closures', 'dom', 'data-structures'],
    defaultUnavailableReason: 'JavaScript build sandbox is disabled by BUILD_ENABLED_RUNTIMES on this host.',
  },
  {
    runtime: 'typescript',
    label: 'TypeScript',
    shortLabel: 'TS',
    description: 'Strict typing, generics, discriminated unions, and type-safe module design.',
    skillDomains: ['types', 'generics', 'type-safety', 'refactoring'],
    defaultUnavailableReason: 'TypeScript compiler sandbox is disabled by BUILD_ENABLED_RUNTIMES on this host.',
  },
  {
    runtime: 'react',
    label: 'React',
    shortLabel: 'React',
    description: 'Multi-file components, hooks, state management, forms, and interactive UI flows.',
    skillDomains: ['components', 'hooks', 'state', 'forms', 'accessibility'],
    defaultUnavailableReason: 'React build runner is disabled by BUILD_ENABLED_RUNTIMES on this host.',
  },
  {
    runtime: 'nextjs',
    label: 'Next.js',
    shortLabel: 'Next',
    description: 'App Router layouts, server/client boundaries, route handlers, and caching.',
    skillDomains: ['routing', 'ssr', 'rsc', 'caching', 'data-fetching'],
    defaultUnavailableReason: 'Next.js runtime is not enabled on this host (requires dedicated container runner).',
  },
  {
    runtime: 'nodejs',
    label: 'Node.js',
    shortLabel: 'Node',
    description: 'HTTP services, streams, filesystem safety, concurrency, and Express APIs.',
    skillDomains: ['http', 'streams', 'express', 'concurrency', 'security'],
    defaultUnavailableReason: 'Node.js isolated execution runtime is not enabled on this host.',
  },
  {
    runtime: 'nestjs',
    label: 'NestJS',
    shortLabel: 'Nest',
    description: 'Modules, providers, DTO validation, guards, interceptors, and DI testing.',
    skillDomains: ['di', 'controllers', 'guards', 'dto-validation', 'architecture'],
    defaultUnavailableReason: 'NestJS runtime is not enabled on this host (requires dedicated container runner).',
  },
  {
    runtime: 'postgresql',
    label: 'PostgreSQL',
    shortLabel: 'SQL',
    description: 'Relational schemas, joins, CTEs, window functions, indexing, and transactions.',
    skillDomains: ['sql', 'joins', 'aggregations', 'window-functions', 'indexing'],
    defaultUnavailableReason: 'PostgreSQL query runner is disabled by BUILD_ENABLED_RUNTIMES on this host.',
  },
  {
    runtime: 'fullstack',
    label: 'Full-stack',
    shortLabel: 'Full',
    description: 'End-to-end features spanning UI, API contracts, validation, and persistence.',
    skillDomains: ['api-contracts', 'frontend', 'backend', 'database', 'testing'],
    defaultUnavailableReason: 'Full-stack multi-service runtime is not enabled on this host.',
  },
] as const

const RUNTIME_SET = new Set<string>(BUILD_EXERCISE_RUNTIMES)
const DIFFICULTY_SET = new Set<string>(BUILD_EXERCISE_DIFFICULTIES)
const DURATION_SET = new Set<string>(BUILD_DURATION_BUCKETS)
const READINESS_SET = new Set<string>(BUILD_READINESS_FILTERS)

export const getEnabledBuildRuntimes = (
  envValue: string | undefined = process.env.BUILD_ENABLED_RUNTIMES,
): Set<BuildExerciseRuntime> => {
  const raw = envValue === undefined ? DEFAULT_BUILD_ENABLED_RUNTIMES : envValue
  const enabled = new Set<BuildExerciseRuntime>()
  for (const part of raw.split(',')) {
    const normalized = part.trim().toLowerCase()
    if (RUNTIME_SET.has(normalized)) {
      enabled.add(normalized as BuildExerciseRuntime)
    }
  }
  return enabled
}

export const getBuildRuntimeDescriptors = (
  envValue: string | undefined = process.env.BUILD_ENABLED_RUNTIMES,
  countsByRuntime?: ReadonlyMap<string, number>,
): BuildRuntimeDescriptor[] => {
  const enabled = getEnabledBuildRuntimes(envValue)
  return BUILD_RUNTIME_CATALOG.map((meta) => {
    const available = enabled.has(meta.runtime)
    return {
      runtime: meta.runtime,
      label: meta.label,
      shortLabel: meta.shortLabel,
      description: meta.description,
      skillDomains: [...meta.skillDomains],
      available,
      availabilityStatus: available ? 'available' : 'unavailable',
      unavailableReason: available ? null : meta.defaultUnavailableReason,
      ...(countsByRuntime ? { publishedCount: countsByRuntime.get(meta.runtime) ?? 0 } : {}),
    }
  })
}

export interface BuildLaunchFilters {
  runtime?: BuildExerciseRuntime
  difficulty?: BuildExerciseDifficulty
  skill?: string
  duration?: BuildDurationBucket
  readiness?: BuildReadinessFilter
  search?: string
}

const readStringParam = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    const trimmed = value[0].trim()
    return trimmed.length > 0 ? trimmed : undefined
  }
  return undefined
}

export const parseBuildLaunchFilters = (
  raw: Record<string, unknown>,
): BuildLaunchFilters => {
  const filters: BuildLaunchFilters = {}

  const runtime = readStringParam(raw.runtime)?.toLowerCase()
  if (runtime && RUNTIME_SET.has(runtime)) {
    filters.runtime = runtime as BuildExerciseRuntime
  }

  const difficulty = readStringParam(raw.difficulty)?.toLowerCase()
  if (difficulty && DIFFICULTY_SET.has(difficulty)) {
    filters.difficulty = difficulty as BuildExerciseDifficulty
  }

  const skill = readStringParam(raw.skill) ?? readStringParam(raw.skillId)
  if (skill) {
    filters.skill = skill
  }

  const duration = readStringParam(raw.duration)?.toLowerCase()
  if (duration && DURATION_SET.has(duration)) {
    filters.duration = duration as BuildDurationBucket
  }

  const readiness = readStringParam(raw.readiness)?.toLowerCase()
  if (readiness && READINESS_SET.has(readiness)) {
    filters.readiness = readiness as BuildReadinessFilter
  }

  const search = readStringParam(raw.q) ?? readStringParam(raw.search)
  if (search) {
    filters.search = search
  }

  return filters
}

export const serializeBuildLaunchFilters = (filters: BuildLaunchFilters): string => {
  const params = new URLSearchParams()
  if (filters.runtime) params.set('runtime', filters.runtime)
  if (filters.difficulty) params.set('difficulty', filters.difficulty)
  if (filters.skill) params.set('skill', filters.skill)
  if (filters.duration) params.set('duration', filters.duration)
  if (filters.readiness) params.set('readiness', filters.readiness)
  if (filters.search) params.set('q', filters.search)
  return params.toString()
}

export const durationBucketForMinutes = (minutes: number): BuildDurationBucket => {
  if (!Number.isFinite(minutes) || minutes <= 15) return 'quick'
  if (minutes <= 35) return 'standard'
  return 'deep'
}

export const durationFilterToMongo = (
  duration: BuildDurationBucket,
): { $lte?: number; $gt?: number } => {
  switch (duration) {
    case 'quick':
      return { $lte: 15 }
    case 'standard':
      return { $gt: 15, $lte: 35 }
    case 'deep':
      return { $gt: 35 }
  }
}

export interface BranchbookReturnValid {
  readonly valid: true
  readonly href: string
  readonly kind: 'relative' | 'origin'
  readonly origin?: string
}

export interface BranchbookReturnInvalid {
  readonly valid: false
  readonly reason: string
}

export type BranchbookReturnValidationResult =
  | BranchbookReturnValid
  | BranchbookReturnInvalid

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_REGEX = /[\u0000-\u001f\u007f]/
const LEADING_SCHEME_TRICK_REGEX = /^\/[a-zA-Z][a-zA-Z0-9+.-]*:/

const normalizeAllowedOrigins = (
  rawOrigins?: string | readonly string[],
): Set<string> => {
  const sources: string[] = [...DEFAULT_BRANCHBOOK_ALLOWED_RETURN_ORIGINS]
  if (typeof rawOrigins === 'string') {
    for (const entry of rawOrigins.split(',')) {
      const trimmed = entry.trim()
      if (trimmed) sources.push(trimmed)
    }
  } else if (Array.isArray(rawOrigins)) {
    for (const entry of rawOrigins) {
      if (typeof entry === 'string' && entry.trim()) {
        sources.push(entry.trim())
      }
    }
  }

  const normalized = new Set<string>()
  for (const candidate of sources) {
    try {
      const parsed = new URL(candidate)
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        !parsed.username &&
        !parsed.password
      ) {
        normalized.add(parsed.origin)
      }
    } catch {
      // Ignore malformed env origin entries rather than widening allowlist.
    }
  }
  return normalized
}

export const validateBranchbookReturnRoute = (
  rawReturnTo: string | null | undefined,
  allowedOrigins: string | readonly string[] | undefined = process.env.BRANCHBOOK_ALLOWED_RETURN_ORIGINS,
): BranchbookReturnValidationResult => {
  if (typeof rawReturnTo !== 'string') {
    return { valid: false, reason: 'returnTo must be a string' }
  }
  if (rawReturnTo.length === 0) {
    return { valid: false, reason: 'returnTo must not be empty' }
  }
  if (rawReturnTo.length > 1024) {
    return { valid: false, reason: 'returnTo exceeds maximum length' }
  }
  if (rawReturnTo !== rawReturnTo.trim()) {
    return { valid: false, reason: 'returnTo must not contain leading or trailing whitespace' }
  }
  if (CONTROL_CHAR_REGEX.test(rawReturnTo)) {
    return { valid: false, reason: 'returnTo must not contain control characters' }
  }
  if (rawReturnTo.includes('\\')) {
    return { valid: false, reason: 'returnTo must not contain backslashes' }
  }

  // Allow safe relative YeetCode routes starting with a single '/'
  if (rawReturnTo.startsWith('/')) {
    if (rawReturnTo.startsWith('//')) {
      return { valid: false, reason: 'protocol-relative redirects are forbidden' }
    }
    if (LEADING_SCHEME_TRICK_REGEX.test(rawReturnTo)) {
      return { valid: false, reason: 'scheme-prefixed relative paths are forbidden' }
    }
    return {
      valid: true,
      href: rawReturnTo,
      kind: 'relative',
    }
  }

  let parsed: URL
  try {
    parsed = new URL(rawReturnTo)
  } catch {
    return { valid: false, reason: 'returnTo must be a relative path or allowlisted HTTP(S) URL' }
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: `disallowed protocol "${parsed.protocol}"` }
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'credentialed URLs are forbidden' }
  }

  const allowlist = normalizeAllowedOrigins(allowedOrigins)
  if (!allowlist.has(parsed.origin)) {
    return { valid: false, reason: `origin "${parsed.origin}" is not in the Branchbook allowlist` }
  }

  return {
    valid: true,
    href: parsed.href,
    kind: 'origin',
    origin: parsed.origin,
  }
}

export const escapeRegexLiteral = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
