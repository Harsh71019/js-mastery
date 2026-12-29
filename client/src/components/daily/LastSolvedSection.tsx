import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Clock, History } from 'lucide-react'
import type { RetentionItem } from '@/types/daily'
import { DifficultyBadge, TypeBadge } from '@/components/ui/Badge'

interface LastSolvedSectionProps {
  readonly items: readonly RetentionItem[]
}

const formatRelativeTimestamp = (iso: string): string => {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return 'Recently'
  const diffMin = Math.max(0, Math.round((Date.now() - ms) / 60_000))
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHours = Math.round(diffMin / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.round(diffHours / 24)
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 30) return `${diffDays}d ago`
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export const LastSolvedSection = ({ items }: LastSolvedSectionProps): React.JSX.Element => {
  const latest = items[0]
  const history = items.slice(1)

  return (
    <section className="glass-card rounded-3xl border border-line overflow-hidden">
      <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-line bg-surface-muted/40">
        <div className="flex items-center gap-2">
          <History size={14} className="text-accent-green" />
          <span className="text-accent-green text-xs font-bold uppercase tracking-[0.18em] font-geist">
            What You Solved Last
          </span>
        </div>
        {items.length > 0 && (
          <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted font-geist tnum">
            Last {items.length} solved
          </span>
        )}
      </div>

      {!latest ? (
        <div className="p-6 sm:p-8 text-center flex flex-col items-center gap-2">
          <p className="text-sm font-semibold text-foreground">No solved problems yet</p>
          <p className="text-xs text-foreground-muted max-w-sm">
            Complete today’s Daily Challenge or any problem from the catalog and it will appear here.
          </p>
        </div>
      ) : (
        <div className="p-5 sm:p-6 flex flex-col gap-5">
          {/* Most recently solved spotlight */}
          <Link
            to={`/problem/${encodeURIComponent(latest.id)}`}
            className="group rounded-2xl border border-accent-green/25 bg-accent-green/[0.05] hover:bg-accent-green/[0.09] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
          >
            <div className="min-w-0 flex flex-col gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-accent-green font-geist bg-accent-green/10 border border-accent-green/25 px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 size={11} /> Last Solved · {formatRelativeTimestamp(latest.lastPracticedAt)}
                </span>
                <DifficultyBadge difficulty={latest.difficulty} />
                {latest.type !== 'coding' && <TypeBadge type={latest.type} />}
              </div>
              <h3 className="text-lg font-bold font-display text-foreground group-hover:text-accent-green transition-colors truncate">
                {latest.title}
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-geist text-foreground-muted">
                <span className="uppercase tracking-wider">{latest.category.replace(/-/g, ' ')}</span>
                <span>·</span>
                <span className="tnum">
                  {latest.attempts} {latest.attempts === 1 ? 'attempt' : 'attempts'}
                </span>
                {typeof latest.executionTimeMs === 'number' && (
                  <>
                    <span>·</span>
                    <span className="tnum">{latest.executionTimeMs} ms</span>
                  </>
                )}
                <span>·</span>
                <span className="tnum">{latest.retrievability}% recall</span>
              </div>
            </div>

            <div className="shrink-0 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider font-geist text-accent-green">
              <span>Review Code</span>
              <ArrowRight
                size={14}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </div>
          </Link>

          {/* Recent solved history list */}
          {history.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-foreground-muted font-geist">
                Recent Solved History
              </span>
              <div className="divide-y divide-line rounded-2xl border border-line bg-surface-muted/25 overflow-hidden">
                {history.map((item) => (
                  <Link
                    key={item.id}
                    to={`/problem/${encodeURIComponent(item.id)}`}
                    className="group flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-muted/50 transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <DifficultyBadge difficulty={item.difficulty} />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-foreground truncate group-hover:text-accent transition-colors">
                          {item.title}
                        </p>
                        <p className="text-[10px] font-geist text-foreground-muted uppercase tracking-wider truncate">
                          {item.category.replace(/-/g, ' ')} · {item.attempts}{' '}
                          {item.attempts === 1 ? 'attempt' : 'attempts'}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-3">
                      <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-geist text-foreground-muted tnum">
                        <Clock size={11} className="opacity-70" />
                        {formatRelativeTimestamp(item.lastPracticedAt)}
                      </span>
                      <span className="text-[10px] font-bold font-geist px-2 py-0.5 rounded-full border border-line bg-surface-muted/60 text-foreground-muted tnum">
                        {item.retrievability}%
                      </span>
                      <ArrowRight
                        size={13}
                        className="text-foreground-muted group-hover:text-accent group-hover:translate-x-0.5 transition-all"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
