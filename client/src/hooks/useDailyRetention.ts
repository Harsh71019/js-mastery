import { useState, useEffect, useCallback } from 'react'
import { fetchWithRetry } from '@/utils/apiClient'
import type { DailyRetentionSummary } from '@/types/daily'

interface UseDailyRetentionResult {
  readonly retention: DailyRetentionSummary | null
  readonly isLoading: boolean
  readonly error:     string | null
  readonly refresh:   () => void
}

export const useDailyRetention = (): UseDailyRetentionResult => {
  const [retention, setRetention] = useState<DailyRetentionSummary | null>(null)
  const [isLoading, setLoading]   = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [tick, setTick]           = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    fetchWithRetry('/api/daily/retention', { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`Server error: ${r.status}`)
        return r.json() as Promise<{ success: boolean; data: DailyRetentionSummary }>
      })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        setRetention(data)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load retention telemetry')
        setLoading(false)
      })

    return () => controller.abort()
  }, [tick])

  const refresh = useCallback(() => {
    setLoading(true)
    setError(null)
    setTick((t) => t + 1)
  }, [])

  return { retention, isLoading, error, refresh }
}
