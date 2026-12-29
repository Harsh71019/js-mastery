import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock } from 'lucide-react'
import type { ReviewQueueItem } from '@/hooks/useReviewQueue'
import { DifficultyBadge } from '@/components/ui/Badge'
import type { Difficulty } from '@/types/problem'
import { Card } from '@/components/ui/Card'

interface ReviewCardProps {
  readonly item: ReviewQueueItem
}

const overdueLabel = (days: number): string => {
  if (days === 0) return 'DUE_NOW'
  if (days === 1) return '1D_OVERDUE'
  return `${days}D_OVERDUE`
}

const overdueColor = (days: number): string => {
  if (days === 0) return 'text-accent'
  if (days <= 3)  return 'text-accent-amber'
  return 'text-accent-red'
}

const overdueBg = (days: number): string => {
  if (days === 0) return 'bg-accent/10 border-accent/25'
  if (days <= 3)  return 'bg-accent-amber/10 border-accent-amber/25'
  return 'bg-accent-red/10 border-accent-red/25'
}

const overdueSpotlight = (days: number): string => {
  if (days === 0) return '#4f8dff'
  if (days <= 3)  return '#ffb347'
  return '#ef4444'
}

const intervalLabel = (interval: number): string => {
  if (interval >= 32) return 'Neural Stability: High'
  if (interval >= 8)  return `Recalibration: ${interval}D`
  return `Interval: ${interval}D`
}

export const ReviewCard = ({ item }: ReviewCardProps): React.JSX.Element | null => {
  if (!item || !item.id) {
    return null
  }

  return (
    <Link
      to={`/problem/${item.id}${item.isRecallDue ? '?mode=recall' : ''}`}
      className="group block"
    >
      <Card
        hoverable
        spotlightColor={overdueSpotlight(item.daysOverdue)}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6 px-4 sm:px-6 py-4 sm:py-5 transition-all duration-300 hover:translate-x-1 border-line hover:border-line-strong"
      >
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <DifficultyBadge difficulty={item.difficulty as Difficulty} />
            <span className="text-foreground-muted text-[9px] font-bold uppercase tracking-[0.2em] bg-surface-muted/70 px-2 py-0.5 rounded-full border border-line font-geist">
              {item.category?.replace(/-/g, '_') || 'GENERIC_CLUSTER'}
            </span>
            {item.isRecallDue && (
              <span className="text-accent-amber text-[9px] font-bold uppercase tracking-[0.2em] bg-accent-amber/10 px-2 py-0.5 rounded-full border border-accent-amber/25 font-geist animate-pulse shadow-glow-sm">
                RECALL_MODE
              </span>
            )}
          </div>
          <p className="text-foreground text-sm sm:text-base font-bold font-geist tracking-tight truncate uppercase transition-colors duration-300 group-hover:text-accent">
            {item.title}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-6 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-line sm:border-none shrink-0">
          <div className="flex items-center sm:flex-col sm:items-end gap-2 sm:gap-1.5">
            <span className={`text-[9px] font-bold tracking-[0.15em] sm:tracking-[0.2em] border px-2 py-0.5 sm:py-1 rounded-lg font-geist ${overdueColor(item.daysOverdue)} ${overdueBg(item.daysOverdue)} shadow-glow-sm`}>
              {overdueLabel(item.daysOverdue)}
            </span>
            <span className="flex items-center gap-1.5 text-foreground-muted text-[10px] font-bold font-geist uppercase tracking-widest opacity-70">
              <Clock size={11} className="opacity-70" />
              {intervalLabel(item.reviewInterval)}
            </span>
          </div>
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-surface-muted/70 flex items-center justify-center text-foreground-muted group-hover:bg-accent group-hover:text-accent-foreground transition-all duration-300 shadow-inner border border-line">
            <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-0.5" />
          </div>
        </div>
      </Card>
    </Link>
  )
}
