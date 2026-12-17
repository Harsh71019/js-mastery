import React, { useState, useMemo } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { useProgress } from '@/hooks/useProgress'
import { useProblems } from '@/hooks/useProblems'
import { FilterBar, type FilterState } from '@/components/problems/FilterBar'
import { ProblemTable } from '@/components/problems/ProblemTable'
import { PageContainer } from '@/components/ui/PageContainer'
import { Glow } from '@/components/ui/Glow'
import { ProblemPagination } from '@/components/problems/ProblemPagination'

const DEFAULT_FILTERS: FilterState = {
  search: '',
  difficulty: 'all',
  category: 'all',
  collectionId: 'all',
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
      patternTag: tag,
    }),
    [filters.search, filters.difficulty, filters.category, filters.type, filters.collectionId, filters.status, tag],
  )

  const { problems, pagination, isLoading, error } = useProblems(apiFilters, page)

  const handleFiltersChange = (next: FilterState): void => {
    setFilters(next)
    setPage(1)
  }

  if (!tag) return <Navigate to="/patterns" replace />


  return (
    <PageContainer className="flex flex-col gap-10 relative pb-20">
      <Glow color="var(--color-accent-amber)" size="xl" className="-top-40 -right-20 opacity-[0.06]" />

      <div className="flex flex-col gap-4 relative z-10">
        <div className="flex items-center gap-2 mb-2">
          <span 
            className="text-[10px] font-bold uppercase tracking-[0.4em] font-geist opacity-60 px-2 py-0.5 rounded border border-accent-amber/20 bg-accent-amber/5 text-accent-amber"
          >
            Logic Pattern Archetype
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <h1 className="text-text-primary text-2xl sm:text-4xl font-bold font-geist tracking-tighter uppercase">{tag}</h1>
          <span className="text-[10px] font-bold text-text-tertiary uppercase font-geist mb-1 sm:mb-2">
            Active Nodes: {pagination.total}
          </span>
        </div>
      </div>

      <div className="flex flex-col relative z-10">
        <div className="glass-panel rounded-t-xl border-b-0">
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
