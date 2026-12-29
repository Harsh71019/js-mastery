import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Brain, Clock, RefreshCw, Sparkles, Target } from 'lucide-react'
import type { MemoryState, RetentionItem } from '@/types/daily'
import { DifficultyBadge, TypeBadge } from '@/components/ui/Badge'
import { BorderGlow, Magnet, StarBorder } from '@/components/bits'

interface RetentionPickCardProps {
  readonly pick: RetentionItem | null
  readonly queue: readonly RetentionItem[]
  readonly targetRetrievability: number
}

const STATE_STYLES: Record<
  MemoryState,
  { readonly label: string; readonly badge: string; readonly bar: string; readonly glow: string }
> = {
  critical: {
    label: 'Critical Decay',
    badge: 'text-accent-red bg-accent-red/10 border-accent-red/30',
    bar: 'bg-accent-red',
    glow: '#ef4444',
  },
  'optimal-window': {
    label: 'Optimal Window',
    badge: 'text-accent-amber bg-accent-amber/10 border-accent-amber/30',
    bar: 'bg-accent-amber',
    glow: '#f59e0b',
  },
  fading: {
    label: 'Fading Trace',
    badge: 'text-accent bg-accent/10 border-accent/30',
    bar: 'bg-accent',
    glow: '#4f8dff',
  },
  fresh: {
    label: 'Fresh Memory',
    badge: 'text-accent-green bg-accent-green/10 border-accent-green/30',
    bar: 'bg-accent-green',
    glow: '#2dd4a0',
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
      <div className="glass-card rounded-3xl border border-line p-6 sm:p-8 flex flex-col items-center text-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl border border-accent/25 bg-accent/10 text-accent">
          <Brain size={22} />
        </div>
        <h2 className="font-display text-lg font-bold text-foreground">
          Max-Retention Engine Standing By
        </h2>
        <p className="text-xs sm:text-sm text-foreground-muted max-w-md leading-relaxed">
          Solve your first problem to activate the FSRS forgetting-curve engine. Once you have solved
          problems, we’ll automatically pick the exact one to revisit for maximum long-term retention.
        </p>
      </div>
    )
  }

  const style = STATE_STYLES[pick.memoryState]
  const runnersUp = queue.slice(1)

  return (
    <BorderGlow glowColor={style.glow} className="overflow-hidden">
      <div className="pointer-events-none absolute top-0 right-0 -mr-20 -mt-20 h-64 w-64 rounded-full bg-accent-amber/10 blur-[65px]" />

      {/* Top header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-3.5 sm:py-4 border-b border-line bg-surface-muted/40">
        <div className="flex items-center gap-2">
          <Brain size={14} className="text-accent-amber" />
          <span className="text-accent-amber text-xs font-bold uppercase tracking-[0.18em] font-geist">
            Max-Retention Pick
          </span>
        </div>
        <span
          className={`text-[10px] font-bold uppercase tracking-[0.16em] font-geist px-2.5 py-0.5 rounded-full border ${style.badge}`}
        >
          {style.label}
        </span>
      </div>

      {/* Main body */}
      <div className="p-5 sm:p-7 flex flex-col gap-5 relative z-10">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <DifficultyBadge difficulty={pick.difficulty} />
            {pick.type !== 'coding' && <TypeBadge type={pick.type} />}
            <span className="text-foreground-muted text-[10px] font-bold uppercase tracking-wider font-geist bg-surface-muted/60 px-2.5 py-0.5 rounded-full border border-line">
              {pick.category.replace(/-/g, ' ')}
            </span>
            {pick.recommendedMode === 'recall' && (
              <span className="text-accent-amber text-[10px] font-bold uppercase tracking-wider font-geist bg-accent-amber/10 px-2.5 py-0.5 rounded-full border border-accent-amber/25 flex items-center gap-1">
                <RefreshCw size={10} /> Active Recall
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight font-display">
            {pick.title}
          </h2>
        </div>

        {/* Retrievability meter */}
        <div className="rounded-2xl border border-line bg-surface-muted/40 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs font-geist">
            <span className="uppercase tracking-[0.15em] text-foreground-muted font-bold flex items-center gap-1.5">
              <Target size={12} className="text-accent-amber" /> Estimated Retrievability
            </span>
            <span className="font-bold text-foreground tnum">
              {pick.retrievability}%{' '}
              <span className="text-foreground-muted font-normal">
                (sweet spot ~{targetRetrievability}%)
              </span>
            </span>
          </div>

          <div className="relative h-2.5 w-full rounded-full bg-white/10 overflow-visible">
            <div
              style={{ width: `${Math.min(100, Math.max(4, pick.retrievability))}%` }}
              className={`h-full rounded-full transition-all duration-700 ${style.bar}`}
            />
            <div
              style={{ left: `${targetRetrievability}%` }}
              title={`Desirable difficulty target: ${targetRetrievability}%`}
              className="absolute -top-1 bottom-0 h-4.5 w-0.5 bg-white/80 rounded-full shadow-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-geist text-foreground-muted">
            <div>
              <span className="block text-[9px] uppercase tracking-wider opacity-70">Stability</span>
              <span className="font-bold text-foreground tnum">{pick.stabilityDays}d</span>
            </div>
            <div>
              <span className="block text-[9px] uppercase tracking-wider opacity-70">Last Practiced</span>
              <span className="font-bold text-foreground tnum">
                {formatElapsed(pick.daysSinceLastPractice)}
              </span>
            </div>
            <div>
              <span className="block text-[9px] uppercase tracking-wider opacity-70">Priority Score</span>
              <span className="font-bold text-foreground tnum">{pick.retentionPriority}/100</span>
            </div>
          </div>
        </div>

        {/* Scientific factors */}
        {pick.factors.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-foreground-muted font-geist flex items-center gap-1.5">
              <Sparkles size={11} className="text-accent" /> Why this maximizes retention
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
          <span className="flex items-center gap-1.5 text-foreground-muted text-xs font-geist">
            <Clock size={13} className="opacity-70" />
            ~{pick.estimatedMinutes} min · {pick.attempts} {pick.attempts === 1 ? 'attempt' : 'attempts'} ·{' '}
            {pick.recallCount} {pick.recallCount === 1 ? 'recall' : 'recalls'}
          </span>
          <Magnet padding={24} magnetStrength={6} wrapperClassName="w-full sm:w-auto">
            <StarBorder
              as="button"
              type="button"
              onClick={() => navigate(problemUrl(pick))}
              radius={999}
              color="var(--color-accent)"
              trailColor="#ffb347"
              backgroundColor="var(--color-surface-elevated)"
              textColor="var(--color-foreground)"
              hover="reveal"
              clickPulse
              className="active-press w-full sm:w-auto min-h-11 px-6 py-2.5 font-geist font-bold uppercase text-xs tracking-wider shadow-glow hover:shadow-glow-strong cursor-pointer"
            >
              <span>
                {pick.recommendedMode === 'recall' ? 'Start Active Recall' : 'Re-solve for Retention'}
              </span>
              <ArrowRight size={14} />
            </StarBorder>
          </Magnet>
        </div>

        {/* Runner-up retention queue */}
        {runnersUp.length > 0 && (
          <div className="pt-4 border-t border-line flex flex-col gap-2.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-foreground-muted font-geist">
              Next Best for Retention (Interleaved)
            </span>
            <div className="flex flex-col gap-2">
              {runnersUp.map((item) => {
                const itemStyle = STATE_STYLES[item.memoryState]
                return (
                  <Link
                    key={item.id}
                    to={problemUrl(item)}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/30 hover:bg-surface-muted/60 hover:border-line-strong px-3.5 py-2.5 transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <DifficultyBadge difficulty={item.difficulty} />
                      <span className="text-xs sm:text-sm font-semibold text-foreground truncate group-hover:text-accent transition-colors">
                        {item.title}
                      </span>
                    </div>
                    <div className="shrink-0 flex items-center gap-2.5">
                      <span
                        className={`text-[10px] font-bold font-geist px-2 py-0.5 rounded-full border tnum ${itemStyle.badge}`}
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
    </BorderGlow>
  )
}
