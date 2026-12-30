import { useState, useEffect, useCallback } from 'react'
import type { Verdict } from '@/runner/executor'

export type RetentionTimingStatus =
  | 'no-data'
  | 'baseline'
  | 'strong'
  | 'steady'
  | 'fading'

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

export interface SubmissionSummary {
  readonly submissionId: string
  readonly verdict: Verdict | string
  readonly executionTimeMs?: number | null
  readonly cpuTimeMs?: number | null
  readonly memoryBytes?: number | null
  readonly memoryUsageMb?: number | null
  readonly beatsRuntime?: number | null
  readonly beatsMemory?: number | null
  readonly solveDurationMs?: number | null
  readonly isRecall?: boolean | null
  readonly usedHint?: boolean | null
  readonly viewedSolution?: boolean | null
  readonly usedMentor?: boolean | null
  readonly submittedAt: string
  readonly problemId: string
}

interface UseSubmissionsResult {
  readonly submissions: readonly SubmissionSummary[]
  readonly retentionComparison: SolveRetentionSummary | null
  readonly isLoading: boolean
  readonly error: string | null
  readonly refetch: () => void
}

export const useSubmissions = (problemId: string): UseSubmissionsResult => {
  const [submissions, setSubmissions] = useState<readonly SubmissionSummary[]>([])
  const [retentionComparison, setRetentionComparison] = useState<SolveRetentionSummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false

    fetch(`/api/submissions/${encodeURIComponent(problemId)}`)
      .then((r) => {
        if (!r.ok) throw new Error(`Server error: ${r.status}`)
        return r.json() as Promise<{
          success: boolean
          data: {
            submissions: SubmissionSummary[]
            retentionComparison?: SolveRetentionSummary
          }
        }>
      })
      .then(({ data }) => {
        if (cancelled) return
        setSubmissions(data?.submissions ?? [])
        setRetentionComparison(data?.retentionComparison ?? null)
        setIsLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Failed to load submissions')
        setIsLoading(false)
      })

    return () => { cancelled = true }
  }, [problemId, tick])

  const refetch = useCallback(() => {
    setIsLoading(true)
    setError(null)
    setTick((t) => t + 1)
  }, [])

  return { submissions, retentionComparison, isLoading, error, refetch }
}
