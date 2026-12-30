import React from 'react'
import type { Difficulty, ProblemType } from '@/types/problem'
import { getCompanyMeta } from '@/data/companies'

const DIFFICULTY_STYLES: Record<Difficulty, { badge: string; dot: string }> = {
  Beginner: { badge: 'text-accent border-accent/30 bg-accent/10 shadow-[0_0_8px_-2px_var(--color-accent-glow)]', dot: 'bg-accent shadow-[0_0_6px_var(--color-accent)]' },
  Easy:     { badge: 'text-accent-green border-accent-green/30 bg-accent-green/10 shadow-[0_0_8px_-2px_rgba(45,212,160,0.3)]', dot: 'bg-accent-green shadow-[0_0_6px_var(--color-accent-green)]' },
  Medium:   { badge: 'text-accent-amber border-accent-amber/30 bg-accent-amber/10 shadow-[0_0_8px_-2px_rgba(255,179,71,0.3)]', dot: 'bg-accent-amber shadow-[0_0_6px_var(--color-accent-amber)]' },
  Hard:     { badge: 'text-accent-red border-accent-red/30 bg-accent-red/10 shadow-[0_0_8px_-2px_rgba(251,95,120,0.3)]', dot: 'bg-accent-red shadow-[0_0_6px_var(--color-accent-red)]' },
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
  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist ${DIFFICULTY_STYLES[difficulty].badge} ${className}`}>
    <span className={`w-1.5 h-1.5 rounded-full mr-1.5 shrink-0 ${DIFFICULTY_STYLES[difficulty].dot}`} />
    {difficulty}
  </span>
)

export const CategoryBadge = ({ label, color, className = '' }: CategoryBadgeProps): React.JSX.Element => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist ${className}`}
    style={{ borderColor: `${color}40`, backgroundColor: `${color}14`, color }}
  >
    <span className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0" style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }} />
    {label}
  </span>
)

export const TypeBadge = ({ type, className = '' }: TypeBadgeProps): React.JSX.Element | null => {
  if (type === 'coding') return null
  if (type === 'debug') {
    return (
      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist border-accent-red/35 bg-accent-red/10 text-accent-red ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-accent-red shadow-[0_0_6px_var(--color-accent-red)]" />
        DEBUG
      </span>
    )
  }
  if (type === 'ui') {
    return (
      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist border-sky-400/35 bg-sky-400/10 text-sky-400 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.8)]" />
        UI SANDBOX
      </span>
    )
  }
  if (type === 'trick') {
    return (
      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist border-accent-amber/30 bg-accent-amber/10 text-accent-amber ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-accent-amber shadow-[0_0_6px_var(--color-accent-amber)]" />
        TRICK
      </span>
    )
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist border-accent-purple/30 bg-accent-purple/10 text-accent-purple ${className}`}>
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-accent-purple shadow-[0_0_6px_var(--color-accent-purple)]" />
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
  const baseClass = `inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider font-geist transition-colors ${
    onClick ? 'cursor-pointer hover:brightness-125' : ''
  } ${className}`
  const style = {
    borderColor: `${company.accentColor}38`,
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
