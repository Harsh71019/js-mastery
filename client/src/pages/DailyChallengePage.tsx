import React from 'react'
import { RefreshCw } from 'lucide-react'
import { useDaily } from '@/hooks/useDaily'
import { useDailyRetention } from '@/hooks/useDailyRetention'
import { useProgress } from '@/hooks/useProgress'
import { DailyChallengeCard } from '@/components/daily/DailyChallengeCard'
import { DailyCompleteCard } from '@/components/daily/DailyCompleteCard'
import { MemoryHealthStrip } from '@/components/daily/MemoryHealthStrip'
import { RetentionPickCard } from '@/components/daily/RetentionPickCard'
import { LastSolvedSection } from '@/components/daily/LastSolvedSection'
import { PageContainer } from '@/components/ui/PageContainer'
import { Button } from '@/components/ui/Button'
import { AnimatedContent, BlurText, ShinyText } from '@/components/bits'

export const DailyChallengePage = (): React.JSX.Element => {
  const { daily, isLoading: dailyLoading, error: dailyError, refresh: refreshDaily } = useDaily()
  const { retention, isLoading: retentionLoading, error: retentionError, refresh: refreshRetention } = useDailyRetention()
  const { dailyStreak, isSolved, isDailyCompleted } = useProgress()

  const isChallengeSolved = daily ? isSolved(daily.problem.id) : false
  const isAlreadyCompleted = daily ? (daily.alreadyCompleted || isDailyCompleted(daily.date)) : false
  const isInitialLoading = dailyLoading && retentionLoading

  if (isInitialLoading) {
    return (
      <PageContainer className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] relative">
        <div className="glass-card w-full max-w-4xl aspect-video rounded-3xl animate-pulse flex flex-col items-center justify-center gap-4">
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
        <div role="alert" className="glass-card border-accent-red/25 rounded-3xl px-10 py-8 text-center flex flex-col items-center gap-4">
          <p className="text-accent-red font-bold font-geist uppercase tracking-widest text-xs">
            Protocol Error
          </p>
          <p className="text-foreground-muted text-xs">
            Unable to load daily synchronization data.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              refreshDaily()
              refreshRetention()
            }}
          >
            <RefreshCw size={13} />
            <span>Retry</span>
          </Button>
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="flex flex-col items-center min-h-[calc(100vh-8rem)] relative pb-16 pt-6 sm:pt-8">
      <div className="w-full max-w-4xl relative z-10 flex flex-col gap-6 sm:gap-8">
        {/* Page Header */}
        <AnimatedContent distance={14} duration={0.4} className="flex flex-col items-center gap-2 text-center">
          <ShinyText
            text="DAILY RETENTION & SYNCHRONIZATION"
            className="font-geist text-[10px] font-bold uppercase tracking-[0.3em]"
          />
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            <BlurText text="Daily Hub" />
          </h1>
          {retention && (
            <p className="text-[11px] font-geist text-foreground-muted tracking-wide">
              Powered by {retention.algorithm.model} · Target Recall ~{retention.algorithm.targetRetrievability}%
            </p>
          )}
        </AnimatedContent>

        {/* Memory Health Telemetry Strip */}
        {retention && (
          <AnimatedContent distance={16} duration={0.4} delay={0.05}>
            <MemoryHealthStrip retention={retention} dailyStreak={dailyStreak} />
          </AnimatedContent>
        )}

        {/* Scientific Max-Retention Suggestion from Solved Problems */}
        {retentionLoading ? (
          <div className="glass-card h-64 rounded-3xl animate-pulse" />
        ) : retentionError ? (
          <div role="alert" className="glass-card border-accent-red/25 rounded-3xl p-5 flex items-center justify-between gap-4">
            <p className="text-xs text-foreground-muted font-geist">
              <span className="text-accent-red font-bold uppercase tracking-wider mr-2">Retention Error:</span>
              {retentionError}
            </p>
            <Button type="button" variant="secondary" size="sm" onClick={refreshRetention}>
              <RefreshCw size={12} />
              <span>Retry</span>
            </Button>
          </div>
        ) : retention ? (
          <AnimatedContent distance={18} duration={0.45} delay={0.08}>
            <RetentionPickCard
              pick={retention.retentionPick}
              queue={retention.retentionQueue}
              targetRetrievability={retention.algorithm.targetRetrievability}
            />
          </AnimatedContent>
        ) : null}

        {/* What You Solved Last */}
        {retention && (
          <AnimatedContent distance={18} duration={0.45} delay={0.1}>
            <LastSolvedSection items={retention.lastSolved} />
          </AnimatedContent>
        )}

        {/* Today's Daily Challenge */}
        {dailyError ? (
          <div role="alert" className="glass-card border-accent-red/25 rounded-3xl p-5 flex items-center justify-between gap-4">
            <p className="text-xs text-foreground-muted font-geist">
              <span className="text-accent-red font-bold uppercase tracking-wider mr-2">Daily Challenge Error:</span>
              {dailyError}
            </p>
            <Button type="button" variant="secondary" size="sm" onClick={refreshDaily}>
              <RefreshCw size={12} />
              <span>Retry</span>
            </Button>
          </div>
        ) : !dailyLoading && daily ? (
          <AnimatedContent distance={18} duration={0.45} delay={0.12}>
            {isAlreadyCompleted || isChallengeSolved
              ? <DailyCompleteCard problemId={daily.problem.id} dailyStreak={dailyStreak} />
              : <DailyChallengeCard problem={daily.problem} date={daily.date} />}
          </AnimatedContent>
        ) : null}
      </div>
    </PageContainer>
  )
}
