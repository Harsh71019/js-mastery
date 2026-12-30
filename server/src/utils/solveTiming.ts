export type RetentionTimingStatus =
  | 'no-data'
  | 'baseline'
  | 'strong'
  | 'steady'
  | 'fading'

export interface AcceptedSolveTimingInput {
  readonly submissionId: string
  readonly submittedAt: string
  readonly solveDurationMs?: number | null
  readonly isRecall?: boolean | null
  readonly usedHint?: boolean | null
  readonly viewedSolution?: boolean | null
  readonly executionTimeMs?: number | null
}

export interface TimedSolvePoint {
  readonly submissionId: string
  readonly submittedAt: string
  readonly solveDurationMs: number
  readonly attemptNumber: number
  readonly deltaFromPreviousMs: number | null
  readonly deltaFromPreviousPct: number | null
  readonly deltaFromFirstMs: number | null
  readonly deltaFromFirstPct: number | null
  readonly isPersonalBest: boolean
  readonly isRecall: boolean
  readonly usedHint: boolean
  readonly viewedSolution: boolean
}

export interface SolveRetentionSummary {
  readonly totalAcceptedCount: number
  readonly timedAcceptedCount: number
  readonly firstSolveMs: number | null
  readonly previousSolveMs: number | null
  readonly latestSolveMs: number | null
  readonly bestSolveMs: number | null
  readonly averageSolveMs: number | null
  readonly deltaFromPreviousMs: number | null
  readonly deltaFromPreviousPct: number | null
  readonly deltaFromFirstMs: number | null
  readonly deltaFromFirstPct: number | null
  readonly isLatestPersonalBest: boolean
  readonly status: RetentionTimingStatus
  readonly summaryLabel: string
  readonly history: readonly TimedSolvePoint[]
}

const isValidDuration = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

const roundOneDecimal = (value: number): number => Math.round(value * 10) / 10

const pctChange = (current: number, reference: number): number | null => {
  if (reference <= 0) return null
  return roundOneDecimal(((current - reference) / reference) * 100)
}

/**
 * Pure computation of solve-time retention metrics across all accepted submissions
 * of a problem. Input can be in any order; entries are sorted chronologically.
 */
export const buildSolveRetentionSummary = (
  acceptedSubmissions: readonly AcceptedSolveTimingInput[],
): SolveRetentionSummary => {
  const totalAcceptedCount = acceptedSubmissions.length

  const timed = acceptedSubmissions
    .filter((entry): entry is AcceptedSolveTimingInput & { readonly solveDurationMs: number } =>
      isValidDuration(entry.solveDurationMs),
    )
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))

  if (timed.length === 0) {
    return {
      totalAcceptedCount,
      timedAcceptedCount: 0,
      firstSolveMs: null,
      previousSolveMs: null,
      latestSolveMs: null,
      bestSolveMs: null,
      averageSolveMs: null,
      deltaFromPreviousMs: null,
      deltaFromPreviousPct: null,
      deltaFromFirstMs: null,
      deltaFromFirstPct: null,
      isLatestPersonalBest: false,
      status: 'no-data',
      summaryLabel: 'No timed accepted solves yet',
      history: [],
    }
  }

  let runningBest = Infinity
  let sumMs = 0
  const firstSolveMs = Math.round(timed[0]!.solveDurationMs)

  const history: TimedSolvePoint[] = timed.map((entry, idx) => {
    const duration = Math.round(entry.solveDurationMs)
    sumMs += duration

    const prevDuration = idx > 0 ? Math.round(timed[idx - 1]!.solveDurationMs) : null
    const deltaFromPreviousMs = prevDuration !== null ? duration - prevDuration : null
    const deltaFromPreviousPct = prevDuration !== null ? pctChange(duration, prevDuration) : null
    const deltaFromFirstMs = idx > 0 ? duration - firstSolveMs : null
    const deltaFromFirstPct = idx > 0 ? pctChange(duration, firstSolveMs) : null

    const isPersonalBest = duration <= runningBest
    if (duration < runningBest) runningBest = duration

    return {
      submissionId: entry.submissionId,
      submittedAt: entry.submittedAt,
      solveDurationMs: duration,
      attemptNumber: idx + 1,
      deltaFromPreviousMs,
      deltaFromPreviousPct,
      deltaFromFirstMs,
      deltaFromFirstPct,
      isPersonalBest,
      isRecall: Boolean(entry.isRecall),
      usedHint: Boolean(entry.usedHint),
      viewedSolution: Boolean(entry.viewedSolution),
    }
  })

  const latest = history[history.length - 1]!
  const previous = history.length >= 2 ? history[history.length - 2]! : null
  const bestSolveMs = runningBest
  const averageSolveMs = Math.round(sumMs / history.length)

  if (history.length === 1) {
    return {
      totalAcceptedCount,
      timedAcceptedCount: 1,
      firstSolveMs,
      previousSolveMs: null,
      latestSolveMs: latest.solveDurationMs,
      bestSolveMs,
      averageSolveMs,
      deltaFromPreviousMs: null,
      deltaFromPreviousPct: null,
      deltaFromFirstMs: null,
      deltaFromFirstPct: null,
      isLatestPersonalBest: true,
      status: 'baseline',
      summaryLabel: 'Baseline solve time recorded',
      history,
    }
  }

  const deltaFromPreviousMs = latest.deltaFromPreviousMs
  const deltaFromPreviousPct = latest.deltaFromPreviousPct
  const deltaFromFirstMs = latest.deltaFromFirstMs
  const deltaFromFirstPct = latest.deltaFromFirstPct

  let status: RetentionTimingStatus
  let summaryLabel: string

  if (deltaFromPreviousPct !== null && deltaFromPreviousPct <= -10) {
    status = 'strong'
    summaryLabel = 'Strong retention — faster than last solve'
  } else if (deltaFromPreviousPct !== null && deltaFromPreviousPct <= 15) {
    status = 'strong'
    summaryLabel = 'Strong retention — matched previous pace'
  } else if (deltaFromPreviousPct !== null && deltaFromPreviousPct <= 35) {
    status = 'steady'
    summaryLabel = 'Steady retention — slightly slower than last solve'
  } else {
    status = 'fading'
    summaryLabel = 'Retention slipping — took longer than last solve'
  }

  return {
    totalAcceptedCount,
    timedAcceptedCount: history.length,
    firstSolveMs,
    previousSolveMs: previous!.solveDurationMs,
    latestSolveMs: latest.solveDurationMs,
    bestSolveMs,
    averageSolveMs,
    deltaFromPreviousMs,
    deltaFromPreviousPct,
    deltaFromFirstMs,
    deltaFromFirstPct,
    isLatestPersonalBest: latest.solveDurationMs === bestSolveMs,
    status,
    summaryLabel,
    history,
  }
}
