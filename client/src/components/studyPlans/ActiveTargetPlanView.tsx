import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  Check,
  Circle,
  Clock,
  RefreshCw,
  Settings2,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import { DifficultyBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { getCompanyMeta } from '@/data/companies'
import type {
  PaceStatus,
  QuotaItemSource,
  TargetPlanItem,
  TargetStudyPlan,
} from '@/types/targetStudyPlan'

interface ActiveTargetPlanViewProps {
  plan: TargetStudyPlan
  mutating: boolean
  onRebalance: () => Promise<void>
  onEditConfig: () => void
  onArchive: () => Promise<void>
}

const problemPath = (id: string) => `/problem/${encodeURIComponent(id)}`

const SOURCE_META: Record<
  QuotaItemSource,
  { label: string; className: string }
> = {
  new: {
    label: 'High-Yield',
    className: 'border-accent/35 bg-accent/10 text-accent',
  },
  retention: {
    label: 'FSRS Review',
    className: 'border-accent-purple/35 bg-accent-purple/10 text-accent-purple',
  },
  weak_topic: {
    label: 'Weak Topic',
    className: 'border-accent-amber/35 bg-accent-amber/10 text-accent-amber',
  },
}

const PACE_META: Record<PaceStatus, { label: string; className: string }> = {
  on_track: {
    label: 'On Track',
    className: 'border-accent-green/35 bg-accent-green/10 text-accent-green',
  },
  ahead: {
    label: 'Ahead of Schedule',
    className: 'border-accent/35 bg-accent/10 text-accent',
  },
  behind: {
    label: 'Behind Pace',
    className: 'border-accent-amber/35 bg-accent-amber/10 text-accent-amber',
  },
  completed: {
    label: 'Plan Complete',
    className: 'border-accent-green/40 bg-accent-green/15 text-accent-green',
  },
}

const TRACK_LABELS: Record<TargetStudyPlan['config']['track'], string> = {
  swe: 'SWE / Algorithms',
  frontend: 'Frontend JS & UI',
  fullstack: 'Fullstack Blend',
}

const formatShortDate = (isoDate: string): string => {
  const parsed = new Date(`${isoDate}T00:00:00.000Z`)
  if (!Number.isFinite(parsed.getTime())) return isoDate
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

const QuotaItemRow: React.FC<{ item: TargetPlanItem }> = ({ item }) => {
  const sourceStyle = SOURCE_META[item.source]
  return (
    <Link
      to={problemPath(item.problemId)}
      className="flex min-h-14 items-center gap-3 px-4 py-2.5 text-sm hover:bg-white/5 transition-colors sm:px-5"
    >
      {item.completed ? (
        <Check size={16} className="shrink-0 text-accent-green" aria-hidden="true" />
      ) : (
        <Circle size={14} className="shrink-0 text-text-tertiary" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`font-medium truncate ${
              item.completed ? 'text-text-secondary line-through' : 'text-text-primary'
            }`}
          >
            {item.title}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist ${sourceStyle.className}`}
          >
            {sourceStyle.label}
          </span>
        </div>
        {item.reason && (
          <p className="mt-0.5 text-[11px] text-text-secondary truncate">{item.reason}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden sm:inline text-[11px] text-text-secondary font-geist tnum">
          {item.estimatedMinutes}m
        </span>
        <DifficultyBadge difficulty={item.difficulty} />
      </div>
    </Link>
  )
}

export const ActiveTargetPlanView: React.FC<ActiveTargetPlanViewProps> = ({
  plan,
  mutating,
  onRebalance,
  onEditConfig,
  onArchive,
}) => {
  const [filter, setFilter] = useState<'upcoming' | 'all' | 'past'>('upcoming')
  const [showAllDays, setShowAllDays] = useState(false)

  const pace = PACE_META[plan.rebalanceStatus.paceStatus]
  const companyMeta = plan.config.targetCompany
    ? getCompanyMeta(plan.config.targetCompany)
    : null

  const todayQuota = plan.todayQuota
  const nextTodayItem = todayQuota?.items.find((item) => !item.completed) ?? null

  const filteredDays = useMemo(() => {
    if (filter === 'upcoming') {
      return plan.schedule.filter((day) => day.date >= plan.today)
    }
    if (filter === 'past') {
      return plan.schedule.filter((day) => day.date < plan.today)
    }
    return plan.schedule
  }, [filter, plan.schedule, plan.today])

  const visibleDays = showAllDays ? filteredDays : filteredDays.slice(0, 14)

  return (
    <div className="flex flex-col gap-5">
      {/* Plan Summary Hero */}
      <Card className="border-accent/25 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist ${pace.className}`}
              >
                <TrendingUp size={11} />
                {pace.label}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-bg-secondary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-foreground-muted font-geist">
                {TRACK_LABELS[plan.config.track]}
              </span>
              {companyMeta && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg-secondary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-text-primary font-geist">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: companyMeta.accentColor }}
                  />
                  {companyMeta.name}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-text-primary font-display">{plan.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary font-geist tnum">
              <span className="inline-flex items-center gap-1">
                <CalendarDays size={13} className="text-accent" />
                Target: {formatShortDate(plan.config.targetDate)} ({plan.rebalanceStatus.daysRemaining}d left)
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock size={13} className="text-accent-amber" />
                {plan.config.hoursPerWeek}h/wk · ~{plan.progress.todayTargetMinutes}m/day
              </span>
              <span className="inline-flex items-center gap-1">
                <Target size={13} className="text-accent-green" />
                {plan.progress.completedItems}/{plan.progress.totalItems} items ({plan.progress.completionPct}%)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={mutating}
              onClick={() => void onRebalance()}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold font-geist transition-all cursor-pointer disabled:opacity-60 ${
                plan.rebalanceStatus.needsRebalance
                  ? 'border-accent-amber/50 bg-accent-amber/15 text-accent-amber hover:bg-accent-amber/25'
                  : 'border-line bg-bg-secondary text-text-primary hover:border-line-strong'
              }`}
            >
              <RefreshCw size={13} className={mutating ? 'animate-spin' : ''} />
              {mutating ? 'Rebalancing…' : 'Rebalance'}
            </button>
            <button
              type="button"
              disabled={mutating}
              onClick={onEditConfig}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground-muted hover:text-text-primary hover:border-line-strong transition-colors cursor-pointer"
            >
              <Settings2 size={13} />
              Adjust Plan
            </button>
            <button
              type="button"
              disabled={mutating}
              onClick={() => void onArchive()}
              aria-label="Archive study plan"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-line bg-bg-secondary text-foreground-muted hover:text-accent-red hover:border-accent-red/40 transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${plan.progress.completionPct}%` }}
            />
          </div>
        </div>

        {/* Rebalance Banner if behind or ahead */}
        {plan.rebalanceStatus.needsRebalance && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent-amber/30 bg-accent-amber/10 px-4 py-3 text-xs">
            <span className="text-text-primary">
              {plan.rebalanceStatus.missedItemsCount > 0 ? (
                <>
                  <strong className="text-accent-amber">
                    {plan.rebalanceStatus.missedItemsCount} missed{' '}
                    {plan.rebalanceStatus.missedItemsCount === 1 ? 'item' : 'items'}
                  </strong>{' '}
                  across {plan.rebalanceStatus.missedDaysCount} past{' '}
                  {plan.rebalanceStatus.missedDaysCount === 1 ? 'day' : 'days'}. Rebalance to carry them forward smoothly.
                </>
              ) : (
                <>
                  <strong className="text-accent">
                    {plan.rebalanceStatus.completedEarlyCount} items completed early!
                  </strong>{' '}
                  Rebalance to pull fresh high-yield problems into your remaining runway.
                </>
              )}
            </span>
            <button
              type="button"
              disabled={mutating}
              onClick={() => void onRebalance()}
              className="rounded-full bg-accent-amber px-3.5 py-1.5 text-[11px] font-bold text-bg-primary hover:opacity-90 transition-opacity cursor-pointer"
            >
              Auto-Rebalance Now
            </button>
          </div>
        )}
      </Card>

      {/* Today's Quota Spotlight */}
      <Card className="border-accent-blue/30">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-accent" />
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent font-geist">
                Today’s Quota · {formatShortDate(plan.today)}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-text-secondary font-geist tnum">
              {plan.progress.todayCompletedItems}/{plan.progress.todayTotalItems} completed ·{' '}
              {plan.progress.todayCompletedMinutes}/{plan.progress.todayEstimatedMinutes} min
            </p>
          </div>
          {nextTodayItem && (
            <Link
              to={problemPath(nextTodayItem.problemId)}
              className="active-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground border border-white/15 shadow-glow hover:bg-accent-strong transition-all"
            >
              <span className="truncate max-w-[200px]">Start · {nextTodayItem.title}</span>
              <ArrowRight size={14} className="shrink-0" />
            </Link>
          )}
        </div>

        {todayQuota && todayQuota.items.length > 0 ? (
          <div className="divide-y divide-white/5">
            {todayQuota.items.map((item) => (
              <QuotaItemRow key={`today-${item.problemId}`} item={item} />
            ))}
          </div>
        ) : (
          <div className="px-5 py-6 text-sm text-text-secondary">
            No items scheduled for today. Click <strong>Rebalance</strong> to refresh your daily quota.
          </div>
        )}
      </Card>

      {/* Day-by-Day Schedule */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-foreground-muted font-geist">
            Day-by-Day Schedule ({filteredDays.length} days)
          </h3>
          <div className="inline-flex rounded-full border border-line bg-bg-secondary p-0.5 text-[11px] font-geist">
            {(['upcoming', 'all', 'past'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setFilter(tab)
                  setShowAllDays(false)
                }}
                className={`rounded-full px-3 py-1 font-semibold capitalize transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-accent text-accent-foreground'
                    : 'text-foreground-muted hover:text-foreground'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <ol className="flex flex-col gap-3">
          {visibleDays.map((day) => {
            const isToday = day.date === plan.today
            const dayDone = day.items.filter((i) => i.completed).length
            const allDone = day.items.length > 0 && dayDone === day.items.length
            return (
              <li key={day.date}>
                <Card
                  className={
                    isToday
                      ? 'border-accent/45'
                      : allDone
                        ? 'border-accent-green/30'
                        : 'border-white/10'
                  }
                >
                  <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted font-geist tnum">
                        Day {day.dayIndex}
                      </span>
                      <span className="text-sm font-semibold text-text-primary">
                        {formatShortDate(day.date)}
                      </span>
                      {isToday && (
                        <span className="rounded-full bg-accent/15 border border-accent/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent font-geist">
                          Today
                        </span>
                      )}
                      {allDone && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent-green/10 border border-accent-green/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-green font-geist">
                          <Check size={10} /> Done
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-bold text-foreground-muted font-geist tnum">
                      <span className="text-text-primary">{dayDone}</span>/{day.items.length} ·{' '}
                      {day.estimatedMinutes}m
                    </span>
                  </div>
                  {day.items.length > 0 ? (
                    <div className="divide-y divide-white/5">
                      {day.items.map((item) => (
                        <QuotaItemRow key={`${day.date}-${item.problemId}`} item={item} />
                      ))}
                    </div>
                  ) : (
                    <p className="px-5 py-3 text-xs text-text-secondary">Rest / buffer day.</p>
                  )}
                </Card>
              </li>
            )
          })}
        </ol>

        {filteredDays.length > 14 && (
          <button
            type="button"
            onClick={() => setShowAllDays((prev) => !prev)}
            className="self-center rounded-full border border-line bg-bg-secondary px-4 py-2 text-xs font-semibold text-foreground-muted hover:text-text-primary hover:border-line-strong transition-colors cursor-pointer"
          >
            {showAllDays ? 'Show First 14 Days' : `Show All ${filteredDays.length} Days`}
          </button>
        )}
      </div>
    </div>
  )
}
