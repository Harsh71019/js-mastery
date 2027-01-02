import React from 'react'
import type { CompanyFrequency, CompanyRecency, Difficulty, ProblemType } from '@/types/problem'
import { getCompanyMeta } from '@/data/companies'
import { CompanyLogo } from './CompanyLogo'

const DIFFICULTY_STYLES: Record<Difficulty, { badge: string; dot: string }> = {
  Beginner: {
    badge: 'text-accent border-accent/25 bg-accent/10',
    dot: 'bg-accent',
  },
  Easy: {
    badge: 'text-accent-green border-accent-green/25 bg-accent-green/10',
    dot: 'bg-accent-green',
  },
  Medium: {
    badge: 'text-accent-amber border-accent-amber/25 bg-accent-amber/10',
    dot: 'bg-accent-amber',
  },
  Hard: {
    badge: 'text-accent-red border-accent-red/25 bg-accent-red/10',
    dot: 'bg-accent-red',
  },
}

interface DifficultyBadgeProps {
  readonly difficulty: Difficulty
  readonly className?: string
}

interface CategoryBadgeProps {
  readonly label: string
  readonly color: string
  readonly className?: string
}

interface TypeBadgeProps {
  readonly type: ProblemType
  readonly className?: string
}

export const DifficultyBadge = ({ difficulty, className = '' }: DifficultyBadgeProps): React.JSX.Element => (
  <span className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${DIFFICULTY_STYLES[difficulty].badge} ${className}`}>
    <span className={`w-1.5 h-1.5 rounded-full mr-1.5 shrink-0 ${DIFFICULTY_STYLES[difficulty].dot}`} />
    {difficulty}
  </span>
)

export const CategoryBadge = ({ label, color, className = '' }: CategoryBadgeProps): React.JSX.Element => (
  <span
    className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${className}`}
    style={{ borderColor: `${color}35`, backgroundColor: `${color}14`, color }}
  >
    <span className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0" style={{ backgroundColor: color }} />
    {label}
  </span>
)

export const TypeBadge = ({ type, className = '' }: TypeBadgeProps): React.JSX.Element | null => {
  if (type === 'coding') return null
  if (type === 'debug') {
    return (
      <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border-accent-red/30 bg-accent-red/10 text-accent-red ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-accent-red" />
        DEBUG
      </span>
    )
  }
  if (type === 'ui') {
    return (
      <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border-sky-400/30 bg-sky-400/10 text-sky-400 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-sky-400" />
        UI SANDBOX
      </span>
    )
  }
  if (type === 'trick') {
    return (
      <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border-accent-amber/30 bg-accent-amber/10 text-accent-amber ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-accent-amber" />
        TRICK
      </span>
    )
  }
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border-accent-purple/30 bg-accent-purple/10 text-accent-purple ${className}`}>
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-accent-purple" />
      MCQ
    </span>
  )
}

interface CompanyBadgeProps {
  readonly slug: string
  readonly className?: string
  readonly onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void
}

export const CompanyBadge = ({ slug, className = '', onClick }: CompanyBadgeProps): React.JSX.Element => {
  const company = getCompanyMeta(slug)
  const baseClass = `inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-medium tracking-wide transition-colors ${
    onClick ? 'cursor-pointer hover:brightness-110' : ''
  } ${className}`
  const style = {
    borderColor: `${company.accentColor}35`,
    backgroundColor: `${company.accentColor}12`,
    color: company.accentColor,
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${baseClass} gap-1.5`} style={style}>
        <CompanyLogo slug={slug} size={11} fallbackColor={company.accentColor} />
        {company.name}
      </button>
    )
  }

  return (
    <span className={`${baseClass} gap-1.5`} style={style}>
      <CompanyLogo slug={slug} size={11} fallbackColor={company.accentColor} />
      {company.name}
    </span>
  )
}

const FREQUENCY_META: Record<CompanyFrequency, { label: string; text: string; bar: string; border: string; bg: string }> = {
  5: {
    label: 'Very High',
    text: 'text-accent-green',
    bar: 'bg-accent-green',
    border: 'border-accent-green/30',
    bg: 'bg-accent-green/10',
  },
  4: {
    label: 'High',
    text: 'text-accent-amber',
    bar: 'bg-accent-amber',
    border: 'border-accent-amber/30',
    bg: 'bg-accent-amber/10',
  },
  3: {
    label: 'Medium',
    text: 'text-accent',
    bar: 'bg-accent',
    border: 'border-accent/30',
    bg: 'bg-accent/10',
  },
  2: {
    label: 'Low',
    text: 'text-foreground-muted',
    bar: 'bg-foreground-muted/70',
    border: 'border-line',
    bg: 'bg-surface-muted',
  },
  1: {
    label: 'Rare',
    text: 'text-text-tertiary',
    bar: 'bg-text-tertiary/60',
    border: 'border-line',
    bg: 'bg-surface-muted',
  },
}

interface FrequencyBadgeProps {
  readonly frequency: CompanyFrequency
  readonly compact?: boolean
  readonly className?: string
}

export const FrequencyBadge = ({
  frequency,
  compact = false,
  className = '',
}: FrequencyBadgeProps): React.JSX.Element => {
  const meta = FREQUENCY_META[frequency]
  return (
    <span
      title={`Frequency ${frequency}/5 (${meta.label})`}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold tnum ${meta.border} ${meta.bg} ${meta.text} ${className}`}
    >
      <span className="inline-flex items-end gap-[2px] h-2.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((level) => (
          <span
            key={level}
            className={`w-[2.5px] rounded-[1px] ${level <= frequency ? meta.bar : 'bg-line-strong/50'}`}
            style={{ height: `${4 + level * 1.2}px` }}
          />
        ))}
      </span>
      {!compact && <span>{frequency}/5</span>}
    </span>
  )
}

const RECENCY_STYLES: Record<CompanyRecency, { label: string; className: string }> = {
  '30d': {
    label: '30d',
    className: 'border-accent-green/30 bg-accent-green/10 text-accent-green',
  },
  '3m': {
    label: '3m',
    className: 'border-accent/30 bg-accent/10 text-accent',
  },
  '6m': {
    label: '6m',
    className: 'border-accent-amber/30 bg-accent-amber/10 text-accent-amber',
  },
  '1y': {
    label: '1y',
    className: 'border-line bg-surface-muted text-foreground-muted',
  },
}

interface RecencyBadgeProps {
  readonly recency: CompanyRecency
  readonly className?: string
}

export const RecencyBadge = ({ recency, className = '' }: RecencyBadgeProps): React.JSX.Element => {
  const style = RECENCY_STYLES[recency]
  return (
    <span
      title={`Reported within last ${recency}`}
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide tnum ${style.className} ${className}`}
    >
      {style.label}
    </span>
  )
}
