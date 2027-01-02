/**
 * BB02 v1 Shared Skill & Learning Event Contract utilities.
 *
 * Mirrors Branchbook's `contracts/v1` and `apps/api/src/learning.ts` definitions
 * so YeetCode exercises, telemetry, and Branchbook feeds share identical IDs,
 * controlled vocabularies, and calendar day attribution rules.
 */

export const BB02_CONTRACT_VERSION = 1 as const
export const BB02_ID_REGEX = /^[a-z0-9][a-z0-9.-]{0,79}$/
export const BB02_DEFAULT_TIMEZONE = 'Asia/Kolkata' as const

export const BB02_SOURCES = [
  'yeetcode',
  'dsa75',
  'recall',
  'saal',
  'github',
  'reading',
  'taskflow',
  'career',
] as const
export type Bb02Source = (typeof BB02_SOURCES)[number]

export const BB02_EVENT_KINDS = ['activity', 'evidence', 'retention'] as const
export type Bb02EventKind = (typeof BB02_EVENT_KINDS)[number]

export const BB02_DIFFICULTIES = ['easy', 'medium', 'hard', 'unknown'] as const
export type Bb02Difficulty = (typeof BB02_DIFFICULTIES)[number]

export const BB02_HELP_LEVELS = ['none', 'docs', 'hint', 'solution', 'ai', 'unknown'] as const
export type Bb02HelpLevel = (typeof BB02_HELP_LEVELS)[number]

export const BB02_AUTHORITIES = ['runner', 'local', 'self', 'unknown'] as const
export type Bb02Authority = (typeof BB02_AUTHORITIES)[number]

export const BB02_OUTCOMES = ['passed', 'failed', 'skipped'] as const
export type Bb02Outcome = (typeof BB02_OUTCOMES)[number]

/**
 * Canonical skill IDs published in Branchbook's `db/catalog-v2.json`.
 * Build exercises may reference these directly or use future `<track>.<skill>` IDs
 * matching `BB02_ID_REGEX`.
 */
export const BB02_CANONICAL_SKILL_TRACKS = {
  javascript: ['javascript.functions', 'javascript.map', 'javascript.promises'],
  typescript: ['typescript.basics', 'typescript.narrowing', 'typescript.generics'],
  react: [
    'react.components',
    'react.composition',
    'react.state',
    'react.hooks',
    'react.effects',
    'react.refs',
    'react.memoization',
    'react.accessibility',
    'react.testing',
  ],
  nextjs: ['next.layouts', 'next.boundaries', 'next.fetching'],
  nodejs: ['node.files', 'node.http', 'node.testing'],
  nestjs: ['nestjs.controllers', 'nestjs.providers', 'nestjs.testing'],
  sql: ['sql.select', 'sql.joins', 'sql.aggregates', 'sql.transactions'],
} as const

export const isValidBb02Id = (value: unknown): value is string =>
  typeof value === 'string' && BB02_ID_REGEX.test(value)

export const mapDifficultyToBb02 = (value: string | null | undefined): Bb02Difficulty => {
  if (!value) return 'unknown'
  const normalized = value.trim().toLowerCase()
  if (normalized === 'beginner' || normalized === 'easy') return 'easy'
  if (normalized === 'medium') return 'medium'
  if (normalized === 'hard') return 'hard'
  return 'unknown'
}

export const toCalendarDay = (
  utcTimestamp: string,
  timeZone: string = BB02_DEFAULT_TIMEZONE,
): string => {
  const parsed = Date.parse(utcTimestamp)
  if (!Number.isFinite(parsed)) {
    throw new RangeError(`Invalid UTC timestamp: ${utcTimestamp}`)
  }
  return new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date(parsed))
}
