import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, ArrowRight, Calendar } from 'lucide-react'
import type { AnyProblem } from '@/types/problem'
import { DifficultyBadge, TypeBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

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
    <div className="rounded-xl border border-line bg-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line bg-surface-muted/60">
        <div className="flex items-center gap-2">
          <Calendar size={14} className="text-accent" />
          <span className="text-accent text-xs font-semibold">
            Daily Challenge
          </span>
        </div>
        <span className="text-foreground-muted text-xs">{formatDate(date)}</span>
      </div>

      <div className="p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <DifficultyBadge difficulty={problem.difficulty} />
              {problem.type && problem.type !== 'coding' && <TypeBadge type={problem.type} />}
              <span className="text-foreground-muted text-xs font-medium bg-surface-muted px-2 py-0.5 rounded-md border border-line">
                {problem.patternTag}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight font-display">
              {problem.title}
            </h2>
          </div>
        </div>

        {'description' in problem && problem.description && (
          <p className="text-foreground-muted text-sm leading-relaxed line-clamp-4">
            {problem.description}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line">
          <span className="flex items-center gap-1.5 text-foreground-muted text-xs">
            <Clock size={13} className="opacity-70" />
            Estimated: {problem.estimatedMinutes} min
          </span>
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate(`/problem/${problem.id}`)}
            className="w-full sm:w-auto min-h-10 sm:min-h-0 px-5 text-xs font-semibold justify-center rounded-md"
          >
            <span>Start Challenge</span>
            <ArrowRight size={14} />
          </Button>
        </div>
      </div>
    </div>
  )
}
