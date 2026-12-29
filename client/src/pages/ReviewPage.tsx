import React from 'react'
import { CheckCircle2, RefreshCw } from 'lucide-react'
import { useReviewQueue } from '@/hooks/useReviewQueue'
import { ReviewCard } from '@/components/review/ReviewCard'
import { PageContainer } from '@/components/ui/PageContainer'
import { AnimatedListItem, BlurText, CountUp, GradientText, ShinyText } from '@/components/bits'

const LoadingSkeleton = (): React.JSX.Element => (
  <PageContainer className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] relative">
    <div className="w-full max-w-2xl flex flex-col gap-4">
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
        <div className="glass-card border-accent-red/25 rounded-2xl px-10 py-8 text-center">
          <p className="text-accent-red font-bold font-geist uppercase tracking-widest text-xs mb-2">
            Sync Error
          </p>
          <p className="text-foreground-muted text-xs">
            Unable to initialize recalibration sequence.
          </p>
        </div>
      </PageContainer>
    )
  }

  const items = (queue?.due ?? []).filter((item) => item && item.id)
  const recallCount = items.filter((item) => item.isRecallDue).length

  return (
    <PageContainer className="flex flex-col items-center min-h-[calc(100vh-8rem)] relative pb-20 pt-10">
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-6 text-center max-w-md mt-20">
          <div className="glass-card w-20 h-20 rounded-3xl border border-accent-green/30 bg-accent-green/10 flex items-center justify-center relative group shadow-[0_0_28px_-4px_rgba(45,212,160,0.35)]">
            <div className="absolute inset-0 bg-accent-green/20 blur-xl opacity-60 group-hover:opacity-100 transition-opacity duration-500 rounded-full" />
            <CheckCircle2 size={34} className="text-accent-green relative z-10" />
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight">
              <GradientText colors={['#2dd4a0', '#4f8dff', '#9b7bff']} animationSpeed={5}>
                Recalibration Complete
              </GradientText>
            </h1>
            <p className="text-foreground-muted text-xs leading-relaxed uppercase tracking-widest font-geist">
              Neural pathways stabilized. No sequences due for review.
            </p>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-3xl flex flex-col gap-8 relative z-10">
          <div className="flex flex-col items-center gap-3 mb-4 text-center">
            <div className="flex items-center gap-2.5">
              <RefreshCw size={14} className="text-accent animate-[spin_4s_linear_infinite]" />
              <ShinyText
                text="SEQUENCE RECALIBRATION"
                className="font-geist text-[10px] font-bold uppercase tracking-[0.3em]"
              />
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
              <BlurText text="Active Review Queue" />
            </h1>
            <div className="h-px bg-line w-24 mt-1" />
            <div className="flex items-center gap-2 mt-1">
              <span className="text-foreground-muted text-[10px] font-bold uppercase tracking-[0.2em] font-geist bg-surface-muted/60 px-3 py-1 rounded-full border border-line tnum">
                <CountUp value={items.length} /> LOGS_DUE
              </span>
              {recallCount > 0 && (
                <span className="text-accent-amber text-[10px] font-bold uppercase tracking-[0.2em] font-geist bg-accent-amber/10 px-3 py-1 rounded-full border border-accent-amber/25 shadow-glow-sm tnum">
                  <CountUp value={recallCount} /> RECALL_ACTIVE
                </span>
              )}
            </div>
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
