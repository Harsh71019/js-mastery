import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, X, RotateCcw, SlidersHorizontal, ChevronDown, Clock, ArrowUpDown, ArrowRight } from 'lucide-react'
import type { Difficulty, CategorySlug, ProblemType, CompanyRecency } from '@/types/problem'
import { CATEGORIES } from '@/data/categories'
import { COMPANIES } from '@/data/companies'
import { Select } from '@/components/ui/Select'
import { CompanyLogo } from '@/components/ui/CompanyLogo'
import { GlideSelect, RubberSegment, type GlideSelectOption } from '@/components/bits'
import { useStudyListsStore } from '@/store/useStudyListsStore'

type StatusFilter = 'all' | 'solved' | 'unsolved'

const PLAYBOOK_COMPANIES = new Set([
  'meta',
  'google',
  'amazon',
  'stripe',
  'apple',
  'microsoft',
  'netflix',
  'airbnb',
])

const COMPANY_RECENCY_PILLS: readonly { value: CompanyRecency | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: '30d', label: '30d' },
  { value: '3m', label: '3m' },
  { value: '6m', label: '6m' },
]

export interface FilterState {
  readonly search: string
  readonly difficulty: Difficulty | 'all'
  readonly category: CategorySlug | 'all'
  readonly collectionId: string | 'all'
  readonly company?: string | 'all'
  readonly recency?: CompanyRecency | 'all'
  readonly sort?: 'default' | 'frequency' | 'recency'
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
  readonly itemLabel?: string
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
  { value: 'oa-interview-pack', label: 'OA & India Tech' },
  { value: 'faang-frontend-ui', label: 'FAANG UI Sandbox' },
  { value: 'js-pro-mastery', label: 'JS Pro Mastery' },
  { value: 'js-basics-pack', label: 'JS Basics Pack' },
]

const COMPANY_OPTIONS: GlideSelectOption[] = [
  { value: 'all', label: 'All Companies' },
  ...COMPANIES.map((c) => ({
    value: c.slug,
    label: (
      <span className="inline-flex items-center gap-2">
        <CompanyLogo slug={c.slug} size={13} fallbackColor={c.accentColor} />
        <span>{c.name}</span>
      </span>
    ),
  })),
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
  itemLabel = 'Problems',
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
  const activeRecency = filters.recency ?? 'all'
  const activeSort = filters.sort ?? 'default'

  const update = (partial: Partial<FilterState>): void =>
    onFiltersChange({ ...filters, ...partial })

  const isFiltered = Boolean(
    filters.search ||
    filters.difficulty !== 'all' ||
    filters.category !== 'all' ||
    filters.collectionId !== 'all' ||
    activeCompany !== 'all' ||
    activeRecency !== 'all' ||
    activeSort !== 'default' ||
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
      recency: 'all',
      sort: 'default',
      studyListId: 'all',
      status: 'all',
      type: 'practice',
    })
  }

  return (
    <div className="flex flex-col gap-2.5 px-4 py-3 border-b border-line bg-panel md:sticky md:top-0 z-10 rounded-t-lg">
      {/* Top Search & Mobile Action Row */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Search Input with Clear Button */}
        <div className="relative flex-1 min-w-[200px] sm:w-64 sm:flex-initial">
          <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted">
            <Search size={14} />
          </div>
          <input
            type="text"
            placeholder="Search problems..."
            value={filters.search}
            onChange={(event) => update({ search: event.target.value })}
            className="w-full min-h-10 sm:min-h-0 bg-surface-muted border border-line text-foreground text-base sm:text-xs rounded-md pl-8 pr-10 sm:pr-7 py-1.5 hover:border-line-strong focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 transition-colors placeholder:text-foreground-muted/60"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => update({ search: '' })}
              aria-label="Clear search"
              className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 h-9 w-9 sm:h-5 sm:w-5 flex items-center justify-center text-foreground-muted hover:text-foreground rounded-md cursor-pointer"
            >
              <X size={14} className="sm:w-3 sm:h-3" />
            </button>
          )}
        </div>

        {/* Mobile Filter Toggle Button */}
        <button
          type="button"
          onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
          className={`md:hidden flex min-h-10 items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
            activeFilterCount > 0 || isMobileFiltersOpen
              ? 'bg-accent/15 text-accent border-accent/35'
              : 'bg-surface-muted text-foreground-muted border-line hover:text-foreground'
          }`}
        >
          <SlidersHorizontal size={13} />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="w-4 h-4 rounded-sm bg-accent text-accent-foreground text-[10px] font-bold flex items-center justify-center">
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
            className="inline-flex min-h-10 sm:min-h-0 items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-foreground-muted hover:text-foreground hover:bg-surface-elevated text-xs font-medium transition-colors border border-line hover:border-line-strong cursor-pointer"
            title="Reset all filters"
          >
            <RotateCcw size={12} />
            <span className="hidden sm:inline">Reset</span>
          </button>
        )}

        {/* Result Count Pill */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-foreground-muted text-xs font-medium px-2.5 py-1 rounded-md bg-surface-muted border border-line whitespace-nowrap tnum">
            <span className="text-foreground font-semibold">{resultCount}</span> {itemLabel}
          </span>
        </div>
      </div>

      {/* Filter Controls (Collapsible on mobile, always visible on md+) */}
      <div
        className={`${
          isMobileFiltersOpen ? 'flex flex-col max-h-[65dvh] overflow-y-auto' : 'hidden'
        } md:flex md:flex-row md:flex-wrap md:max-h-none md:overflow-visible items-stretch md:items-center gap-2 pt-1 md:pt-0`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 w-full lg:w-auto">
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
          <GlideSelect
            value={activeCompany}
            onChange={(val) =>
              update({
                company: val,
                ...(val === 'all'
                  ? { recency: 'all', sort: 'default' }
                  : activeSort === 'default'
                    ? { sort: 'frequency' }
                    : {}),
              })
            }
            options={COMPANY_OPTIONS}
            ariaLabel="Filter by company"
            size="sm"
            radius={8}
            menuWidth={200}
            surfaceColor="var(--panel-base)"
            highlightColor="var(--color-surface-elevated)"
            accentColor="var(--color-accent)"
            textColor="var(--color-foreground)"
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

      {/* Company Recency & Frequency Sort Row (visible when a specific company is selected) */}
      {activeCompany !== 'all' && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground-muted mr-1">
              <Clock size={12} />
              Recency:
            </span>
            {COMPANY_RECENCY_PILLS.map((pill) => {
              const isSelected = activeRecency === pill.value
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => update({ recency: pill.value })}
                  className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer tnum ${
                    isSelected
                      ? 'border-accent/40 bg-accent/15 text-accent'
                      : 'border-line bg-surface-muted text-foreground-muted hover:text-foreground hover:border-line-strong'
                  }`}
                >
                  {pill.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-muted p-0.5">
              <span className="pl-1.5 text-foreground-muted">
                <ArrowUpDown size={11} />
              </span>
              {(['frequency', 'recency', 'default'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update({ sort: mode })}
                  className={`px-2 py-1 rounded text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                    activeSort === mode
                      ? 'bg-surface-elevated text-foreground'
                      : 'text-foreground-muted hover:text-foreground'
                  }`}
                >
                  {mode === 'default' ? 'Default' : mode}
                </button>
              ))}
            </div>

            {PLAYBOOK_COMPANIES.has(activeCompany) && (
              <Link
                to={`/companies/${encodeURIComponent(activeCompany)}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-accent/30 bg-accent/10 text-xs font-medium text-accent hover:bg-accent/15 transition-colors"
              >
                <span>Open Playbook</span>
                <ArrowRight size={12} />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
