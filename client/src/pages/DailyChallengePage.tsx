import React from 'react'
import { useDaily } from '@/hooks/useDaily'
import { useProgress } from '@/hooks/useProgress'
import { DailyChallengeCard } from '@/components/daily/DailyChallengeCard'
import { DailyCompleteCard } from '@/components/daily/DailyCompleteCard'
import { PageContainer } from '@/components/ui/PageContainer'
import { BlurText, ShinyText } from '@/components/bits'

export const DailyChallengePage = (): React.JSX.Element => {
  const { daily, isLoading, error } = useDaily()
  const { dailyStreak, isSolved, isDailyCompleted } = useProgress()

  const isChallengeSolved = daily ? isSolved(daily.problem.id) : false
  const isAlreadyCompleted = daily ? (daily.alreadyCompleted || isDailyCompleted(daily.date)) : false

  if (isLoading) {
    return (
      <PageContainer className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] relative">
        <div className="glass-card w-full max-w-2xl aspect-video rounded-3xl animate-pulse flex flex-col items-center justify-center gap-4">
          <div className="w-12 h-12 rounded-full border border-dashed border-line-strong" />
          <div className="h-4 w-48 border border-dashed border-line rounded-full" />
          <div className="h-3 w-32 border border-dashed border-line rounded-full opacity-50" />
        </div>
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] relative">
        <div className="glass-card border-accent-red/25 rounded-2xl px-10 py-8 text-center">
          <p className="text-accent-red font-bold font-geist uppercase tracking-widest text-xs mb-2">Protocol Error</p>
          <p className="text-foreground-muted text-xs">Unable to load primary daily objective.</p>
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] relative">
      <div className="w-full max-w-3xl relative z-10">
        <div className="flex flex-col items-center gap-2 mb-10 text-center">
          <ShinyText
            text="STRATEGIC OBJECTIVE"
            className="font-geist text-[10px] font-bold uppercase tracking-[0.3em]"
          />
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            <BlurText text="Daily Synchronization" />
          </h1>
        </div>

        {!isLoading && !error && daily && (
          isAlreadyCompleted || isChallengeSolved
            ? <DailyCompleteCard problemId={daily.problem.id} dailyStreak={dailyStreak} />
            : <DailyChallengeCard problem={daily.problem} date={daily.date} />
        )}
      </div>
    </PageContainer>
  )
}
