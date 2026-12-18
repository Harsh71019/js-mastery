import React from 'react'
import { CountUp, SpotlightCard } from '@/components/bits'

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
    <SpotlightCard
      spotlightColor={accentColor}
      className="rounded-2xl px-4 sm:px-5 py-4 sm:py-5 flex flex-col justify-between gap-2.5 sm:gap-3 group"
    >
      <div
        className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full opacity-80 transition-all duration-300 group-hover:w-1 group-hover:opacity-100"
        style={{ backgroundColor: accentColor, boxShadow: `0 0 12px ${accentColor}` }}
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-foreground-muted text-[10px] font-bold uppercase tracking-[0.16em] font-geist [overflow-wrap:anywhere]">
          {label}
        </span>
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: accentColor, boxShadow: `0 0 8px ${accentColor}` }}
        />
      </div>
      <span className="text-foreground text-2xl sm:text-3xl font-bold tracking-tight font-display tnum truncate">
        {renderValue()}
      </span>
      <div
        className="pointer-events-none absolute top-0 right-0 -mr-10 -mt-10 h-24 w-24 rounded-full blur-3xl opacity-[0.07] group-hover:opacity-[0.18] transition-opacity duration-500"
        style={{ backgroundColor: accentColor }}
      />
    </SpotlightCard>
  )
}
