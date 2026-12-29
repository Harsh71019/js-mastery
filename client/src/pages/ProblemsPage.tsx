import { ProblemPagination } from '@/components/problems/ProblemPagination'
import React, { useState, useMemo } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useProgress } from '@/hooks/useProgress'
import { useProblems, type ProblemFilters } from '@/hooks/useProblems'
import { FilterBar, type FilterState } from '@/components/problems/FilterBar'
import { ProblemTable } from '@/components/problems/ProblemTable'
import { PageContainer } from '@/components/ui/PageContainer'
import { BlurText, CountUp } from '@/components/bits'

const DEFAULT_FILTERS: FilterState = {
  search: '',
  difficulty: 'all',
  category: 'all',
  collectionId: 'all',
  company: 'all',
  studyListId: 'all',
  status: 'all',
  type: 'coding',
}

export const ProblemsPage = (): React.JSX.Element => {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const locationState = location.state as { filters?: FilterState } | null
  const companyParam = searchParams.get('company')
  const initialFilters: FilterState = locationState?.filters
    ? { ...DEFAULT_FILTERS, ...locationState.filters }
    : { ...DEFAULT_FILTERS, ...(companyParam ? { company: companyParam } : {}) }
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [pageState, setPageState] = useState<{ page: number; company: string | null }>({
    page: 1,
    company: companyParam,
  })
  const { solvedProblems } = useProgress()

  const effectiveFilters: FilterState = useMemo(
    () => ({
      ...filters,
      company: companyParam ?? filters.company ?? 'all',
    }),
    [filters, companyParam],
  )

  const page = pageState.company === companyParam ? pageState.page : 1
  const setPage = (nextPage: number): void => setPageState({ page: nextPage, company: companyParam })

  const apiFilters: ProblemFilters = useMemo(
    () => ({
      search: effectiveFilters.search,
      difficulty: effectiveFilters.difficulty,
      category: effectiveFilters.category,
      type: effectiveFilters.type,
      status: effectiveFilters.status,
      collectionId: effectiveFilters.collectionId === 'all' ? undefined : effectiveFilters.collectionId,
      company: !effectiveFilters.company || effectiveFilters.company === 'all' ? undefined : effectiveFilters.company,
      studyListId: !effectiveFilters.studyListId || effectiveFilters.studyListId === 'all' ? undefined : effectiveFilters.studyListId,
    }),
    [
      effectiveFilters.search,
      effectiveFilters.difficulty,
      effectiveFilters.category,
      effectiveFilters.type,
      effectiveFilters.collectionId,
      effectiveFilters.company,
      effectiveFilters.studyListId,
      effectiveFilters.status,
    ],
  )

  const { problems, pagination, isLoading, error } = useProblems(apiFilters, page)

  const handleFiltersChange = (next: FilterState): void => {
    const nextCompany = next.company && next.company !== 'all' ? next.company : null
    setFilters(next)
    setPageState({ page: 1, company: nextCompany })
    if (nextCompany !== searchParams.get('company')) {
      const updated = new URLSearchParams(searchParams)
      if (nextCompany) updated.set('company', nextCompany)
      else updated.delete('company')
      setSearchParams(updated, { replace: true })
    }
  }

  return (
    <PageContainer className="flex flex-col gap-7 relative pb-20">
      <div className="flex items-center justify-between px-1 relative z-10">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          <BlurText text="Problems" />
        </h1>
        <div className="h-px bg-line flex-1 mx-6" />
        <span className="rounded-full border border-line bg-surface-muted/60 px-3 py-1 text-[10px] font-bold text-foreground-muted uppercase font-geist whitespace-nowrap tnum">
          <CountUp value={pagination.total} /> total
        </span>
      </div>

      <div className="flex flex-col relative z-10">
        <div className="glass-card rounded-t-3xl border-b-0 relative z-20">
          <FilterBar
            filters={effectiveFilters}
            resultCount={pagination.total}
            onFiltersChange={handleFiltersChange}
            hideTypeFilter
            defaultType="coding"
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
