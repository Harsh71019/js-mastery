import { ProblemPagination } from '@/components/problems/ProblemPagination'
import React, { useState, useMemo, useEffect } from 'react'
import { useProgress } from '@/hooks/useProgress'
import { useProblems } from '@/hooks/useProblems'
import { FilterBar, type FilterState } from '@/components/problems/FilterBar'
import { ProblemTable } from '@/components/problems/ProblemTable'
import { PageContainer } from '@/components/ui/PageContainer'
import { Tabs } from '@/components/ui/Tabs'
import { StatCard } from '@/components/progress/StatCard'

interface QuizStatsData {
  totalQuizzes: number
  totalMcq: number
  totalTrick: number
  userSolved: number
  userSolvedMcq: number
  userSolvedTrick: number
  completionRate: number
  averageAttempts: number
  byDifficulty: {
    Beginner: { total: number; solved: number }
    Easy: { total: number; solved: number }
    Medium: { total: number; solved: number }
    Hard: { total: number; solved: number }
  }
}

type QuizType = 'all' | 'mcq' | 'trick'

const DEFAULT_FILTERS: FilterState = {
  search: '',
  difficulty: 'all',
  category: 'all',
  collectionId: 'all',
  company: 'all',
  status: 'all',
  type: 'all',
}

const QUIZ_TABS: readonly { readonly value: QuizType; readonly label: string }[] = [
  { value: 'all',   label: 'All' },
  { value: 'mcq',   label: 'Multiple Choice' },
  { value: 'trick', label: 'Trick Questions' },
]

export const QuizPage = (): React.JSX.Element => {
  const [quizType, setQuizType] = useState<QuizType>('all')
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [page, setPage] = useState(1)
  const [stats, setStats] = useState<QuizStatsData | null>(null)
  const { solvedProblems } = useProgress()

  useEffect(() => {
    fetch('/api/problems/quiz/stats')
      .then((res) => res.json())
      .then((res) => {
        if (res.success && res.data) {
          setStats(res.data)
        }
      })
      .catch((err) => console.error('Failed to fetch quiz stats:', err))
  }, [solvedProblems])

  const apiFilters = useMemo(
    () => ({
      search: filters.search,
      difficulty: filters.difficulty,
      category: filters.category,
      type: quizType === 'all' ? ('quiz' as const) : quizType,
      status: filters.status,
      collectionId: filters.collectionId === 'all' ? undefined : filters.collectionId,
      company: !filters.company || filters.company === 'all' ? undefined : filters.company,
    }),
    [filters.search, filters.difficulty, filters.category, quizType, filters.collectionId, filters.company, filters.status],
  )

  const { problems, pagination, isLoading, error } = useProblems(apiFilters, page)

  const handleFiltersChange = (next: FilterState): void => {
    setFilters(next)
    setPage(1)
  }

  const handleQuizTypeChange = (type: QuizType): void => {
    setQuizType(type)
    setPage(1)
  }


  return (
    <PageContainer className="flex flex-col gap-5 relative pb-20">
      {stats && (
        <div className="flex flex-col gap-4 relative z-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              label="Total Quizzes"
              value={`${stats.totalQuizzes}`}
              accentColor="var(--color-accent-purple)"
            />
            <StatCard
              label="Solved"
              value={`${stats.userSolved} (${stats.completionRate}%)`}
              accentColor="var(--color-accent-blue)"
            />
            <StatCard
              label="Multiple Choice"
              value={`${stats.userSolvedMcq} / ${stats.totalMcq}`}
              accentColor="var(--color-accent-green)"
            />
            <StatCard
              label="Trick Questions"
              value={`${stats.userSolvedTrick} / ${stats.totalTrick}`}
              accentColor="var(--color-accent-amber)"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 glass-card px-4 sm:px-5 py-3 rounded-2xl sm:rounded-full text-[11px] font-geist text-foreground-muted">
            <span className="text-[9px] font-bold text-text-tertiary uppercase tracking-wider">Difficulty Breakdown:</span>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-green" />
              <span>Easy: <strong className="text-text-primary">{stats.byDifficulty.Easy.solved}</strong>/{stats.byDifficulty.Easy.total}</span>
            </div>
            <span className="hidden sm:inline text-white/10">•</span>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-amber" />
              <span>Medium: <strong className="text-text-primary">{stats.byDifficulty.Medium.solved}</strong>/{stats.byDifficulty.Medium.total}</span>
            </div>
            <span className="hidden sm:inline text-white/10">•</span>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-red" />
              <span>Hard: <strong className="text-text-primary">{stats.byDifficulty.Hard.solved}</strong>/{stats.byDifficulty.Hard.total}</span>
            </div>
          </div>
        </div>
      )}
      
      <div className="flex flex-col gap-8 relative z-10">
        <div className="overflow-x-auto -mx-1 px-1 pb-1 no-scrollbar">
          <Tabs
            options={QUIZ_TABS}
            activeValue={quizType}
            onChange={(v) => handleQuizTypeChange(v as QuizType)}
            className="bg-white/[0.02] border-white/5 [&_button]:min-h-11 sm:[&_button]:min-h-9 [&_button]:px-4"
          />
        </div>
        
        <div className="flex flex-col">
          <div className="glass-card rounded-t-lg border-b-0 relative z-20">
            <FilterBar
              filters={filters}
              resultCount={pagination.total}
              onFiltersChange={handleFiltersChange}
              hideTypeFilter
              itemLabel="Quizzes"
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
      </div>
    </PageContainer>
  )
}
