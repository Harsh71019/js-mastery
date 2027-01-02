import React, { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Filter,
  Lock,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useReviewQueue } from '@/hooks/useReviewQueue'
import { ReviewCard } from '@/components/review/ReviewCard'
import { PageContainer } from '@/components/ui/PageContainer'
import { Card } from '@/components/ui/Card'
import { AnimatedListItem, BlurText, CountUp } from '@/components/bits'
import { appendBranchbookParams } from '@/utils/branchbookDeepLink'
import {
  BUILD_DIFFICULTIES,
  BUILD_DURATION_BUCKETS,
  BUILD_READINESS_FILTERS,
  DURATION_LABELS,
  READINESS_LABELS,
  parseBuildFilters,
  serializeBuildFilters,
  type BuildDifficulty,
  type BuildDurationBucket,
  type BuildFilterState,
  type BuildReadinessFilter,
} from '@/utils/buildCatalog'

export type ReviewTabId = 'due-today' | 'mistakes' | 'assessments'

interface ReviewHubDueItem {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly difficulty: string
  readonly nextReviewDue: string
  readonly reviewInterval: number
  readonly daysOverdue: number
  readonly isRecallDue: boolean
  readonly recallCount: number
  readonly estimatedMinutes: number
  readonly durationBucket: BuildDurationBucket
  readonly readiness: BuildReadinessFilter
  readonly skill: string
  readonly launchUrl: string
}

interface ReviewHubMistakeItem {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly difficulty: string
  readonly latestVerdict: string
  readonly failureCount: number
  readonly assisted: boolean
  readonly lastAttemptAt: string
  readonly estimatedMinutes: number
  readonly durationBucket: BuildDurationBucket
  readonly readiness: BuildReadinessFilter
  readonly skill: string
  readonly launchUrl: string
}

interface ReviewHubAssessmentItem {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly difficulty: string
  readonly runtime: string
  readonly reason: string
  readonly estimatedMinutes: number
  readonly durationBucket: BuildDurationBucket
  readonly readiness: BuildReadinessFilter
  readonly skill: string
  readonly targetType: 'problem' | 'build_exercise'
  readonly variantId?: string
  readonly available: boolean
  readonly launchUrl: string
}

interface ReviewHubData {
  readonly dueToday: readonly ReviewHubDueItem[]
  readonly myMistakes: readonly ReviewHubMistakeItem[]
  readonly independentAssessments: readonly ReviewHubAssessmentItem[]
}

interface ReviewPageProps {
  readonly defaultTab?: ReviewTabId
}

const TAB_ROUTES: Readonly<Record<ReviewTabId, string>> = {
  'due-today': '/review/due-today',
  mistakes: '/review/mistakes',
  assessments: '/review/assessments',
}

const DIFFICULTY_STYLES: Readonly<Record<string, string>> = {
  easy: 'border-accent-green/30 bg-accent-green/10 text-accent-green',
  medium: 'border-accent-amber/30 bg-accent-amber/10 text-accent-amber',
  hard: 'border-accent-red/30 bg-accent-red/10 text-accent-red',
}

const matchesFilters = (
  item: {
    readonly difficulty?: string
    readonly skill?: string
    readonly category?: string
    readonly durationBucket?: BuildDurationBucket
    readonly readiness?: BuildReadinessFilter
  },
  filters: BuildFilterState,
): boolean => {
  if (filters.difficulty) {
    if ((item.difficulty ?? '').toLowerCase() !== filters.difficulty) return false
  }
  if (filters.skill) {
    const needle = filters.skill.toLowerCase()
    const hay = `${item.skill ?? ''} ${item.category ?? ''}`.toLowerCase()
    if (!hay.includes(needle)) return false
  }
  if (filters.duration && item.durationBucket && item.durationBucket !== filters.duration) {
    return false
  }
  if (filters.readiness && item.readiness && item.readiness !== filters.readiness) {
    return false
  }
  return true
}

const LoadingSkeleton = (): React.JSX.Element => (
  <PageContainer className="flex flex-col min-h-[calc(100vh-8rem)] relative">
    <div className="w-full flex flex-col gap-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="glass-card h-24 rounded-2xl animate-pulse" />
      ))}
    </div>
  </PageContainer>
)

export const ReviewPage = ({ defaultTab = 'due-today' }: ReviewPageProps): React.JSX.Element => {
  const location = useLocation()
  const navigate = useNavigate()
  const filters = useMemo(() => parseBuildFilters(location.search), [location.search])

  const activeTab: ReviewTabId = useMemo(() => {
    if (location.pathname === '/review/mistakes') return 'mistakes'
    if (location.pathname === '/review/assessments') return 'assessments'
    if (location.pathname === '/review/due-today') return 'due-today'
    return defaultTab
  }, [location.pathname, defaultTab])

  const { queue, isLoading: isQueueLoading, error: queueError } = useReviewQueue()
  const [hub, setHub] = useState<ReviewHubData | null>(null)
  const [isHubLoading, setIsHubLoading] = useState(true)
  const [hubError, setHubError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setIsHubLoading(true)
    setHubError(null)

    fetch('/api/exercises/review-hub', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load review hub (${res.status})`)
        const json = (await res.json()) as { success: boolean; data: ReviewHubData }
        setHub(json.data)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setHubError(err instanceof Error ? err.message : 'Unable to load review hub')
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsHubLoading(false)
      })

    return () => controller.abort()
  }, [])

  const updateFilters = (patch: Partial<BuildFilterState>): void => {
    const merged: BuildFilterState = {
      difficulty: filters.difficulty,
      skill: filters.skill,
      duration: filters.duration,
      readiness: filters.readiness,
      ...patch,
    }
    const params = serializeBuildFilters(merged, location.search)
    const query = params.toString()
    navigate(query ? `${location.pathname}?${query}` : location.pathname, { replace: true })
  }

  const clearFilters = (): void => {
    const params = serializeBuildFilters({}, location.search)
    const query = params.toString()
    navigate(query ? `${location.pathname}?${query}` : location.pathname, { replace: true })
  }

  const hasFilters = Boolean(
    filters.difficulty || filters.skill || filters.duration || filters.readiness,
  )

  const dueItems = useMemo(() => {
    const source: ReviewHubDueItem[] = hub?.dueToday
      ? [...hub.dueToday]
      : (queue?.due ?? []).filter((item) => item && item.id).map((item) => ({
          ...item,
          estimatedMinutes: 15,
          durationBucket: 'quick' as const,
          readiness: 'needs_review' as const,
          skill: item.category ?? 'general',
          launchUrl: `/problem/${item.id}${item.isRecallDue ? '?mode=recall' : ''}`,
        }))
    return source.filter((item) => item && item.id && matchesFilters(item, filters))
  }, [hub?.dueToday, queue?.due, filters])

  const mistakeItems = useMemo(
    () => (hub?.myMistakes ?? []).filter((item) => matchesFilters(item, filters)),
    [hub?.myMistakes, filters],
  )

  const assessmentItems = useMemo(
    () => (hub?.independentAssessments ?? []).filter((item) => matchesFilters(item, filters)),
    [hub?.independentAssessments, filters],
  )

  const availableSkills = useMemo(() => {
    const set = new Set<string>()
    for (const item of dueItems) if (item.skill) set.add(item.skill)
    for (const item of hub?.myMistakes ?? []) if (item.skill) set.add(item.skill)
    for (const item of hub?.independentAssessments ?? []) if (item.skill) set.add(item.skill)
    return Array.from(set).sort()
  }, [dueItems, hub?.myMistakes, hub?.independentAssessments])

  const isLoading = activeTab === 'due-today' ? isQueueLoading && isHubLoading : isHubLoading
  if (isLoading) return <LoadingSkeleton />

  if (activeTab === 'due-today' && queueError && !hub) {
    return (
      <PageContainer className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] relative">
        <div className="glass-card border-accent-red/25 rounded-2xl px-5 sm:px-10 py-6 sm:py-8 text-center">
          <p className="text-accent-red font-bold font-geist uppercase tracking-widest text-xs mb-2">
            Error Loading Reviews
          </p>
          <p className="text-foreground-muted text-xs">
            Unable to load your review queue. Please try again.
          </p>
        </div>
      </PageContainer>
    )
  }

  const recallCount = dueItems.filter((item) => item.isRecallDue).length

  const tabHref = (tab: ReviewTabId): string => {
    const params = serializeBuildFilters(filters, location.search)
    const query = params.toString()
    return query ? `${TAB_ROUTES[tab]}?${query}` : TAB_ROUTES[tab]
  }

  return (
    <PageContainer className="flex flex-col min-h-[calc(100vh-8rem)] relative pb-20 gap-5">
      {/* Header & Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <RefreshCw size={13} />
            <span>Review Hub</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            {activeTab === 'due-today'
              ? 'Due Today'
              : activeTab === 'mistakes'
                ? 'My Mistakes'
                : 'Independent Assessments'}
          </h1>
          <p className="text-xs text-foreground-muted">
            {activeTab === 'due-today'
              ? 'Spaced-repetition queue ordered by overdue priority.'
              : activeTab === 'mistakes'
                ? 'Unresolved failed attempts and assisted problems ready for a clean retry.'
                : 'Reassessment and independent verification problems across tracks.'}
          </p>
        </div>

        <nav aria-label="Review sections" className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface-muted p-1">
          <Link
            to={tabHref('due-today')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'due-today'
                ? 'bg-surface-elevated text-foreground border border-line-strong'
                : 'text-foreground-muted hover:text-foreground border border-transparent'
            }`}
          >
            <Clock size={13} />
            <span>Due Today</span>
            <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] tnum text-text-tertiary">
              {hub?.dueToday.length ?? queue?.due.length ?? 0}
            </span>
          </Link>
          <Link
            to={tabHref('mistakes')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'mistakes'
                ? 'bg-surface-elevated text-foreground border border-line-strong'
                : 'text-foreground-muted hover:text-foreground border border-transparent'
            }`}
          >
            <AlertCircle size={13} />
            <span>My Mistakes</span>
            <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] tnum text-text-tertiary">
              {hub?.myMistakes.length ?? 0}
            </span>
          </Link>
          <Link
            to={tabHref('assessments')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'assessments'
                ? 'bg-surface-elevated text-foreground border border-line-strong'
                : 'text-foreground-muted hover:text-foreground border border-transparent'
            }`}
          >
            <ShieldCheck size={13} />
            <span>Independent</span>
            <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] tnum text-text-tertiary">
              {hub?.independentAssessments.length ?? 0}
            </span>
          </Link>
        </nav>
      </div>

      {/* URL-Synced Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-muted px-3 py-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-tertiary mr-1">
          <Filter size={12} />
          <span>Filter</span>
        </div>

        <select
          aria-label="Filter review items by difficulty"
          value={filters.difficulty ?? ''}
          onChange={(e) =>
            updateFilters({
              difficulty: (e.target.value || undefined) as BuildDifficulty | undefined,
            })
          }
          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-foreground focus:border-accent focus:outline-none"
        >
          <option value="">All difficulties</option>
          {BUILD_DIFFICULTIES.map((diff) => (
            <option key={diff} value={diff}>
              {diff.charAt(0).toUpperCase() + diff.slice(1)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter review items by skill"
          value={filters.skill ?? ''}
          onChange={(e) => updateFilters({ skill: e.target.value || undefined })}
          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-foreground focus:border-accent focus:outline-none max-w-[180px]"
        >
          <option value="">All skills</option>
          {availableSkills.map((skill) => (
            <option key={skill} value={skill}>
              {skill}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter review items by duration"
          value={filters.duration ?? ''}
          onChange={(e) =>
            updateFilters({
              duration: (e.target.value || undefined) as BuildDurationBucket | undefined,
            })
          }
          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-foreground focus:border-accent focus:outline-none"
        >
          <option value="">Any duration</option>
          {BUILD_DURATION_BUCKETS.map((bucket) => (
            <option key={bucket} value={bucket}>
              {DURATION_LABELS[bucket]}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter review items by readiness"
          value={filters.readiness ?? ''}
          onChange={(e) =>
            updateFilters({
              readiness: (e.target.value || undefined) as BuildReadinessFilter | undefined,
            })
          }
          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-foreground focus:border-accent focus:outline-none"
        >
          <option value="">Any readiness</option>
          {BUILD_READINESS_FILTERS.map((readiness) => (
            <option key={readiness} value={readiness}>
              {READINESS_LABELS[readiness]}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-foreground-muted hover:text-foreground cursor-pointer"
          >
            <X size={12} />
            Clear
          </button>
        )}
      </div>

      {hubError && activeTab !== 'due-today' && (
        <div className="rounded-xl border border-accent-red/30 bg-accent-red/10 px-4 py-3 text-xs text-accent-red">
          {hubError}
        </div>
      )}

      {/* TAB 1: Due Today */}
      {activeTab === 'due-today' && (
        dueItems.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center max-w-md mx-auto py-12">
            <div className="glass-card w-20 h-20 rounded-3xl flex items-center justify-center relative group">
              <div className="absolute inset-0 bg-accent-green/15 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-full" />
              <CheckCircle2 size={32} className="text-accent-green relative z-10" />
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
                <BlurText text="All Caught Up" />
              </h2>
              <p className="text-foreground-muted text-xs leading-relaxed uppercase tracking-widest font-geist">
                {hasFilters
                  ? 'No due reviews match the selected filters.'
                  : 'Nothing due for review right now. Check back later.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="w-full flex flex-col gap-5 relative z-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-foreground-muted text-[10px] font-bold uppercase tracking-[0.2em] font-geist bg-surface-muted/60 px-3 py-1 rounded-full border border-line tnum">
                <CountUp value={dueItems.length} /> Due
              </span>
              {recallCount > 0 && (
                <span className="text-accent-amber text-[10px] font-bold uppercase tracking-[0.2em] font-geist bg-accent-amber/10 px-3 py-1 rounded-full border border-accent-amber/25 shadow-glow-sm tnum">
                  <CountUp value={recallCount} /> Recall Due
                </span>
              )}
            </div>

            <div className="flex flex-col gap-4">
              {dueItems.map((item, index) => (
                <AnimatedListItem key={item.id} index={index}>
                  <ReviewCard item={item} />
                </AnimatedListItem>
              ))}
            </div>
          </div>
        )
      )}

      {/* TAB 2: My Mistakes */}
      {activeTab === 'mistakes' && (
        mistakeItems.length === 0 ? (
          <Card className="p-8 text-center space-y-2 border-line bg-surface-muted">
            <CheckCircle2 size={28} className="mx-auto text-accent-green" />
            <h2 className="text-base font-semibold text-foreground">No unresolved mistakes</h2>
            <p className="text-xs text-foreground-muted">
              {hasFilters
                ? 'No mistake items match your current filters.'
                : 'Failed attempts and assisted solves that need a clean retry will appear here.'}
            </p>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {mistakeItems.map((item) => (
              <Link
                key={item.id}
                to={appendBranchbookParams(`/problem/${item.id}`, location.search)}
                className="group block"
              >
                <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-line bg-surface-muted hover:border-line-strong transition-colors">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          DIFFICULTY_STYLES[item.difficulty.toLowerCase()] ?? DIFFICULTY_STYLES.easy
                        }`}
                      >
                        {item.difficulty}
                      </span>
                      <span className="rounded border border-accent-red/30 bg-accent-red/10 px-2 py-0.5 text-[10px] font-semibold text-accent-red">
                        {item.latestVerdict}
                      </span>
                      {item.assisted && (
                        <span className="rounded border border-accent-amber/30 bg-accent-amber/10 px-2 py-0.5 text-[10px] font-semibold text-accent-amber">
                          Assisted
                        </span>
                      )}
                      <span className="text-[11px] text-text-tertiary tnum">
                        {item.failureCount} failed {item.failureCount === 1 ? 'attempt' : 'attempts'}
                      </span>
                    </div>
                    <p className="font-display text-sm sm:text-base font-semibold text-foreground group-hover:text-accent transition-colors truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-text-tertiary">
                      {item.skill} · {item.estimatedMinutes}m
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 shrink-0 rounded-lg border border-accent/40 bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent group-hover:bg-accent/25 transition-colors">
                    Retry
                    <ArrowRight size={13} />
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        )
      )}

      {/* TAB 3: Independent Assessments */}
      {activeTab === 'assessments' && (
        assessmentItems.length === 0 ? (
          <Card className="p-8 text-center space-y-2 border-line bg-surface-muted">
            <ShieldCheck size={28} className="mx-auto text-accent" />
            <h2 className="text-base font-semibold text-foreground">No reassessment candidates</h2>
            <p className="text-xs text-foreground-muted">
              {hasFilters
                ? 'No independent assessment items match your current filters.'
                : 'Assisted solves and independent build checks will appear here.'}
            </p>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {assessmentItems.map((item) => {
              const targetHref = appendBranchbookParams(
                item.targetType === 'build_exercise'
                  ? `/build/exercise/${item.id}?mode=independent`
                  : `/problem/${item.id}?mode=independent`,
                location.search,
              )
              return (
                <Card
                  key={`${item.targetType}-${item.id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-line bg-surface-muted hover:border-line-strong transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          DIFFICULTY_STYLES[item.difficulty.toLowerCase()] ?? DIFFICULTY_STYLES.easy
                        }`}
                      >
                        {item.difficulty}
                      </span>
                      <span className="rounded border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase text-foreground-muted">
                        {item.targetType === 'build_exercise' ? `Build · ${item.runtime}` : 'Problem'}
                      </span>
                      {!item.available && (
                        <span className="inline-flex items-center gap-1 rounded border border-accent-amber/30 bg-accent-amber/10 px-2 py-0.5 text-[10px] font-semibold text-accent-amber">
                          <Lock size={10} />
                          Unavailable
                        </span>
                      )}
                      <span className="text-[11px] text-text-tertiary tnum">
                        {item.estimatedMinutes}m
                      </span>
                    </div>
                    <p className="font-display text-sm sm:text-base font-semibold text-foreground truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-foreground-muted">{item.reason}</p>
                  </div>

                  <Link
                    to={targetHref}
                    className={`inline-flex items-center gap-1.5 shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      item.available
                        ? 'border-accent/40 bg-accent/15 text-accent hover:bg-accent/25'
                        : 'border-line bg-surface text-foreground-muted hover:text-foreground'
                    }`}
                  >
                    {item.available ? 'Start Independent' : 'View Spec'}
                    <ArrowRight size={13} />
                  </Link>
                </Card>
              )
            })}
          </div>
        )
      )}
    </PageContainer>
  )
}
