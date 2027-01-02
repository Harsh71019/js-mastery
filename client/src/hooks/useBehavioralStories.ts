import { useCallback, useEffect, useState } from 'react'
import { fetchWithRetry } from '@/utils/apiClient'
import type {
  BehavioralStoriesResponse,
  BehavioralStory,
  BehavioralVaultSummary,
  CreateBehavioralStoryPayload,
  PracticeBehavioralStoryResponse,
  RecallOutcome,
  UpdateBehavioralStoryPayload,
} from '@/types/behavioralStory'

const EMPTY_SUMMARY: BehavioralVaultSummary = {
  totalStories: 0,
  dueCount: 0,
  practicedStories: 0,
  totalPractices: 0,
  coveredThemesCount: 0,
  themeCounts: {
    Conflict: 0,
    Ambiguity: 0,
    Failure: 0,
    Ownership: 0,
    'Trade-off': 0,
    Mentorship: 0,
  },
}

const extractErrorMessage = async (res: Response, fallback: string): Promise<string> => {
  try {
    const body = (await res.json()) as { error?: string; message?: string }
    return body.error || body.message || fallback
  } catch {
    return fallback
  }
}

export const useBehavioralStories = () => {
  const [stories, setStories] = useState<BehavioralStory[]>([])
  const [summary, setSummary] = useState<BehavioralVaultSummary>(EMPTY_SUMMARY)
  const [today, setToday] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(true)
  const [mutating, setMutating] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const loadStories = useCallback(async (signal?: AbortSignal) => {
    try {
      setError(null)
      const res = await fetchWithRetry('/api/behavioral-stories', { signal })
      if (!res.ok) {
        throw new Error(await extractErrorMessage(res, 'Failed to load behavioral stories'))
      }
      const json = (await res.json()) as { data: BehavioralStoriesResponse }
      if (!signal?.aborted) {
        setStories(json.data.stories)
        setSummary(json.data.summary)
        setToday(json.data.today)
      }
    } catch (err) {
      if (signal?.aborted) return
      setError(err instanceof Error ? err.message : 'Failed to load behavioral stories')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void loadStories(controller.signal)
    return () => controller.abort()
  }, [loadStories])

  const createStory = useCallback(
    async (payload: CreateBehavioralStoryPayload): Promise<BehavioralStory> => {
      setMutating(true)
      setError(null)
      try {
        const res = await fetchWithRetry('/api/behavioral-stories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (!res.ok) {
          throw new Error(await extractErrorMessage(res, 'Failed to create story'))
        }
        const json = (await res.json()) as { data: BehavioralStory }
        await loadStories()
        return json.data
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to create story'
        setError(msg)
        throw new Error(msg)
      } finally {
        setMutating(false)
      }
    },
    [loadStories],
  )

  const updateStory = useCallback(
    async (
      storyId: string,
      payload: UpdateBehavioralStoryPayload,
    ): Promise<BehavioralStory> => {
      setMutating(true)
      setError(null)
      try {
        const res = await fetchWithRetry(
          `/api/behavioral-stories/${encodeURIComponent(storyId)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          },
        )
        if (!res.ok) {
          throw new Error(await extractErrorMessage(res, 'Failed to update story'))
        }
        const json = (await res.json()) as { data: BehavioralStory }
        await loadStories()
        return json.data
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update story'
        setError(msg)
        throw new Error(msg)
      } finally {
        setMutating(false)
      }
    },
    [loadStories],
  )

  const deleteStory = useCallback(
    async (storyId: string): Promise<void> => {
      setMutating(true)
      setError(null)
      try {
        const res = await fetchWithRetry(
          `/api/behavioral-stories/${encodeURIComponent(storyId)}`,
          { method: 'DELETE' },
        )
        if (!res.ok) {
          throw new Error(await extractErrorMessage(res, 'Failed to delete story'))
        }
        await loadStories()
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete story'
        setError(msg)
        throw new Error(msg)
      } finally {
        setMutating(false)
      }
    },
    [loadStories],
  )

  const recordPractice = useCallback(
    async (
      storyId: string,
      outcome: RecallOutcome,
      durationSeconds?: number,
    ): Promise<PracticeBehavioralStoryResponse> => {
      setMutating(true)
      setError(null)
      try {
        const res = await fetchWithRetry(
          `/api/behavioral-stories/${encodeURIComponent(storyId)}/practice`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              outcome,
              ...(durationSeconds !== undefined ? { durationSeconds } : {}),
            }),
          },
        )
        if (!res.ok) {
          throw new Error(await extractErrorMessage(res, 'Failed to record practice'))
        }
        const json = (await res.json()) as { data: PracticeBehavioralStoryResponse }
        await loadStories()
        return json.data
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to record practice'
        setError(msg)
        throw new Error(msg)
      } finally {
        setMutating(false)
      }
    },
    [loadStories],
  )

  return {
    stories,
    summary,
    today,
    loading,
    mutating,
    error,
    refetch: () => loadStories(),
    createStory,
    updateStory,
    deleteStory,
    recordPractice,
  }
}
