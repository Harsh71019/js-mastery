import React, { memo } from 'react'
import type { CategoryFluency, FluencyTier } from '@/hooks/useFluency'

const TIER_STYLE: Record<FluencyTier, { label: string; color: string; glow: string }> = {
  Novice:     { label: 'NOVICE',     color: 'text-text-tertiary',  glow: 'bg-white/5'          },
  Learning:   { label: 'LEARNING',   color: 'text-accent-blue',    glow: 'bg-accent-blue/5 border-accent-blue/20'   },
  Proficient: { label: 'PROFICIENT', color: 'text-accent-amber',   glow: 'bg-accent-amber/5 border-accent-amber/20'  },
  Advanced:   { label: 'ADVANCED',   color: 'text-accent-green',   glow: 'bg-accent-green/5 border-accent-green/20'  },
  Fluent:     { label: 'FLUENT',     color: 'text-accent-purple',  glow: 'bg-accent-purple/5 border-accent-purple/20' },
}

interface FluencyCardProps {
  readonly fluency: CategoryFluency
}

export const FluencyCard = memo(({ fluency }: FluencyCardProps): React.JSX.Element => {
  const tier = TIER_STYLE[fluency.tier]

  if (!fluency.isStarted) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-surface-muted p-4 flex flex-col gap-2.5 opacity-70 hover:opacity-100 transition-opacity">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium text-foreground-muted">Not Started</span>
          <span className="text-[10px] font-medium text-foreground-muted tnum">0.0%</span>
        </div>
        <p className="text-foreground text-xs font-medium truncate">{fluency.title}</p>
        <div className="h-1 w-full bg-surface-elevated rounded-full" />
        <p className="text-[11px] text-text-tertiary">No problems solved yet</p>
      </div>
    )
  }

  const barWidth = `${fluency.score}%`

  return (
    <div
      className="rounded-lg border border-line bg-panel p-4 flex flex-col gap-3 hover:border-line-strong transition-colors"
    >
      <div className="flex items-center justify-between">
        <span className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md border ${tier.glow} ${tier.color}`}>
          {tier.label}
        </span>
        <span className="text-base font-bold tnum" style={{ color: fluency.accentColor }}>
          {fluency.score.toFixed(1)}
        </span>
      </div>

      <p className="text-foreground text-xs font-semibold truncate">{fluency.title}</p>

      <div className="h-1.5 w-full bg-surface-elevated rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: barWidth, backgroundColor: fluency.accentColor }}
        />
      </div>

      <div className="flex items-center gap-4 text-[11px] text-foreground-muted">
        <div className="flex flex-col">
           <span className="text-[10px] text-text-tertiary">Solved</span>
           <span className="text-foreground tnum font-medium">{fluency.solvedCount}<span className="text-text-tertiary">/{fluency.totalCount}</span></span>
        </div>
        <div className="w-px h-6 bg-line" />
        <div className="flex flex-col">
           <span className="text-[10px] text-text-tertiary">Avg Tries</span>
           <span className="text-foreground tnum font-medium">{fluency.avgAttempts.toFixed(2)}</span>
        </div>
      </div>
    </div>
  )
})

FluencyCard.displayName = 'FluencyCard'
