import React from 'react'
import { CheckCircle2, Clock } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import type { TelemetryDashboardData } from '@/hooks/useTelemetryDashboard'

const formatMins = (ms: number | null | undefined): string => {
  if (typeof ms !== 'number' || ms <= 0) return '—'
  const mins = Math.round((ms / 60000) * 10) / 10
  return `${mins}m`
}

interface DifficultyPaceBenchmarksProps {
  readonly rows: TelemetryDashboardData['difficultyBreakdown']
}

export const DifficultyPaceBenchmarks = ({
  rows,
}: DifficultyPaceBenchmarksProps): React.JSX.Element => {
  if (!rows || rows.every((r) => r.sessions === 0)) {
    return (
      <Card className="p-6 text-center text-xs text-text-tertiary font-geist">
        Solve Easy, Medium, and Hard problems to compare your pace against interview benchmarks (10m / 20m / 35m).
      </Card>
    )
  }

  return (
    <Card className="p-5 flex flex-col gap-4 bg-white/[0.01]">
      {rows.map((row) => {
        const ratio =
          row.avgSolveMs && row.targetBenchmarkMs > 0
            ? Math.min(150, Math.round((row.avgSolveMs / row.targetBenchmarkMs) * 100))
            : 0
        const barPct = Math.min(100, ratio)
        const isFast = row.onPace === true
        const barColor =
          row.avgSolveMs === null
            ? 'bg-white/10'
            : isFast
              ? 'bg-accent-green'
              : ratio <= 125
                ? 'bg-accent-amber'
                : 'bg-accent-red'

        return (
          <div key={row.difficulty} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-muted/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-geist font-bold text-text-primary">{row.difficulty}</span>
                <span className="text-[10px] font-mono text-text-tertiary">
                  {row.solved}/{row.sessions} solved · {row.soloRate}% solo · {row.abandonRate}% drop-off
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className={isFast ? 'text-accent-green font-bold' : 'text-accent-amber font-bold'}>
                  {formatMins(row.avgSolveMs)}
                </span>
                <span className="text-text-tertiary">/ {formatMins(row.targetBenchmarkMs)} target</span>
                {row.onPace !== null && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase font-geist ${
                      isFast
                        ? 'text-accent-green border-accent-green/30 bg-accent-green/10'
                        : 'text-accent-amber border-accent-amber/30 bg-accent-amber/10'
                    }`}
                  >
                    {isFast ? <CheckCircle2 size={10} /> : <Clock size={10} />}
                    {isFast ? 'On Pace' : 'Over Target'}
                  </span>
                )}
              </div>
            </div>
            <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
              <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${barPct}%` }} />
            </div>
          </div>
        )
      })}
    </Card>
  )
}
