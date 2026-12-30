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
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

interface DayData {
  readonly date: string
  readonly count: number
  readonly titles: readonly string[]
}

interface CalendarHeatmapProps {
  readonly dayData: ReadonlyMap<string, DayData>
}

interface SelectedDayState {
  readonly dateKey: string
  readonly formattedDate: string
  readonly count: number
  readonly titles: readonly string[]
}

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
  const [selectedDay, setSelectedDay] = useState<SelectedDayState | null>(null)

  const canGoPrev = selectedMonth > availableMonths[0]
  const canGoNext = !isFuture(startOfDay(addMonths(selectedMonth, 1)))

  const days = eachDayOfInterval({ start: startOfMonth(selectedMonth), end: endOfMonth(selectedMonth) })
  const firstOffset = getDay(days[0])

  const monthSolveCount = days.reduce((sum, day) => {
    return sum + (dayData?.get(format(day, 'yyyy-MM-dd'))?.count ?? 0)
  }, 0)

  const handleMonthChange = (nextMonth: Date) => {
    setSelectedMonth(nextMonth)
    setSelectedDay(null)
  }

  return (
    <div className="relative flex flex-col gap-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1 bg-white/[0.03] border border-white/10 rounded-xl px-1 py-0.5">
          <button
            type="button"
            onClick={() => canGoPrev && handleMonthChange(startOfMonth(subMonths(selectedMonth, 1)))}
            disabled={!canGoPrev}
            className="grid h-11 w-11 sm:h-8 sm:w-8 place-items-center rounded-lg text-text-tertiary hover:text-white hover:bg-white/5 disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="Previous Month"
            aria-label="Previous Month"
          >
            <ChevronLeft size={16} />
          </button>
          <select
            value={format(selectedMonth, 'yyyy-MM')}
            onChange={(e) => {
              const found = availableMonths.find((m) => format(m, 'yyyy-MM') === e.target.value)
              if (found) handleMonthChange(found)
            }}
            className="bg-transparent text-white text-xs font-bold font-geist focus:outline-none cursor-pointer px-1 min-h-11 sm:min-h-0"
          >
            {availableMonths.map((m) => (
              <option key={format(m, 'yyyy-MM')} value={format(m, 'yyyy-MM')} className="bg-[#111111] text-white">
                {format(m, 'MMMM yyyy')}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => canGoNext && handleMonthChange(startOfMonth(addMonths(selectedMonth, 1)))}
            disabled={!canGoNext}
            className="grid h-11 w-11 sm:h-8 sm:w-8 place-items-center rounded-lg text-text-tertiary hover:text-white hover:bg-white/5 disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="Next Month"
            aria-label="Next Month"
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <span className="text-[11px] font-bold font-geist px-2.5 py-1 rounded-md bg-accent-green/10 text-accent-green border border-accent-green/20">
          {monthSolveCount > 0 ? `${monthSolveCount} Solved` : '0 Solved'}
        </span>
      </div>

      {/* Responsive 7-Column Tappable Calendar Grid */}
      <div className="w-full max-w-[360px]">
        <div className="grid grid-cols-7 gap-1.5 mb-1.5">
          {COL_HEADERS.map((label, idx) => (
            <div
              key={idx}
              className="text-center text-[10px] font-bold font-geist text-text-tertiary uppercase"
            >
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstOffset }).map((_, idx) => (
            <div key={`pad-${idx}`} className="aspect-square" aria-hidden="true" />
          ))}

          {days.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd')
            const data = dayData?.get(dateStr)
            const count = data?.count ?? 0
            const titles = data?.titles ?? []
            const isSelected = selectedDay?.dateKey === dateStr

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() =>
                  setSelectedDay((prev) =>
                    prev?.dateKey === dateStr
                      ? null
                      : { dateKey: dateStr, formattedDate: format(day, 'MMM d, yyyy'), count, titles },
                  )
                }
                style={{ backgroundColor: getCellColor(count) }}
                className={`aspect-square min-h-9 w-full rounded-lg border text-[11px] font-geist font-semibold flex items-center justify-center transition-all cursor-pointer tnum ${
                  isSelected
                    ? 'border-white/80 ring-2 ring-accent-green/60 text-white scale-[1.03]'
                    : count > 0
                      ? 'border-accent-green/30 text-white hover:border-white/50'
                      : 'border-white/[0.06] text-text-tertiary hover:border-white/25'
                }`}
                title={`${format(day, 'MMM d, yyyy')}: ${count} solved`}
                aria-label={`${format(day, 'MMMM d, yyyy')}: ${count} problem${count === 1 ? '' : 's'} solved`}
                aria-pressed={isSelected}
              >
                {day.getDate()}
              </button>
            )
          })}
        </div>
      </div>

      {/* Dedicated Inline Selected Day Detail Bar */}
      {selectedDay && (
        <div className="rounded-xl border border-white/10 bg-[#111111]/90 p-3 text-xs text-white flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold font-geist text-white">{selectedDay.formattedDate}</span>
              <span className="text-[11px] font-medium text-text-secondary">
                {selectedDay.count === 0
                  ? 'No problems solved'
                  : `${selectedDay.count} problem${selectedDay.count > 1 ? 's' : ''} verified`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="grid h-8 w-8 place-items-center rounded-lg text-text-tertiary hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Dismiss day details"
            >
              <X size={14} />
            </button>
          </div>
          {selectedDay.titles.length > 0 && (
            <div className="flex flex-col gap-0.5 pt-0.5">
              {selectedDay.titles.slice(0, 3).map((title, i) => (
                <p key={i} className="text-accent-green truncate font-geist text-[11px]">
                  • {title}
                </p>
              ))}
              {selectedDay.titles.length > 3 && (
                <p className="text-text-tertiary font-geist text-[10px]">
                  +{selectedDay.titles.length - 3} more
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <span className="text-text-tertiary text-xs">Less</span>
        {['#1a1a1a', '#14532d', '#15803d', '#22c55e'].map((color) => (
          <span key={color} className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: color }} />
        ))}
        <span className="text-text-tertiary text-xs">More</span>
      </div>
    </div>
  )
}
