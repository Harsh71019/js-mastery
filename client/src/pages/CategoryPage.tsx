import { ProblemPagination } from '@/components/problems/ProblemPagination'
import React, { useState, useMemo } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { useProgress } from '@/hooks/useProgress'
import { useProblems } from '@/hooks/useProblems'
import { FilterBar, type FilterState } from '@/components/problems/FilterBar'
import { ProblemTable } from '@/components/problems/ProblemTable'
import { PageContainer } from '@/components/ui/PageContainer'
import { BlurText, CountUp } from '@/components/bits'
import { CATEGORIES } from '@/data/categories'
import type { CategorySlug } from '@/types/problem'

const DEFAULT_FILTERS: FilterState = {
  search: '',
  difficulty: 'all',
  category: 'all',
  collectionId: 'all',
  company: 'all',
  status: 'all',
  type: 'all',
}

export const CategoryPage = (): React.JSX.Element => {
  const { slug } = useParams<{ slug: string }>()
  const category = CATEGORIES.find((c) => c.slug === slug)
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [page, setPage] = useState(1)
  const { solvedProblems } = useProgress()

  const apiFilters = useMemo(
    () => ({
      search: filters.search,
      difficulty: filters.difficulty,
      category: slug as CategorySlug,
      type: filters.type,
      status: filters.status,
      collectionId: filters.collectionId === 'all' ? undefined : filters.collectionId,
      company: !filters.company || filters.company === 'all' ? undefined : filters.company,
    }),
    [filters.search, filters.difficulty, slug, filters.type, filters.collectionId, filters.company, filters.status],
  )

  const { problems, pagination, isLoading, error } = useProblems(apiFilters, page)

  const handleFiltersChange = (next: FilterState): void => {
    setFilters(next)
    setPage(1)
  }

  if (!category) return <Navigate to="/" replace />

  return (
    <PageContainer className="flex flex-col gap-8 relative pb-20">
      <div className="flex flex-col gap-3 relative z-10">
        <div className="flex items-center gap-2">
          <span
            className="text-[10px] font-bold uppercase tracking-[0.26em] font-geist px-2.5 py-0.5 rounded-full border"
            style={{
              color: category.accentColor,
              borderColor: `${category.accentColor}44`,
              backgroundColor: `${category.accentColor}14`,
            }}
          >
            Intelligence Sector
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-foreground min-w-0">
            <BlurText text={category.title} />
          </h1>
          <div className="hidden sm:block h-px bg-line flex-1 mx-3 sm:mx-6 min-w-4" />
          <span className="rounded-full border border-line bg-surface-muted/60 px-3 py-1 text-[10px] font-bold text-foreground-muted uppercase font-geist tnum whitespace-nowrap shrink-0">
            Active Nodes: <CountUp value={pagination.total} />
          </span>
        </div>
        <p className="text-foreground-muted text-xs sm:text-sm max-w-2xl leading-relaxed">
          {category.description}
        </p>
      </div>

      <div className="flex flex-col relative z-10">
        <div className="glass-card rounded-t-3xl border-b-0 relative z-20">
          <FilterBar
            filters={filters}
            resultCount={pagination.total}
            onFiltersChange={handleFiltersChange}
            hideCategoryFilter
          />
        </div>
        <ProblemTable
          problems={problems}
          solvedProblems={solvedProblems}
          isLoading={isLoading}
          error={error}
          startIndex={(page - 1) * pagination.limit}
        />
        <ProblemPagination pagination={pagination} onPageChange={setPage} />
      </div>
    </PageContainer>
  )
}
