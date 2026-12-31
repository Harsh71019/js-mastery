import React from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, CheckCircle2, Flame } from 'lucide-react'
import { useDaily } from '@/hooks/useDaily'
import { useProgress } from '@/hooks/useProgress'
import { DifficultyBadge, TypeBadge } from '@/components/ui/Badge'

export const DailyWidget = (): React.JSX.Element => {
  const navigate = useNavigate()
  const { daily, isLoading } = useDaily()
  const { isSolved, isDailyCompleted, dailyStreak } = useProgress()

  const isCompleted = daily
    ? daily.alreadyCompleted || isDailyCompleted(daily.date) || isSolved(daily.problem.id)
    : false

  if (isLoading || !daily) {
    return (
      <div className="rounded-xl border border-line bg-panel h-28 animate-pulse" />
    )
  }

  return (
    <button
      type="button"
      onClick={() => navigate('/daily')}
      className="w-full text-left rounded-xl border border-line bg-panel hover:border-line-strong hover:bg-surface-elevated transition-colors p-4 sm:p-5 flex flex-col justify-between group cursor-pointer"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="grid h-6 w-6 place-items-center rounded-md border border-accent/25 bg-accent/10 text-accent shrink-0">
            <CalendarDays size={13} />
          </div>
          <span className="text-xs font-semibold text-accent">
            Daily Challenge
          </span>
        </div>
        {dailyStreak > 0 && (
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-accent-amber/10 border border-accent-amber/25 shrink-0">
            <Flame size={12} className="text-accent-amber fill-accent-amber/30" />
            <span className="text-xs font-medium text-accent-amber tnum">
              {dailyStreak}d streak
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <DifficultyBadge difficulty={daily.problem.difficulty} />
            {daily.problem.type && daily.problem.type !== 'coding' && (
              <TypeBadge type={daily.problem.type} />
            )}
            <span className="text-foreground-muted text-xs tnum">
              {daily.problem.estimatedMinutes} min
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-semibold text-foreground tracking-tight truncate group-hover:text-accent transition-colors">
            {daily.problem.title}
          </h3>
        </div>

        <div className="shrink-0 flex items-center w-full sm:w-auto">
          {isCompleted ? (
            <div className="flex w-full sm:w-auto justify-center items-center gap-1.5 text-accent-green bg-accent-green/10 px-3 py-1.5 rounded-md border border-accent-green/25">
              <CheckCircle2 size={14} />
              <span className="text-xs font-medium">Solved</span>
            </div>
          ) : (
            <span className="w-full sm:w-auto min-h-10 sm:min-h-0 flex items-center justify-center rounded-md bg-accent text-accent-foreground group-hover:bg-accent-strong transition-colors text-xs font-semibold px-3.5 py-2">
              Solve Now →
            </span>
          )}
        </div>
      </div>
    </button>
  )
}
