import { useState, useEffect, useCallback } from 'react'
import { fetchWithRetry } from '@/utils/apiClient'

export interface TelemetryDashboardData {
  readonly solvedProblemsCount: number
  readonly overview: {
    readonly totalSessions: number
    readonly totalActiveMs: number
    readonly totalActiveMinutes: number
    readonly avgSolveTimeMs: number | null
    readonly medianSolveTimeMs: number | null
    readonly medianThinkTimeMs: number | null
    readonly avgTimeToFirstRunMs: number | null
    readonly independentSolveRate: number
    readonly firstTryRate: number
    readonly acceptanceRate: number
    readonly focusScore: number
    readonly avgTabSwitchesPerSession: number
    readonly pasteRatio: number
    readonly totalSubmissions: number
    readonly totalRuns: number
    readonly totalSubmitsFromSessions: number
    readonly totalKeystrokes: number
    readonly totalPastes: number
    readonly totalResets: number
    readonly totalFormats: number
    readonly totalCustomCases: number
    readonly totalMentorOpens: number
  }
  readonly independence: {
    readonly totalSolvedSessions: number
    readonly independent: number
    readonly hintAssisted: number
    readonly solutionPeeked: number
  }
  readonly errorDna: readonly { readonly type: string; readonly count: number }[]
  readonly patternBreakdown: readonly {
    readonly patternTag: string
    readonly category: string
    readonly sessions: number
    readonly uniqueProblems: number
    readonly solved: number
    readonly independentRate: number
    readonly solutionPeekRate: number
    readonly avgActiveMs: number
    readonly failRate: number
    readonly struggleScore: number
  }[]
  readonly dailyTrend: readonly {
    readonly date: string
    readonly sessions: number
    readonly activeMinutes: number
    readonly solved: number
    readonly independent: number
    readonly runs: number
    readonly submits: number
  }[]
  readonly hourlyPerformance: readonly {
    readonly hour: number
    readonly sessions: number
    readonly solved: number
    readonly activeMinutes: number
    readonly submissions: number
    readonly acceptedSubmissions: number
    readonly acceptanceRate: number
  }[]
  readonly reflections: {
    readonly confidence: { readonly shaky: number; readonly solid: number; readonly mastered: number }
    readonly perceivedDifficulty: { readonly easy: number; readonly fair: number; readonly hard: number }
    readonly approach: { readonly optimal: number; readonly 'brute-force': number; readonly 'needed-hint': number }
  }
  readonly recentSessions: readonly {
    readonly sessionId: string
    readonly problemId: string
    readonly problemTitle: string
    readonly category: string
    readonly difficulty: string
    readonly patternTag: string
    readonly mode: string
    readonly startedAt: string
    readonly activeDurationMs: number
    readonly firstKeystrokeMs: number | null
    readonly runCount: number
    readonly submitCount: number
    readonly keystrokeCount: number
    readonly tabSwitchCount: number
    readonly viewedSolution: boolean
    readonly openedSkeletonHint: boolean
    readonly solved: boolean
    readonly solvedIndependently: boolean
    readonly bestRuntimeMs: number | null
    readonly confidence: string | null
  }[]
}

export const useTelemetryDashboard = () => {
  const [data, setData] = useState<TelemetryDashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const [loadedTick, setLoadedTick] = useState(-1)

  useEffect(() => {
    const controller = new AbortController()

    fetchWithRetry('/api/telemetry/dashboard', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Server error: ${res.status}`)
        return res.json() as Promise<{ success: boolean; data: TelemetryDashboardData }>
      })
      .then((json) => {
        if (controller.signal.aborted) return
        setData(json.data)
        setError(null)
        setLoadedTick(tick)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load telemetry')
        setLoadedTick(tick)
      })

    return () => {
      controller.abort()
    }
  }, [tick])

  const refetch = useCallback(() => {
    setTick((t) => t + 1)
  }, [])

  const isLoading = loadedTick !== tick

  return { data, isLoading, error: isLoading ? null : error, refetch }
}
