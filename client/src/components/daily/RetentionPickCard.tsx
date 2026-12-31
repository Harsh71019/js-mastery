import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Brain, Clock, RefreshCw, Sparkles, Target } from 'lucide-react'
import type { MemoryState, RetentionItem } from '@/types/daily'
import { DifficultyBadge, TypeBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

interface RetentionPickCardProps {
  readonly pick: RetentionItem | null
  readonly queue: readonly RetentionItem[]
  readonly targetRetrievability: number
}

const STATE_STYLES: Record<
  MemoryState,
  { readonly label: string; readonly badge: string; readonly bar: string }
> = {
  critical: {
    label: 'Needs Review',
    badge: 'text-accent-red bg-accent-red/10 border-accent-red/30',
    bar: 'bg-accent-red',
  },
  'optimal-window': {
    label: 'Due Soon',
    badge: 'text-accent-amber bg-accent-amber/10 border-accent-amber/30',
    bar: 'bg-accent-amber',
  },
  fading: {
    label: 'Fading',
    badge: 'text-accent bg-accent/10 border-accent/30',
    bar: 'bg-accent',
  },
  fresh: {
    label: 'Fresh',
    badge: 'text-accent-green bg-accent-green/10 border-accent-green/30',
    bar: 'bg-accent-green',
  },
}

const formatElapsed = (days: number): string => {
  if (days < 1) {
    const hours = Math.max(1, Math.round(days * 24))
    return `${hours}h ago`
  }
  const rounded = Math.round(days)
  return `${rounded}d ago`
}

const problemUrl = (item: RetentionItem): string =>
  `/problem/${encodeURIComponent(item.id)}${item.recommendedMode === 'recall' ? '?mode=recall' : ''}`

export const RetentionPickCard = ({
  pick,
  queue,
  targetRetrievability,
}: RetentionPickCardProps): React.JSX.Element => {
  const navigate = useNavigate()

  if (!pick) {
    return (
      <div className="rounded-xl border border-line bg-panel p-6 sm:p-8 flex flex-col items-center text-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-lg border border-accent/25 bg-accent/10 text-accent">
          <Brain size={20} />
        </div>
        <h2 className="font-display text-lg font-bold text-foreground">
          No Reviews Yet
        </h2>
        <p className="text-sm text-foreground-muted max-w-md leading-relaxed">
          Solve your first problem to start spaced-repetition reviews. Once you have solved
          problems, we&apos;ll pick the best one to revisit each day so it sticks.
        </p>
      </div>
    )
  }

  const style = STATE_STYLES[pick.memoryState]
  const runnersUp = queue.slice(1)

  return (
    <div className="rounded-xl border border-line bg-panel overflow-hidden">
      {/* Top header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line bg-surface-muted/60">
        <div className="flex items-center gap-2">
          <Brain size={14} className="text-accent-amber" />
          <span className="text-accent-amber text-xs font-semibold">
            Recommended Review
          </span>
        </div>
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded-md border ${style.badge}`}
        >
          {style.label}
        </span>
      </div>

      {/* Main body */}
      <div className="p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <DifficultyBadge difficulty={pick.difficulty} />
            {pick.type !== 'coding' && <TypeBadge type={pick.type} />}
            <span className="text-foreground-muted text-xs font-medium bg-surface-muted px-2 py-0.5 rounded-md border border-line capitalize">
              {pick.category.replace(/-/g, ' ')}
            </span>
            {pick.recommendedMode === 'recall' && (
              <span className="text-accent-amber text-xs font-medium bg-accent-amber/10 px-2 py-0.5 rounded-md border border-accent-amber/25 flex items-center gap-1">
                <RefreshCw size={10} /> Active Recall
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight font-display">
            {pick.title}
          </h2>
        </div>

        {/* Retrievability meter */}
        <div className="rounded-lg border border-line bg-surface-muted/60 p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-foreground-muted font-medium flex items-center gap-1.5">
              <Target size={12} className="text-accent-amber" /> Estimated Retrievability
            </span>
            <span className="font-semibold text-foreground tnum">
              {pick.retrievability}%{' '}
              <span className="text-foreground-muted font-normal">
                (sweet spot ~{targetRetrievability}%)
              </span>
            </span>
          </div>

          <div className="relative h-2 w-full rounded-full bg-surface-elevated overflow-visible">
            <div
              style={{ width: `${Math.min(100, Math.max(4, pick.retrievability))}%` }}
              className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
            />
            <div
              style={{ left: `${targetRetrievability}%` }}
              title={`Desirable difficulty target: ${targetRetrievability}%`}
              className="absolute -top-0.5 h-3 w-0.5 bg-foreground/70 rounded-full"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-xs text-foreground-muted">
            <div>
              <span className="block text-[11px] opacity-75">Stability</span>
              <span className="font-semibold text-foreground tnum">{pick.stabilityDays}d</span>
            </div>
            <div>
              <span className="block text-[11px] opacity-75">Last Practiced</span>
              <span className="font-semibold text-foreground tnum">
                {formatElapsed(pick.daysSinceLastPractice)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] opacity-75">Priority Score</span>
              <span className="font-semibold text-foreground tnum">{pick.retentionPriority}/100</span>
            </div>
          </div>
        </div>

        {/* Scientific factors */}
        {pick.factors.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-foreground-muted flex items-center gap-1.5">
              <Sparkles size={12} className="text-accent" /> Why this maximizes retention
            </span>
            <ul className="flex flex-col gap-1.5">
              {pick.factors.map((factor, idx) => (
                <li
                  key={idx}
                  className="text-xs text-foreground-muted leading-relaxed flex items-start gap-2"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent/70 shrink-0" />
                  <span>{factor}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Action row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line">
          <span className="flex items-center gap-1.5 text-foreground-muted text-xs">
            <Clock size={13} className="opacity-70" />
            ~{pick.estimatedMinutes} min · {pick.attempts} {pick.attempts === 1 ? 'attempt' : 'attempts'} ·{' '}
            {pick.recallCount} {pick.recallCount === 1 ? 'recall' : 'recalls'}
          </span>
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate(problemUrl(pick))}
            className="w-full sm:w-auto px-5 text-xs font-semibold rounded-md"
          >
            <span>
              {pick.recommendedMode === 'recall' ? 'Start Active Recall' : 'Re-solve for Retention'}
            </span>
            <ArrowRight size={14} />
          </Button>
        </div>

        {/* Runner-up retention queue */}
        {runnersUp.length > 0 && (
          <div className="pt-4 border-t border-line flex flex-col gap-2">
            <span className="text-xs font-medium text-foreground-muted">
              Next Best for Retention (Interleaved)
            </span>
            <div className="flex flex-col gap-2">
              {runnersUp.map((item) => {
                const itemStyle = STATE_STYLES[item.memoryState]
                return (
                  <Link
                    key={item.id}
                    to={problemUrl(item)}
                    className="group flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-muted/40 hover:bg-surface-elevated hover:border-line-strong px-3.5 py-2.5 transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <DifficultyBadge difficulty={item.difficulty} />
                      <span className="text-xs sm:text-sm font-medium text-foreground truncate group-hover:text-accent transition-colors">
                        {item.title}
                      </span>
                    </div>
                    <div className="shrink-0 flex items-center gap-2.5">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-md border tnum ${itemStyle.badge}`}
                      >
                        {item.retrievability}% recall
                      </span>
                      <ArrowRight
                        size={14}
                        className="text-foreground-muted group-hover:text-accent group-hover:translate-x-0.5 transition-all"
                      />
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
