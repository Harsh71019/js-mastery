import React, { useState } from 'react'
import { Search, X, RotateCcw, SlidersHorizontal, ChevronDown } from 'lucide-react'
import type { Difficulty, CategorySlug, ProblemType } from '@/types/problem'
import { CATEGORIES } from '@/data/categories'
import { COMPANIES } from '@/data/companies'
import { Select } from '@/components/ui/Select'
import { RubberSegment } from '@/components/bits'
import { useStudyListsStore } from '@/store/useStudyListsStore'

type StatusFilter = 'all' | 'solved' | 'unsolved'

export interface FilterState {
  readonly search: string
  readonly difficulty: Difficulty | 'all'
  readonly category: CategorySlug | 'all'
  readonly collectionId: string | 'all'
  readonly company?: string | 'all'
  readonly studyListId?: string | 'all'
  readonly status: StatusFilter
  readonly type: ProblemType | 'all' | 'practice'
}

interface FilterBarProps {
  readonly filters: FilterState
  readonly resultCount: number
  readonly onFiltersChange: (filters: FilterState) => void
  readonly hideCategoryFilter?: boolean
  readonly hideTypeFilter?: boolean
}

const DIFFICULTIES = [
  { value: 'all', label: 'All Difficulties' },
  { value: 'Beginner', label: 'Beginner' },
  { value: 'Easy', label: 'Easy' },
  { value: 'Medium', label: 'Medium' },
  { value: 'Hard', label: 'Hard' },
]

const COLLECTIONS = [
  { value: 'all', label: 'All Collections' },
  { value: 'edabit-ladder', label: 'Edabit Ladder' },
  { value: 'pattern-variations', label: 'Pattern Variations' },
  { value: 'blind75', label: 'Blind 75' },
  { value: 'faang-grind', label: 'FAANG Grind' },
  { value: 'faang-frontend-ui', label: 'FAANG UI Sandbox' },
  { value: 'js-pro-mastery', label: 'JS Pro Mastery' },
]

const COMPANY_OPTIONS = [
  { value: 'all', label: 'All Companies' },
  ...COMPANIES.map((c) => ({ value: c.slug, label: c.name })),
]

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Categories' },
  ...CATEGORIES.map((c) => ({ value: c.slug, label: c.title })),
]

const STATUS_OPTIONS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'solved', label: 'Solved' },
  { value: 'unsolved', label: 'Unsolved' },
]

const TYPE_OPTIONS: readonly { value: ProblemType | 'all' | 'practice'; label: string }[] = [
  { value: 'practice', label: 'All Practice' },
  { value: 'coding', label: 'Coding' },
  { value: 'debug', label: 'Debug' },
  { value: 'ui', label: 'UI Sandbox' },
]

export const FilterBar = ({
  filters,
  resultCount,
  onFiltersChange,
  hideCategoryFilter = false,
  hideTypeFilter = false,
}: FilterBarProps): React.JSX.Element => {
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false)
  const studyLists = useStudyListsStore((state) => state.lists)

  const studyListOptions = [
    { value: 'all', label: 'All Lists' },
    ...studyLists.map((list) => ({
      value: list.id,
      label: `${list.name} (${list.problemIds.length})`,
    })),
  ]

  const activeStudyListId = filters.studyListId ?? 'all'
  const activeCompany = filters.company ?? 'all'

  const update = (partial: Partial<FilterState>): void =>
    onFiltersChange({ ...filters, ...partial })

  const isFiltered = Boolean(
    filters.search ||
    filters.difficulty !== 'all' ||
    filters.category !== 'all' ||
    filters.collectionId !== 'all' ||
    activeCompany !== 'all' ||
    activeStudyListId !== 'all' ||
    filters.status !== 'all' ||
    (filters.type !== 'all' && filters.type !== 'practice')
  )

  const activeFilterCount = [
    filters.difficulty !== 'all',
    filters.category !== 'all',
    filters.collectionId !== 'all',
    activeCompany !== 'all',
    activeStudyListId !== 'all',
    filters.status !== 'all',
    filters.type !== 'all' && filters.type !== 'practice',
  ].filter(Boolean).length

  const handleReset = () => {
    onFiltersChange({
      search: '',
      difficulty: 'all',
      category: 'all',
      collectionId: 'all',
      company: 'all',
      studyListId: 'all',
      status: 'all',
      type: 'practice',
    })
  }

  return (
    <div className="flex flex-col gap-3 px-4 sm:px-6 py-4 border-b border-line bg-surface-muted/40 backdrop-blur-md md:sticky md:top-0 z-10 rounded-t-3xl">
      {/* Top Search & Mobile Action Row */}
      <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
        {/* Search Input with Clear Button */}
        <div className="relative flex-1 min-w-[200px] sm:w-64 sm:flex-initial">
          <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted">
            <Search size={14} />
          </div>
          <input
            type="text"
            placeholder="Search problems..."
            value={filters.search}
            onChange={(event) => update({ search: event.target.value })}
            className="w-full min-h-11 sm:min-h-0 bg-surface-muted/70 border border-line text-foreground text-base sm:text-xs font-geist rounded-full pl-9 pr-11 sm:pr-8 py-2 hover:border-line-strong focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-all placeholder:text-foreground-muted/60"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => update({ search: '' })}
              aria-label="Clear search"
              className="absolute right-1 sm:right-2.5 top-1/2 -translate-y-1/2 h-10 w-10 sm:h-6 sm:w-6 flex items-center justify-center text-foreground-muted hover:text-foreground rounded-full cursor-pointer"
            >
              <X size={14} className="sm:w-3 sm:h-3" />
            </button>
          )}
        </div>

        {/* Mobile Filter Toggle Button */}
        <button
          type="button"
          onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
          className={`md:hidden flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-geist transition-all cursor-pointer active-press ${
            activeFilterCount > 0 || isMobileFiltersOpen
              ? 'bg-accent/15 text-accent border-accent/35 shadow-glow-sm'
              : 'bg-surface-muted/70 text-foreground-muted border-line hover:text-foreground'
          }`}
        >
          <SlidersHorizontal size={13} />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="w-4 h-4 rounded-full bg-accent text-accent-foreground text-[9px] font-bold flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
          <ChevronDown
            size={12}
            className={`transition-transform duration-200 ${isMobileFiltersOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {/* Reset Filter Button */}
        {isFiltered && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-11 sm:min-h-0 items-center justify-center gap-1.5 px-3.5 sm:px-3 py-2 sm:py-1.5 rounded-full text-foreground-muted hover:text-foreground hover:bg-surface-elevated text-xs font-geist transition-colors border border-line hover:border-line-strong cursor-pointer active-press"
            title="Reset all filters"
          >
            <RotateCcw size={12} />
            <span className="hidden sm:inline">Reset</span>
          </button>
        )}

        {/* Result Count Pill */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-foreground-muted text-[10px] sm:text-[11px] font-bold font-geist px-3 py-1 rounded-full bg-surface-muted/70 border border-line whitespace-nowrap tnum">
            <span className="text-foreground">{resultCount}</span> Problems
          </span>
        </div>
      </div>

      {/* Filter Controls (Collapsible on mobile, always visible on md+) */}
      <div
        className={`${
          isMobileFiltersOpen ? 'flex flex-col max-h-[65dvh] overflow-y-auto' : 'hidden'
        } md:flex md:flex-row md:flex-wrap md:max-h-none md:overflow-visible items-stretch md:items-center gap-2.5 pt-1 md:pt-0`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Difficulty Select */}
          <Select
            value={filters.difficulty}
            onChange={(event) => update({ difficulty: event.target.value as Difficulty | 'all' })}
            options={DIFFICULTIES}
            className="text-xs font-geist w-full lg:w-auto"
          />

          {/* Collection Select */}
          <Select
            value={filters.collectionId}
            onChange={(event) => update({ collectionId: event.target.value })}
            options={COLLECTIONS}
            className="text-xs font-geist w-full lg:w-auto"
          />

          {/* Company Select */}
          <Select
            value={activeCompany}
            onChange={(event) => update({ company: event.target.value })}
            options={COMPANY_OPTIONS}
            aria-label="Filter by company"
            className="text-xs font-geist w-full lg:w-auto"
          />

          {/* Study List Select */}
          {studyLists.length > 0 && (
            <Select
              value={activeStudyListId}
              onChange={(event) => update({ studyListId: event.target.value })}
              options={studyListOptions}
              className="text-xs font-geist w-full lg:w-auto"
            />
          )}

          {/* Category Select */}
          {!hideCategoryFilter && (
            <Select
              value={filters.category}
              onChange={(event) => update({ category: event.target.value as CategorySlug | 'all' })}
              options={CATEGORY_OPTIONS}
              className="text-xs font-geist w-full lg:w-auto"
            />
          )}
        </div>

        {/* Status Filter (React Bits RubberSegment) */}
        <div className="overflow-x-auto max-w-full no-scrollbar">
          <RubberSegment
            options={STATUS_OPTIONS}
            value={filters.status}
            onChange={(status) => update({ status })}
            ariaLabel="Filter by status"
            size="sm"
            className="[&_button]:min-h-10 sm:[&_button]:min-h-8"
          />
        </div>

        {/* Type Filter (React Bits RubberSegment) */}
        {!hideTypeFilter && (
          <div className="overflow-x-auto max-w-full no-scrollbar">
            <RubberSegment
              options={TYPE_OPTIONS}
              value={filters.type}
              onChange={(type) => update({ type })}
              ariaLabel="Filter by problem type"
              size="sm"
              className="[&_button]:min-h-10 sm:[&_button]:min-h-8"
            />
          </div>
        )}
      </div>
    </div>
  )
}
