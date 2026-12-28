import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Cpu } from 'lucide-react'
import type { PatternSummary } from '@/types/problem'
import { Card } from '@/components/ui/Card'

interface PatternCardProps {
  readonly pattern: PatternSummary
}

export const PatternCard = ({ pattern }: PatternCardProps): React.JSX.Element => (
  <Link
    to={`/patterns/${encodeURIComponent(pattern.tag)}`}
    className="group block"
  >
    <Card hoverable className="flex items-center justify-between gap-3 sm:gap-5 px-4 sm:px-6 py-4 sm:py-5 transition-all duration-300">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-10 h-10 rounded-2xl bg-surface-muted/70 border border-line flex items-center justify-center text-foreground-muted group-hover:text-accent group-hover:border-accent/35 transition-colors duration-300">
          <Cpu size={18} className="opacity-75 group-hover:opacity-100" />
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <p className="text-foreground text-xs font-bold uppercase tracking-[0.16em] font-geist truncate group-hover:text-accent transition-colors">{pattern.tag}</p>
          <p className="text-foreground-muted/70 text-[10px] font-semibold uppercase tracking-wider font-geist">
            {pattern.count} Problem{pattern.count === 1 ? '' : 's'}
          </p>
        </div>
      </div>
      <div className="w-8 h-8 rounded-full bg-surface-muted/70 border border-line flex items-center justify-center text-foreground-muted group-hover:bg-accent group-hover:text-accent-foreground group-hover:border-accent transition-all duration-300">
        <ArrowRight
          size={14}
          className="transition-transform duration-300 group-hover:translate-x-0.5"
        />
      </div>
    </Card>
  </Link>
)
