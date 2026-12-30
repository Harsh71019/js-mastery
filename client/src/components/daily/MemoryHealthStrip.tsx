import React from 'react'
import { Brain, CheckCircle2, Flame } from 'lucide-react'
import type { DailyRetentionSummary } from '@/types/daily'
import { CountUp } from '@/components/bits'

interface MemoryHealthStripProps {
  readonly retention: DailyRetentionSummary
  readonly dailyStreak: number
}

export const MemoryHealthStrip = ({
  retention,
  dailyStreak,
}: MemoryHealthStripProps): React.JSX.Element => {
  const { totalSolved, solvedTodayCount, averageRetrievability, memoryHealth } = retention
  const total = Math.max(1, totalSolved)

  const segments = [
    { key: 'critical', label: 'Critical', count: memoryHealth.critical, color: 'bg-accent-red', text: 'text-accent-red' },
    { key: 'optimal', label: 'Optimal Window', count: memoryHealth.optimalWindow, color: 'bg-accent-amber', text: 'text-accent-amber' },
    { key: 'fading', label: 'Fading', count: memoryHealth.fading, color: 'bg-accent', text: 'text-accent' },
    { key: 'fresh', label: 'Fresh', count: memoryHealth.fresh, color: 'bg-accent-green', text: 'text-accent-green' },
  ] as const

  return (
    <div className="glass-card rounded-2xl border border-line p-4 sm:p-5 flex flex-col gap-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-line bg-surface-muted/40 px-3 sm:px-3.5 py-2.5 flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider sm:tracking-[0.16em] text-foreground-muted font-geist flex items-center gap-1.5">
            <Brain size={11} className="text-accent shrink-0" /> Avg Retention
          </span>
          <span className="text-lg sm:text-xl font-bold font-display text-foreground tnum">
            <CountUp value={averageRetrievability} />%
          </span>
        </div>

        <div className="rounded-xl border border-line bg-surface-muted/40 px-3 sm:px-3.5 py-2.5 flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider sm:tracking-[0.16em] text-foreground-muted font-geist flex items-center gap-1.5">
            <CheckCircle2 size={11} className="text-accent-green shrink-0" /> Solved Today
          </span>
          <span className="text-lg sm:text-xl font-bold font-display text-foreground tnum">
            <CountUp value={solvedTodayCount} />
          </span>
        </div>

        <div className="rounded-xl border border-line bg-surface-muted/40 px-3 sm:px-3.5 py-2.5 flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider sm:tracking-[0.16em] text-foreground-muted font-geist">
            Total Solved
          </span>
          <span className="text-lg sm:text-xl font-bold font-display text-foreground tnum">
            <CountUp value={totalSolved} />
          </span>
        </div>

        <div className="rounded-xl border border-line bg-surface-muted/40 px-3 sm:px-3.5 py-2.5 flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider sm:tracking-[0.16em] text-foreground-muted font-geist flex items-center gap-1.5">
            <Flame size={11} className="text-accent-amber shrink-0" /> Daily Streak
          </span>
          <span className="text-lg sm:text-xl font-bold font-display text-accent-amber tnum">
            <CountUp value={dailyStreak} />D
          </span>
        </div>
      </div>

      {totalSolved > 0 && (
        <div className="flex flex-col gap-2">
          <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden flex gap-0.5">
            {segments.map((seg) =>
              seg.count > 0 ? (
                <div
                  key={seg.key}
                  style={{ width: `${(seg.count / total) * 100}%` }}
                  className={`${seg.color} h-full transition-all duration-700`}
                  title={`${seg.label}: ${seg.count}`}
                />
              ) : null,
            )}
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[10px] font-geist uppercase tracking-wider text-foreground-muted">
            {segments.map((seg) => (
              <span key={seg.key} className="flex items-center gap-1.5 tnum">
                <span className={`inline-block w-2 h-2 rounded-full ${seg.color}`} />
                <span>{seg.label}:</span>
                <strong className={seg.count > 0 ? seg.text : 'text-foreground-muted'}>{seg.count}</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
