import React, { memo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { CheckCircle2, Circle, X } from 'lucide-react'
import { format } from 'date-fns'
import type { ProblemSummary } from '@/types/problem'
import { DifficultyBadge, CategoryBadge, TypeBadge, CompanyBadge, FrequencyBadge, RecencyBadge } from '@/components/ui/Badge'
import { BookmarkListButton } from '@/components/problems/BookmarkListButton'
import { CATEGORIES } from '@/data/categories'

interface ProblemTableProps {
  readonly problems: readonly ProblemSummary[]
  readonly solvedProblems: Record<string, { solvedAt: string; attempts: number }>
  readonly isLoading?: boolean
  readonly error?: string | null
  readonly startIndex?: number
  readonly activeCompany?: string
  readonly onRemoveFromList?: (problemId: string) => void
}

const getCategoryColor = (slug: string): string =>
  CATEGORIES.find((category) => category.slug === slug)?.accentColor ?? '#a1a1aa'

const getCategoryTitle = (slug: string): string =>
  CATEGORIES.find((category) => category.slug === slug)?.title ?? slug

const formatSolveDate = (isoString: string): string => {
  if (!isoString) return ''
  return format(new Date(isoString), 'MMM d, yyyy')
}

const SkeletonRow = (): React.JSX.Element => (
  <tr className="border-b border-line">
    <td className="px-4 py-3 w-10"><div className="h-3.5 w-4 bg-surface-elevated rounded animate-pulse" /></td>
    <td className="px-3 py-3"><div className="h-3.5 w-48 bg-surface-elevated rounded animate-pulse" /></td>
    <td className="px-3 py-3 w-32"><div className="h-3.5 w-20 bg-surface-elevated rounded animate-pulse" /></td>
    <td className="px-3 py-3 w-36"><div className="h-3.5 w-24 bg-surface-elevated rounded animate-pulse" /></td>
    <td className="px-3 py-3 w-24"><div className="h-3.5 w-14 bg-surface-elevated rounded animate-pulse" /></td>
    <td className="px-3 py-3 w-14"><div className="h-3.5 w-8 bg-surface-elevated rounded animate-pulse" /></td>
    <td className="px-3 py-3 w-12 text-center"><div className="h-4 w-4 bg-surface-elevated rounded-full mx-auto animate-pulse" /></td>
    <td className="px-3 py-3 w-12 text-center"><div className="h-4 w-4 bg-surface-elevated rounded mx-auto animate-pulse" /></td>
  </tr>
)

const SkeletonCard = (): React.JSX.Element => (
  <div className="p-3.5 border-b border-line flex flex-col gap-2.5">
    <div className="flex items-center justify-between">
      <div className="h-4 w-40 bg-surface-elevated rounded animate-pulse" />
      <div className="h-4 w-4 rounded-full bg-surface-elevated animate-pulse" />
    </div>
    <div className="flex items-center gap-2">
      <div className="h-4 w-16 bg-surface-elevated rounded animate-pulse" />
      <div className="h-4 w-14 bg-surface-elevated rounded animate-pulse" />
      <div className="h-4 w-20 bg-surface-elevated rounded animate-pulse" />
    </div>
  </div>
)

const ProblemCard = memo(({
  problem,
  displayIndex,
  isSolved,
  solvedAt,
  activeCompany,
  navigate,
  onRemoveFromList,
}: {
  problem: ProblemSummary
  displayIndex: number
  isSolved: boolean
  solvedAt?: string
  activeCompany?: string
  navigate: ReturnType<typeof useNavigate>
  onRemoveFromList?: (problemId: string) => void
}) => {
  const activeCompanyStat = activeCompany
    ? problem.companyStats?.find((s) => s.slug === activeCompany)
    : undefined
  return (
  <Link
    to={`/problem/${problem.id}`}
    className="p-3.5 border-b border-line hover:bg-surface-elevated transition-colors cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent flex flex-col gap-2 group select-none"
  >
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <span className="text-text-tertiary text-xs tnum shrink-0 mt-0.5">
          {displayIndex}.
        </span>
        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-sm font-medium ${
                isSolved ? 'text-accent-green' : 'text-foreground group-hover:text-accent'
              } transition-colors`}
            >
              {problem.title}
            </span>
            {problem.type && problem.type !== 'coding' && (
              <TypeBadge type={problem.type} />
            )}
          </div>
        </div>
      </div>
      <div
        className="shrink-0 flex items-center gap-1.5 -mr-1.5 -mt-1"
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
        }}
      >
        {onRemoveFromList ? (
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              onRemoveFromList(problem.id)
            }}
            aria-label={`Remove ${problem.title} from list`}
            title="Remove from list"
            className="min-h-10 min-w-10 flex items-center justify-center rounded-md text-foreground-muted hover:text-accent-red hover:bg-accent-red/10 transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        ) : (
          <div className="[&_button]:min-h-10 [&_button]:min-w-10 [&_button]:flex [&_button]:items-center [&_button]:justify-center">
            <BookmarkListButton problemId={problem.id} compact />
          </div>
        )}
        {isSolved ? (
          <span
            title={`Solved ${formatSolveDate(solvedAt!)}`}
            className="inline-flex items-center justify-center text-accent-green pr-1.5"
          >
            <CheckCircle2 size={16} />
          </span>
        ) : (
          <span className="inline-flex items-center justify-center pr-1.5">
            <Circle size={15} className="text-foreground-muted/35 group-hover:text-accent transition-colors" />
          </span>
        )}
      </div>
    </div>

    <div className="flex items-center gap-2 flex-wrap pl-0 sm:pl-6 text-xs">
      {activeCompanyStat && (
        <>
          <FrequencyBadge frequency={activeCompanyStat.frequency} />
          <RecencyBadge recency={activeCompanyStat.recency} />
        </>
      )}
      <CategoryBadge
        label={getCategoryTitle(problem.category)}
        color={getCategoryColor(problem.category)}
      />
      <DifficultyBadge difficulty={problem.difficulty} />
      <span className="text-foreground-muted text-xs bg-surface-muted border border-line rounded-md px-2 py-0.5">
        {problem.patternTag}
      </span>
      <span className="text-text-tertiary text-xs tnum ml-auto">
        {problem.estimatedMinutes}m
      </span>
    </div>
    {problem.companies && problem.companies.length > 0 && (
      <div className="flex items-center gap-1.5 flex-wrap pl-0 sm:pl-6">
        {problem.companies.slice(0, 4).map((slug) => (
          <CompanyBadge
            key={slug}
            slug={slug}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              navigate(`/problems?company=${encodeURIComponent(slug)}`)
            }}
          />
        ))}
        {problem.companies.length > 4 && (
          <span className="text-xs text-foreground-muted px-1">
            +{problem.companies.length - 4}
          </span>
        )}
      </div>
    )}
  </Link>
  )
})

const ProblemRow = memo(({ 
  problem, 
  displayIndex, 
  isSolved, 
  solvedAt, 
  activeCompany,
  navigate,
  onRemoveFromList,
}: { 
  problem: ProblemSummary, 
  displayIndex: number, 
  isSolved: boolean, 
  solvedAt?: string, 
  activeCompany?: string,
  navigate: ReturnType<typeof useNavigate>,
  onRemoveFromList?: (problemId: string) => void,
}) => {
  const activeCompanyStat = activeCompany
    ? problem.companyStats?.find((s) => s.slug === activeCompany)
    : undefined
  return (
  <tr
    onClick={() => navigate(`/problem/${problem.id}`)}
    className="border-b border-line last:border-b-0 hover:bg-surface-elevated transition-colors cursor-pointer group"
  >
    <td className="px-4 py-3 text-text-tertiary text-xs tnum">{displayIndex}</td>

    <td className="px-3 py-3 text-sm">
      <div className="flex flex-col gap-1">
        <span className="flex items-center gap-2">
          <Link to={`/problem/${problem.id}`} onClick={event => event.stopPropagation()} className={`font-medium ${isSolved ? 'text-accent-green' : 'text-foreground group-hover:text-accent'} transition-colors`}>
            {problem.title}
          </Link>
          {problem.type && problem.type !== 'coding' && (
            <TypeBadge type={problem.type} />
          )}
          {activeCompanyStat && (
            <>
              <FrequencyBadge frequency={activeCompanyStat.frequency} />
              <RecencyBadge recency={activeCompanyStat.recency} />
            </>
          )}
        </span>
        {problem.companies && problem.companies.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            {problem.companies.slice(0, 3).map((slug) => (
              <CompanyBadge
                key={slug}
                slug={slug}
                onClick={(event) => {
                  event.stopPropagation()
                  navigate(`/problems?company=${encodeURIComponent(slug)}`)
                }}
              />
            ))}
            {problem.companies.length > 3 && (
              <span
                title={problem.companies.slice(3).join(', ')}
                className="text-[10px] font-medium text-foreground-muted px-1.5 py-0.5 rounded-md border border-line bg-surface-muted"
              >
                +{problem.companies.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
    </td>

    <td className="px-3 py-3">
      <CategoryBadge
        label={getCategoryTitle(problem.category)}
        color={getCategoryColor(problem.category)}
      />
    </td>

    <td className="px-3 py-3 max-w-[160px]">
      <Link
        to={`/patterns/${encodeURIComponent(problem.patternTag)}`}
        onClick={(e) => e.stopPropagation()}
        className="text-foreground-muted text-xs truncate block hover:text-accent hover:underline transition-colors"
      >
        {problem.patternTag}
      </Link>
    </td>

    <td className="px-3 py-3">
      <DifficultyBadge difficulty={problem.difficulty} />
    </td>

    <td className="px-3 py-3 text-text-tertiary text-xs tnum">
      {problem.estimatedMinutes}m
    </td>

    <td className="px-3 py-3 text-center">
      {isSolved ? (
        <span
          title={`Solved ${formatSolveDate(solvedAt!)}`}
          className="inline-flex items-center justify-center text-accent-green"
        >
          <CheckCircle2 size={16} />
        </span>
      ) : (
        <Circle size={15} className="text-foreground-muted/35 mx-auto group-hover:text-accent transition-colors" />
      )}
    </td>

    <td className="px-3 py-3 text-center" onClick={(e) => e.stopPropagation()}>
      {onRemoveFromList ? (
        <button
          type="button"
          onClick={() => onRemoveFromList(problem.id)}
          aria-label={`Remove ${problem.title} from list`}
          title="Remove from list"
          className="inline-flex items-center justify-center p-1.5 rounded-md text-foreground-muted hover:text-accent-red hover:bg-accent-red/10 transition-colors cursor-pointer"
        >
          <X size={14} />
        </button>
      ) : (
        <BookmarkListButton problemId={problem.id} compact />
      )}
    </td>
  </tr>
  )
})

export const ProblemTable = memo(function ProblemTable({
  problems,
  solvedProblems,
  isLoading = false,
  error,
  startIndex = 0,
  activeCompany,
  onRemoveFromList,
}: ProblemTableProps): React.JSX.Element {
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <div className="bg-panel border border-line border-t-0 rounded-b-lg overflow-hidden">
        {/* Mobile Skeleton Cards */}
        <div className="block md:hidden">
          {Array.from({ length: 6 }).map((_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
        {/* Desktop Skeleton Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-surface-muted text-foreground-muted text-xs border-b border-line">
                <th className="text-left px-4 py-2.5 w-10 font-medium">#</th>
                <th className="text-left px-3 py-2.5 font-medium">Problem</th>
                <th className="text-left px-3 py-2.5 w-32 font-medium">Category</th>
                <th className="text-left px-3 py-2.5 w-36 font-medium">Pattern</th>
                <th className="text-left px-3 py-2.5 w-24 font-medium">Difficulty</th>
                <th className="text-left px-3 py-2.5 w-14 font-medium">Est</th>
                <th className="text-center px-3 py-2.5 w-14 font-medium">Status</th>
                <th className="text-center px-3 py-2.5 w-14 font-medium">Save</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, index) => (
                <SkeletonRow key={index} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <p role="alert" className="bg-panel border border-line border-t-0 rounded-b-lg px-4 py-8 text-center text-sm text-accent-red">
        Could not load problems. Change the filters or reload to try again.
      </p>
    )
  }

  if (problems.length === 0) {
    return (
      <div className="bg-panel border border-line border-t-0 rounded-b-lg flex flex-col items-center justify-center py-16 sm:py-20 px-4 text-center">
        <p className="text-foreground font-semibold text-sm">No problems found</p>
        <p className="text-foreground-muted text-xs mt-1">Try broadening your search or resetting filters</p>
      </div>
    )
  }

  return (
    <div 
      tabIndex={0} 
      role="region" 
      aria-label="Problems directory"
      className="bg-panel border border-line border-t-0 rounded-b-lg relative focus:outline-none focus:ring-1 focus:ring-accent/30 overflow-hidden"
    >
      {/* Mobile View: Clean Card List */}
      <div className="block md:hidden">
        {problems.map((problem, index) => {
          const solvedEntry = solvedProblems[problem.id]
          const isSolved = Boolean(solvedEntry?.solvedAt)

          return (
            <ProblemCard 
              key={problem.id}
              problem={problem}
              displayIndex={startIndex + index + 1}
              isSolved={isSolved}
              solvedAt={solvedEntry?.solvedAt}
              activeCompany={activeCompany}
              navigate={navigate}
              onRemoveFromList={onRemoveFromList}
            />
          )
        })}
      </div>

      {/* Desktop View: Full Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10 bg-surface-muted border-b border-line">
            <tr className="text-foreground-muted text-xs">
              <th className="text-left px-4 py-2.5 w-10 font-medium">#</th>
              <th className="text-left px-3 py-2.5 font-medium">Problem</th>
              <th className="text-left px-3 py-2.5 w-32 font-medium">Category</th>
              <th className="text-left px-3 py-2.5 w-36 font-medium">Pattern</th>
              <th className="text-left px-3 py-2.5 w-24 font-medium">Difficulty</th>
              <th className="text-left px-3 py-2.5 w-14 font-medium">Est</th>
              <th className="text-center px-3 py-2.5 w-14 font-medium">Status</th>
              <th className="text-center px-3 py-2.5 w-14 font-medium">
                {onRemoveFromList ? 'Remove' : 'Save'}
              </th>
            </tr>
          </thead>
          <tbody>
            {problems.map((problem, index) => {
              const solvedEntry = solvedProblems[problem.id]
              const isSolved = Boolean(solvedEntry?.solvedAt)

              return (
                <ProblemRow 
                  key={problem.id}
                  problem={problem}
                  displayIndex={startIndex + index + 1}
                  isSolved={isSolved}
                  solvedAt={solvedEntry?.solvedAt}
                  navigate={navigate}
                  onRemoveFromList={onRemoveFromList}
                />
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
})
