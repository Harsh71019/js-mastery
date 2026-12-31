import { useCallback, useEffect, useState } from 'react'
import { fetchWithRetry } from '@/utils/apiClient'
import type {
  CreateTargetPlanRequest,
  TargetStudyPlan,
  UpdateTargetPlanRequest,
} from '@/types/targetStudyPlan'

interface ApiEnvelope<T> {
  success: boolean
  data: T
  error?: string
}

const parseJson = async <T>(res: Response): Promise<T> => {
  const payload = (await res.json()) as ApiEnvelope<T>
  if (!res.ok || !payload.success) {
    throw new Error(payload.error || `Request failed (${res.status})`)
  }
  return payload.data
}

export const getActiveTargetPlanApi = async (): Promise<TargetStudyPlan | null> => {
  const res = await fetchWithRetry('/api/study-plans/custom/active')
  return parseJson<TargetStudyPlan | null>(res)
}

export const createTargetPlanApi = async (
  body: CreateTargetPlanRequest,
): Promise<TargetStudyPlan> => {
  const res = await fetchWithRetry('/api/study-plans/custom', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return parseJson<TargetStudyPlan>(res)
}

export const updateTargetPlanApi = async (
  planId: string,
  body: UpdateTargetPlanRequest,
): Promise<TargetStudyPlan> => {
  const res = await fetchWithRetry(`/api/study-plans/custom/${encodeURIComponent(planId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return parseJson<TargetStudyPlan>(res)
}

export const rebalanceTargetPlanApi = async (
  planId: string | 'active',
  reason?: 'manual' | 'missed_days' | 'ahead_of_schedule',
): Promise<TargetStudyPlan> => {
  const endpoint =
    planId === 'active'
      ? '/api/study-plans/custom/active/rebalance'
      : `/api/study-plans/custom/${encodeURIComponent(planId)}/rebalance`
  const res = await fetchWithRetry(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reason ? { reason } : {}),
  })
  return parseJson<TargetStudyPlan>(res)
}

export const archiveTargetPlanApi = async (
  planId: string,
): Promise<{ planId: string; archived: boolean }> => {
  const res = await fetchWithRetry(`/api/study-plans/custom/${encodeURIComponent(planId)}`, {
    method: 'DELETE',
  })
  return parseJson<{ planId: string; archived: boolean }>(res)
}

export const useActiveTargetStudyPlan = () => {
  const [plan, setPlan] = useState<TargetStudyPlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mutating, setMutating] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getActiveTargetPlanApi()
      setPlan(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load custom study plan')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const createPlan = useCallback(async (body: CreateTargetPlanRequest) => {
    setMutating(true)
    setError(null)
    try {
      const created = await createTargetPlanApi(body)
      setPlan(created)
      return created
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate study plan'
      setError(message)
      throw err
    } finally {
      setMutating(false)
    }
  }, [])

  const updatePlan = useCallback(async (planId: string, body: UpdateTargetPlanRequest) => {
    setMutating(true)
    setError(null)
    try {
      const updated = await updateTargetPlanApi(planId, body)
      setPlan(updated)
      return updated
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update study plan'
      setError(message)
      throw err
    } finally {
      setMutating(false)
    }
  }, [])

  const rebalancePlan = useCallback(
    async (planId: string | 'active' = 'active') => {
      setMutating(true)
      setError(null)
      try {
        const updated = await rebalanceTargetPlanApi(planId)
        setPlan(updated)
        return updated
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to rebalance schedule'
        setError(message)
        throw err
      } finally {
        setMutating(false)
      }
    },
    [],
  )

  const archivePlan = useCallback(async (planId: string) => {
    setMutating(true)
    setError(null)
    try {
      await archiveTargetPlanApi(planId)
      setPlan(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to archive study plan'
      setError(message)
      throw err
    } finally {
      setMutating(false)
    }
  }, [])

  return {
    plan,
    loading,
    error,
    mutating,
    refresh,
    createPlan,
    updatePlan,
    rebalancePlan,
    archivePlan,
  }
}
