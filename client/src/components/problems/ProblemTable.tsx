import React, { memo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { CheckCircle2, Circle, X } from 'lucide-react'
import { format } from 'date-fns'
import type { ProblemSummary } from '@/types/problem'
import { DifficultyBadge, CategoryBadge, TypeBadge, CompanyBadge } from '@/components/ui/Badge'
import { BookmarkListButton } from '@/components/problems/BookmarkListButton'
import { CATEGORIES } from '@/data/categories'

interface ProblemTableProps {
  readonly problems: readonly ProblemSummary[]
  readonly solvedProblems: Record<string, { solvedAt: string; attempts: number }>
  readonly isLoading?: boolean
  readonly error?: string | null
  readonly startIndex?: number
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
  <tr className="border-t border-white/[0.03]">
    <td className="px-6 py-4 w-10"><div className="h-4 w-4 border border-dashed border-white/10 rounded animate-pulse" /></td>
    <td className="px-3 py-4"><div className="h-4 w-48 border border-dashed border-white/10 rounded animate-pulse" /></td>
    <td className="px-3 py-4 w-32"><div className="h-4 w-20 border border-dashed border-white/10 rounded animate-pulse" /></td>
    <td className="px-3 py-4 w-36"><div className="h-4 w-24 border border-dashed border-white/10 rounded animate-pulse" /></td>
    <td className="px-3 py-4 w-20"><div className="h-4 w-12 border border-dashed border-white/10 rounded animate-pulse" /></td>
    <td className="px-3 py-4 w-14"><div className="h-4 w-8 border border-dashed border-white/10 rounded animate-pulse" /></td>
    <td className="px-3 py-4 w-10 text-center"><div className="h-4 w-4 border border-dashed border-white/10 rounded mx-auto animate-pulse" /></td>
    <td className="px-3 py-4 w-10 text-center"><div className="h-4 w-4 border border-dashed border-white/10 rounded mx-auto animate-pulse" /></td>
  </tr>
)

const SkeletonCard = (): React.JSX.Element => (
  <div className="p-4 border-b border-white/[0.04] flex flex-col gap-3">
    <div className="flex items-center justify-between">
      <div className="h-4 w-40 bg-white/5 rounded animate-pulse" />
      <div className="h-4 w-4 rounded-full bg-white/5 animate-pulse" />
    </div>
    <div className="flex items-center gap-2">
      <div className="h-4 w-16 bg-white/5 rounded animate-pulse" />
      <div className="h-4 w-14 bg-white/5 rounded animate-pulse" />
      <div className="h-4 w-20 bg-white/5 rounded animate-pulse" />
    </div>
  </div>
)

const ProblemCard = memo(({
  problem,
  displayIndex,
  isSolved,
  solvedAt,
  navigate,
  onRemoveFromList,
}: {
  problem: ProblemSummary
  displayIndex: number
  isSolved: boolean
  solvedAt?: string
  navigate: ReturnType<typeof useNavigate>
  onRemoveFromList?: (problemId: string) => void
}) => (
  <Link
    to={`/problem/${problem.id}`}
    className="p-3.5 sm:p-4 border-b border-white/[0.06] hover:bg-white/[0.035] active:bg-white/[0.06] transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-blue flex flex-col gap-2.5 group select-none"
  >
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <span className="text-text-tertiary text-[11px] font-geist font-bold shrink-0 mt-0.5">
          #{displayIndex}
        </span>
        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-sm font-semibold tracking-tight ${
                isSolved ? 'text-accent-green' : 'text-text-primary group-hover:text-accent-blue'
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
        className="shrink-0 flex items-center gap-2 -mr-1.5 -mt-1"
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
            className="min-h-10 min-w-10 flex items-center justify-center rounded-full text-foreground-muted hover:text-accent-red hover:bg-accent-red/10 transition-colors cursor-pointer"
          >
            <X size={16} />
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
            <CheckCircle2 size={16} className="drop-shadow-[0_0_6px_rgba(34,197,94,0.4)]" />
          </span>
        ) : (
          <span className="inline-flex items-center justify-center pr-1.5">
            <Circle size={15} className="text-white/20 group-hover:text-accent-blue transition-colors" />
          </span>
        )}
      </div>
    </div>

    <div className="flex items-center gap-2 flex-wrap pl-0 sm:pl-6 text-xs">
      <CategoryBadge
        label={getCategoryTitle(problem.category)}
        color={getCategoryColor(problem.category)}
      />
      <DifficultyBadge difficulty={problem.difficulty} />
      <span className="text-foreground-muted text-[11px] sm:text-[10px] font-bold uppercase tracking-wider bg-surface-muted/70 border border-line rounded-full px-2.5 py-0.5 font-geist">
        {problem.patternTag}
      </span>
      <span className="text-text-tertiary text-[11px] sm:text-[10px] font-bold font-geist ml-auto">
        {problem.estimatedMinutes}M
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
          <span className="text-[11px] sm:text-[9px] font-bold font-geist text-foreground-muted px-1.5">
            +{problem.companies.length - 4}
          </span>
        )}
      </div>
    )}
  </Link>
))

const ProblemRow = memo(({ 
  problem, 
  displayIndex, 
  isSolved, 
  solvedAt, 
  navigate,
  onRemoveFromList,
}: { 
  problem: ProblemSummary, 
  displayIndex: number, 
  isSolved: boolean, 
  solvedAt?: string, 
  navigate: ReturnType<typeof useNavigate>,
  onRemoveFromList?: (problemId: string) => void,
}) => (
  <tr
    onClick={() => navigate(`/problem/${problem.id}`)}
    className="border-t border-white/[0.05] hover:bg-white/[0.035] transition-all duration-200 cursor-pointer group"
  >
    <td className="px-6 py-3.5 text-text-tertiary text-xs font-geist">{displayIndex}</td>

    <td className="px-3 py-3.5 text-sm">
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-2.5">
          <Link to={`/problem/${problem.id}`} onClick={event => event.stopPropagation()} className={`font-semibold tracking-tight ${isSolved ? 'text-accent-green' : 'text-text-primary group-hover:text-accent-blue'} transition-colors duration-200`}>
            {problem.title}
          </Link>
          {problem.type && problem.type !== 'coding' && (
            <TypeBadge type={problem.type} />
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
                className="text-[9px] font-bold font-geist text-foreground-muted/80 px-1.5 py-0.5 rounded-full border border-line bg-surface-muted/60"
              >
                +{problem.companies.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
    </td>

    <td className="px-3 py-3.5">
      <CategoryBadge
        label={getCategoryTitle(problem.category)}
        color={getCategoryColor(problem.category)}
      />
    </td>

    <td className="px-3 py-3.5 max-w-[140px]">
      <Link
        to={`/patterns/${encodeURIComponent(problem.patternTag)}`}
        onClick={(e) => e.stopPropagation()}
        className="text-text-tertiary text-[10px] font-bold uppercase tracking-wider truncate block hover:text-accent-blue hover:underline transition-colors duration-200 font-geist"
      >
        {problem.patternTag}
      </Link>
    </td>

    <td className="px-3 py-3.5">
      <DifficultyBadge difficulty={problem.difficulty} />
    </td>

    <td className="px-3 py-3.5 text-text-tertiary text-[11px] font-bold font-geist">
      {problem.estimatedMinutes}M
    </td>

    <td className="px-3 py-3.5 text-center">
      {isSolved ? (
        <span
          title={`Solved ${formatSolveDate(solvedAt!)}`}
          className="inline-flex items-center justify-center text-accent-green"
        >
          <CheckCircle2 size={16} className="drop-shadow-[0_0_6px_rgba(34,197,94,0.4)]" />
        </span>
      ) : (
        <Circle size={15} className="text-white/20 mx-auto group-hover:text-accent-blue transition-colors" />
      )}
    </td>

    <td className="px-3 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
      {onRemoveFromList ? (
        <button
          type="button"
          onClick={() => onRemoveFromList(problem.id)}
          aria-label={`Remove ${problem.title} from list`}
          title="Remove from list"
          className="inline-flex items-center justify-center p-1.5 rounded-full text-foreground-muted hover:text-accent-red hover:bg-accent-red/10 transition-colors cursor-pointer"
        >
          <X size={14} />
        </button>
      ) : (
        <BookmarkListButton problemId={problem.id} compact />
      )}
    </td>
  </tr>
))

export const ProblemTable = memo(function ProblemTable({
  problems,
  solvedProblems,
  isLoading = false,
  error,
  startIndex = 0,
  onRemoveFromList,
}: ProblemTableProps): React.JSX.Element {
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <div className="glass-card rounded-b-3xl border-t-0 overflow-hidden">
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
              <tr className="bg-white/[0.03] text-text-tertiary text-[10px] uppercase tracking-wider border-b border-white/[0.08]">
                <th className="text-left px-6 py-3 w-10 font-bold font-geist">#</th>
                <th className="text-left px-3 py-3 font-bold font-geist">Problem</th>
                <th className="text-left px-3 py-3 w-32 font-bold font-geist">Category</th>
                <th className="text-left px-3 py-3 w-36 font-bold font-geist">Pattern</th>
                <th className="text-left px-3 py-3 w-24 font-bold font-geist">Difficulty</th>
                <th className="text-left px-3 py-3 w-14 font-bold font-geist">Est</th>
                <th className="text-center px-3 py-3 w-12 font-bold font-geist">Status</th>
                <th className="text-center px-3 py-3 w-12 font-bold font-geist">Save</th>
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
      <p role="alert" className="glass-card rounded-b-3xl border-t-0 px-4 py-8 text-center text-sm text-accent-red">
        Could not load problems. Change the filters or reload to try again.
      </p>
    )
  }

  if (problems.length === 0) {
    return (
      <div className="glass-card flex flex-col items-center justify-center py-20 sm:py-24 rounded-b-3xl border-t-0 px-4 text-center">
        <span className="text-3xl mb-3 opacity-30">🔍</span>
        <p className="text-text-secondary font-bold uppercase tracking-widest text-xs font-geist">No problem nodes found</p>
        <p className="text-text-tertiary text-[11px] mt-1 font-medium">Try broadening your search or resetting filters</p>
      </div>
    )
  }

  return (
    <div 
      tabIndex={0} 
      role="region" 
      aria-label="Problems directory"
      className="glass-card rounded-b-3xl border-t-0 relative focus:outline-none focus:ring-1 focus:ring-accent/30 overflow-hidden"
    >
      {/* Mobile View: Clean Card List */}
      <div className="block md:hidden divide-y divide-white/[0.04]">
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
              navigate={navigate}
              onRemoveFromList={onRemoveFromList}
            />
          )
        })}
      </div>

      {/* Desktop View: Full 7-column Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10 bg-surface-muted/90 backdrop-blur-md">
            <tr className="bg-white/[0.03] text-text-tertiary text-[10px] uppercase tracking-wider border-b border-white/[0.08]">
              <th className="text-left px-6 py-3 w-10 font-bold font-geist">#</th>
              <th className="text-left px-3 py-3 font-bold font-geist">Problem</th>
              <th className="text-left px-3 py-3 w-32 font-bold font-geist">Category</th>
              <th className="text-left px-3 py-3 w-36 font-bold font-geist">Pattern</th>
              <th className="text-left px-3 py-3 w-24 font-bold font-geist">Difficulty</th>
              <th className="text-left px-3 py-3 w-14 font-bold font-geist">Est</th>
              <th className="text-center px-3 py-3 w-12 font-bold font-geist">Status</th>
              <th className="text-center px-3 py-3 w-12 font-bold font-geist">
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
