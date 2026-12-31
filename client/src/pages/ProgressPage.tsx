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
    <PageContainer className="flex flex-col gap-4 relative pb-10">
      <TrackerPairing />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 relative z-10">
        <StatCard
          label="Solved"
          value={`${solvedCount}/${total}`}
          accentColor="#22c55e"
        />
        <StatCard label="Current Streak" value={`${currentStreak}D`} accentColor="#a855f7" />
        <StatCard label="Longest Streak" value={`${longestStreak}D`} accentColor="#3b82f6" />
        <StatCard
          label="Categories Started"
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 relative z-10 items-start">
        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="flex flex-col gap-2.5">
            <h2 className="text-foreground-muted text-xs font-semibold px-0.5">Activity Heatmap</h2>
            <Card className="p-4">
              <CalendarHeatmap dayData={heatmapData} />
            </Card>
          </div>
          <div className="flex flex-col gap-2.5">
            <h2 className="text-foreground-muted text-xs font-semibold px-0.5">Solve History</h2>
            <SolveHistory solvedProblems={solvedProblems} />
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <h2 className="text-foreground-muted text-xs font-semibold px-0.5">By Category</h2>
          {categoriesStarted === 0 ? (
            <Card className="p-5 text-center text-xs text-foreground-muted">
              No categories started yet.
            </Card>
          ) : (
            <div className="flex flex-col gap-2">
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
                    className="rounded-lg border border-line bg-panel px-3.5 py-2.5 text-left hover:border-line-strong hover:bg-surface-elevated transition-colors cursor-pointer flex items-center justify-between gap-2 group"
                  >
                    <span className="min-w-0 truncate text-foreground text-xs font-medium group-hover:text-accent transition-colors">{category.title}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-accent-green text-[11px] font-medium px-2 py-0.5 rounded-md bg-accent-green/10 border border-accent-green/20 tnum">
                        {categorySolved} Solved
                      </span>
                      <ArrowRight size={13} className="text-foreground-muted group-hover:text-foreground transition-colors" />
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  )
}
