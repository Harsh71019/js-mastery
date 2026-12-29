import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, ArrowRight, Calendar } from 'lucide-react'
import type { AnyProblem } from '@/types/problem'
import { DifficultyBadge, TypeBadge } from '@/components/ui/Badge'
import { BorderGlow, Magnet, StarBorder } from '@/components/bits'

interface DailyChallengeCardProps {
  readonly problem: AnyProblem
  readonly date: string
}

const formatDate = (iso: string): string => {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

export const DailyChallengeCard = ({ problem, date }: DailyChallengeCardProps): React.JSX.Element => {
  const navigate = useNavigate()

  return (
    <BorderGlow glowColor="var(--color-accent)" className="overflow-hidden">
      <div className="pointer-events-none absolute top-0 right-0 -mr-20 -mt-20 h-64 w-64 rounded-full bg-accent/15 blur-[60px]" />

      <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-line bg-surface-muted/40">
        <div className="flex items-center gap-2">
          <Calendar size={14} className="text-accent" />
          <span className="text-accent text-xs font-bold uppercase tracking-[0.18em] font-geist">
            Daily Protocol
          </span>
        </div>
        <span className="text-foreground-muted text-xs font-geist">{formatDate(date)}</span>
      </div>

      <div className="p-5 sm:p-7 flex flex-col gap-5 sm:gap-6 relative z-10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <DifficultyBadge difficulty={problem.difficulty} />
              {problem.type && problem.type !== 'coding' && <TypeBadge type={problem.type} />}
              <span className="text-foreground-muted text-[10px] font-bold uppercase tracking-wider font-geist bg-surface-muted/60 px-2.5 py-0.5 rounded-full border border-line">
                {problem.patternTag}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight font-display">
              {problem.title}
            </h2>
          </div>
        </div>

        {'description' in problem && problem.description && (
          <p className="text-foreground-muted text-xs sm:text-sm leading-relaxed line-clamp-4">
            {problem.description}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line">
          <span className="flex items-center gap-1.5 text-foreground-muted text-xs font-geist">
            <Clock size={13} className="opacity-70" />
            Estimated: {problem.estimatedMinutes} min
          </span>
          <Magnet padding={24} magnetStrength={6} wrapperClassName="w-full sm:w-auto">
            <StarBorder
              as="button"
              type="button"
              onClick={() => navigate(`/problem/${problem.id}`)}
              radius={999}
              color="var(--color-accent)"
              trailColor="#9b7bff"
              backgroundColor="var(--color-surface-elevated)"
              textColor="var(--color-foreground)"
              hover="reveal"
              clickPulse
              className="active-press w-full sm:w-auto min-h-11 px-6 py-2.5 font-geist font-bold uppercase text-xs tracking-wider shadow-glow hover:shadow-glow-strong cursor-pointer"
            >
              <span>Start Challenge</span>
              <ArrowRight size={14} />
            </StarBorder>
          </Magnet>
        </div>
      </div>
    </BorderGlow>
  )
}
