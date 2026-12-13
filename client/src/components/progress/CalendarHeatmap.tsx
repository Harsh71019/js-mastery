import React, { useState } from 'react'
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  subMonths,
  addMonths,
  isFuture,
  startOfDay,
} from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface DayData {
  readonly date: string
  readonly count: number
  readonly titles: readonly string[]
}

interface CalendarHeatmapProps {
  readonly dayData: ReadonlyMap<string, DayData>
}

interface TooltipState {
  readonly x: number
  readonly y: number
  readonly date: string
  readonly count: number
  readonly titles: readonly string[]
}

const CELL = 12
const GAP = 3
const STEP = CELL + GAP
const DAY_LABEL_W = 24
const HEADER_H = 14
const COL_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

const getCellColor = (count: number): string => {
  if (count === 0) return '#1a1a1a'
  if (count === 1) return '#14532d'
  if (count === 2) return '#15803d'
  return '#22c55e'
}

const getAvailableMonths = (): Date[] => {
  const months: Date[] = []
  const today = new Date()
  for (let i = 11; i >= 0; i--) months.push(startOfMonth(subMonths(today, i)))
  return months
}

export const CalendarHeatmap = ({ dayData }: CalendarHeatmapProps): React.JSX.Element => {
  const availableMonths = getAvailableMonths()
  const [selectedMonth, setSelectedMonth] = useState<Date>(availableMonths[availableMonths.length - 1])
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)

  const canGoPrev = selectedMonth > availableMonths[0]
  const canGoNext = !isFuture(startOfDay(addMonths(selectedMonth, 1)))

  const days = eachDayOfInterval({ start: startOfMonth(selectedMonth), end: endOfMonth(selectedMonth) })
  const firstOffset = getDay(days[0])
  const totalRows = Math.ceil((firstOffset + days.length) / 7)

  const svgW = DAY_LABEL_W + 7 * STEP - GAP
  const svgH = HEADER_H + totalRows * STEP - GAP

  const monthSolveCount = days.reduce((sum, day) => {
    return sum + (dayData?.get(format(day, 'yyyy-MM-dd'))?.count ?? 0)
  }, 0)

  return (
    <div className="relative">
      {tooltip && (
        <div
          className="fixed z-50 bg-[#111111]/95 backdrop-blur-md border border-white/10 rounded-xl shadow-2xl p-3 text-xs text-white"
          style={{ left: Math.min(window.innerWidth - 240, Math.max(16, tooltip.x + 12)), top: Math.max(16, tooltip.y - 8) }}
          onClick={() => setTooltip(null)}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="font-bold font-geist text-white">{tooltip.date}</p>
            <span className="text-[9px] text-text-tertiary">tap to close</span>
          </div>
          <p className="text-text-secondary text-[11px] font-medium">
            {tooltip.count === 0 ? 'No problems solved' : `${tooltip.count} problem${tooltip.count > 1 ? 's' : ''} verified`}
          </p>
          {tooltip.titles.slice(0, 3).map((title, i) => (
            <p key={i} className="text-accent-green truncate max-w-[220px] mt-1 font-geist text-[10px]">• {title}</p>
          ))}
          {tooltip.titles.length > 3 && (
            <p className="text-text-tertiary mt-1 font-geist text-[10px]">+{tooltip.titles.length - 3} more</p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
        <div className="flex items-center gap-1.5 bg-white/[0.03] border border-white/10 rounded-lg px-2 py-1">
          <button
            type="button"
            onClick={() => canGoPrev && setSelectedMonth(startOfMonth(subMonths(selectedMonth, 1)))}
            disabled={!canGoPrev}
            className="p-1 text-text-tertiary hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="Previous Month"
          >
            <ChevronLeft size={14} />
          </button>
          <select
            value={format(selectedMonth, 'yyyy-MM')}
            onChange={(e) => {
              const found = availableMonths.find((m) => format(m, 'yyyy-MM') === e.target.value)
              if (found) setSelectedMonth(found)
            }}
            className="bg-transparent text-white text-xs font-bold font-geist focus:outline-none cursor-pointer pr-1"
          >
            {availableMonths.map((m) => (
              <option key={format(m, 'yyyy-MM')} value={format(m, 'yyyy-MM')} className="bg-[#111111] text-white">
                {format(m, 'MMMM yyyy')}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => canGoNext && setSelectedMonth(startOfMonth(addMonths(selectedMonth, 1)))}
            disabled={!canGoNext}
            className="p-1 text-text-tertiary hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="Next Month"
          >
            <ChevronRight size={14} />
          </button>
        </div>
        <span className="text-[11px] font-bold font-geist px-2.5 py-1 rounded-md bg-accent-green/10 text-accent-green border border-accent-green/20">
          {monthSolveCount > 0 ? `${monthSolveCount} Solved` : '0 Solved'}
        </span>
      </div>

      <div className="overflow-x-auto no-scrollbar py-1">
        <svg width={svgW} height={svgH} className="block">
          {COL_HEADERS.map((label, col) => (
            <text
              key={col}
              x={DAY_LABEL_W + col * STEP + CELL / 2}
              y={10}
              textAnchor="middle"
              style={{ fill: '#52525b', fontSize: 9 }}
            >
              {label}
            </text>
          ))}

          {days.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd')
            const col = getDay(day)
            const row = Math.floor((firstOffset + day.getDate() - 1) / 7)
            const data = dayData?.get(dateStr)
            const count = data?.count ?? 0
            const titles = data?.titles ?? []

            return (
              <rect
                key={dateStr}
                x={DAY_LABEL_W + col * STEP}
                y={HEADER_H + row * STEP}
                width={CELL}
                height={CELL}
                rx={2}
                fill={getCellColor(count)}
                className="cursor-pointer"
                onClick={(e) =>
                  setTooltip({ x: e.clientX, y: e.clientY, date: format(day, 'MMM d, yyyy'), count, titles })
                }
                onMouseEnter={(e) =>
                  setTooltip({ x: e.clientX, y: e.clientY, date: format(day, 'MMM d, yyyy'), count, titles })
                }
                onMouseMove={(e) =>
                  setTooltip((prev) => prev ? { ...prev, x: e.clientX, y: e.clientY } : null)
                }
                onMouseLeave={() => setTooltip(null)}
              />
            )
          })}
        </svg>
      </div>

      <div className="flex items-center gap-1.5 mt-2">
        <span className="text-text-tertiary text-xs">Less</span>
        {['#1a1a1a', '#14532d', '#15803d', '#22c55e'].map((color) => (
          <span key={color} className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: color }} />
        ))}
        <span className="text-text-tertiary text-xs">More</span>
      </div>
    </div>
  )
}
