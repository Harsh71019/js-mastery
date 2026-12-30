import React from 'react'
import { useDaily } from '@/hooks/useDaily'
import { useDailyRetention } from '@/hooks/useDailyRetention'
import { useProgress } from '@/hooks/useProgress'
import { DailyChallengeCard } from '@/components/daily/DailyChallengeCard'
import { DailyCompleteCard } from '@/components/daily/DailyCompleteCard'
import { MemoryHealthStrip } from '@/components/daily/MemoryHealthStrip'
import { RetentionPickCard } from '@/components/daily/RetentionPickCard'
import { LastSolvedSection } from '@/components/daily/LastSolvedSection'
import { PageContainer } from '@/components/ui/PageContainer'
import { BlurText, ShinyText } from '@/components/bits'

export const DailyChallengePage = (): React.JSX.Element => {
  const { daily, isLoading: dailyLoading, error: dailyError } = useDaily()
  const { retention, isLoading: retentionLoading, error: retentionError } = useDailyRetention()
  const { dailyStreak, isSolved, isDailyCompleted } = useProgress()

  const isChallengeSolved = daily ? isSolved(daily.problem.id) : false
  const isAlreadyCompleted = daily ? (daily.alreadyCompleted || isDailyCompleted(daily.date)) : false
  const isInitialLoading = dailyLoading && retentionLoading

  if (isInitialLoading) {
    return (
      <PageContainer className="flex flex-col justify-center min-h-[calc(100vh-8rem)] relative">
        <div className="glass-card w-full min-h-[240px] sm:aspect-video rounded-3xl animate-pulse flex flex-col items-center justify-center gap-4 p-6">
          <div className="w-12 h-12 rounded-full border border-dashed border-line-strong" />
          <div className="h-4 w-48 border border-dashed border-line rounded-full" />
          <div className="h-3 w-32 border border-dashed border-line rounded-full opacity-50" />
        </div>
      </PageContainer>
    )
  }

  if (dailyError && retentionError) {
    return (
      <PageContainer className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] relative">
        <div className="glass-card border-accent-red/25 rounded-2xl px-5 sm:px-10 py-6 sm:py-8 text-center">
          <p className="text-accent-red font-bold font-geist uppercase tracking-widest text-xs mb-2">
            Protocol Error
          </p>
          <p className="text-foreground-muted text-xs">
            Unable to load daily synchronization data.
          </p>
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="flex flex-col min-h-[calc(100vh-8rem)] relative pb-16 pt-6 sm:pt-8">
      <div className="w-full relative z-10 flex flex-col gap-6 sm:gap-8">
        {/* Page Header */}
        <div className="flex flex-col gap-1.5">
          <ShinyText
            text="DAILY RETENTION & SYNCHRONIZATION"
            className="font-geist text-[10px] font-bold uppercase tracking-[0.3em]"
          />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              <BlurText text="Daily Hub" />
            </h1>
            {retention && (
              <p className="text-[11px] font-geist text-foreground-muted tracking-wide">
                Powered by {retention.algorithm.model} · Target Recall ~{retention.algorithm.targetRetrievability}%
              </p>
            )}
          </div>
        </div>

        {/* Memory Health Telemetry Strip */}
        {retention && (
          <MemoryHealthStrip retention={retention} dailyStreak={dailyStreak} />
        )}

        {/* Scientific Max-Retention Suggestion from Solved Problems */}
        {retentionLoading ? (
          <div className="glass-card h-64 rounded-3xl animate-pulse" />
        ) : retention ? (
          <RetentionPickCard
            pick={retention.retentionPick}
            queue={retention.retentionQueue}
            targetRetrievability={retention.algorithm.targetRetrievability}
          />
        ) : null}

        {/* What You Solved Last */}
        {retention && (
          <LastSolvedSection items={retention.lastSolved} />
        )}

        {/* Today's Daily Challenge */}
        {!dailyLoading && !dailyError && daily && (
          isAlreadyCompleted || isChallengeSolved
            ? <DailyCompleteCard problemId={daily.problem.id} dailyStreak={dailyStreak} />
            : <DailyChallengeCard problem={daily.problem} date={daily.date} />
        )}
      </div>
    </PageContainer>
  )
}
