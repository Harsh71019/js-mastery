import { useState, useEffect } from 'react'
import type { AnyProblem } from '@/types/problem'
import { fetchWithRetry } from '@/utils/apiClient'

interface ProblemPayload {
  readonly problem: AnyProblem
  readonly prevId: string | null
  readonly nextId: string | null
}

interface CacheEntry {
  readonly payload: ProblemPayload
  readonly expiresAt: number
}

const CACHE_TTL_MS = 30_000
const problemCache = new Map<string, CacheEntry>()
const inFlightRequests = new Map<string, Promise<ProblemPayload>>()

const fetchProblemDeduped = (id: string): Promise<ProblemPayload> => {
  const cached = problemCache.get(id)
  if (cached && Date.now() < cached.expiresAt) {
    return Promise.resolve(cached.payload)
  }

  const existing = inFlightRequests.get(id)
  if (existing) return existing

  const request = fetchWithRetry(`/api/problems/${encodeURIComponent(id)}`)
    .then((response) => {
      if (response.status === 404) throw new Error('not_found')
      if (!response.ok) throw new Error(`Server error: ${response.status}`)
      return response.json() as Promise<{
        success: boolean
        data: AnyProblem & { prevId: string | null; nextId: string | null }
      }>
    })
    .then(({ data }) => {
      const { prevId, nextId, ...rest } = data
      const payload: ProblemPayload = {
        problem: rest as AnyProblem,
        prevId,
        nextId,
      }
      problemCache.set(id, { payload, expiresAt: Date.now() + CACHE_TTL_MS })
      return payload
    })
    .finally(() => {
      inFlightRequests.delete(id)
    })

  inFlightRequests.set(id, request)
  return request
}

interface ProblemFetchState {
  readonly fetchedId: string | null
  readonly problem: AnyProblem | null
  readonly prevId: string | null
  readonly nextId: string | null
  readonly error: string | null
}

interface UseProblemResult {
  readonly problem: AnyProblem | null
  readonly prevId: string | null
  readonly nextId: string | null
  readonly isLoading: boolean
  readonly error: string | null
}

export const useProblem = (id: string): UseProblemResult => {
  const [state, setState] = useState<ProblemFetchState>({
    fetchedId: null,
    problem: null,
    prevId: null,
    nextId: null,
    error: null,
  })

  useEffect(() => {
    if (!id) return

    let cancelled = false

    fetchProblemDeduped(id)
      .then((payload) => {
        if (cancelled) return
        setState({
          fetchedId: id,
          problem: payload.problem,
          prevId: payload.prevId,
          nextId: payload.nextId,
          error: null,
        })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setState({
          fetchedId: id,
          problem: null,
          prevId: null,
          nextId: null,
          error: err instanceof Error ? err.message : 'Failed to load problem',
        })
      })

    return () => {
      cancelled = true
    }
  }, [id])

  if (!id) {
    return { problem: null, prevId: null, nextId: null, isLoading: false, error: 'not_found' }
  }

  if (state.fetchedId !== id) {
    return { problem: null, prevId: null, nextId: null, isLoading: true, error: null }
  }

  return {
    problem: state.problem,
    prevId: state.prevId,
    nextId: state.nextId,
    isLoading: false,
    error: state.error,
  }
}
