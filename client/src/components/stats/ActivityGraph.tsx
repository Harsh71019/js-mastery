import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { ActivityDay } from '@/hooks/useActivityGraph'

interface ActivityGraphProps {
  readonly days: readonly ActivityDay[]
  readonly totalSolvedInWindow: number
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', '']
const CELL = 12
const GAP = 3
const STEP = CELL + GAP

const COLORS = ['rgba(255,255,255,0.03)', '#14532d', '#15803d', '#16a34a', '#22c55e'] as const

const getCellColor = (count: number): string => {
  if (count === 0) return COLORS[0]
  if (count <= 2) return COLORS[1]
  if (count <= 4) return COLORS[2]
  if (count <= 6) return COLORS[3]
  return COLORS[4]
}

interface GridData {
  readonly grid: readonly (ActivityDay | null)[][]
  readonly monthLabels: readonly { label: string; colIndex: number }[]
}

const buildGridData = (days: readonly ActivityDay[]): GridData => {
  if (days.length === 0) return { grid: [], monthLabels: [] }

  const firstDate = new Date(days[0].date + 'T00:00:00Z')
  const startOffset = firstDate.getUTCDay()

  const padded: (ActivityDay | null)[] = [...Array<null>(startOffset).fill(null), ...days]
  const totalCols = Math.ceil(padded.length / 7)

  const grid: (ActivityDay | null)[][] = Array.from({ length: totalCols }, (_, col) =>
    Array.from({ length: 7 }, (_, row) => padded[col * 7 + row] ?? null),
  )

  const seenMonths = new Set<number>()
  const monthLabels: { label: string; colIndex: number }[] = []

  days.forEach((day, dayIndex) => {
    const month = new Date(day.date + 'T00:00:00Z').getUTCMonth()
    const colIndex = Math.floor((dayIndex + startOffset) / 7)
    if (!seenMonths.has(month)) {
      seenMonths.add(month)
      const prev = monthLabels[monthLabels.length - 1]
      if (prev && colIndex - prev.colIndex < 3) {
        if (monthLabels.length === 1) monthLabels.shift()
        else return
      }
      monthLabels.push({ label: MONTHS[month], colIndex })
    }
  })

  return { grid, monthLabels }
}

export const ActivityGraph = ({ days, totalSolvedInWindow }: ActivityGraphProps): React.JSX.Element => {
  const { grid, monthLabels } = useMemo(() => buildGridData(days), [days])
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [selectedDay, setSelectedDay] = useState<ActivityDay | null>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (el) {
      el.scrollLeft = el.scrollWidth
    }
  }, [grid.length])

  if (grid.length === 0) {
    return (
      <div className="flex items-center justify-center py-10">
        <p className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary font-geist animate-pulse">
          Solve a problem to start your activity graph.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <div className="flex sm:hidden items-center justify-between text-[10px] font-bold uppercase tracking-wider text-text-tertiary font-geist">
        <span>← Scroll history</span>
        <span>Tap a day to inspect</span>
      </div>

      <div ref={scrollRef} className="overflow-x-auto scrollbar-none">
        <div className="inline-flex flex-col gap-2">
          <div className="relative h-4" style={{ marginLeft: 36 }}>
            {monthLabels.map(({ label, colIndex }) => (
              <span
                key={`${label}-${colIndex}`}
                className="absolute text-[10px] font-bold uppercase tracking-tighter text-text-tertiary font-geist"
                style={{ left: colIndex * STEP }}
              >
                {label}
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <div
              style={{
                display: 'grid',
                gridTemplateRows: `repeat(7, ${CELL}px)`,
                gap: `${GAP}px`,
                width: 28,
              }}
            >
              {DAY_LABELS.map((label, i) => (
                <div key={i} className="flex items-center justify-end text-[10px] font-bold uppercase tracking-tighter text-text-tertiary pr-2 font-geist">
                  {label}
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateRows: `repeat(7, ${CELL}px)`,
                gridAutoFlow: 'column',
                gridAutoColumns: `${CELL}px`,
                gap: `${GAP}px`,
              }}
            >
              {grid.flatMap((week, wi) =>
                week.map((day, di) => {
                  const isSelected = Boolean(day && selectedDay?.date === day.date)
                  return (
                    <button
                      key={`${wi}-${di}`}
                      type="button"
                      disabled={!day}
                      onClick={() => day && setSelectedDay((prev) => (prev?.date === day.date ? null : day))}
                      className={`rounded-[2px] transition-all duration-300 hover:scale-125 hover:z-10 ${
                        day ? 'cursor-pointer' : 'pointer-events-none'
                      } ${isSelected ? 'ring-1 ring-white scale-125 z-10' : ''}`}
                      style={{
                        backgroundColor: day ? getCellColor(day.count) : 'transparent',
                        boxShadow: day && day.count > 4 ? `0 0 8px ${getCellColor(day.count)}44` : 'none',
                      }}
                      title={day ? `${day.count} problem${day.count === 1 ? '' : 's'} solved on ${day.date}` : undefined}
                      aria-label={day ? `${day.date}: ${day.count} solved` : undefined}
                    />
                  )
                }),
              )}
            </div>
          </div>
        </div>
      </div>

      {selectedDay && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-geist">
          <span className="font-bold text-text-primary">{selectedDay.date}</span>
          <span className="text-accent-green font-semibold tnum">
            {selectedDay.count} problem{selectedDay.count === 1 ? '' : 's'} solved
          </span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-t border-white/5 pt-4 sm:ml-9">
        <span className="text-[10px] font-bold text-text-tertiary font-geist uppercase tracking-widest">
          {totalSolvedInWindow} solved in the last year
        </span>
        <div className="flex items-center gap-1.5 self-end sm:self-auto sm:ml-auto">
          <span className="text-[10px] font-bold text-text-tertiary font-geist uppercase tracking-widest">Low</span>
          {COLORS.map((color, i) => (
            <span
              key={i}
              className="rounded-[2px] inline-block"
              style={{ width: 10, height: 10, backgroundColor: color }}
            />
          ))}
          <span className="text-[10px] font-bold text-text-tertiary font-geist uppercase tracking-widest">High</span>
        </div>
      </div>
    </div>
  )
}
