import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useProgress } from '@/hooks/useProgress'
import { useProblemCounts } from '@/hooks/useProblemCounts'
import { useProgressStore } from '@/store/useProgressStore'
import { StatCard } from '@/components/progress/StatCard'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { DailyWidget } from '@/components/daily/DailyWidget'
import { DailyInsightWidget } from '@/components/insights/DailyInsightWidget'
import { PracticeNextCard } from '@/components/practice/PracticeNextCard'
import { PageContainer } from '@/components/ui/PageContainer'
import { Card } from '@/components/ui/Card'
import { AnimatedListItem, BlurText, ShinyText } from '@/components/bits'
import { CATEGORIES } from '@/data/categories'
import { COMPANIES } from '@/data/companies'

const selectDismissBackupBanner = (state: ReturnType<typeof useProgressStore.getState>) =>
  state.dismissBackupBanner

export const Dashboard = (): React.JSX.Element => {
  const navigate = useNavigate()
  const {
    solvedCount,
    solvedProblems,
    currentStreak,
    longestStreak,
    shouldShowBackupBanner,
    nextBackupMilestone,
  } = useProgress()
  const { total, byCategory } = useProblemCounts()
  const [collectionCounts, setCollectionCounts] = React.useState<Record<string, number>>({})
  const [companyCounts, setCompanyCounts] = React.useState<Record<string, number>>({})

  React.useEffect(() => {
    fetch('/api/problems/collections/counts')
      .then((res) => res.json() as Promise<{ success: boolean; data: { id: string; count: number }[] }>)
      .then(({ data }) => {
        const counts = Object.fromEntries(data.map((c) => [c.id, c.count]))
        setCollectionCounts(counts)
      })
      .catch((err: unknown) => console.error('Failed to fetch collection counts:', err))

    fetch('/api/problems/companies/counts')
      .then((res) => res.json() as Promise<{ success: boolean; data: { slug: string; count: number }[] }>)
      .then(({ data }) => {
        const counts = Object.fromEntries(data.map((c) => [c.slug, c.count]))
        setCompanyCounts(counts)
      })
      .catch((err: unknown) => console.error('Failed to fetch company counts:', err))
  }, [])

  const dismissBackupBanner = useProgressStore(selectDismissBackupBanner)

  const collections = [
    {
      id: 'edabit-ladder',
      title: 'EDABIT LADDER',
      badge: 'Beginner → Hard',
      description: 'Climb from basic array & object operations up to hard algorithmic bosses.',
      color: '#2dd4a0',
      text: 'text-accent-green',
    },
    {
      id: 'pattern-variations',
      title: 'PATTERN VARIATIONS',
      badge: '5x Drills',
      description: '5 variations per core archetype: Two Sum, Sliding Window, Two Pointer & more.',
      color: '#ffb347',
      text: 'text-accent-amber',
    },
    {
      id: 'blind75',
      title: 'BLIND 75',
      badge: 'Classic DSA',
      description: 'Essential curated problem set for technical interview mastery.',
      color: '#4f8dff',
      text: 'text-accent',
    },
    {
      id: 'faang-grind',
      title: 'FAANG GRIND',
      badge: 'Grind Track',
      description: 'High-frequency DP, graphs, trees, and matrix challenges asked at top tech.',
      color: '#fb5f78',
      text: 'text-accent-red',
    },
    {
      id: 'js-pro-mastery',
      title: 'JS PRO',
      badge: 'Frontend JS',
      description: 'Deep intelligence training for JavaScript engineering & polyfills.',
      color: '#9b7bff',
      text: 'text-accent-purple',
    },
  ]

  const categoriesStarted = CATEGORIES.filter((category) =>
    Object.entries(solvedProblems).some(
      ([id, entry]) =>
        Boolean(entry.solvedAt) &&
        (entry.category === category.slug || (!entry.category && id.startsWith(category.slug))),
    ),
  ).length

  const handleExportBackup = (): void => {
    const state = useProgressStore.getState()
    const json = JSON.stringify(state, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    const date = new Date().toISOString().split('T')[0]
    anchor.href = url
    anchor.download = `js-trainer-progress-${date}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    dismissBackupBanner(nextBackupMilestone)
  }

  return (
    <PageContainer className="flex flex-col gap-10 relative min-h-screen pb-20">
      {/* Hero Header */}
      <header className="relative z-10 flex flex-col gap-1.5 pt-1">
        <div className="flex items-center gap-2">
          <span className="live-dot text-accent-green" aria-hidden="true" />
          <ShinyText
            text="JS LOOP & ITERATION MASTERY"
            className="font-geist text-[10px] font-bold uppercase tracking-[0.22em]"
          />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          <BlurText text="Command Center" />
        </h1>
      </header>

      {shouldShowBackupBanner && (
        <div className="glass-card flex flex-wrap items-center justify-between gap-2 border-accent-amber/30 rounded-2xl px-4 sm:px-5 py-3 sm:py-4 relative z-10">
          <span className="text-foreground-muted text-sm font-geist flex-1 min-w-0">
            <span className="text-accent-amber font-bold mr-2 uppercase tracking-widest text-xs">
              Security Alert:
            </span>
            Archive found: {solvedCount} solved entries.
            <button
              type="button"
              onClick={handleExportBackup}
              className="text-accent-amber hover:text-foreground font-bold ml-2 underline underline-offset-4 cursor-pointer transition-colors"
            >
              Initialize Local Backup
            </button>
          </span>
          <button
            type="button"
            onClick={() => dismissBackupBanner(nextBackupMilestone)}
            aria-label="Dismiss backup reminder"
            className="text-foreground-muted hover:text-foreground min-h-11 min-w-11 flex items-center justify-center rounded-full hover:bg-white/5 text-xl leading-none cursor-pointer transition-colors shrink-0"
          >
            ×
          </button>
        </div>
      )}

      <PracticeNextCard />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DailyWidget />
        <DailyInsightWidget />
      </div>

      {/* System Clusters */}
      <div className="flex flex-col gap-5 relative z-10">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-foreground-muted text-[10px] font-bold uppercase tracking-[0.22em] sm:tracking-[0.26em] font-geist truncate">
            System Clusters
          </h2>
          <div className="h-px bg-line flex-1 mx-3 sm:mx-5 min-w-4" />
          <span className="text-[10px] font-bold text-foreground-muted/70 uppercase font-geist shrink-0">
            Status: Online
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {collections.map((col) => {
            const totalInCol = collectionCounts[col.id] ?? 0
            return (
              <Card
                key={col.id}
                spotlightColor={col.color}
                onClick={() =>
                  navigate('/problems', {
                    state: {
                      filters: {
                        search: '',
                        difficulty: 'all',
                        category: 'all',
                        collectionId: col.id,
                        company: 'all',
                        status: 'all',
                        type: 'coding',
                      },
                    },
                  })
                }
                className="p-5 sm:p-6 group/col"
              >
                <div
                  className="pointer-events-none absolute top-0 right-0 -mr-20 -mt-20 h-48 w-48 rounded-full blur-[60px] opacity-15 group-hover/col:opacity-35 transition-opacity duration-700"
                  style={{ backgroundColor: col.color }}
                />
                <div className="relative z-10">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h3 className="text-foreground text-xl font-bold tracking-tight font-display">
                      {col.title}
                    </h3>
                    <div className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full border border-line bg-surface-muted/60 text-foreground-muted font-geist shrink-0">
                      {col.badge}
                    </div>
                  </div>
                  <p className="text-foreground-muted text-xs leading-relaxed mb-6 sm:max-w-[85%]">
                    {col.description}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                      <div className="h-1 w-20 sm:w-24 bg-white/10 rounded-full overflow-hidden shrink-0">
                        <div
                          className="h-full bg-current transition-all duration-1000 ease-out"
                          style={{
                            width: totalInCol > 0 ? '100%' : '0%',
                            color: col.color,
                            boxShadow: `0 0 8px ${col.color}`,
                          }}
                        />
                      </div>
                      <span className="text-foreground-muted text-[10px] font-bold font-geist uppercase tracking-wider tnum whitespace-nowrap">
                        {totalInCol} Problem Nodes
                      </span>
                    </div>
                    <span
                      className={`${col.text} text-[10px] font-bold font-geist uppercase tracking-widest group-hover/col:translate-x-1 transition-transform inline-flex items-center gap-1.5 shrink-0`}
                    >
                      ACCESS_LIST <span className="text-base leading-none">→</span>
                    </span>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {/* FAANG & Top Tech Companies */}
      <div className="flex flex-col gap-5 relative z-10">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-foreground-muted text-[10px] font-bold uppercase tracking-[0.22em] sm:tracking-[0.26em] font-geist truncate">
            Asked at FAANG & Top Tech
          </h2>
          <div className="h-px bg-line flex-1 mx-3 sm:mx-5 min-w-4" />
          <span className="text-[10px] font-bold text-foreground-muted/70 uppercase font-geist shrink-0">
            Company Tracks
          </span>
        </div>
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {COMPANIES.map((company) => {
            const count = companyCounts[company.slug] ?? 0
            return (
              <Card
                key={company.slug}
                spotlightColor={company.accentColor}
                onClick={() => navigate(`/problems?company=${encodeURIComponent(company.slug)}`)}
                className="p-4 group/company cursor-pointer"
                style={{ borderTopColor: `${company.accentColor}55`, borderTopWidth: '2px' }}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: company.accentColor,
                        boxShadow: `0 0 6px ${company.accentColor}`,
                      }}
                    />
                    <span className="text-foreground text-xs font-bold tracking-tight truncate font-display">
                      {company.name}
                    </span>
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border border-line bg-surface-muted/70 text-foreground-muted font-geist shrink-0">
                    {company.tier}
                  </span>
                </div>
                <p className="text-foreground-muted text-[10px] leading-relaxed line-clamp-2 mb-3">
                  {company.focus}
                </p>
                <div className="flex items-center justify-between text-[10px] font-bold font-geist">
                  <span className="text-foreground-muted tnum">
                    <span className="text-foreground">{count}</span> problems
                  </span>
                  <span
                    className="group-hover/company:translate-x-0.5 transition-transform"
                    style={{ color: company.accentColor }}
                  >
                    →
                  </span>
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {/* KPI Stat Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 relative z-10">
        <StatCard
          label="Nodes Verified"
          value={`${solvedCount}/${total}`}
          accentColor="#2dd4a0"
        />
        <StatCard label="Active Uptime" value={`${currentStreak}D`} accentColor="#9b7bff" />
        <StatCard label="Max Endurance" value={`${longestStreak}D`} accentColor="#4f8dff" />
        <StatCard
          label="Sector Coverage"
          value={`${categoriesStarted}/${CATEGORIES.length}`}
          accentColor="#ffb347"
        />
      </div>

      {/* Intelligence Sectors */}
      <div className="flex flex-col gap-5 relative z-10">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-foreground-muted text-[10px] font-bold uppercase tracking-[0.22em] sm:tracking-[0.26em] font-geist truncate">
            Intelligence Sectors
          </h2>
          <div className="h-px bg-line flex-1 mx-3 sm:mx-5 min-w-4" />
          <span className="text-[10px] font-bold text-foreground-muted/70 uppercase font-geist shrink-0">
            Real-time sync
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {CATEGORIES.map((category, index) => {
            const categoryTotal = byCategory[category.slug] ?? 0
            const categorySolved = Object.entries(solvedProblems).filter(
              ([id, entry]) =>
                Boolean(entry.solvedAt) &&
                (entry.category === category.slug || (!entry.category && id.startsWith(category.slug))),
            ).length
            const progress = categoryTotal > 0 ? Math.round((categorySolved / categoryTotal) * 100) : 0

            return (
              <AnimatedListItem key={category.slug} index={index}>
                <Card
                  spotlightColor={category.accentColor}
                  onClick={() => navigate(`/category/${category.slug}`)}
                  className="p-4 sm:p-5 h-full"
                  style={{ borderLeftColor: category.accentColor, borderLeftWidth: '2px' }}
                >
                  <div
                    className="pointer-events-none absolute top-0 right-0 h-32 w-32 rounded-full blur-3xl opacity-0 group-hover/card:opacity-15 transition-opacity duration-500"
                    style={{ backgroundColor: category.accentColor }}
                  />
                  <div className="flex items-start justify-between gap-4 relative z-10">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: category.accentColor,
                            boxShadow: `0 0 6px ${category.accentColor}`,
                          }}
                        />
                        <h3 className="text-foreground text-xs font-bold uppercase tracking-wider font-geist truncate">
                          {category.title}
                        </h3>
                      </div>
                      <p className="text-foreground-muted text-[11px] leading-relaxed line-clamp-2 mb-4">
                        {category.description}
                      </p>
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-1000 ease-out"
                            style={{
                              width: `${progress}%`,
                              backgroundColor: category.accentColor,
                              boxShadow: `0 0 8px ${category.accentColor}`,
                            }}
                          />
                        </div>
                        <span className="text-foreground-muted text-[10px] font-bold font-geist whitespace-nowrap tnum">
                          <span className="text-foreground">{categorySolved}</span>
                          <span className="text-foreground-muted/60">/{categoryTotal}</span>
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center justify-center p-1">
                      <ProgressRing
                        progress={progress}
                        size={40}
                        strokeWidth={2.5}
                        color={category.accentColor}
                      />
                    </div>
                  </div>
                </Card>
              </AnimatedListItem>
            )
          })}
        </div>
      </div>
    </PageContainer>
  )
}
