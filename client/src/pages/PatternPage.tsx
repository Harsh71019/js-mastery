import React, { useState, useMemo } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { useProgress } from '@/hooks/useProgress'
import { useProblems } from '@/hooks/useProblems'
import { FilterBar, type FilterState } from '@/components/problems/FilterBar'
import { ProblemTable } from '@/components/problems/ProblemTable'
import { PageContainer } from '@/components/ui/PageContainer'
import { CountUp } from '@/components/bits'
import { ProblemPagination } from '@/components/problems/ProblemPagination'
import { PatternTemplatePanel } from '@/components/patterns/PatternTemplatePanel'

const DEFAULT_FILTERS: FilterState = {
  search: '',
  difficulty: 'all',
  category: 'all',
  collectionId: 'all',
  company: 'all',
  status: 'all',
  type: 'all',
}

export const PatternPage = (): React.JSX.Element => {
  const { tag = '' } = useParams<{ tag: string }>()
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [page, setPage] = useState(1)
  const { solvedProblems } = useProgress()

  const apiFilters = useMemo(
    () => ({
      search: filters.search,
      difficulty: filters.difficulty,
      category: filters.category,
      type: filters.type,
      status: filters.status,
      collectionId: filters.collectionId === 'all' ? undefined : filters.collectionId,
      company: !filters.company || filters.company === 'all' ? undefined : filters.company,
      patternTag: tag,
    }),
    [filters.search, filters.difficulty, filters.category, filters.type, filters.collectionId, filters.company, filters.status, tag],
  )

  const { problems, pagination, isLoading, error } = useProblems(apiFilters, page)

  const handleFiltersChange = (next: FilterState): void => {
    setFilters(next)
    setPage(1)
  }

  if (!tag) return <Navigate to="/patterns" replace />

  return (
    <PageContainer className="flex flex-col gap-4 relative pb-20">
      <div className="flex flex-wrap items-center justify-between gap-2 relative z-10">
        <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-foreground break-words">
          {tag}
        </h1>
        <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 text-[10px] font-bold text-foreground-muted uppercase font-geist tnum shrink-0">
          <CountUp value={pagination.total} /> Problems
        </span>
      </div>

      <PatternTemplatePanel patternTag={tag} />

      <div className="flex flex-col relative z-10">
        <div className="glass-card rounded-t-2xl border-b-0 relative z-20">
          <FilterBar
            filters={filters}
            resultCount={pagination.total}
            onFiltersChange={handleFiltersChange}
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
