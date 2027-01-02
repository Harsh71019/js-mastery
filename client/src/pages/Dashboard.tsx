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
import { DashboardQuotaWidget } from '@/components/studyPlans/DashboardQuotaWidget'
import { PageContainer } from '@/components/ui/PageContainer'
import { CATEGORIES } from '@/data/categories'
import { GLOBAL_COMPANIES, INDIA_COMPANIES } from '@/data/companies'
import { CompanyLogo } from '@/components/ui/CompanyLogo'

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
      title: 'Edabit Ladder',
      badge: 'Beginner → Hard',
      description: 'Climb from basic array & object operations up to hard algorithmic bosses.',
      color: '#2dd4a0',
      text: 'text-accent-green',
    },
    {
      id: 'pattern-variations',
      title: 'Pattern Variations',
      badge: '5x Drills',
      description: '5 variations per core pattern: Two Sum, Sliding Window, Two Pointer & more.',
      color: '#ffb347',
      text: 'text-accent-amber',
    },
    {
      id: 'blind75',
      title: 'Blind 75',
      badge: 'Classic DSA',
      description: 'Essential curated problem set for technical interview mastery.',
      color: '#4f8dff',
      text: 'text-accent',
    },
    {
      id: 'faang-grind',
      title: 'FAANG Grind',
      badge: 'Grind Track',
      description: 'High-frequency DP, graphs, trees, and matrix challenges asked at top tech.',
      color: '#fb5f78',
      text: 'text-accent-red',
    },
    {
      id: 'js-pro-mastery',
      title: 'JS Pro',
      badge: 'Frontend JS',
      description: 'JavaScript fundamentals, patterns, and polyfills.',
      color: '#9b7bff',
      text: 'text-accent-purple',
    },
    {
      id: 'oa-interview-pack',
      title: 'OA & India Tech',
      badge: 'Platforms + India',
      description: 'Codility, CodeSignal, HackerRank, CoderPad, Karat & Indian tech company favorites.',
      color: '#3b82f6',
      text: 'text-accent-blue',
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
    <PageContainer className="flex flex-col gap-5 relative min-h-screen pb-16">
      {shouldShowBackupBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-amber/30 bg-panel px-4 py-3">
          <span className="text-foreground-muted text-sm flex-1 min-w-0">
            <span className="text-accent-amber font-semibold mr-2">
              Backup Reminder:
            </span>
            You have {solvedCount} solved problems.
            <button
              type="button"
              onClick={handleExportBackup}
              className="text-accent-amber hover:text-foreground font-semibold ml-2 underline underline-offset-4 cursor-pointer transition-colors"
            >
              Download Backup
            </button>
          </span>
          <button
            type="button"
            onClick={() => dismissBackupBanner(nextBackupMilestone)}
            aria-label="Dismiss backup reminder"
            className="text-foreground-muted hover:text-foreground min-h-9 min-w-9 flex items-center justify-center rounded-md hover:bg-surface-elevated text-lg leading-none cursor-pointer transition-colors shrink-0"
          >
            ×
          </button>
        </div>
      )}

      <PracticeNextCard />

      <DashboardQuotaWidget />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DailyWidget />
        <DailyInsightWidget />
      </div>

      {/* Collections */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-foreground text-sm font-semibold truncate">
            Collections
          </h2>
          <div className="h-px bg-line flex-1 mx-3 min-w-4" />
          <span className="text-xs text-foreground-muted shrink-0">
            {collections.length} tracks
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {collections.map((col) => {
            const totalInCol = collectionCounts[col.id] ?? 0
            return (
              <button
                type="button"
                key={col.id}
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
                className="w-full text-left rounded-xl border border-line bg-panel hover:border-line-strong hover:bg-surface-elevated transition-colors p-4 group/col cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <h3 className="text-foreground text-base font-semibold tracking-tight font-display">
                      {col.title}
                    </h3>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md border border-line bg-surface-muted text-foreground-muted shrink-0">
                      {col.badge}
                    </span>
                  </div>
                  <p className="text-foreground-muted text-xs leading-relaxed">
                    {col.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-1 w-16 bg-surface-elevated rounded-full overflow-hidden shrink-0">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: totalInCol > 0 ? '100%' : '0%',
                          backgroundColor: col.color,
                        }}
                      />
                    </div>
                    <span className="text-foreground-muted text-xs font-medium tnum whitespace-nowrap">
                      {totalInCol} problems
                    </span>
                  </div>
                  <span
                    className={`${col.text} text-xs font-medium group-hover/col:translate-x-0.5 transition-transform inline-flex items-center gap-1 shrink-0`}
                  >
                    View <span aria-hidden="true">→</span>
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* FAANG & Top Tech Companies */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-foreground text-sm font-semibold truncate">
            Asked at FAANG &amp; Top Tech
          </h2>
          <div className="h-px bg-line flex-1 mx-3 min-w-4" />
          <button
            type="button"
            onClick={() => navigate('/companies')}
            className="text-xs font-medium text-accent hover:underline shrink-0 cursor-pointer"
          >
            Company Playbooks →
          </button>
        </div>
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {GLOBAL_COMPANIES.map((company) => {
            const count = companyCounts[company.slug] ?? 0
            const hasPlaybook = ['meta', 'google', 'amazon', 'stripe', 'apple', 'microsoft', 'netflix', 'airbnb'].includes(company.slug)
            return (
              <button
                type="button"
                key={company.slug}
                onClick={() =>
                  navigate(
                    hasPlaybook
                      ? `/companies/${encodeURIComponent(company.slug)}`
                      : `/problems?company=${encodeURIComponent(company.slug)}`,
                  )
                }
                className="w-full text-left rounded-lg border border-line bg-panel hover:border-line-strong hover:bg-surface-elevated transition-colors p-3.5 group/company cursor-pointer flex flex-col justify-between"
                style={{ borderTopColor: `${company.accentColor}88`, borderTopWidth: '2px' }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="flex items-center gap-2 min-w-0">
                      <CompanyLogo slug={company.slug} size={15} fallbackColor={company.accentColor} />
                      <span className="text-foreground text-xs font-semibold truncate">
                        {company.name}
                      </span>
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border border-line bg-surface-muted text-foreground-muted shrink-0">
                      {company.tier}
                    </span>
                  </div>
                  <p className="text-foreground-muted text-[11px] leading-relaxed line-clamp-2 mb-3">
                    {company.focus}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground-muted tnum">
                    <span className="text-foreground font-semibold">{count}</span> problems
                  </span>
                  <span
                    className="group-hover/company:translate-x-0.5 transition-transform"
                    style={{ color: company.accentColor }}
                    aria-hidden="true"
                  >
                    →
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Indian Tech & IT Services */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-foreground text-sm font-semibold truncate">
            Indian Tech &amp; IT Services
          </h2>
          <div className="h-px bg-line flex-1 mx-3 min-w-4" />
          <span className="text-xs text-foreground-muted shrink-0">
            Medium to enterprise
          </span>
        </div>
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {INDIA_COMPANIES.map((company) => {
            const count = companyCounts[company.slug] ?? 0
            return (
              <button
                type="button"
                key={company.slug}
                onClick={() => navigate(`/problems?company=${encodeURIComponent(company.slug)}`)}
                className="w-full text-left rounded-lg border border-line bg-panel hover:border-line-strong hover:bg-surface-elevated transition-colors p-3.5 group/company cursor-pointer flex flex-col justify-between"
                style={{ borderTopColor: `${company.accentColor}88`, borderTopWidth: '2px' }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="flex items-center gap-2 min-w-0">
                      <CompanyLogo slug={company.slug} size={15} fallbackColor={company.accentColor} />
                      <span className="text-foreground text-xs font-semibold truncate">
                        {company.name}
                      </span>
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border border-line bg-surface-muted text-foreground-muted shrink-0">
                      {company.tier}
                    </span>
                  </div>
                  <p className="text-foreground-muted text-[11px] leading-relaxed line-clamp-2 mb-3">
                    {company.focus}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground-muted tnum">
                    <span className="text-foreground font-semibold">{count}</span> problems
                  </span>
                  <span
                    className="group-hover/company:translate-x-0.5 transition-transform"
                    style={{ color: company.accentColor }}
                    aria-hidden="true"
                  >
                    →
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* KPI Stat Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Solved"
          value={`${solvedCount}/${total}`}
          accentColor="#2dd4a0"
        />
        <StatCard label="Current Streak" value={`${currentStreak}D`} accentColor="#9b7bff" />
        <StatCard label="Longest Streak" value={`${longestStreak}D`} accentColor="#4f8dff" />
        <StatCard
          label="Categories Started"
          value={`${categoriesStarted}/${CATEGORIES.length}`}
          accentColor="#ffb347"
        />
      </div>

      {/* Categories */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-foreground text-sm font-semibold truncate">
            Categories
          </h2>
          <div className="h-px bg-line flex-1 mx-3 min-w-4" />
          <span className="text-xs text-foreground-muted shrink-0">
            By topic
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {CATEGORIES.map((category) => {
            const categoryTotal = byCategory[category.slug] ?? 0
            const categorySolved = Object.entries(solvedProblems).filter(
              ([id, entry]) =>
                Boolean(entry.solvedAt) &&
                (entry.category === category.slug || (!entry.category && id.startsWith(category.slug))),
            ).length
            const progress = categoryTotal > 0 ? Math.round((categorySolved / categoryTotal) * 100) : 0

            return (
              <button
                type="button"
                key={category.slug}
                onClick={() => navigate(`/category/${category.slug}`)}
                className="w-full text-left rounded-lg border border-line bg-panel hover:border-line-strong hover:bg-surface-elevated transition-colors p-4 h-full cursor-pointer"
                style={{ borderLeftColor: category.accentColor, borderLeftWidth: '2px' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: category.accentColor }}
                        aria-hidden="true"
                      />
                      <h3 className="text-foreground text-sm font-semibold truncate">
                        {category.title}
                      </h3>
                    </div>
                    <p className="text-foreground-muted text-xs leading-relaxed line-clamp-2 mb-3">
                      {category.description}
                    </p>
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-1 bg-surface-elevated rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${progress}%`,
                            backgroundColor: category.accentColor,
                          }}
                        />
                      </div>
                      <span className="text-foreground-muted text-xs font-medium whitespace-nowrap tnum">
                        <span className="text-foreground font-semibold">{categorySolved}</span>
                        <span className="text-foreground-muted/60">/{categoryTotal}</span>
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center justify-center p-0.5">
                    <ProgressRing
                      progress={progress}
                      size={38}
                      strokeWidth={2.5}
                      color={category.accentColor}
                    />
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </PageContainer>
  )
}
