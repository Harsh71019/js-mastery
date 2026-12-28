import { useState, useEffect } from 'react'
import type { AnyProblem } from '@/types/problem'
import { fetchWithRetry } from '@/utils/apiClient'

interface UseProblemResult {
  readonly problem: AnyProblem | null
  readonly prevId: string | null
  readonly nextId: string | null
  readonly isLoading: boolean
  readonly error: string | null
}

export const useProblem = (id: string): UseProblemResult => {
  const [problem, setProblem] = useState<AnyProblem | null>(null)
  const [prevId, setPrevId] = useState<string | null>(null)
  const [nextId, setNextId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) {
      setIsLoading(false)
      setError('not_found')
      return
    }

    const controller = new AbortController()
    setIsLoading(true)
    setError(null)

    fetchWithRetry(`/api/problems/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((response) => {
        if (response.status === 404) throw new Error('not_found')
        if (!response.ok) throw new Error(`Server error: ${response.status}`)
        return response.json() as Promise<{ success: boolean; data: AnyProblem & { prevId: string | null; nextId: string | null } }>
      })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        const { prevId: prev, nextId: next, ...rest } = data
        setProblem(rest as AnyProblem)
        setPrevId(prev)
        setNextId(next)
        setIsLoading(false)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load problem')
        setIsLoading(false)
      })

    return () => { controller.abort() }
  }, [id])

  return { problem, prevId, nextId, isLoading, error }
}
