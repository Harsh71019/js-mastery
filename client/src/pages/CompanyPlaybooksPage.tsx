import React, { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  SlidersHorizontal,
} from 'lucide-react'
import { PageContainer } from '@/components/ui/PageContainer'
import { CompanyLogo } from '@/components/ui/CompanyLogo'
import {
  CategoryBadge,
  DifficultyBadge,
  FrequencyBadge,
  RecencyBadge,
  TypeBadge,
} from '@/components/ui/Badge'
import { BookmarkListButton } from '@/components/problems/BookmarkListButton'
import { getCompanyMeta } from '@/data/companies'
import { CATEGORIES } from '@/data/categories'
import { useProgress } from '@/hooks/useProgress'
import { useCompanyPlaybook, useCompanyPlaybooks } from '@/hooks/useCompanyPlaybooks'
import type {
  CompanyPlaybookSummary,
  PlaybookProblemItem,
  PlaybookSortMode,
  RecencyFilter,
} from '@/types/companyPlaybook'

const RECENCY_PILLS: readonly { value: RecencyFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: '30d', label: '30d' },
  { value: '3m', label: '3m' },
  { value: '6m', label: '6m' },
  { value: '1y', label: '1y' },
]

const DIFFICULTY_PILLS = ['all', 'Easy', 'Medium', 'Hard'] as const
const STATUS_PILLS = ['all', 'unsolved', 'solved'] as const

const getCategoryColor = (slug: string): string =>
  CATEGORIES.find((c) => c.slug === slug)?.accentColor ?? '#a1a1aa'

const getCategoryTitle = (slug: string): string =>
  CATEGORIES.find((c) => c.slug === slug)?.title ?? slug

const PlaybookOverviewCard = ({
  playbook,
  solvedCount,
}: {
  playbook: CompanyPlaybookSummary
  solvedCount: number
}): React.JSX.Element => {
  const company = getCompanyMeta(playbook.companySlug)
  const pct =
    playbook.totalProblems > 0
      ? Math.round((solvedCount / playbook.totalProblems) * 100)
      : 0

  return (
    <Link
      to={`/companies/${encodeURIComponent(playbook.companySlug)}`}
      className="group flex flex-col justify-between gap-4 rounded-lg border border-line bg-panel p-4 hover:border-line-strong hover:bg-surface-elevated transition-colors"
      style={{ borderTopColor: `${company.accentColor}99`, borderTopWidth: '2px' }}
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-surface-muted">
              <CompanyLogo
                slug={playbook.companySlug}
                size={16}
                fallbackColor={company.accentColor}
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground group-hover:text-accent transition-colors truncate">
                {playbook.title}
              </h2>
              <p className="text-[11px] text-foreground-muted truncate">
                {playbook.subtitle}
              </p>
            </div>
          </div>
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md border border-line bg-surface-muted text-foreground-muted">
            {company.tier}
          </span>
        </div>

        <p className="text-xs text-foreground-muted leading-relaxed line-clamp-2">
          {playbook.description}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          {playbook.focusAreas.map((area) => (
            <span
              key={area}
              className="text-[10px] font-medium px-2 py-0.5 rounded-md border border-line bg-surface-muted text-foreground-muted"
            >
              {area}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2.5 pt-3 border-t border-line">
        <div className="flex items-center justify-between gap-2 text-[11px] text-foreground-muted tnum">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-accent-amber font-medium">
              <Flame size={11} />
              {playbook.highFrequencyCount} high-freq
            </span>
            <span className="inline-flex items-center gap-1 text-accent-green font-medium">
              <Clock size={11} />
              {playbook.recent30dCount} in 30d
            </span>
          </div>
          <span className="font-semibold text-foreground">
            {solvedCount}/{playbook.totalProblems}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="h-1.5 flex-1 rounded-full bg-surface-muted overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${pct}%`,
                backgroundColor: pct === 100 ? '#22c55e' : company.accentColor,
              }}
            />
          </div>
          <span className="text-[11px] font-semibold text-foreground-muted tnum w-9 text-right">
            {pct}%
          </span>
        </div>
      </div>
    </Link>
  )
}

const PlaybookProblemRow = ({
  problem,
  index,
  isSolved,
}: {
  problem: PlaybookProblemItem
  index: number
  isSolved: boolean
}): React.JSX.Element => {
  const navigate = useNavigate()

  return (
    <tr
      onClick={() => navigate(`/problem/${problem.id}`)}
      className="border-b border-line last:border-b-0 hover:bg-surface-elevated transition-colors cursor-pointer group"
    >
      <td className="px-4 py-3 text-text-tertiary text-xs tnum w-10">{index}</td>
      <td className="px-3 py-3 text-sm">
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to={`/problem/${problem.id}`}
            onClick={(e) => e.stopPropagation()}
            className={`font-medium transition-colors ${
              isSolved
                ? 'text-accent-green'
                : 'text-foreground group-hover:text-accent'
            }`}
          >
            {problem.title}
          </Link>
          {problem.type && problem.type !== 'coding' && (
            <TypeBadge type={problem.type} />
          )}
        </div>
      </td>
      <td className="px-3 py-3 w-28">
        <FrequencyBadge frequency={problem.frequency} />
      </td>
      <td className="px-3 py-3 w-20">
        <RecencyBadge recency={problem.recency} />
      </td>
      <td className="px-3 py-3 w-36">
        <CategoryBadge
          label={getCategoryTitle(problem.category)}
          color={getCategoryColor(problem.category)}
        />
      </td>
      <td className="px-3 py-3 max-w-[150px]">
        <Link
          to={`/patterns/${encodeURIComponent(problem.patternTag)}`}
          onClick={(e) => e.stopPropagation()}
          className="text-foreground-muted text-xs truncate block hover:text-accent hover:underline"
        >
          {problem.patternTag}
        </Link>
      </td>
      <td className="px-3 py-3 w-24">
        <DifficultyBadge difficulty={problem.difficulty} />
      </td>
      <td className="px-3 py-3 text-text-tertiary text-xs tnum w-14">
        {problem.estimatedMinutes}m
      </td>
      <td className="px-3 py-3 text-center w-14">
        {isSolved ? (
          <CheckCircle2 size={16} className="text-accent-green mx-auto" />
        ) : (
          <Circle
            size={15}
            className="text-foreground-muted/35 mx-auto group-hover:text-accent transition-colors"
          />
        )}
      </td>
      <td
        className="px-3 py-3 text-center w-14"
        onClick={(e) => e.stopPropagation()}
      >
        <BookmarkListButton problemId={problem.id} compact />
      </td>
    </tr>
  )
}

const PlaybookProblemCard = ({
  problem,
  index,
  isSolved,
}: {
  problem: PlaybookProblemItem
  index: number
  isSolved: boolean
}): React.JSX.Element => (
  <Link
    to={`/problem/${problem.id}`}
    className="p-3.5 border-b border-line last:border-b-0 hover:bg-surface-elevated transition-colors flex flex-col gap-2 group"
  >
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-start gap-2 min-w-0">
        <span className="text-text-tertiary text-xs tnum mt-0.5">{index}.</span>
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span
            className={`text-sm font-medium ${
              isSolved
                ? 'text-accent-green'
                : 'text-foreground group-hover:text-accent'
            }`}
          >
            {problem.title}
          </span>
          {problem.type && problem.type !== 'coding' && (
            <TypeBadge type={problem.type} />
          )}
        </div>
      </div>
      <div
        className="flex items-center gap-1.5 shrink-0"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
        }}
      >
        <BookmarkListButton problemId={problem.id} compact />
        {isSolved ? (
          <CheckCircle2 size={16} className="text-accent-green" />
        ) : (
          <Circle size={15} className="text-foreground-muted/35" />
        )}
      </div>
    </div>

    <div className="flex items-center gap-1.5 flex-wrap text-xs">
      <FrequencyBadge frequency={problem.frequency} />
      <RecencyBadge recency={problem.recency} />
      <DifficultyBadge difficulty={problem.difficulty} />
      <CategoryBadge
        label={getCategoryTitle(problem.category)}
        color={getCategoryColor(problem.category)}
      />
      <span className="text-text-tertiary text-xs tnum ml-auto">
        {problem.estimatedMinutes}m
      </span>
    </div>
  </Link>
)

export const CompanyPlaybooksPage = (): React.JSX.Element => {
  const { slug } = useParams<{ slug?: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const { isSolved } = useProgress()

  const rawRecency = searchParams.get('recency')
  const recency: RecencyFilter =
    rawRecency === '30d' || rawRecency === '3m' || rawRecency === '6m' || rawRecency === '1y'
      ? rawRecency
      : 'all'
  const rawSort = searchParams.get('sort')
  const sort: PlaybookSortMode = rawSort === 'recency' ? 'recency' : 'frequency'

  const [difficulty, setDifficulty] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'solved'>('all')

  const {
    playbooks,
    isLoading: listLoading,
    error: listError,
  } = useCompanyPlaybooks()

  const {
    playbook,
    isLoading: detailLoading,
    error: detailError,
  } = useCompanyPlaybook(slug, { recency, difficulty, sort })

  const setRecency = (next: RecencyFilter): void => {
    const updated = new URLSearchParams(searchParams)
    if (next === 'all') updated.delete('recency')
    else updated.set('recency', next)
    setSearchParams(updated, { replace: true })
  }

  const setSort = (next: PlaybookSortMode): void => {
    const updated = new URLSearchParams(searchParams)
    if (next === 'frequency') updated.delete('sort')
    else updated.set('sort', next)
    setSearchParams(updated, { replace: true })
  }

  const visibleProblems = useMemo(() => {
    if (!playbook) return []
    if (statusFilter === 'all') return playbook.problems
    return playbook.problems.filter((p) =>
      statusFilter === 'solved' ? isSolved(p.id) : !isSolved(p.id),
    )
  }, [playbook, statusFilter, isSolved])

  // ── Overview Mode (/companies) ───────────────────────────────────────────
  if (!slug) {
    const totalUniqueIds = new Set(playbooks.flatMap((p) => p.problemIds))
    const totalSolvedUnique = [...totalUniqueIds].filter((id) => isSolved(id)).length

    return (
      <PageContainer className="flex flex-col gap-5 pb-16">
        <div className="rounded-lg border border-line bg-panel p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-muted text-accent">
              <Building2 size={17} />
            </div>
            <div>
              <h1 className="text-base font-semibold text-foreground tracking-tight">
                Company Playbooks
              </h1>
              <p className="text-xs text-foreground-muted mt-0.5">
                Curated interview tracks weighted by company frequency (1–5) and recency (30d / 3m / 6m / 1y).
              </p>
            </div>
          </div>

          {!listLoading && playbooks.length > 0 && (
            <div className="flex items-center gap-3 text-xs tnum shrink-0">
              <span className="px-2.5 py-1 rounded-md border border-line bg-surface-muted text-foreground-muted">
                <span className="text-foreground font-semibold">{playbooks.length}</span> playbooks
              </span>
              <span className="px-2.5 py-1 rounded-md border border-line bg-surface-muted text-foreground-muted">
                <span className="text-accent-green font-semibold">{totalSolvedUnique}</span>/
                {totalUniqueIds.size} solved
              </span>
            </div>
          )}
        </div>

        {listError && (
          <div className="rounded-lg border border-accent-red/30 bg-panel p-6 text-center text-sm text-accent-red">
            {listError}
          </div>
        )}

        {listLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-52 rounded-lg border border-line bg-panel p-4 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {playbooks.map((pb) => {
              const solved = pb.problemIds.filter((id) => isSolved(id)).length
              return (
                <PlaybookOverviewCard
                  key={pb.id}
                  playbook={pb}
                  solvedCount={solved}
                />
              )
            })}
          </div>
        )}
      </PageContainer>
    )
  }

  // ── Playbook Detail Mode (/companies/:slug) ──────────────────────────────
  const companyMeta = getCompanyMeta(playbook?.companySlug ?? slug)
  const overallSolved = playbook
    ? playbook.problemIds.filter((id) => isSolved(id)).length
    : 0
  const overallTotal = playbook?.totalProblems ?? 0
  const overallPct =
    overallTotal > 0 ? Math.round((overallSolved / overallTotal) * 100) : 0
  const nextUnsolved = visibleProblems.find((p) => !isSolved(p.id))

  return (
    <PageContainer className="flex flex-col gap-4 pb-16">
      {/* Top Bar: Back + Quick Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/companies"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft size={14} />
          All Playbooks
        </Link>

        {playbooks.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar">
            {playbooks.map((pb) => {
              const isActive =
                pb.companySlug === (playbook?.companySlug ?? slug) || pb.id === slug
              const meta = getCompanyMeta(pb.companySlug)
              return (
                <Link
                  key={pb.id}
                  to={`/companies/${encodeURIComponent(pb.companySlug)}`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'border-accent/40 bg-accent/15 text-foreground'
                      : 'border-line bg-panel text-foreground-muted hover:text-foreground hover:border-line-strong'
                  }`}
                >
                  <CompanyLogo
                    slug={pb.companySlug}
                    size={12}
                    fallbackColor={meta.accentColor}
                  />
                  <span>{meta.name}</span>
                </Link>
              )
            })}
          </div>
        )}
      </div>

      {detailError && (
        <div className="rounded-lg border border-accent-red/30 bg-panel p-6 text-center text-sm text-accent-red">
          {detailError}
        </div>
      )}

      {detailLoading && !playbook ? (
        <div className="flex flex-col gap-3">
          <div className="h-36 rounded-lg border border-line bg-panel animate-pulse" />
          <div className="h-80 rounded-lg border border-line bg-panel animate-pulse" />
        </div>
      ) : playbook ? (
        <>
          {/* Playbook Hero & Progress Card */}
          <div
            className="rounded-lg border border-line bg-panel p-4 sm:p-5 flex flex-col gap-4"
            style={{
              borderTopColor: `${companyMeta.accentColor}99`,
              borderTopWidth: '2px',
            }}
          >
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-surface-muted">
                  <CompanyLogo
                    slug={playbook.companySlug}
                    size={20}
                    fallbackColor={companyMeta.accentColor}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-lg font-semibold text-foreground tracking-tight">
                      {playbook.title}
                    </h1>
                    <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md border border-line bg-surface-muted text-foreground-muted">
                      {companyMeta.tier}
                    </span>
                  </div>
                  <p className="text-xs text-foreground-muted mt-1 leading-relaxed max-w-2xl">
                    {playbook.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                    {playbook.focusAreas.map((area) => (
                      <span
                        key={area}
                        className="text-[10px] font-medium px-2 py-0.5 rounded-md border border-line bg-surface-muted text-foreground-muted"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to={`/problems?company=${encodeURIComponent(playbook.companySlug)}&sort=frequency`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-line bg-surface-muted hover:border-line-strong text-xs font-medium text-foreground-muted hover:text-foreground transition-colors"
                >
                  All {companyMeta.name} Problems
                </Link>
                {nextUnsolved ? (
                  <Link
                    to={`/problem/${encodeURIComponent(nextUnsolved.id)}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent hover:bg-accent/90 text-xs font-semibold text-accent-foreground transition-colors"
                  >
                    <span>Next Unsolved</span>
                    <ArrowRight size={13} />
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-accent-green/30 bg-accent-green/10 text-xs font-semibold text-accent-green">
                    <CheckCircle2 size={14} />
                    Playbook Complete
                  </span>
                )}
              </div>
            </div>

            {/* Completion Progress Bar */}
            <div className="flex flex-col gap-1.5 pt-3 border-t border-line">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tnum">
                <div className="flex items-center gap-3">
                  <span className="text-foreground font-semibold">
                    {overallSolved}/{overallTotal} Solved ({overallPct}%)
                  </span>
                  <span className="text-accent-amber inline-flex items-center gap-1">
                    <Flame size={12} />
                    {playbook.highFrequencyCount} high-frequency (4–5)
                  </span>
                  <span className="text-accent-green inline-flex items-center gap-1">
                    <Clock size={12} />
                    {playbook.recent30dCount} asked in 30d
                  </span>
                </div>
                <span className="text-foreground-muted">
                  Showing {visibleProblems.length} of {overallTotal}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${overallPct}%`,
                    backgroundColor:
                      overallPct === 100 ? '#22c55e' : companyMeta.accentColor,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Filter & Sort Controls */}
          <div className="flex flex-col">
            <div className="rounded-t-lg border border-line border-b-0 bg-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              {/* Recency Filter Pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-medium text-foreground-muted mr-1 inline-flex items-center gap-1">
                  <Clock size={12} />
                  Recency:
                </span>
                {RECENCY_PILLS.map((pill) => {
                  const active = recency === pill.value
                  const count = playbook.recencyCounts[pill.value]
                  return (
                    <button
                      key={pill.value}
                      type="button"
                      onClick={() => setRecency(pill.value)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer tnum ${
                        active
                          ? 'border-accent/40 bg-accent/15 text-accent'
                          : 'border-line bg-surface-muted text-foreground-muted hover:text-foreground hover:border-line-strong'
                      }`}
                    >
                      <span>{pill.label}</span>
                      <span className="text-[10px] opacity-80">{count}</span>
                    </button>
                  )
                })}
              </div>

              {/* Difficulty, Status, and Sort */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex items-center rounded-md border border-line bg-surface-muted p-0.5">
                  {DIFFICULTY_PILLS.map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setDifficulty(diff)}
                      className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                        difficulty === diff
                          ? 'bg-surface-elevated text-foreground'
                          : 'text-foreground-muted hover:text-foreground'
                      }`}
                    >
                      {diff === 'all' ? 'All Diff' : diff}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center rounded-md border border-line bg-surface-muted p-0.5">
                  {STATUS_PILLS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2 py-1 rounded text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                        statusFilter === st
                          ? 'bg-surface-elevated text-foreground'
                          : 'text-foreground-muted hover:text-foreground'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-muted p-0.5">
                  <span className="pl-1.5 text-foreground-muted">
                    <SlidersHorizontal size={11} />
                  </span>
                  <button
                    type="button"
                    onClick={() => setSort('frequency')}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      sort === 'frequency'
                        ? 'bg-surface-elevated text-foreground'
                        : 'text-foreground-muted hover:text-foreground'
                    }`}
                  >
                    Frequency
                  </button>
                  <button
                    type="button"
                    onClick={() => setSort('recency')}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      sort === 'recency'
                        ? 'bg-surface-elevated text-foreground'
                        : 'text-foreground-muted hover:text-foreground'
                    }`}
                  >
                    Recency
                  </button>
                </div>
              </div>
            </div>

            {/* Playbook Problem Table */}
            <div className="rounded-b-lg border border-line bg-panel overflow-hidden">
              {visibleProblems.length === 0 ? (
                <div className="py-14 px-4 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No problems match the current filters
                  </p>
                  <p className="text-xs text-foreground-muted mt-1">
                    Try switching recency to All or clearing the difficulty/status filter.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="block md:hidden">
                    {visibleProblems.map((problem, idx) => (
                      <PlaybookProblemCard
                        key={problem.id}
                        problem={problem}
                        index={idx + 1}
                        isSolved={isSolved(problem.id)}
                      />
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead className="bg-surface-muted border-b border-line">
                        <tr className="text-foreground-muted text-xs">
                          <th className="text-left px-4 py-2.5 w-10 font-medium">#</th>
                          <th className="text-left px-3 py-2.5 font-medium">Problem</th>
                          <th className="text-left px-3 py-2.5 w-28 font-medium">Frequency</th>
                          <th className="text-left px-3 py-2.5 w-20 font-medium">Recency</th>
                          <th className="text-left px-3 py-2.5 w-36 font-medium">Category</th>
                          <th className="text-left px-3 py-2.5 w-36 font-medium">Pattern</th>
                          <th className="text-left px-3 py-2.5 w-24 font-medium">Difficulty</th>
                          <th className="text-left px-3 py-2.5 w-14 font-medium">Est</th>
                          <th className="text-center px-3 py-2.5 w-14 font-medium">Status</th>
                          <th className="text-center px-3 py-2.5 w-14 font-medium">Save</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleProblems.map((problem, idx) => (
                          <PlaybookProblemRow
                            key={problem.id}
                            problem={problem}
                            index={idx + 1}
                            isSolved={isSolved(problem.id)}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      ) : null}
    </PageContainer>
  )
}
