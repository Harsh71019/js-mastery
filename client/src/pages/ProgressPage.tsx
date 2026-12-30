import { TrackerPairing } from '@/components/progress/TrackerPairing'
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useProgress } from '@/hooks/useProgress'
import { useProblemCounts } from '@/hooks/useProblemCounts'
import { StatCard } from '@/components/progress/StatCard'
import { CalendarHeatmap } from '@/components/progress/CalendarHeatmap'
import { SolveHistory } from '@/components/progress/SolveHistory'
import { PageContainer } from '@/components/ui/PageContainer'
import { Card } from '@/components/ui/Card'
import { BlurText, ShinyText } from '@/components/bits'
import { CATEGORIES } from '@/data/categories'

export const ProgressPage = (): React.JSX.Element => {
  const navigate = useNavigate()
  const { solvedCount, currentStreak, longestStreak, solvedProblems } = useProgress()
  const { total } = useProblemCounts()

  const heatmapData = React.useMemo(() => {
    const map = new Map<string, { date: string; count: number; titles: string[] }>()
    Object.values(solvedProblems).forEach((entry) => {
      if (!entry.solvedAt) return
      const date = entry.solvedAt.split('T')[0]
      const existing = map.get(date)
      if (existing) {
        existing.count++
        existing.titles.push(entry.title ?? 'Unknown Problem')
      } else {
        map.set(date, {
          date,
          count: 1,
          titles: [entry.title ?? 'Unknown Problem'],
        })
      }
    })
    return map
  }, [solvedProblems])

  const categoriesStarted = CATEGORIES.filter((category) =>
    Object.entries(solvedProblems).some(
      ([id, entry]) =>
        entry.category === category.slug || (!entry.category && id.startsWith(category.slug)),
    ),
  ).length

  const followUpMetrics = React.useMemo(() => {
    let attempts = 0
    let passed = 0
    let clearedProblems = 0
    Object.values(solvedProblems).forEach((entry) => {
      attempts += entry.followUpAttempts ?? 0
      passed += entry.followUpPassedCount ?? 0
      if (entry.completedFollowUps && entry.completedFollowUps.length > 0) {
        clearedProblems++
      }
    })
    const passRate = attempts > 0 ? Math.round((passed / attempts) * 100) : 0
    return { attempts, passed, clearedProblems, passRate }
  }, [solvedProblems])

  return (
    <PageContainer className="flex flex-col gap-8 relative pb-20">
      <div className="flex flex-col gap-1 px-1 relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="live-dot text-accent-green" aria-hidden="true" />
            <ShinyText
              text="SYSTEM PROGRESS METRICS"
              className="font-geist text-[10px] font-bold uppercase tracking-[0.24em]"
            />
          </div>
          <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 text-[10px] font-bold text-foreground-muted uppercase font-geist">
            Sync Status: Active
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          <BlurText text="Progress & Activity" />
        </h1>
      </div>

      <TrackerPairing />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 relative z-10">
        <StatCard
          label="Nodes Verified"
          value={`${solvedCount}/${total}`}
          accentColor="#22c55e"
        />
        <StatCard label="Active Uptime" value={`${currentStreak}D`} accentColor="#a855f7" />
        <StatCard label="Max Endurance" value={`${longestStreak}D`} accentColor="#3b82f6" />
        <StatCard
          label="Sector Coverage"
          value={`${categoriesStarted}/${CATEGORIES.length}`}
          accentColor="#f59e0b"
        />
        <div className="col-span-2 lg:col-span-1">
          <StatCard
            label="Follow-Up Pass Rate"
            value={followUpMetrics.attempts > 0 ? `${followUpMetrics.passRate}%` : '—'}
            accentColor="#f59e0b"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 relative z-10">
        <div className="lg:col-span-2 flex flex-col gap-10">
          <div className="flex flex-col gap-4">
            <h2 className="text-text-primary text-[10px] font-bold uppercase tracking-[0.2em] px-1 font-geist opacity-60">Temporal Activity Map</h2>
            <Card className="p-4 sm:p-6">
              <CalendarHeatmap dayData={heatmapData} />
            </Card>
          </div>
          <div className="flex flex-col gap-4">
            <h2 className="text-text-primary text-[10px] font-bold uppercase tracking-[0.2em] px-1 font-geist opacity-60">Sequence Registry</h2>
            <SolveHistory solvedProblems={solvedProblems} />
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <h2 className="text-text-primary text-[10px] font-bold uppercase tracking-[0.2em] px-1 font-geist opacity-60">Sector Breakdown</h2>
          <div className="flex flex-col gap-3">
            {CATEGORIES.map((category) => {
              const categorySolved = Object.entries(solvedProblems).filter(
                ([id, entry]) =>
                  entry.category === category.slug || (!entry.category && id.startsWith(category.slug)),
              ).length
              if (categorySolved === 0) return null

              return (
                <button
                  key={category.slug}
                  type="button"
                  onClick={() => navigate(`/category/${category.slug}`)}
                  className="glass-panel rounded-xl p-4 text-left hover:bg-white/[0.04] hover:border-white/20 transition-all duration-300 cursor-pointer flex items-center justify-between gap-2 group"
                >
                  <span className="min-w-0 truncate text-text-primary text-xs font-bold font-geist uppercase tracking-widest group-hover:text-accent-blue transition-colors">{category.title}</span>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-accent-green text-[10px] font-bold font-geist px-2 py-0.5 rounded bg-accent-green/10 border border-accent-green/20">
                      {categorySolved} Verified
                    </span>
                    <div className="w-6 h-6 rounded-lg bg-white/5 flex items-center justify-center group-hover:bg-accent-blue transition-colors">
                      <ArrowRight size={12} className="text-text-tertiary group-hover:text-white transition-colors" />
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </PageContainer>
  )
}
