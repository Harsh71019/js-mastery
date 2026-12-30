import React, { memo, useState } from 'react'
import { useDifficultyProgression } from '@/hooks/useDifficultyProgression'
import { Card } from '@/components/ui/Card'
import type { MonthBucket } from '@/hooks/useDifficultyProgression'

const CHART_HEIGHT = 120

const DIFFICULTY_COLORS = {
  hard:     'var(--color-accent-red)',
  medium:   'var(--color-accent-amber)',
  easy:     'var(--color-accent-green)',
  beginner: 'var(--color-accent-blue)',
} as const

const LEGEND = [
  { key: 'hard',     label: 'HARD',     color: DIFFICULTY_COLORS.hard     },
  { key: 'medium',   label: 'MEDIUM',   color: DIFFICULTY_COLORS.medium   },
  { key: 'easy',     label: 'EASY',     color: DIFFICULTY_COLORS.easy     },
  { key: 'beginner', label: 'BEGINNER', color: DIFFICULTY_COLORS.beginner },
] as const

interface BarProps {
  readonly month:      MonthBucket
  readonly maxTotal:   number
  readonly isSelected: boolean
  readonly onSelect:   (key: string) => void
}

const MonthBar = memo(({ month, maxTotal, isSelected, onSelect }: BarProps): React.JSX.Element => {
  const barH      = Math.max(4, (month.total / maxTotal) * CHART_HEIGHT)
  const safeTotal = month.total || 1

  const hardPct     = (month.hard     / safeTotal) * 100
  const mediumPct   = (month.medium   / safeTotal) * 100
  const easyPct     = (month.easy     / safeTotal) * 100
  const beginnerPct = (month.beginner / safeTotal) * 100

  return (
    <button
      type="button"
      onClick={() => onSelect(month.key)}
      aria-pressed={isSelected}
      className="flex-1 min-w-[44px] flex flex-col items-center gap-3 group/mbar cursor-pointer focus:outline-none"
    >
      <div className="w-full flex flex-col justify-end" style={{ height: `${CHART_HEIGHT}px` }}>
        <div
          className={`w-full rounded-sm overflow-hidden border transition-all duration-500 ${
            isSelected
              ? 'border-white/50 shadow-glow-sm ring-1 ring-white/30'
              : 'border-white/[0.03] group-hover/mbar:border-white/10 group-hover/mbar:shadow-glow-sm'
          }`}
          style={{ height: `${barH}px` }}
        >
          <div style={{ height: `${hardPct}%`,     backgroundColor: DIFFICULTY_COLORS.hard }}     />
          <div style={{ height: `${mediumPct}%`,   backgroundColor: DIFFICULTY_COLORS.medium }}   />
          <div style={{ height: `${easyPct}%`,     backgroundColor: DIFFICULTY_COLORS.easy }}     />
          <div style={{ height: `${beginnerPct}%`, backgroundColor: DIFFICULTY_COLORS.beginner }} />
        </div>
      </div>
      <span
        className={`text-[10px] font-bold font-geist transition-colors uppercase tracking-tighter ${
          isSelected ? 'text-text-primary' : 'text-text-tertiary group-hover/mbar:text-text-secondary'
        }`}
      >
        {month.label}
      </span>
    </button>
  )
})
MonthBar.displayName = 'MonthBar'

export const DifficultyProgression = (): React.JSX.Element => {
  const { months, maxTotal } = useDifficultyProgression()
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const hasData = months.some((m) => m.total > 0)
  const selectedMonth = selectedKey ? months.find((m) => m.key === selectedKey) ?? null : null

  const handleSelect = React.useCallback((key: string) => {
    setSelectedKey((prev) => (prev === key ? null : key))
  }, [])

  return (
    <Card className="p-4 sm:p-8 bg-white/[0.01] flex flex-col gap-6 h-full min-h-[240px] sm:min-h-[300px]">
      {!hasData ? (
        <div className="h-full flex items-center justify-center">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] font-geist text-text-tertiary opacity-30 text-center max-w-[200px]">
            Plotting difficulty evolution... Verification log empty.
          </span>
        </div>
      ) : (
        <>
          <div className="flex items-end gap-2 sm:gap-3 flex-1 min-h-[160px] overflow-x-auto no-scrollbar pb-1">
            {months.map((month) => (
              <MonthBar
                key={month.key}
                month={month}
                maxTotal={maxTotal}
                isSelected={selectedKey === month.key}
                onSelect={handleSelect}
              />
            ))}
          </div>

          {selectedMonth && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] font-geist">
              <span className="font-bold text-text-primary uppercase">
                {selectedMonth.label} · {selectedMonth.total} total
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono tnum">
                <span className="text-accent-red">H: {selectedMonth.hard}</span>
                <span className="text-accent-amber">M: {selectedMonth.medium}</span>
                <span className="text-accent-green">E: {selectedMonth.easy}</span>
                <span className="text-accent-blue">B: {selectedMonth.beginner}</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 sm:gap-6 flex-wrap pt-4 sm:pt-6 border-t border-white/5">
            {LEGEND.map((item) => (
              <div key={item.key} className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.color, boxShadow: `0 0 8px ${item.color}44` }} />
                <span className="text-[10px] font-bold font-geist text-text-tertiary tracking-widest">{item.label}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}
