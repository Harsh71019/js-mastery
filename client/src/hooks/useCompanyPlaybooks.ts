import { useEffect, useState } from 'react'
import type {
  CompanyPlaybookDetail,
  CompanyPlaybookSummary,
  PlaybookSortMode,
  RecencyFilter,
} from '@/types/companyPlaybook'

interface PlaybooksListState {
  readonly playbooks: readonly CompanyPlaybookSummary[]
  readonly isLoading: boolean
  readonly error: string | null
}

export const useCompanyPlaybooks = (): PlaybooksListState => {
  const [state, setState] = useState<PlaybooksListState>({
    playbooks: [],
    isLoading: true,
    error: null,
  })

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/problems/company-playbooks', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load company playbooks (${res.status})`)
        return res.json() as Promise<{ data: CompanyPlaybookSummary[] }>
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setState({ playbooks: data, isLoading: false, error: null })
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            playbooks: [],
            isLoading: false,
            error: err instanceof Error ? err.message : 'Failed to load company playbooks',
          })
        }
      })
    return () => controller.abort()
  }, [])

  return state
}

interface PlaybookDetailFilters {
  readonly recency: RecencyFilter
  readonly difficulty: string
  readonly sort: PlaybookSortMode
}

interface PlaybookDetailState {
  readonly playbook: CompanyPlaybookDetail | null
  readonly isLoading: boolean
  readonly error: string | null
}

export const useCompanyPlaybook = (
  slug: string | undefined,
  filters: PlaybookDetailFilters,
): PlaybookDetailState => {
  const [response, setResponse] = useState<{
    key: string
    playbook?: CompanyPlaybookDetail
    error?: string
  }>()

  const params = new URLSearchParams()
  if (filters.recency !== 'all') params.set('recency', filters.recency)
  if (filters.difficulty !== 'all') params.set('difficulty', filters.difficulty)
  params.set('sort', filters.sort)
  const query = params.toString()
  const requestKey = slug ? `${slug}?${query}` : ''

  useEffect(() => {
    if (!slug) return
    const controller = new AbortController()
    fetch(`/api/problems/company-playbooks/${encodeURIComponent(slug)}?${query}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (res.status === 404) throw new Error('Company playbook not found')
        if (!res.ok) throw new Error(`Failed to load playbook (${res.status})`)
        return res.json() as Promise<{ data: CompanyPlaybookDetail }>
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setResponse({ key: requestKey, playbook: data })
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setResponse({
            key: requestKey,
            error: err instanceof Error ? err.message : 'Failed to load playbook',
          })
        }
      })
    return () => controller.abort()
  }, [slug, query, requestKey])

  if (!slug) {
    return { playbook: null, isLoading: false, error: null }
  }

  const current = response?.key === requestKey ? response : undefined
  return {
    playbook: current?.playbook ?? null,
    isLoading: current === undefined,
    error: current?.error ?? null,
  }
}
