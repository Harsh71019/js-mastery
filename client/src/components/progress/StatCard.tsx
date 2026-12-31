import React from 'react'
import { CountUp } from '@/components/bits'

interface StatCardProps {
  readonly label: string
  readonly value: string | number
  readonly accentColor: string
}

export const StatCard = ({ label, value, accentColor }: StatCardProps): React.JSX.Element => {
  const renderValue = (): React.ReactNode => {
    if (typeof value === 'number') {
      return <CountUp value={value} />
    }
    const ratioMatch = /^(\d+)\/(\d+)$/.exec(value)
    if (ratioMatch) {
      const numerator = Number(ratioMatch[1])
      const denominator = ratioMatch[2]
      return (
        <>
          <CountUp value={numerator} />
          <span className="text-foreground-muted/60">/{denominator}</span>
        </>
      )
    }
    const dayMatch = /^(\d+)([A-Za-z%]+)$/.exec(value)
    if (dayMatch) {
      return (
        <>
          <CountUp value={Number(dayMatch[1])} />
          <span>{dayMatch[2]}</span>
        </>
      )
    }
    return value
  }

  return (
    <div className="rounded-lg border border-line bg-panel px-4 py-3.5 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-foreground-muted text-xs font-medium [overflow-wrap:anywhere]">
          {label}
        </span>
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: accentColor }}
          aria-hidden="true"
        />
      </div>
      <span className="text-foreground text-2xl sm:text-[26px] font-bold tracking-tight font-display tnum truncate">
        {renderValue()}
      </span>
    </div>
  )
}
