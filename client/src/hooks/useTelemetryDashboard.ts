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
    readonly complexityAccuracyRate?: number
    readonly followUpPassRate?: number
  }
  readonly complexity?: {
    readonly totalGraded: number
    readonly bothCorrect: number
    readonly timeCorrect: number
    readonly spaceCorrect: number
    readonly accuracyRate: number
    readonly timeAccuracyRate: number
    readonly spaceAccuracyRate: number
  }
  readonly followUps?: {
    readonly totalUnlocked: number
    readonly totalAttemptedSessions: number
    readonly totalAttempts: number
    readonly totalPassed: number
    readonly sessionsPassed: number
    readonly passRate: number
    readonly completionRate: number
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
    readonly followUpAttempts?: number
    readonly followUpSolved?: boolean
  }[]
}

export const useTelemetryDashboard = () => {
  const [data, setData] = useState<TelemetryDashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setError(null)

    fetchWithRetry('/api/telemetry/dashboard', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Server error: ${res.status}`)
        return res.json() as Promise<{ success: boolean; data: TelemetryDashboardData }>
      })
      .then((json) => {
        if (controller.signal.aborted) return
        setData(json.data)
        setIsLoading(false)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load telemetry')
        setIsLoading(false)
      })

    return () => {
      controller.abort()
    }
  }, [tick])

  const refetch = useCallback(() => {
    setTick((t) => t + 1)
  }, [])

  return { data, isLoading, error, refetch }
}
