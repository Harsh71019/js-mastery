import { ProblemPagination } from '@/components/problems/ProblemPagination'
import React, { useState, useMemo } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useProgress } from '@/hooks/useProgress'
import { useProblems, type ProblemFilters } from '@/hooks/useProblems'
import { FilterBar, type FilterState } from '@/components/problems/FilterBar'
import { ProblemTable } from '@/components/problems/ProblemTable'
import { PageContainer } from '@/components/ui/PageContainer'

const DEFAULT_FILTERS: FilterState = {
  search: '',
  difficulty: 'all',
  category: 'all',
  collectionId: 'all',
  company: 'all',
  recency: 'all',
  sort: 'default',
  studyListId: 'all',
  status: 'all',
  type: 'practice',
}

export const ProblemsPage = (): React.JSX.Element => {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const locationState = location.state as { filters?: FilterState } | null
  const companyParam = searchParams.get('company')
  const recencyParam = searchParams.get('recency')
  const sortParam = searchParams.get('sort')
  const typeParam = searchParams.get('type')
  const validRecencyParam =
    recencyParam === '30d' || recencyParam === '3m' || recencyParam === '6m' || recencyParam === '1y'
      ? recencyParam
      : null
  const validSortParam =
    sortParam === 'frequency' || sortParam === 'recency' || sortParam === 'default'
      ? sortParam
      : null
  const validTypeParam =
    typeParam === 'all' || typeParam === 'coding' || typeParam === 'debug' || typeParam === 'mcq' || typeParam === 'trick'
      ? typeParam
      : null
  const initialFilters: FilterState = locationState?.filters
    ? { ...DEFAULT_FILTERS, ...locationState.filters }
    : {
        ...DEFAULT_FILTERS,
        ...(companyParam ? { company: companyParam, sort: validSortParam ?? 'frequency' } : {}),
        ...(validRecencyParam ? { recency: validRecencyParam } : {}),
        ...(validTypeParam ? { type: validTypeParam } : {}),
      }
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [page, setPage] = useState(1)
  const [prevCompanyParam, setPrevCompanyParam] = useState(companyParam)
  const { solvedProblems } = useProgress()

  if (companyParam !== prevCompanyParam) {
    setPrevCompanyParam(companyParam)
    if (companyParam && companyParam !== filters.company) {
      setFilters((prev) => ({ ...prev, company: companyParam }))
      setPage(1)
    }
  }

  const apiFilters: ProblemFilters = useMemo(
    () => ({
      search: filters.search,
      difficulty: filters.difficulty,
      category: filters.category,
      type: filters.type,
      status: filters.status,
      collectionId: filters.collectionId === 'all' ? undefined : filters.collectionId,
      company: !filters.company || filters.company === 'all' ? undefined : filters.company,
      recency: !filters.recency || filters.recency === 'all' ? undefined : filters.recency,
      sort: !filters.sort || filters.sort === 'default' ? undefined : filters.sort,
      studyListId: !filters.studyListId || filters.studyListId === 'all' ? undefined : filters.studyListId,
    }),
    [filters.search, filters.difficulty, filters.category, filters.type, filters.collectionId, filters.company, filters.recency, filters.sort, filters.studyListId, filters.status],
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
    <PageContainer className="flex flex-col gap-5 relative pb-20">
      <div className="flex flex-col relative z-10">
        <div className="glass-card rounded-t-lg border-b-0 relative z-20">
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
          activeCompany={filters.company && filters.company !== 'all' ? filters.company : undefined}
        />

        <ProblemPagination pagination={pagination} onPageChange={setPage} />
      </div>
    </PageContainer>
  )
}
