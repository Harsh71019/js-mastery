import React, { memo } from 'react'
import { useCategoryTimeline } from '@/hooks/useCategoryTimeline'
import { Card } from '@/components/ui/Card'
import type { CategoryTimelineEntry } from '@/hooks/useCategoryTimeline'

interface TimelineRowProps {
  readonly entry:      CategoryTimelineEntry
  readonly currentDay: number
}

const TimelineRow = memo(({ entry, currentDay }: TimelineRowProps): React.JSX.Element => {
  const barWidth = currentDay > 0 ? (entry.daysActive / currentDay) * 100 : 0

  return (
    <div className="flex items-center gap-2 sm:gap-4 group/trow">
      <span className="text-[10px] font-bold font-geist text-text-tertiary hidden sm:inline w-14 shrink-0 tabular-nums uppercase tracking-tighter">
        Day {entry.daysUntilStart}
      </span>
      <div className="w-1.5 h-1.5 rounded-full shrink-0 shadow-glow-sm" style={{ backgroundColor: entry.accentColor }} />
      <span className="text-[11px] font-bold font-geist text-text-secondary w-24 sm:w-32 shrink-0 truncate uppercase tracking-tight group-hover/trow:text-text-primary transition-colors">
        {entry.title}
      </span>
      <div className="flex-1 h-0.5 bg-white/5 rounded-full overflow-hidden relative">
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${barWidth}%`, backgroundColor: entry.accentColor, opacity: 0.4 }}
        />
      </div>
      <span className="text-[10px] font-bold font-geist text-text-tertiary min-w-[5.5rem] text-right shrink-0 tabular-nums uppercase tracking-wider sm:tracking-widest opacity-60">
        {entry.daysActive}d active
      </span>
    </div>
  )
})
TimelineRow.displayName = 'TimelineRow'

export const CategoryTimeline = (): React.JSX.Element => {
  const { categories, currentDay } = useCategoryTimeline()

  return (
    <Card className="p-4 sm:p-5 flex flex-col gap-4">
      {categories.length === 0 ? (
        <div className="py-6 flex items-center justify-center">
          <span className="text-xs text-foreground-muted text-center">
            No categories started yet. Solve a problem to see your timeline.
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 mb-2">
             <span className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary font-geist opacity-60">Categories Started</span>
             <div className="h-px bg-white/5 flex-1" />
          </div>
          {categories.map((entry) => (
            <TimelineRow key={entry.slug} entry={entry} currentDay={currentDay} />
          ))}
        </div>
      )}
    </Card>
  )
}
