import { useState, useEffect, useCallback } from 'react'
import { fetchWithRetry } from '@/utils/apiClient'

export type TelemetryRangeFilter = '7d' | '30d' | '90d' | 'all'

export interface TelemetryFilterParams {
  readonly range?: TelemetryRangeFilter
  readonly difficulty?: string
  readonly pattern?: string
  readonly mode?: string
  readonly problemType?: string
}

export interface PhaseTimingBucket {
  readonly sampleCount: number
  readonly planMs: number
  readonly draftMs: number
  readonly debugMs: number
  readonly planPct: number
  readonly draftPct: number
  readonly debugPct: number
}

export interface CoachRecommendation {
  readonly id: string
  readonly severity: 'high' | 'medium' | 'info'
  readonly title: string
  readonly detail: string
  readonly actionLabel: string
  readonly actionPath: string
}

export interface TelemetryDashboardData {
  readonly solvedProblemsCount: number
  readonly availableFilters?: {
    readonly patterns: readonly string[]
    readonly difficulties: readonly string[]
    readonly problemTypes: readonly string[]
  }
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
    readonly medianSolutionPeekMs?: number | null
    readonly edgeCaseFailureRate?: number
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
    readonly ruleVersion?: string
    readonly totalSolvedSessions: number
    readonly independent: number
    readonly hintAssisted: number
    readonly solutionPeeked: number
    readonly honest?: {
      readonly independent: number
      readonly assisted: number
      readonly ineligibleMode: number
      readonly unverified: number
      readonly unknown: number
      readonly notPassed: number
      readonly legacyHistorical: number
    }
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
  readonly phaseTiming?: {
    readonly overall: PhaseTimingBucket
    readonly byDifficulty: readonly (PhaseTimingBucket & { readonly difficulty: string })[]
  }
  readonly failureSplit?: {
    readonly classifiedTotal: number
    readonly coreLogicCount: number
    readonly midTestCount: number
    readonly edgeCaseCount: number
    readonly coreLogicRate: number
    readonly midTestRate: number
    readonly edgeCaseRate: number
    readonly avgPassedPctOnFail: number
  }
  readonly confidenceCalibration?: {
    readonly totalRated: number
    readonly falseConfidenceCount: number
    readonly underConfidentCount: number
    readonly calibratedCount: number
    readonly calibrationScore: number
    readonly byLevel: readonly {
      readonly level: 'shaky' | 'solid' | 'mastered'
      readonly count: number
      readonly soloRate: number
      readonly avgSolveMs: number | null
      readonly recallSuccessRate: number | null
    }[]
  }
  readonly codeChurn?: {
    readonly avgChurnRatio: number
    readonly avgPeakToFinalRatio: number
    readonly avgBacktrackPct: number
    readonly totalCharsTyped: number
    readonly totalCharsDeleted: number
    readonly totalUndos: number
    readonly avgCodeLines: number
  }
  readonly learningAidRoi?: {
    readonly thinkingTimeMsTotal: number
    readonly simulationTimeMsTotal: number
    readonly solutionTimeMsTotal: number
    readonly pureCodingMs: number
    readonly codingPct: number
    readonly notesOpenedCount: number
    readonly customTestSessionsCount: number
    readonly firstTryRateWithCustomTests: number
    readonly firstTryRateWithoutCustomTests: number
  }
  readonly practiceVsRecall?: {
    readonly practice: {
      readonly sessions: number
      readonly solved: number
      readonly soloRate: number
      readonly avgSolveMs: number | null
    }
    readonly recall: {
      readonly sessions: number
      readonly solved: number
      readonly soloRate: number
      readonly avgSolveMs: number | null
    }
    readonly speedupPct: number | null
  }
  readonly difficultyBreakdown?: readonly {
    readonly difficulty: string
    readonly sessions: number
    readonly solved: number
    readonly abandoned: number
    readonly abandonRate: number
    readonly soloRate: number
    readonly avgSolveMs: number | null
    readonly targetBenchmarkMs: number
    readonly onPace: boolean | null
    readonly avgPersistenceMs: number | null
  }[]
  readonly abandonedQueue?: readonly {
    readonly problemId: string
    readonly problemTitle: string
    readonly difficulty: string
    readonly patternTag: string
    readonly totalActiveMs: number
    readonly attempts: number
    readonly lastAttemptAt: string
  }[]
  readonly persistence?: {
    readonly medianFirstHintMs: number | null
    readonly medianSolutionPeekMs: number | null
    readonly avgLongestPauseMs: number | null
    readonly totalStalls: number
    readonly avgErrorRecoveryMs: number | null
  }
  readonly convergence?: {
    readonly oneShotCount: number
    readonly steadyCount: number
    readonly thrashingCount: number
    readonly avgRunsToPass: number | null
  }
  readonly fatigueCurve?: readonly {
    readonly bucket: string
    readonly sessions: number
    readonly solved: number
    readonly solveRate: number
    readonly soloRate: number
    readonly runPassRate: number
  }[]
  readonly jsIdioms?: readonly { readonly idiom: string; readonly count: number }[]
  readonly consoleLogsLeftCount?: number
  readonly modeBreakdown?: readonly {
    readonly problemType: string
    readonly sessions: number
    readonly solved: number
    readonly soloRate: number
    readonly activeMinutes: number
  }[]
  readonly mockReadiness?: {
    readonly totalMocks: number
    readonly completedMocks: number
    readonly avgOverallScore: number | null
    readonly latestRecommendation: string | null
    readonly rubricAvg: {
      readonly problemSolving: number
      readonly codingExecution: number
      readonly edgeCaseRigor: number
      readonly independence: number
      readonly timeManagement: number
    }
    readonly scoreTrend: readonly {
      readonly sessionId: string
      readonly date: string
      readonly mode: string
      readonly overallScore: number
      readonly hireRecommendation: string
      readonly problemsSolved: number
      readonly totalProblems: number
    }[]
    readonly pressureVsPractice: {
      readonly mockIndependenceScore: number | null
      readonly practiceSoloRate: number
      readonly mockAvgThinkMs: number | null
      readonly practiceMedianThinkMs: number | null
    }
  }
  readonly weeklyDigest?: {
    readonly current: {
      readonly sessions: number
      readonly activeMinutes: number
      readonly solved: number
      readonly soloRate: number
      readonly avgSolveMs: number | null
      readonly complexityAccuracyRate: number
    }
    readonly previous: {
      readonly sessions: number
      readonly activeMinutes: number
      readonly solved: number
      readonly soloRate: number
      readonly avgSolveMs: number | null
      readonly complexityAccuracyRate: number
    }
    readonly deltas: {
      readonly activeMinutes: number
      readonly solved: number
      readonly soloRate: number
      readonly avgSolveMs: number | null
      readonly complexityAccuracyRate: number
    }
  }
  readonly nextFocusCoach?: readonly CoachRecommendation[]
  readonly recentSessions: readonly {
    readonly sessionId: string
    readonly problemId: string
    readonly problemTitle: string
    readonly category: string
    readonly difficulty: string
    readonly patternTag: string
    readonly problemType?: string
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
    readonly isLegacyIndependence?: boolean
    readonly independenceRuleVersion?: string | null
    readonly independenceStatus?: string
    readonly executionAuthority?: string
    readonly declaredNoOutsideHelp?: boolean | null
    readonly bestRuntimeMs: number | null
    readonly confidence: string | null
    readonly followUpAttempts?: number
    readonly followUpSolved?: boolean
  }[]
}

export const useTelemetryDashboard = (filters?: TelemetryFilterParams) => {
  const [data, setData] = useState<TelemetryDashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  const range = filters?.range ?? 'all'
  const difficulty = filters?.difficulty ?? 'all'
  const pattern = filters?.pattern ?? 'all'
  const mode = filters?.mode ?? 'all'
  const problemType = filters?.problemType ?? 'all'

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setError(null)

    const params = new URLSearchParams()
    if (range !== 'all') params.set('range', range)
    if (difficulty !== 'all') params.set('difficulty', difficulty)
    if (pattern !== 'all') params.set('pattern', pattern)
    if (mode !== 'all') params.set('mode', mode)
    if (problemType !== 'all') params.set('problemType', problemType)
    const qs = params.toString()
    const url = qs ? `/api/telemetry/dashboard?${qs}` : '/api/telemetry/dashboard'

    fetchWithRetry(url, { signal: controller.signal })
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
  }, [tick, range, difficulty, pattern, mode, problemType])

  const refetch = useCallback(() => {
    setTick((t) => t + 1)
  }, [])

  return { data, isLoading, error, refetch }
}
