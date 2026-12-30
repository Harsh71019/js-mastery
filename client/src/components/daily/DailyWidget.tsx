import React from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, CheckCircle2, Flame } from 'lucide-react'
import { useDaily } from '@/hooks/useDaily'
import { useProgress } from '@/hooks/useProgress'
import { Card } from '@/components/ui/Card'
import { DifficultyBadge, TypeBadge } from '@/components/ui/Badge'
import { GlareHover } from '@/components/bits'

export const DailyWidget = (): React.JSX.Element => {
  const navigate = useNavigate()
  const { daily, isLoading } = useDaily()
  const { isSolved, isDailyCompleted, dailyStreak } = useProgress()

  const isCompleted = daily
    ? daily.alreadyCompleted || isDailyCompleted(daily.date) || isSolved(daily.problem.id)
    : false

  if (isLoading || !daily) {
    return (
      <div className="glass-card h-28 rounded-2xl animate-pulse" />
    )
  }

  return (
    <Card
      spotlightColor="#4f8dff"
      onClick={() => navigate('/daily')}
      className="p-5 sm:p-6 flex flex-col justify-between group"
    >
      <div className="pointer-events-none absolute top-0 right-0 -mr-20 -mt-20 h-44 w-44 rounded-full bg-accent/15 blur-[55px]" />
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 relative z-10">
        <div className="flex items-center gap-2">
          <div className="grid h-6 w-6 place-items-center rounded-lg border border-accent/25 bg-accent/10 text-accent shrink-0">
            <CalendarDays size={13} />
          </div>
          <span className="text-[10px] font-bold text-accent uppercase tracking-[0.18em] font-geist">
            Daily Challenge Objective
          </span>
        </div>
        {dailyStreak > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-amber/10 border border-accent-amber/25 shrink-0">
            <Flame size={12} className="text-accent-amber fill-accent-amber/30" />
            <span className="text-[10px] font-bold text-accent-amber font-geist tnum">
              {dailyStreak}D STREAK
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 relative z-10">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <DifficultyBadge difficulty={daily.problem.difficulty} />
            {daily.problem.type && daily.problem.type !== 'coding' && (
              <TypeBadge type={daily.problem.type} />
            )}
            <span className="text-foreground-muted text-[10px] font-bold font-geist uppercase">
              {daily.problem.estimatedMinutes}M
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight font-display truncate group-hover:text-accent transition-colors">
            {daily.problem.title}
          </h3>
        </div>

        <div className="shrink-0 flex items-center w-full sm:w-auto">
          {isCompleted ? (
            <div className="flex w-full sm:w-auto justify-center items-center gap-1.5 text-accent-green bg-accent-green/10 px-3.5 py-2 sm:py-1.5 rounded-full border border-accent-green/25 font-geist">
              <CheckCircle2 size={14} />
              <span className="text-[10px] font-bold uppercase tracking-wider">Solved</span>
            </div>
          ) : (
            <GlareHover
              width="auto"
              height="auto"
              background="var(--color-accent)"
              borderRadius="999px"
              borderColor="rgba(255,255,255,0.18)"
              glareColor="#ffffff"
              glareOpacity={0.35}
              variant="streak"
              className="w-full sm:w-auto min-h-11 sm:min-h-0 flex items-center justify-center text-accent-foreground text-[10px] font-bold uppercase tracking-widest px-4 py-2.5 sm:py-2 shadow-glow font-geist"
            >
              Solve Now →
            </GlareHover>
          )}
        </div>
      </div>
    </Card>
  )
}
