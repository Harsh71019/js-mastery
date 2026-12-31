import React from 'react'
import { CheckCircle2 } from 'lucide-react'
import { useReviewQueue } from '@/hooks/useReviewQueue'
import { ReviewCard } from '@/components/review/ReviewCard'
import { PageContainer } from '@/components/ui/PageContainer'
import { AnimatedListItem, BlurText, CountUp } from '@/components/bits'

const LoadingSkeleton = (): React.JSX.Element => (
  <PageContainer className="flex flex-col min-h-[calc(100vh-8rem)] relative">
    <div className="w-full flex flex-col gap-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="glass-card h-24 rounded-2xl animate-pulse" />
      ))}
    </div>
  </PageContainer>
)

export const ReviewPage = (): React.JSX.Element => {
  const { queue, isLoading, error } = useReviewQueue()

  if (isLoading) return <LoadingSkeleton />

  if (error) {
    return (
      <PageContainer className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] relative">
        <div className="glass-card border-accent-red/25 rounded-2xl px-5 sm:px-10 py-6 sm:py-8 text-center">
          <p className="text-accent-red font-bold font-geist uppercase tracking-widest text-xs mb-2">
            Error Loading Reviews
          </p>
          <p className="text-foreground-muted text-xs">
            Unable to load your review queue. Please try again.
          </p>
        </div>
      </PageContainer>
    )
  }

  const items = (queue?.due ?? []).filter((item) => item && item.id)
  const recallCount = items.filter((item) => item.isRecallDue).length

  return (
    <PageContainer className="flex flex-col min-h-[calc(100vh-8rem)] relative pb-20">
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center max-w-md mx-auto">
          <div className="glass-card w-20 h-20 rounded-3xl flex items-center justify-center relative group">
            <div className="absolute inset-0 bg-accent-green/15 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-full" />
            <CheckCircle2 size={32} className="text-accent-green relative z-10" />
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              <BlurText text="All Caught Up" />
            </h1>
            <p className="text-foreground-muted text-xs leading-relaxed uppercase tracking-widest font-geist">
              Nothing due for review right now. Check back later.
            </p>
          </div>
        </div>
      ) : (
        <div className="w-full flex flex-col gap-5 relative z-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-foreground-muted text-[10px] font-bold uppercase tracking-[0.2em] font-geist bg-surface-muted/60 px-3 py-1 rounded-full border border-line tnum">
              <CountUp value={items.length} /> Due
            </span>
            {recallCount > 0 && (
              <span className="text-accent-amber text-[10px] font-bold uppercase tracking-[0.2em] font-geist bg-accent-amber/10 px-3 py-1 rounded-full border border-accent-amber/25 shadow-glow-sm tnum">
                <CountUp value={recallCount} /> Recall Due
              </span>
            )}
          </div>

          <div className="flex flex-col gap-4">
            {items.map((item, index) => (
              <AnimatedListItem key={item.id} index={index}>
                <ReviewCard item={item} />
              </AnimatedListItem>
            ))}
          </div>
        </div>
      )}
    </PageContainer>
  )
}
