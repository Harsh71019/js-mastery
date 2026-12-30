import { ProblemPagination } from '@/components/problems/ProblemPagination'
import React, { useState, useMemo, useEffect } from 'react'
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
  type: 'practice',
}

export const ProblemsPage = (): React.JSX.Element => {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const locationState = location.state as { filters?: FilterState } | null
  const companyParam = searchParams.get('company')
  const typeParam = searchParams.get('type')
  const validTypeParam =
    typeParam === 'all' || typeParam === 'coding' || typeParam === 'debug' || typeParam === 'mcq' || typeParam === 'trick'
      ? typeParam
      : null
  const initialFilters: FilterState = locationState?.filters
    ? { ...DEFAULT_FILTERS, ...locationState.filters }
    : {
        ...DEFAULT_FILTERS,
        ...(companyParam ? { company: companyParam } : {}),
        ...(validTypeParam ? { type: validTypeParam } : {}),
      }
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [page, setPage] = useState(1)
  const { solvedProblems } = useProgress()

  useEffect(() => {
    const paramCompany = searchParams.get('company')
    if (paramCompany && paramCompany !== filters.company) {
      setFilters((prev) => ({ ...prev, company: paramCompany }))
      setPage(1)
    }
  }, [searchParams, filters.company])

  const apiFilters: ProblemFilters = useMemo(
    () => ({
      search: filters.search,
      difficulty: filters.difficulty,
      category: filters.category,
      type: filters.type,
      status: filters.status,
      collectionId: filters.collectionId === 'all' ? undefined : filters.collectionId,
      company: !filters.company || filters.company === 'all' ? undefined : filters.company,
      studyListId: !filters.studyListId || filters.studyListId === 'all' ? undefined : filters.studyListId,
    }),
    [filters.search, filters.difficulty, filters.category, filters.type, filters.collectionId, filters.company, filters.studyListId, filters.status],
  )

  const { problems, pagination, isLoading, error } = useProblems(apiFilters, page)

  const handleFiltersChange = (next: FilterState): void => {
    setFilters(next)
    setPage(1)
    const nextCompany = next.company && next.company !== 'all' ? next.company : null
    if (nextCompany !== searchParams.get('company')) {
      const updated = new URLSearchParams(searchParams)
      if (nextCompany) updated.set('company', nextCompany)
      else updated.delete('company')
      setSearchParams(updated, { replace: true })
    }
  }

  return (
    <PageContainer className="flex flex-col gap-7 relative pb-20">
      <div className="flex flex-wrap items-center justify-between gap-y-2 px-1 relative z-10">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          <BlurText text="Problems" />
        </h1>
        <div className="h-px bg-line flex-1 mx-3 sm:mx-6 min-w-4" />
        <span className="rounded-full border border-line bg-surface-muted/60 px-3 py-1 text-[10px] font-bold text-foreground-muted uppercase font-geist whitespace-nowrap tnum shrink-0">
          <CountUp value={pagination.total} /> total
        </span>
      </div>

      <div className="flex flex-col relative z-10">
        <div className="glass-card rounded-t-3xl border-b-0 relative z-20">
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
