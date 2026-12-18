import React from 'react'

export type AccentColor = 'green' | 'blue' | 'amber' | 'purple' | 'red'

interface SectionHeaderProps {
  readonly icon: React.ReactNode
  readonly title: string
  readonly accent: AccentColor
  readonly meta?: React.ReactNode
}

const ACCENT: Record<AccentColor, { bg: string; border: string; text: string }> = {
  green: { bg: 'bg-accent-green/10', border: 'border-accent-green/25', text: 'text-accent-green' },
  blue: { bg: 'bg-accent/10', border: 'border-accent/25', text: 'text-accent' },
  amber: { bg: 'bg-accent-amber/10', border: 'border-accent-amber/25', text: 'text-accent-amber' },
  purple: { bg: 'bg-accent-purple/10', border: 'border-accent-purple/25', text: 'text-accent-purple' },
  red: { bg: 'bg-accent-red/10', border: 'border-accent-red/25', text: 'text-accent-red' },
}

export const SectionHeader = ({ icon, title, accent, meta }: SectionHeaderProps): React.JSX.Element => {
  const a = ACCENT[accent]
  return (
    <div className="flex items-center justify-between gap-3 px-1">
      <div className="flex items-center gap-3 min-w-0">
        <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${a.bg} ${a.border} ${a.text}`}>
          {icon}
        </div>
        <h2 className="truncate font-geist text-xs font-bold uppercase tracking-[0.16em] text-foreground">
          {title}
        </h2>
      </div>
      {typeof meta === 'string' ? (
        <span className="shrink-0 font-geist text-[10px] font-bold uppercase tracking-wider text-foreground-muted">
          {meta}
        </span>
      ) : (
        meta
      )}
    </div>
  )
}
