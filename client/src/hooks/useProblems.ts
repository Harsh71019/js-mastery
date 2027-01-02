import { useState, useEffect } from 'react'
import type { ProblemSummary, Pagination, Difficulty, CategorySlug, ProblemType, CompanyRecency } from '@/types/problem'

export interface ProblemFilters {
  readonly search:      string
  readonly difficulty:  Difficulty | 'all'
  readonly category:    CategorySlug | 'all'
  readonly type:        ProblemType | 'all' | 'quiz' | 'practice'
  readonly status?: 'all' | 'solved' | 'unsolved'
  readonly patternTag?: string
  readonly collectionId?: string
  readonly company?: string
  readonly recency?: CompanyRecency | 'all'
  readonly sort?: 'default' | 'frequency' | 'recency'
  readonly studyListId?: string
}

interface UseProblemsResult {
  readonly problems: readonly ProblemSummary[]
  readonly pagination: Pagination
  readonly isLoading: boolean
  readonly error: string | null
}

const DEFAULT_PAGINATION: Pagination = { page: 1, limit: 20, total: 0, totalPages: 0 }

const buildQuery = (filters: ProblemFilters, page: number): string => {
  const params = new URLSearchParams({ page: String(page), limit: '20' })
  if (filters.search)                         params.set('search', filters.search)
  if (filters.difficulty !== 'all')           params.set('difficulty', filters.difficulty)
  if (filters.category !== 'all')             params.set('category', filters.category)
  if (filters.type && filters.type !== 'all') params.set('type', filters.type)
  if (filters.status && filters.status !== 'all') params.set('status', filters.status)
  if (filters.patternTag)                     params.set('patternTag', filters.patternTag)
  if (filters.collectionId)                   params.set('collectionId', filters.collectionId)
  if (filters.company)                        params.set('company', filters.company)
  if (filters.recency && filters.recency !== 'all') params.set('recency', filters.recency)
  if (filters.sort && filters.sort !== 'default')   params.set('sort', filters.sort)
  if (filters.studyListId)                    params.set('studyListId', filters.studyListId)
  return params.toString()
}

export const useProblems = (filters: ProblemFilters, page = 1, enabled = true): UseProblemsResult => {
  const [response, setResponse] = useState<{
    query: string
    problems?: ProblemSummary[]
    pagination?: Pagination
    error?: string
  }>()
  const query = buildQuery(filters, page)
  const hasSearch = Boolean(filters.search)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/problems?${query}`, { signal: controller.signal })
        .then((result) => {
          if (!result.ok) throw new Error(`Server error: ${result.status}`)
          return result.json() as Promise<{ data: ProblemSummary[]; pagination: Pagination }>
        })
        .then(({ data, pagination }) => {
          if (!controller.signal.aborted) setResponse({ query, problems: data, pagination })
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setResponse({ query, error: error instanceof Error ? error.message : 'Failed to load problems' })
          }
        })
    }, hasSearch ? 200 : 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [enabled, hasSearch, query])

  const current = enabled && response?.query === query ? response : undefined
  return {
    problems: current?.problems ?? [],
    pagination: current?.pagination ?? DEFAULT_PAGINATION,
    isLoading: enabled && current === undefined,
    error: current?.error ?? null,
  }
}
