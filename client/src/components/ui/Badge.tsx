import React from 'react'
import type { Difficulty, ProblemType } from '@/types/problem'
import { getCompanyMeta } from '@/data/companies'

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
      <button type="button" onClick={onClick} className={baseClass} style={style}>
        <span
          className="w-1 h-1 rounded-full mr-1 shrink-0"
          style={{ backgroundColor: company.accentColor }}
        />
        {company.name}
      </button>
    )
  }

  return (
    <span className={baseClass} style={style}>
      <span
        className="w-1 h-1 rounded-full mr-1 shrink-0"
        style={{ backgroundColor: company.accentColor }}
      />
      {company.name}
    </span>
  )
}
