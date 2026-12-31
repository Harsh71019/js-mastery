import React from 'react'
import { Activity, Clock, Zap, TrendingUp, BarChart3, LineChart, Calendar, ShieldCheck, RefreshCw, Grid, GitBranch, Award, Gauge } from 'lucide-react'
import { useActivityGraph } from '@/hooks/useActivityGraph'
import { useExecutionTimes } from '@/hooks/useExecutionTimes'
import { useProgress } from '@/hooks/useProgress'
import { useTelemetryDashboard } from '@/hooks/useTelemetryDashboard'
import { calculateNeuralCoverage } from '@/utils/neuralMetrics'
import { ActivityGraph } from '@/components/stats/ActivityGraph'
import { ExecutionTimeChart } from '@/components/stats/ExecutionTimeChart'
import { MasteryRadar } from '@/components/stats/MasteryRadar'
import { SpeedTrend } from '@/components/stats/SpeedTrend'
import { MasteryBreakdown } from '@/components/stats/MasteryBreakdown'
import { DifficultyProgression } from '@/components/stats/DifficultyProgression'
import { PeakWindow } from '@/components/stats/PeakWindow'
import { RepetitionHealth } from '@/components/stats/RepetitionHealth'
import { RevisitRate } from '@/components/stats/RevisitRate'
import { FluencyGrid } from '@/components/stats/FluencyGrid'
import { ConsistencyScore } from '@/components/stats/ConsistencyScore'
import { CategoryTimeline } from '@/components/stats/CategoryTimeline'
import { WeeklyProgressDigest } from '@/components/stats/WeeklyProgressDigest'
import { DifficultyPaceBenchmarks } from '@/components/stats/DifficultyPaceBenchmarks'
import { MockReadinessPanel } from '@/components/stats/MockReadinessPanel'
import { PageContainer } from '@/components/ui/PageContainer'
import { Card } from '@/components/ui/Card'
import { Tabs } from '@/components/ui/Tabs'
import { SectionHeader } from '@/components/ui/SectionHeader'

export const StatsPage = (): React.JSX.Element => {
  const activity = useActivityGraph()
  const executionTimes = useExecutionTimes()
  const { solvedProblems } = useProgress()
  const telemetry = useTelemetryDashboard()
  const [activeTab, setActiveTab] = React.useState<'activity' | 'performance' | 'recall'>('activity')

  const tabOptions = React.useMemo(() => [
    { value: 'activity', label: 'Activity' },
    { value: 'performance', label: 'Performance' },
    { value: 'recall', label: 'Recall / Health' },
  ], [])

  const coverage = React.useMemo(
    () => calculateNeuralCoverage(solvedProblems),
    [solvedProblems]
  )

  const recallStats = React.useMemo(() => {
    const entries = Object.values(solvedProblems)
    const totalRecalls = entries.reduce((sum, e) => sum + (e.recallCount ?? 0), 0)
    const totalSkips = entries.reduce((sum, e) => sum + (e.recallSkipped ?? 0), 0)
    const recalledProblems = entries.filter(e => (e.recallCount ?? 0) > 0)
    const mostRecalled = [...entries].sort((a, b) => (b.recallCount ?? 0) - (a.recallCount ?? 0))[0]

    const successRate = totalRecalls + totalSkips > 0 
      ? Math.round((totalRecalls / (totalRecalls + totalSkips)) * 100) 
      : 0

    return {
      totalRecalls,
      uniqueRecalled: recalledProblems.length,
      mostRecalledTitle: mostRecalled?.title || 'None',
      mostRecalledCount: mostRecalled?.recallCount || 0,
      successRate
    }
  }, [solvedProblems])

  return (
    <PageContainer className="flex flex-col gap-4 relative pb-10">
      {/* Tab Selectors */}
      <div className="relative z-10 flex justify-start">
        <Tabs
          options={tabOptions}
          activeValue={activeTab}
          onChange={(val) => setActiveTab(val as 'activity' | 'performance' | 'recall')}
        />
      </div>

      {/* Tab Panels */}
      <div className="relative z-10">
        {activeTab === 'activity' && (
          <div className="flex flex-col gap-5">
            {/* Weekly Progress Digest */}
            <section className="flex flex-col gap-2.5">
              <SectionHeader
                icon={<TrendingUp size={15} />}
                title="Weekly Progress Digest"
                accent="blue"
                meta="Last 7d vs previous 7d"
              />
              <WeeklyProgressDigest digest={telemetry.data?.weeklyDigest} />
            </section>

            {/* Activity Heatmap */}
            <section className="flex flex-col gap-2.5">
              <SectionHeader
                icon={<Activity size={15} />}
                title="Activity Heatmap"
                accent="green"
                meta="Last 52 weeks"
              />
              <Card className="p-4 sm:p-5">
                {activity.isLoading ? (
                  <div className="h-24 flex flex-col items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-line border-t-accent-green rounded-full animate-spin" />
                    <span className="text-xs text-foreground-muted">Loading activity...</span>
                  </div>
                ) : (
                  <ActivityGraph days={activity.days} totalSolvedInWindow={activity.totalSolvedInWindow} />
                )}
              </Card>
            </section>

            {/* Consistency & Peak Window Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-stretch">
              <section className="xl:col-span-2 flex flex-col gap-2.5">
                <SectionHeader
                  icon={<TrendingUp size={15} />}
                  title="Consistency"
                  accent="green"
                />
                <ConsistencyScore />
              </section>
              
              <section className="flex flex-col gap-2.5">
                <SectionHeader
                  icon={<Calendar size={15} />}
                  title="Most Active Day"
                  accent="green"
                />
                <PeakWindow />
              </section>
            </div>

            {/* Category Timeline */}
            <section className="flex flex-col gap-2.5">
              <SectionHeader
                icon={<GitBranch size={15} />}
                title="Category Timeline"
                accent="blue"
              />
              <CategoryTimeline />
            </section>
          </div>
        )}

        {activeTab === 'performance' && (
          <div className="flex flex-col gap-5">
            {/* Skill Breakdown & Solve Breakdown */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-stretch">
              <section className="flex flex-col gap-2.5">
                <SectionHeader
                  icon={<Zap size={15} />}
                  title="Skill Breakdown"
                  accent="purple"
                />
                <Card className="p-4 flex-1 flex items-center justify-center relative overflow-visible">
                  <MasteryRadar scores={coverage} size={220} />
                </Card>
              </section>

              <section className="xl:col-span-2 flex flex-col gap-2.5">
                <SectionHeader
                  icon={<BarChart3 size={15} />}
                  title="Solve Breakdown"
                  accent="amber"
                />
                <MasteryBreakdown />
              </section>
            </div>

            {/* Speed & Difficulty Progression */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              <section className="flex flex-col gap-2.5">
                <SectionHeader
                  icon={<TrendingUp size={15} />}
                  title="Run Time Trend"
                  accent="blue"
                />
                <SpeedTrend />
              </section>

              <section className="flex flex-col gap-2.5">
                <SectionHeader
                  icon={<LineChart size={15} />}
                  title="Difficulty Over Time"
                  accent="purple"
                />
                <DifficultyProgression />
              </section>
            </div>

            {/* Topic Progress */}
            <section className="flex flex-col gap-2.5">
              <SectionHeader
                icon={<Grid size={15} />}
                title="Topic Progress"
                accent="green"
              />
              <FluencyGrid />
            </section>

            {/* Difficulty Pace vs Interview Benchmarks */}
            <section className="flex flex-col gap-2.5">
              <SectionHeader
                icon={<Gauge size={15} />}
                title="Difficulty Pace vs. Interview Benchmarks"
                accent="amber"
                meta="Target: 10m / 20m / 35m"
              />
              <DifficultyPaceBenchmarks rows={telemetry.data?.difficultyBreakdown} />
            </section>

            {/* Mock Interview Readiness */}
            <section className="flex flex-col gap-2.5">
              <SectionHeader
                icon={<Award size={15} />}
                title="Mock Interview Readiness"
                accent="purple"
                meta="Timed pressure vs casual practice"
              />
              <MockReadinessPanel mockReadiness={telemetry.data?.mockReadiness} />
            </section>

            {/* Run Times */}
            <section className="flex flex-col gap-2.5">
              <SectionHeader
                icon={<Clock size={15} />}
                title="Run Times"
                accent="blue"
                meta="ms"
              />
              <Card className="p-4 sm:p-5">
                {executionTimes.isLoading ? (
                  <div className="h-24 flex flex-col items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-line border-t-accent-blue rounded-full animate-spin" />
                    <span className="text-xs text-foreground-muted">Loading run times...</span>
                  </div>
                ) : executionTimes.error ? (
                  <div className="py-6 flex items-center justify-center text-accent-red text-xs bg-accent-red/5 rounded-lg border border-accent-red/20">
                    {executionTimes.error}
                  </div>
                ) : (
                  <ExecutionTimeChart entries={executionTimes.entries} />
                )}
              </Card>
            </section>
          </div>
        )}

        {activeTab === 'recall' && (
          <div className="flex flex-col gap-5">
            {/* Review Stats */}
            <section className="flex flex-col gap-2.5">
              <SectionHeader
                icon={<RefreshCw size={15} />}
                title="Review Stats"
                accent="amber"
              />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Card className="p-4 flex flex-col gap-1">
                  <span className="text-foreground-muted text-xs font-medium">Total Reviews</span>
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-foreground tnum">{recallStats.totalRecalls}</span>
                    <span className="text-xs text-accent-amber">Reviews</span>
                  </div>
                </Card>
                <Card className="p-4 flex flex-col gap-1">
                  <span className="text-foreground-muted text-xs font-medium">Unique Problems Reviewed</span>
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-foreground tnum">{recallStats.uniqueRecalled}</span>
                    <span className="text-xs text-accent-blue">Problems</span>
                  </div>
                </Card>
                <Card className="p-4 flex flex-col gap-1">
                  <span className="text-foreground-muted text-xs font-medium">Review Success Rate</span>
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-foreground tnum">{recallStats.successRate}%</span>
                    <span className="text-xs text-accent-green">Accuracy</span>
                  </div>
                </Card>
                <Card className="p-4 flex flex-col gap-1">
                  <span className="text-foreground-muted text-xs font-medium">Most Reviewed</span>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-sm font-semibold text-foreground truncate">{recallStats.mostRecalledTitle}</span>
                    <span className="text-xs text-accent-amber tnum">{recallStats.mostRecalledCount} Reviews</span>
                  </div>
                </Card>
              </div>
            </section>

            {/* Review Health & Revisit Rate */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              <section className="flex flex-col gap-2.5">
                <SectionHeader
                  icon={<ShieldCheck size={15} />}
                  title="Review Health"
                  accent="amber"
                />
                <RepetitionHealth />
              </section>

              <section className="flex flex-col gap-2.5">
                <SectionHeader
                  icon={<RefreshCw size={15} />}
                  title="Revisit Rate"
                  accent="blue"
                />
                <RevisitRate />
              </section>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  )
}
