import React, { useMemo, useState } from 'react'
import { Brain, Layers, Search, Tag, Target, Unlock, Zap } from 'lucide-react'
import { usePatterns } from '@/hooks/usePatterns'
import { useFlashDrillStats, usePatternRoadmap } from '@/hooks/usePatternRoadmap'
import { PatternCard } from '@/components/patterns/PatternCard'
import { PatternRoadmapDag } from '@/components/patterns/PatternRoadmapDag'
import { PatternFlashDrill } from '@/components/patterns/PatternFlashDrill'
import { PageContainer } from '@/components/ui/PageContainer'
import { AnimatedListItem, BlurText, CountUp, ShinyText } from '@/components/bits'
import type { PatternNodeId } from '@/types/patternRoadmap'

type PatternsTab = 'roadmap' | 'drill' | 'tags'

export const PatternsPage = (): React.JSX.Element => {
  const [activeTab, setActiveTab] = useState<PatternsTab>('roadmap')
  const [drillScope, setDrillScope] = useState<PatternNodeId | 'all'>('all')
  const [tagSearch, setTagSearch] = useState('')

  const { patterns, isLoading: isTagsLoading } = usePatterns()
  const { roadmap, isLoading: isRoadmapLoading, error: roadmapError, refetch } = usePatternRoadmap()
  const {
    stats: drillStats,
    recognitionAccuracyPct,
    recordAttempt,
  } = useFlashDrillStats()

  const filteredPatterns = useMemo(() => {
    const q = tagSearch.trim().toLowerCase()
    if (!q) return patterns
    return patterns.filter((p) => p.tag.toLowerCase().includes(q))
  }, [patterns, tagSearch])

  const handleLaunchDrill = (patternId?: PatternNodeId) => {
    setDrillScope(patternId ?? 'all')
    setActiveTab('drill')
  }

  return (
    <PageContainer className="flex flex-col gap-7 relative pb-20">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col gap-4 px-1 relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ShinyText
            text="FAANG PATTERN ROADMAP & RECOGNITION LAB"
            className="font-geist text-[10px] font-bold uppercase tracking-[0.24em]"
          />
          <button
            type="button"
            onClick={() => handleLaunchDrill()}
            className="inline-flex items-center gap-1.5 rounded-full border border-accent-amber/40 bg-accent-amber/12 min-h-11 px-4 sm:min-h-0 sm:px-3 sm:py-1 text-[10px] font-bold uppercase tracking-wider font-geist text-accent-amber hover:bg-accent-amber/20 transition-colors cursor-pointer"
          >
            <Zap size={12} />
            60s Spot the Pattern
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              <BlurText text="Pattern Roadmap" />
            </h1>
            <p className="text-xs sm:text-sm text-foreground-muted mt-1">
              Master algorithmic dependencies, monitor FSRS memory decay per pattern, and drill 60-second recognition.
            </p>
          </div>

          {/* Segmented View Switcher */}
          <div className="flex overflow-x-auto max-w-full no-scrollbar items-center gap-1 rounded-2xl border border-line bg-surface-muted/80 p-1 self-start md:self-auto">
            {(
              [
                { id: 'roadmap', label: 'DAG Roadmap', icon: <Layers size={14} /> },
                { id: 'drill', label: '60s Flash Drill', icon: <Zap size={14} /> },
                { id: 'tags', label: `All Tags (${patterns.length})`, icon: <Tag size={14} /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-xl min-h-11 sm:min-h-0 px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0',
                  activeTab === tab.id
                    ? 'bg-accent text-accent-foreground shadow-glow-sm'
                    : 'text-foreground-muted hover:text-foreground',
                ].join(' ')}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top KPI Summary Strip */}
      {roadmap && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 relative z-10">
          <div className="glass-card rounded-2xl p-3 sm:p-4 flex flex-col-reverse sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 min-w-0">
            <div className="min-w-0 w-full sm:w-auto">
              <div className="text-[10px] font-geist font-bold uppercase tracking-[0.16em] text-foreground-muted truncate">
                Roadmap Mastery
              </div>
              <div className="font-geist text-2xl font-bold text-foreground tnum mt-1">
                <CountUp value={roadmap.summary.overallMasteryPct} />%
              </div>
              <div className="text-[11px] text-foreground-muted font-geist tnum truncate">
                {roadmap.summary.solvedProblems}/{roadmap.summary.totalProblems} solved
              </div>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-accent/12 border border-accent/30 flex items-center justify-center text-accent shrink-0">
              <Layers size={18} />
            </div>
          </div>

          <div className="glass-card rounded-2xl p-3 sm:p-4 flex flex-col-reverse sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 min-w-0">
            <div className="min-w-0 w-full sm:w-auto">
              <div className="text-[10px] font-geist font-bold uppercase tracking-[0.16em] text-foreground-muted truncate">
                Nodes Unlocked
              </div>
              <div className="font-geist text-2xl font-bold text-accent-green tnum mt-1">
                {roadmap.summary.unlockedNodes}/{roadmap.summary.totalNodes}
              </div>
              <div className="text-[11px] text-foreground-muted font-geist tnum truncate">
                {roadmap.summary.masteredNodes} mastered
              </div>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-accent-green/12 border border-accent-green/30 flex items-center justify-center text-accent-green shrink-0">
              <Unlock size={18} />
            </div>
          </div>

          <div className="glass-card rounded-2xl p-3 sm:p-4 flex flex-col-reverse sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 min-w-0">
            <div className="min-w-0 w-full sm:w-auto">
              <div className="text-[10px] font-geist font-bold uppercase tracking-[0.16em] text-foreground-muted truncate">
                FSRS Recall Health
              </div>
              <div className="font-geist text-2xl font-bold text-accent-purple tnum mt-1">
                {roadmap.summary.averageRetrievability !== null
                  ? `${roadmap.summary.averageRetrievability}%`
                  : '—'}
              </div>
              <div className="text-[11px] text-foreground-muted font-geist truncate">
                Power-law retention
              </div>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-accent-purple/12 border border-accent-purple/30 flex items-center justify-center text-accent-purple shrink-0">
              <Brain size={18} />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('drill')}
            className="glass-card glass-card-hover rounded-2xl p-3 sm:p-4 flex flex-col-reverse sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 min-w-0 text-left cursor-pointer"
          >
            <div className="min-w-0 w-full sm:w-auto">
              <div className="text-[10px] font-geist font-bold uppercase tracking-[0.16em] text-foreground-muted truncate">
                Drill Recognition
              </div>
              <div className="font-geist text-2xl font-bold text-accent-amber tnum mt-1">
                {recognitionAccuracyPct !== null ? `${recognitionAccuracyPct}%` : 'Start'}
              </div>
              <div className="text-[11px] text-foreground-muted font-geist tnum truncate">
                {drillStats.totalAttempts > 0
                  ? `${drillStats.totalAttempts} cards · streak ${drillStats.bestStreak}`
                  : '60s flash trainer'}
              </div>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-accent-amber/12 border border-accent-amber/30 flex items-center justify-center text-accent-amber shrink-0">
              <Target size={18} />
            </div>
          </button>
        </div>
      )}

      {/* Active Tab Content */}
      <div className="relative z-10">
        {activeTab === 'roadmap' && (
          <>
            {isRoadmapLoading ? (
              <div className="glass-card rounded-3xl h-[620px] animate-pulse" />
            ) : roadmapError || !roadmap ? (
              <div className="glass-card rounded-3xl p-8 text-center flex flex-col items-center gap-3">
                <p className="text-sm text-accent-red">
                  {roadmapError ?? 'Unable to load the pattern dependency graph.'}
                </p>
                <button
                  type="button"
                  onClick={refetch}
                  className="rounded-xl bg-accent px-4 py-2 text-xs font-bold text-accent-foreground cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : (
              <PatternRoadmapDag roadmap={roadmap} onStartDrill={handleLaunchDrill} />
            )}
          </>
        )}

        {activeTab === 'drill' && (
          <PatternFlashDrill
            nodes={roadmap?.nodes ?? []}
            initialPatternId={drillScope}
            lifetimeStats={drillStats}
            onRecordAttempt={recordAttempt}
            onBackToRoadmap={() => setActiveTab('roadmap')}
          />
        )}

        {activeTab === 'tags' && (
          <div className="flex flex-col gap-5">
            <div className="relative max-w-sm">
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted"
              />
              <input
                type="text"
                value={tagSearch}
                onChange={(e) => setTagSearch(e.target.value)}
                placeholder="Filter pattern tags..."
                className="w-full rounded-2xl border border-line bg-surface-muted/80 pl-10 pr-4 py-2.5 min-h-11 sm:min-h-0 text-base sm:text-xs text-foreground placeholder:text-foreground-muted/70 focus:outline-none focus:border-accent"
              />
            </div>

            {isTagsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="glass-card h-24 rounded-2xl animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredPatterns.map((pattern, index) => (
                  <AnimatedListItem key={pattern.tag} index={index}>
                    <PatternCard pattern={pattern} />
                  </AnimatedListItem>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PageContainer>
  )
}
