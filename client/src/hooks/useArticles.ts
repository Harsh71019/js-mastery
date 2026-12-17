import { useState, useEffect } from 'react'
import type { Article, ArticleDomain } from '@/types/article'

export interface UseArticlesFilters {
  company?: string
  region?: string
  tag?: string
  difficulty?: string
  domain?: ArticleDomain | ''
  search?: string
}

export const useArticles = (filters: UseArticlesFilters = {}) => {
  const params = new URLSearchParams()
  if (filters.company) params.append('company', filters.company)
  if (filters.region) params.append('region', filters.region)
  if (filters.tag) params.append('tag', filters.tag)
  if (filters.difficulty) params.append('difficulty', filters.difficulty)
  if (filters.domain) params.append('domain', filters.domain)
  if (filters.search) params.append('search', filters.search)

  const { data, isLoading, error } = useArticleRequest<Article[]>(
    `/api/articles?${params}`,
    'Failed to fetch articles',
    filters.search ? 200 : 0,
  )

  return { articles: data ?? [], isLoading, error }
}

export interface ArticleDetailData {
  article: Article
  isRead: boolean
  isBookmarked: boolean
  userNote: string
  userQuizScore: { score: number; total: number; completedAt: string } | null
}

const useArticleRequest = <T>(url: string | null, errorMessage: string, delayMs = 0) => {
  const [response, setResponse] = useState<{ url: string; data?: T; error?: string }>()

  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(url, { signal: controller.signal })
        .then(async result => {
          const payload = await result.json() as { success?: boolean; data?: T }
          if (!result.ok || !payload.success || !payload.data) throw new Error(errorMessage)
          if (!controller.signal.aborted) setResponse({ url, data: payload.data })
        })
        .catch(() => {
          if (!controller.signal.aborted) setResponse({ url, error: errorMessage })
        })
    }, delayMs)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [url, errorMessage, delayMs])

  const current = response?.url === url ? response : undefined
  return {
    data: current?.data ?? null,
    isLoading: Boolean(url && !current),
    error: current?.error ?? null,
  }
}

export const useArticleDetail = (id: string | null) =>
  useArticleRequest<ArticleDetailData>(
    id ? `/api/articles/${encodeURIComponent(id)}` : null,
    'Failed to load article detail',
  )
