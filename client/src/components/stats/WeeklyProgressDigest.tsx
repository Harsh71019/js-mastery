import React from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import type { TelemetryDashboardData } from '@/hooks/useTelemetryDashboard'

const formatMs = (ms: number | null | undefined): string => {
  if (typeof ms !== 'number' || ms <= 0) return '—'
  const totalSec = Math.round(ms / 1000)
  if (totalSec < 60) return `${totalSec}s`
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`
}

const DeltaPill = ({
  delta,
  suffix = '',
  invertGood = false,
}: {
  readonly delta: number | null
  readonly suffix?: string
  readonly invertGood?: boolean
}) => {
  if (delta === null || delta === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-text-tertiary">
        <Minus size={10} /> 0{suffix}
      </span>
    )
  }
  const isPositive = delta > 0
  const isGood = invertGood ? !isPositive : isPositive
  const color = isGood ? 'text-accent-green' : 'text-accent-red'
  const Icon = isPositive ? ArrowUpRight : ArrowDownRight
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-mono font-bold ${color} tnum`}>
      <Icon size={11} />
      {isPositive ? '+' : ''}
      {delta}
      {suffix}
    </span>
  )
}

interface WeeklyProgressDigestProps {
  readonly digest: TelemetryDashboardData['weeklyDigest']
}

export const WeeklyProgressDigest = ({
  digest,
}: WeeklyProgressDigestProps): React.JSX.Element => {
  if (!digest) {
    return (
      <Card className="p-5 text-center text-xs text-text-tertiary font-geist">
        Weekly progress digest will appear once coding sessions are recorded.
      </Card>
    )
  }

  const { current, deltas } = digest
  const solveDeltaSec =
    deltas.avgSolveMs !== null ? Math.round(deltas.avgSolveMs / 1000) : null

  return (
    <Card className="p-4 sm:p-5 bg-white/[0.01]">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-line bg-surface-muted/50 p-3 flex flex-col gap-1">
          <span className="text-[9px] uppercase font-bold tracking-wider text-text-tertiary font-geist">
            Active Time (7d)
          </span>
          <span className="text-xl font-bold font-mono text-accent-blue tnum">
            {current.activeMinutes}m
          </span>
          <DeltaPill delta={deltas.activeMinutes} suffix="m vs prev" />
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/50 p-3 flex flex-col gap-1">
          <span className="text-[9px] uppercase font-bold tracking-wider text-text-tertiary font-geist">
            Solved (7d)
          </span>
          <span className="text-xl font-bold font-mono text-accent-green tnum">
            {current.solved}
          </span>
          <DeltaPill delta={deltas.solved} suffix=" vs prev" />
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/50 p-3 flex flex-col gap-1">
          <span className="text-[9px] uppercase font-bold tracking-wider text-text-tertiary font-geist">
            Solo Rate (7d)
          </span>
          <span className="text-xl font-bold font-mono text-text-primary tnum">
            {current.soloRate}%
          </span>
          <DeltaPill delta={deltas.soloRate} suffix="%" />
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/50 p-3 flex flex-col gap-1">
          <span className="text-[9px] uppercase font-bold tracking-wider text-text-tertiary font-geist">
            Avg Solve Pace
          </span>
          <span className="text-xl font-bold font-mono text-accent-purple tnum">
            {formatMs(current.avgSolveMs)}
          </span>
          <DeltaPill delta={solveDeltaSec} suffix="s" invertGood />
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/50 p-3 flex flex-col gap-1 col-span-2 md:col-span-1">
          <span className="text-[9px] uppercase font-bold tracking-wider text-text-tertiary font-geist">
            Big-O Accuracy
          </span>
          <span className="text-xl font-bold font-mono text-accent-amber tnum">
            {current.complexityAccuracyRate}%
          </span>
          <DeltaPill delta={deltas.complexityAccuracyRate} suffix="%" />
        </div>
      </div>
    </Card>
  )
}
