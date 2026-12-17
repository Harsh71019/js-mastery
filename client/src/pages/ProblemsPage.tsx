import { ProblemPagination } from '@/components/problems/ProblemPagination'
import React, { useState, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { useProgress } from '@/hooks/useProgress'
import { useProblems, type ProblemFilters } from '@/hooks/useProblems'
import { FilterBar, type FilterState } from '@/components/problems/FilterBar'
import { ProblemTable } from '@/components/problems/ProblemTable'
import { PageContainer } from '@/components/ui/PageContainer'
import { Glow } from '@/components/ui/Glow'

const DEFAULT_FILTERS: FilterState = {
  search: '',
  difficulty: 'all',
  category: 'all',
  collectionId: 'all',
  studyListId: 'all',
  status: 'all',
  type: 'coding',
}

export const ProblemsPage = (): React.JSX.Element => {
  const location = useLocation()
  const locationState = location.state as { filters?: FilterState } | null
  const initialFilters = locationState?.filters ?? DEFAULT_FILTERS
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [page, setPage] = useState(1)
  const { solvedProblems } = useProgress()

  const apiFilters: ProblemFilters = useMemo(
    () => ({
      search: filters.search,
      difficulty: filters.difficulty,
      category: filters.category,
      type: filters.type,
      status: filters.status,
      collectionId: filters.collectionId === 'all' ? undefined : filters.collectionId,
      studyListId: !filters.studyListId || filters.studyListId === 'all' ? undefined : filters.studyListId,
    }),
    [filters.search, filters.difficulty, filters.category, filters.type, filters.collectionId, filters.studyListId, filters.status],
  )

  const { problems, pagination, isLoading, error } = useProblems(apiFilters, page)

  const handleFiltersChange = (next: FilterState): void => {
    setFilters(next)
    setPage(1)
  }


  return (
    <PageContainer className="flex flex-col gap-8 relative pb-20">
      <Glow color="var(--color-accent-blue)" size="xl" className="-top-40 -right-20 opacity-[0.06]" />
      
      <div className="flex items-center justify-between px-1 relative z-10">
        <h1 className="text-text-primary text-xl font-bold tracking-tight">Problems</h1>
        <div className="h-px bg-white/5 flex-1 mx-6" />
        <span className="text-[9px] font-bold text-text-tertiary uppercase font-geist whitespace-nowrap">{pagination.total} total</span>
      </div>

      <div className="flex flex-col relative z-10">
        <div className="glass-panel rounded-t-xl border-b-0">
          <FilterBar
            filters={filters}
            resultCount={pagination.total}
            onFiltersChange={handleFiltersChange}
            hideTypeFilter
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
