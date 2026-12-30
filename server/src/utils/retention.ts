import { daysBetween } from './daily'

/**
 * FSRS-4.5 / Wickelgren Power-Law Forgetting Curve + Bjork Desirable Difficulty
 *
 * Retrievability R(t, S) = (1 + (19/81) * (t / S)) ^ (-0.5)
 *   - At t = 0: R = 1.00 (100% recall)
 *   - At t = S: R = 0.90 (90% recall; S is stability in days)
 *   - Desirable difficulty sweet spot: R in [0.55, 0.85], peaking near 0.72
 */

export const FSRS_FACTOR = 19 / 81
export const FSRS_DECAY = -0.5
export const DESIRABLE_DIFFICULTY_TARGET = 0.72
export const DESIRABLE_DIFFICULTY_SIGMA = 0.16
export const OPTIMAL_REVIEW_THRESHOLD = 0.8

const MIN_STABILITY_DAYS = 0.5
const MAX_STABILITY_DAYS = 90
const RECENCY_COOLDOWN_DAYS = 0.25 // 6 hours
const DAY_MS = 86_400_000

const DIFFICULTY_STABILITY_FACTOR: Record<string, number> = {
  Beginner: 1.25,
  Easy: 1.1,
  Medium: 0.9,
  Hard: 0.75,
  Expert: 0.65,
}

const CONFIDENCE_FACTOR: Record<string, number> = {
  shaky: 0.65,
  solid: 1.0,
  mastered: 1.35,
}

const PERCEIVED_DIFFICULTY_FACTOR: Record<string, number> = {
  easy: 1.15,
  fair: 1.0,
  hard: 0.8,
}

export type MemoryState = 'critical' | 'optimal-window' | 'fading' | 'fresh'

export interface SolvedTelemetrySignal {
  readonly lastAcceptedAt?: string | null
  readonly confidence?: 'shaky' | 'solid' | 'mastered' | null
  readonly perceivedDifficulty?: 'easy' | 'fair' | 'hard' | null
  readonly approach?: 'optimal' | 'brute-force' | 'needed-hint' | null
  readonly usedHint?: boolean | null
  readonly viewedSolution?: boolean | null
  readonly usedMentor?: boolean | null
  readonly failedCount?: number
}

export interface RetentionCandidateInput {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly difficulty: string
  readonly patternTag?: string
  readonly type?: 'coding' | 'mcq' | 'trick' | 'debug' | 'ui'
  readonly estimatedMinutes?: number
  readonly solvedAt: string
  readonly lastReviewedAt?: string
  readonly lastRecalledAt?: string
  readonly nextReviewDue?: string
  readonly reviewInterval?: number
  readonly attempts?: number
  readonly recallCount?: number
  readonly recallSkipped?: number
  readonly executionTimeMs?: number
  readonly telemetry?: SolvedTelemetrySignal
}

export interface EvaluatedRetentionItem {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly difficulty: string
  readonly patternTag?: string
  readonly type: 'coding' | 'mcq' | 'trick' | 'debug' | 'ui'
  readonly estimatedMinutes: number
  readonly solvedAt: string
  readonly lastPracticedAt: string
  readonly attempts: number
  readonly reviewInterval: number
  readonly recallCount: number
  readonly executionTimeMs?: number
  readonly stabilityDays: number
  readonly daysSinceLastPractice: number
  readonly retrievability: number // 0..100
  readonly retentionPriority: number // 0..100
  readonly memoryState: MemoryState
  readonly optimalReviewInDays: number
  readonly recommendedMode: 'recall' | 're-solve'
  readonly factors: readonly string[]
}

export interface MemoryHealthSummary {
  readonly critical: number
  readonly optimalWindow: number
  readonly fading: number
  readonly fresh: number
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

const parseTimestampMs = (iso?: string | null): number | null => {
  if (!iso) return null
  // Handle YYYY-MM-DD dates consistently as UTC noon to avoid timezone drift
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00.000Z` : iso
  const ms = Date.parse(normalized)
  return Number.isFinite(ms) ? ms : null
}

export const resolveLastPracticedAt = (candidate: RetentionCandidateInput): string => {
  const timestamps = [
    candidate.lastRecalledAt,
    candidate.telemetry?.lastAcceptedAt ?? undefined,
    candidate.lastReviewedAt,
    candidate.solvedAt,
  ]
    .map((value) => ({ value, ms: parseTimestampMs(value) }))
    .filter((item): item is { value: string; ms: number } => item.value !== undefined && item.ms !== null)

  if (timestamps.length === 0) return candidate.solvedAt
  timestamps.sort((a, b) => b.ms - a.ms)
  return timestamps[0]!.value
}

/**
 * Calibrates memory stability S (days until retrievability falls to 90%).
 */
export const computeMemoryStability = (candidate: RetentionCandidateInput): number => {
  const baseInterval = Math.max(1, candidate.reviewInterval ?? 1)
  const recallCount = Math.max(0, candidate.recallCount ?? 0)
  const recallSkipped = Math.max(0, candidate.recallSkipped ?? 0)
  const attempts = Math.max(1, candidate.attempts ?? 1)

  // Active recall reinforces memory trace (testing effect)
  const recallBoost = 1 + 0.35 * Math.min(recallCount, 6)
  // Skipping recalls signals avoidance / weaker consolidation
  const skipPenalty = Math.max(0.6, 1 - 0.12 * recallSkipped)
  // Harder problems decay faster
  const difficultyFactor = DIFFICULTY_STABILITY_FACTOR[candidate.difficulty] ?? 0.95
  // High attempt friction indicates fragile initial encoding
  const attemptFactor = Math.max(0.55, 1 / (1 + 0.12 * (attempts - 1)))

  let stability = baseInterval * recallBoost * skipPenalty * difficultyFactor * attemptFactor

  const telemetry = candidate.telemetry
  if (telemetry) {
    if (telemetry.confidence && CONFIDENCE_FACTOR[telemetry.confidence]) {
      stability *= CONFIDENCE_FACTOR[telemetry.confidence]!
    }
    if (telemetry.perceivedDifficulty && PERCEIVED_DIFFICULTY_FACTOR[telemetry.perceivedDifficulty]) {
      stability *= PERCEIVED_DIFFICULTY_FACTOR[telemetry.perceivedDifficulty]!
    }
    if (telemetry.viewedSolution) {
      stability *= 0.72
    } else if (telemetry.usedHint || telemetry.usedMentor || telemetry.approach === 'needed-hint') {
      stability *= 0.85
    }
  }

  return Number(clamp(stability, MIN_STABILITY_DAYS, MAX_STABILITY_DAYS).toFixed(2))
}

/**
 * Computes retrievability R(t, S) in [0, 1] using FSRS power-law decay.
 */
export const computeRetrievability = (elapsedDays: number, stabilityDays: number): number => {
  const t = Math.max(0, elapsedDays)
  const s = Math.max(MIN_STABILITY_DAYS, stabilityDays)
  return Math.pow(1 + FSRS_FACTOR * (t / s), FSRS_DECAY)
}

/**
 * Days from now until retrievability crosses the optimal review threshold (80%).
 */
export const computeDaysUntilOptimalReview = (elapsedDays: number, stabilityDays: number): number => {
  const targetElapsed =
    stabilityDays * ((Math.pow(OPTIMAL_REVIEW_THRESHOLD, 1 / FSRS_DECAY) - 1) / FSRS_FACTOR)
  return Math.max(0, Math.ceil(targetElapsed - Math.max(0, elapsedDays)))
}

export const classifyMemoryState = (retrievabilityRatio: number): MemoryState => {
  if (retrievabilityRatio < 0.55) return 'critical'
  if (retrievabilityRatio <= 0.85) return 'optimal-window'
  if (retrievabilityRatio < 0.94) return 'fading'
  return 'fresh'
}

export const evaluateRetentionCandidate = (
  candidate: RetentionCandidateInput,
  now: Date,
  todayDate: string,
): EvaluatedRetentionItem => {
  const lastPracticedAt = resolveLastPracticedAt(candidate)
  const lastMs = parseTimestampMs(lastPracticedAt) ?? now.getTime()
  const elapsedDays = Math.max(0, (now.getTime() - lastMs) / DAY_MS)

  const stabilityDays = computeMemoryStability(candidate)
  const retrievabilityRatio = computeRetrievability(elapsedDays, stabilityDays)
  const retrievabilityPct = Math.round(retrievabilityRatio * 100)
  const memoryState = classifyMemoryState(retrievabilityRatio)
  const optimalReviewInDays = computeDaysUntilOptimalReview(elapsedDays, stabilityDays)

  // 1. Forgetting pressure rises as memory decays (0..100)
  const forgettingPressure = (1 - retrievabilityRatio) * 100

  // 2. Desirable Difficulty bonus peaks at R = 0.72 (Bjork & Bjork)
  const diffFromTarget = retrievabilityRatio - DESIRABLE_DIFFICULTY_TARGET
  const desirableDifficultyBonus =
    22 * Math.exp(-(diffFromTarget * diffFromTarget) / (2 * DESIRABLE_DIFFICULTY_SIGMA * DESIRABLE_DIFFICULTY_SIGMA))

  // 3. Scheduled spaced-repetition overdue boost
  let overdueBoost = 0
  let daysOverdue = 0
  if (candidate.nextReviewDue && candidate.nextReviewDue <= todayDate) {
    daysOverdue = Math.max(0, Math.floor(daysBetween(todayDate, candidate.nextReviewDue)))
    overdueBoost = Math.min(12, 4 + daysOverdue * 1.5)
  }

  // 4. Fragility boost for weak initial encoding
  let fragilityBoost = 0
  const attempts = Math.max(1, candidate.attempts ?? 1)
  const telemetry = candidate.telemetry
  if (telemetry?.confidence === 'shaky') fragilityBoost += 6
  if (telemetry?.viewedSolution) fragilityBoost += 5
  else if (telemetry?.usedHint || telemetry?.usedMentor || telemetry?.approach === 'needed-hint') {
    fragilityBoost += 3
  }
  if (attempts >= 3) fragilityBoost += Math.min(4, attempts - 2)
  fragilityBoost = Math.min(10, fragilityBoost)

  let rawPriority = forgettingPressure + desirableDifficultyBonus + overdueBoost + fragilityBoost

  // Dampen problems solved/reviewed in the last 6 hours so we don't immediately re-pick them
  if (elapsedDays < RECENCY_COOLDOWN_DAYS) {
    rawPriority *= 0.15
  }

  const retentionPriority = Math.round(clamp(rawPriority, 0, 100))

  // Build transparent scientific explanation factors
  const factors: string[] = []
  if (memoryState === 'optimal-window') {
    factors.push(`Estimated recall at ${retrievabilityPct}% — inside the 55–85% desirable difficulty window`)
  } else if (memoryState === 'critical') {
    factors.push(`Estimated recall dropped to ${retrievabilityPct}% — high forgetting risk`)
  } else if (memoryState === 'fading') {
    factors.push(`Recall at ${retrievabilityPct}% — memory trace beginning to fade`)
  } else {
    factors.push(`Fresh memory (${retrievabilityPct}% recall) — optimal revisit in ~${Math.max(1, optimalReviewInDays)}d`)
  }

  const roundedDays = elapsedDays < 1 ? `${Math.max(1, Math.round(elapsedDays * 24))}h` : `${Math.round(elapsedDays)}d`
  factors.push(`Last practiced ${roundedDays} ago (stability: ${stabilityDays}d)`)

  if (daysOverdue > 0) {
    factors.push(`Spaced-repetition schedule overdue by ${daysOverdue}d`)
  }
  if (telemetry?.confidence === 'shaky') {
    factors.push('Marked shaky confidence on last solve')
  }
  if (telemetry?.viewedSolution) {
    factors.push('Solution was viewed previously — unaided recall strengthens retention')
  } else if (telemetry?.usedHint || telemetry?.usedMentor || telemetry?.approach === 'needed-hint') {
    factors.push('Solved with hint assistance — independent retrieval recommended')
  }
  if (attempts >= 3) {
    factors.push(`Required ${attempts} attempts — extra consolidation pays off`)
  }

  const recommendedMode: 'recall' | 're-solve' =
    (candidate.reviewInterval ?? 1) >= 2 && elapsedDays >= 1 ? 'recall' : 're-solve'

  return {
    id: candidate.id,
    title: candidate.title,
    category: candidate.category,
    difficulty: candidate.difficulty,
    patternTag: candidate.patternTag,
    type: candidate.type ?? 'coding',
    estimatedMinutes: candidate.estimatedMinutes ?? 15,
    solvedAt: candidate.solvedAt,
    lastPracticedAt,
    attempts,
    reviewInterval: candidate.reviewInterval ?? 1,
    recallCount: candidate.recallCount ?? 0,
    executionTimeMs: candidate.executionTimeMs,
    stabilityDays,
    daysSinceLastPractice: Number(elapsedDays.toFixed(1)),
    retrievability: retrievabilityPct,
    retentionPriority,
    memoryState,
    optimalReviewInDays,
    recommendedMode,
    factors: factors.slice(0, 4),
  }
}

/**
 * Ranks solved problems for maximum retention with mild category interleaving
 * (Rohrer & Taylor, 2007) so the daily queue balances urgency with topic variety.
 */
export const rankRetentionQueue = (
  items: readonly EvaluatedRetentionItem[],
  limit = 5,
): EvaluatedRetentionItem[] => {
  if (items.length === 0 || limit <= 0) return []

  const remaining = [...items]
  const selected: EvaluatedRetentionItem[] = []
  const categoryCounts = new Map<string, number>()

  while (remaining.length > 0 && selected.length < limit) {
    let bestIdx = 0
    let bestScore = -Infinity

    for (let i = 0; i < remaining.length; i++) {
      const item = remaining[i]!
      const sameCategoryCount = categoryCounts.get(item.category) ?? 0
      const interleavedScore = item.retentionPriority - sameCategoryCount * 6

      if (
        interleavedScore > bestScore ||
        (interleavedScore === bestScore && item.daysSinceLastPractice > remaining[bestIdx]!.daysSinceLastPractice)
      ) {
        bestScore = interleavedScore
        bestIdx = i
      }
    }

    const [picked] = remaining.splice(bestIdx, 1)
    if (!picked) break
    selected.push(picked)
    categoryCounts.set(picked.category, (categoryCounts.get(picked.category) ?? 0) + 1)
  }

  return selected
}

export const summarizeMemoryHealth = (
  items: readonly EvaluatedRetentionItem[],
): { averageRetrievability: number; memoryHealth: MemoryHealthSummary } => {
  const memoryHealth = {
    critical: 0,
    optimalWindow: 0,
    fading: 0,
    fresh: 0,
  }

  if (items.length === 0) {
    return { averageRetrievability: 0, memoryHealth }
  }

  let totalRetrievability = 0
  for (const item of items) {
    totalRetrievability += item.retrievability
    if (item.memoryState === 'critical') memoryHealth.critical++
    else if (item.memoryState === 'optimal-window') memoryHealth.optimalWindow++
    else if (item.memoryState === 'fading') memoryHealth.fading++
    else memoryHealth.fresh++
  }

  return {
    averageRetrievability: Math.round(totalRetrievability / items.length),
    memoryHealth,
  }
}
