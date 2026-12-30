import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ArrowLeft } from 'lucide-react'
import { useProblem } from '@/hooks/useProblem'
import { DifficultyBadge, TypeBadge } from '@/components/ui/Badge'
import { BookmarkListButton } from '@/components/problems/BookmarkListButton'
import { TechnicalBreadcrumbs } from '@/components/ui/TechnicalBreadcrumbs'
import { CATEGORIES } from '@/data/categories'

interface NavbarProblemSectionProps {
  readonly id: string
}

const getCategoryTitle = (slug: string): string =>
  CATEGORIES.find((c) => c.slug === slug)?.title ?? slug

export const NavbarProblemSection = ({ id }: NavbarProblemSectionProps): React.JSX.Element => {
  const { problem, prevId, nextId, isLoading } = useProblem(id)
  const navigate = useNavigate()

  if (isLoading) {
    return <div className="h-5 w-36 sm:w-72 bg-surface-muted/70 border border-line rounded-full animate-pulse" />
  }

  if (!problem) {
    return (
      <span className="text-foreground-muted text-[11px] font-semibold uppercase tracking-wider font-geist truncate">
        Problem unavailable
      </span>
    )
  }

  const isQuiz = problem.type === 'mcq' || problem.type === 'trick'
  const backPath = isQuiz ? '/quiz' : '/problems'
  const breadcrumbItems = isQuiz
    ? [
        { label: 'Quiz', path: '/quiz' },
        { label: problem.type === 'trick' ? 'Trick' : 'MCQ', path: '/quiz' },
        { label: problem.title, active: true },
      ]
    : [
        { label: 'Problems', path: '/problems' },
        { label: getCategoryTitle(problem.category), path: `/category/${problem.category}` },
        { label: problem.title, active: true },
      ]

  return (
    <div className="flex items-center justify-between gap-1.5 sm:gap-4 min-w-0 flex-1">
      {/* Mobile Back Button & Title */}
      <div className="flex lg:hidden items-center gap-1.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          aria-label="Back to problems"
          className="grid place-items-center h-11 w-11 rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors shrink-0 cursor-pointer active-press"
          title={`Back to ${isQuiz ? 'Quiz Hub' : 'Problems'}`}
        >
          <ArrowLeft size={15} />
        </button>
        <span className="text-xs font-semibold text-foreground font-geist truncate">
          {problem.title}
        </span>
      </div>

      {/* Desktop Breadcrumbs */}
      <TechnicalBreadcrumbs
        items={breadcrumbItems}
        className="hidden lg:flex flex-1"
      />

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden lg:flex items-center gap-2 pr-3 border-r border-line">
          {problem.type === 'debug' && <TypeBadge type="debug" />}
          <DifficultyBadge difficulty={problem.difficulty} />
          <span className="hidden xl:inline-flex items-center text-foreground-muted text-[10px] font-semibold uppercase tracking-wider bg-surface-muted/70 border border-line rounded-full px-2.5 py-0.5 font-geist">
            {problem.patternTag}
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <BookmarkListButton problemId={problem.id} showListMenu />
          <div className="flex items-center bg-surface-muted/70 rounded-full border border-line p-0.5">
            <button
              type="button"
              onClick={() => prevId && navigate(`/problem/${prevId}`)}
              disabled={prevId === null}
              className="grid h-10 w-10 lg:h-7 lg:w-7 place-items-center rounded-full text-foreground-muted hover:text-foreground hover:bg-surface-elevated disabled:opacity-25 disabled:cursor-not-allowed transition-colors duration-200 cursor-pointer"
              aria-label="Previous problem"
              title="Previous problem"
            >
              <ChevronLeft size={14} />
            </button>
            <div className="w-px h-3 bg-line mx-0.5" />
            <button
              type="button"
              onClick={() => nextId && navigate(`/problem/${nextId}`)}
              disabled={nextId === null}
              className="grid h-10 w-10 lg:h-7 lg:w-7 place-items-center rounded-full text-foreground-muted hover:text-foreground hover:bg-surface-elevated disabled:opacity-25 disabled:cursor-not-allowed transition-colors duration-200 cursor-pointer"
              aria-label="Next problem"
              title="Next problem"
            >
              <ChevronRight size={14} />
            </button>
          </div>
          <span className="hidden sm:inline-flex items-center rounded-full border border-line bg-surface-muted/60 px-2.5 py-1 text-[10px] font-semibold text-foreground-muted font-geist uppercase tracking-wider tabular-nums">
            {problem.estimatedMinutes}m
          </span>
        </div>
      </div>
    </div>
  )
}
