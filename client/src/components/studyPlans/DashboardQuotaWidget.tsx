import React from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  Check,
  Circle,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { DifficultyBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { useActiveTargetStudyPlan } from '@/hooks/useTargetStudyPlan'
import type { QuotaItemSource } from '@/types/targetStudyPlan'

const SOURCE_CHIP: Record<QuotaItemSource, { label: string; className: string }> = {
  new: { label: 'New', className: 'text-accent bg-accent/10 border-accent/30' },
  retention: { label: 'FSRS', className: 'text-accent-purple bg-accent-purple/10 border-accent-purple/30' },
  weak_topic: { label: 'Weak', className: 'text-accent-amber bg-accent-amber/10 border-accent-amber/30' },
}

export const DashboardQuotaWidget: React.FC = () => {
  const { plan, loading, mutating, rebalancePlan } = useActiveTargetStudyPlan()

  if (loading) {
    return <div className="glass-card h-32 rounded-2xl animate-pulse relative z-10" />
  }

  if (!plan) {
    return (
      <Card spotlightColor="#9b7bff" className="p-5 sm:p-6 relative z-10 border-accent-purple/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="grid h-6 w-6 place-items-center rounded-lg border border-accent-purple/30 bg-accent-purple/10 text-accent-purple">
                <CalendarClock size={13} />
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent-purple font-geist">
                FAANG in X Weeks
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-foreground font-display">
              Dynamic Target-Date Study Plan
            </h3>
            <p className="mt-1 text-xs text-foreground-muted">
              Set an interview date, weekly hours, and role track to get a daily quota blending new high-yield problems, FSRS reviews, and weak-topic drills.
            </p>
          </div>
          <Link
            to="/study-plans?tab=custom"
            className="active-press shrink-0 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-accent-foreground border border-white/15 shadow-glow hover:bg-accent-strong transition-all font-geist"
          >
            <Sparkles size={14} />
            Build Plan
            <ArrowRight size={14} />
          </Link>
        </div>
      </Card>
    )
  }

  const todayItems = plan.todayQuota?.items ?? []

  return (
    <Card spotlightColor="#4f8dff" className="p-5 sm:p-6 relative z-10 border-accent/25">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="grid h-6 w-6 place-items-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
              <CalendarClock size={13} />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent font-geist">
              Today’s Study Plan Quota
            </span>
            <span className="rounded-full border border-line bg-bg-secondary px-2 py-0.5 text-[10px] font-bold text-foreground-muted font-geist tnum">
              {plan.rebalanceStatus.daysRemaining}d to interview
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-foreground font-display truncate">
            {plan.title}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {plan.rebalanceStatus.needsRebalance && (
            <button
              type="button"
              disabled={mutating}
              onClick={() => void rebalancePlan(plan.planId)}
              className="inline-flex items-center gap-1.5 rounded-full border border-accent-amber/40 bg-accent-amber/10 px-3 py-1.5 text-[11px] font-bold text-accent-amber hover:bg-accent-amber/20 transition-colors cursor-pointer font-geist"
            >
              <RefreshCw size={12} className={mutating ? 'animate-spin' : ''} />
              Rebalance
            </button>
          )}
          <Link
            to="/study-plans?tab=custom"
            className="inline-flex items-center gap-1 rounded-full border border-line bg-bg-secondary px-3 py-1.5 text-[11px] font-bold text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors font-geist"
          >
            Full Plan <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      {/* Quota Progress Strip */}
      <div className="mb-4 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-accent transition-all duration-500"
            style={{
              width: `${
                plan.progress.todayTotalItems > 0
                  ? Math.round(
                      (plan.progress.todayCompletedItems / plan.progress.todayTotalItems) * 100,
                    )
                  : 0
              }%`,
            }}
          />
        </div>
        <span className="shrink-0 text-[11px] font-bold text-foreground-muted font-geist tnum">
          <span className="text-foreground">{plan.progress.todayCompletedItems}</span>/
          {plan.progress.todayTotalItems} done · {plan.progress.todayEstimatedMinutes}m
        </span>
      </div>

      {/* Today's Items */}
      {todayItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {todayItems.slice(0, 4).map((item) => {
            const chip = SOURCE_CHIP[item.source]
            return (
              <Link
                key={item.problemId}
                to={`/problem/${encodeURIComponent(item.problemId)}`}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-bg-secondary/70 px-3 py-2.5 text-xs hover:border-accent/40 hover:bg-white/5 transition-colors"
              >
                {item.completed ? (
                  <Check size={14} className="shrink-0 text-accent-green" />
                ) : (
                  <Circle size={13} className="shrink-0 text-text-tertiary" />
                )}
                <span
                  className={`min-w-0 flex-1 truncate font-medium ${
                    item.completed ? 'text-text-secondary line-through' : 'text-foreground'
                  }`}
                >
                  {item.title}
                </span>
                <span
                  className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase font-geist ${chip.className}`}
                >
                  {chip.label}
                </span>
                <DifficultyBadge difficulty={item.difficulty} />
              </Link>
            )
          })}
        </div>
      ) : (
        <p className="text-xs text-foreground-muted">
          Today’s quota is clear. Open your study plan to rebalance or preview upcoming days.
        </p>
      )}
    </Card>
  )
}
