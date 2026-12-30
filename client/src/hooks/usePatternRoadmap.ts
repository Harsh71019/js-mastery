import { useState, useEffect, useCallback } from 'react'
import { fetchWithRetry } from '@/utils/apiClient'
import type {
  FlashDrillDeckResponse,
  FlashDrillStats,
  PatternNodeId,
  PatternRoadmapData,
} from '@/types/patternRoadmap'

const DRILL_STATS_STORAGE_KEY = 'yeetcode:pattern-flash-drill-stats:v1'

const EMPTY_DRILL_STATS: FlashDrillStats = {
  totalAttempts: 0,
  patternCorrect: 0,
  dsCorrect: 0,
  fullCorrect: 0,
  totalElapsedSeconds: 0,
  currentStreak: 0,
  bestStreak: 0,
  byPattern: {},
}

const loadStoredDrillStats = (): FlashDrillStats => {
  try {
    const raw = window.localStorage.getItem(DRILL_STATS_STORAGE_KEY)
    if (!raw) return EMPTY_DRILL_STATS
    const parsed = JSON.parse(raw) as Partial<FlashDrillStats>
    return {
      totalAttempts: Number(parsed.totalAttempts ?? 0),
      patternCorrect: Number(parsed.patternCorrect ?? 0),
      dsCorrect: Number(parsed.dsCorrect ?? 0),
      fullCorrect: Number(parsed.fullCorrect ?? 0),
      totalElapsedSeconds: Number(parsed.totalElapsedSeconds ?? 0),
      currentStreak: Number(parsed.currentStreak ?? 0),
      bestStreak: Number(parsed.bestStreak ?? 0),
      byPattern: parsed.byPattern && typeof parsed.byPattern === 'object' ? parsed.byPattern : {},
    }
  } catch {
    return EMPTY_DRILL_STATS
  }
}

export interface UsePatternRoadmapResult {
  readonly roadmap: PatternRoadmapData | null
  readonly isLoading: boolean
  readonly error: string | null
  readonly refetch: () => void
}

export const usePatternRoadmap = (): UsePatternRoadmapResult => {
  const [roadmap, setRoadmap] = useState<PatternRoadmapData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  const refetch = useCallback(() => {
    setTick((n) => n + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setError(null)

    fetchWithRetry('/api/problems/patterns/roadmap', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load pattern roadmap (${res.status})`)
        return res.json() as Promise<{ success: boolean; data: PatternRoadmapData }>
      })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        setRoadmap(data)
        setIsLoading(false)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load pattern roadmap')
        setIsLoading(false)
      })

    return () => controller.abort()
  }, [tick])

  return { roadmap, isLoading, error, refetch }
}

export const fetchFlashDrillDeck = async (
  options: { count?: number; patternId?: PatternNodeId | 'all' } = {},
  signal?: AbortSignal,
): Promise<FlashDrillDeckResponse> => {
  const params = new URLSearchParams()
  if (options.count) params.set('count', String(options.count))
  if (options.patternId && options.patternId !== 'all') {
    params.set('patternId', options.patternId)
  }

  const res = await fetchWithRetry(`/api/problems/patterns/flash-drill?${params.toString()}`, {
    signal,
  })
  if (!res.ok) throw new Error(`Failed to load flash drill deck (${res.status})`)
  const payload = (await res.json()) as { success: boolean; data: FlashDrillDeckResponse }
  return payload.data
}

export interface RecordDrillAttemptInput {
  readonly patternId: PatternNodeId
  readonly patternCorrect: boolean
  readonly dsCorrect: boolean
  readonly elapsedSeconds: number
}

export const useFlashDrillStats = () => {
  const [stats, setStats] = useState<FlashDrillStats>(() => loadStoredDrillStats())

  const recordAttempt = useCallback((input: RecordDrillAttemptInput) => {
    setStats((prev) => {
      const fullCorrect = input.patternCorrect && input.dsCorrect
      const nextStreak = fullCorrect ? prev.currentStreak + 1 : 0
      const existingPattern = prev.byPattern[input.patternId] ?? {
        attempts: 0,
        patternCorrect: 0,
        dsCorrect: 0,
        fullCorrect: 0,
      }

      const next: FlashDrillStats = {
        totalAttempts: prev.totalAttempts + 1,
        patternCorrect: prev.patternCorrect + (input.patternCorrect ? 1 : 0),
        dsCorrect: prev.dsCorrect + (input.dsCorrect ? 1 : 0),
        fullCorrect: prev.fullCorrect + (fullCorrect ? 1 : 0),
        totalElapsedSeconds: prev.totalElapsedSeconds + Math.max(0, input.elapsedSeconds),
        currentStreak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        byPattern: {
          ...prev.byPattern,
          [input.patternId]: {
            attempts: existingPattern.attempts + 1,
            patternCorrect: existingPattern.patternCorrect + (input.patternCorrect ? 1 : 0),
            dsCorrect: existingPattern.dsCorrect + (input.dsCorrect ? 1 : 0),
            fullCorrect: existingPattern.fullCorrect + (fullCorrect ? 1 : 0),
          },
        },
      }

      try {
        window.localStorage.setItem(DRILL_STATS_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage quota errors
      }
      return next
    })
  }, [])

  const resetStats = useCallback(() => {
    setStats(EMPTY_DRILL_STATS)
    try {
      window.localStorage.removeItem(DRILL_STATS_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }, [])

  const recognitionAccuracyPct =
    stats.totalAttempts > 0 ? Math.round((stats.fullCorrect / stats.totalAttempts) * 100) : null
  const patternAccuracyPct =
    stats.totalAttempts > 0 ? Math.round((stats.patternCorrect / stats.totalAttempts) * 100) : null
  const avgSeconds =
    stats.totalAttempts > 0
      ? Number((stats.totalElapsedSeconds / stats.totalAttempts).toFixed(1))
      : null

  return {
    stats,
    recognitionAccuracyPct,
    patternAccuracyPct,
    avgSeconds,
    recordAttempt,
    resetStats,
  }
}
