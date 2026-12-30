import React, { useState, useMemo } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { useProgress } from '@/hooks/useProgress'
import { useProblems } from '@/hooks/useProblems'
import { FilterBar, type FilterState } from '@/components/problems/FilterBar'
import { ProblemTable } from '@/components/problems/ProblemTable'
import { PageContainer } from '@/components/ui/PageContainer'
import { BlurText, CountUp } from '@/components/bits'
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
    <PageContainer className="flex flex-col gap-8 relative pb-20">
      <div className="flex flex-col gap-3 relative z-10">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.26em] font-geist px-2.5 py-0.5 rounded-full border border-accent-amber/30 bg-accent-amber/10 text-accent-amber">
            Logic Pattern Archetype
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-foreground break-words">
            <BlurText text={tag} />
          </h1>
          <span className="rounded-full border border-line bg-surface-muted/60 px-3 py-1 text-[10px] font-bold text-foreground-muted uppercase font-geist tnum self-start sm:self-auto">
            Active Nodes: <CountUp value={pagination.total} />
          </span>
        </div>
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
