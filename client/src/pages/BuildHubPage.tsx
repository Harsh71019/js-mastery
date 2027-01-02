import React, { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCode2,
  Filter,
  Layers,
  Lock,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { PageContainer } from '@/components/ui/PageContainer'
import { Card } from '@/components/ui/Card'
import { appendBranchbookParams } from '@/utils/branchbookDeepLink'
import {
  BUILD_DIFFICULTIES,
  BUILD_DURATION_BUCKETS,
  BUILD_READINESS_FILTERS,
  BUILD_TRACKS,
  BUILD_TRACK_MAP,
  DURATION_LABELS,
  READINESS_LABELS,
  buildDurationBucket,
  buildExerciseHref,
  isBuildRuntime,
  parseBuildFilters,
  serializeBuildFilters,
  type BuildDifficulty,
  type BuildDurationBucket,
  type BuildExerciseRuntime,
  type BuildFilterState,
  type BuildReadinessFilter,
  type PublicBuildExerciseSummary,
  type RuntimeDescriptorResponse,
} from '@/utils/buildCatalog'

const DIFFICULTY_PILL: Record<BuildDifficulty, string> = {
  easy: 'border-accent-green/30 bg-accent-green/10 text-accent-green',
  medium: 'border-accent-amber/30 bg-accent-amber/10 text-accent-amber',
  hard: 'border-accent-red/30 bg-accent-red/10 text-accent-red',
}

export const BuildHubPage = (): React.JSX.Element => {
  const { runtime: routeRuntime } = useParams<{ runtime?: string }>()
  const location = useLocation()
  const navigate = useNavigate()

  const activeRuntime: BuildExerciseRuntime | undefined = isBuildRuntime(routeRuntime)
    ? routeRuntime
    : undefined

  const filters = useMemo(() => parseBuildFilters(location.search), [location.search])

  const [runtimes, setRuntimes] = useState<RuntimeDescriptorResponse[]>([])
  const [exercises, setExercises] = useState<PublicBuildExerciseSummary[]>([])
  const [isLoadingRuntimes, setIsLoadingRuntimes] = useState(true)
  const [isLoadingExercises, setIsLoadingExercises] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchDraft, setSearchDraft] = useState(filters.q ?? '')

  useEffect(() => {
    setSearchDraft(filters.q ?? '')
  }, [filters.q])

  useEffect(() => {
    const controller = new AbortController()
    setIsLoadingRuntimes(true)

    fetch('/api/exercises/runtimes', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load runtimes (${res.status})`)
        const json = (await res.json()) as { success: boolean; data: RuntimeDescriptorResponse[] }
        setRuntimes(Array.isArray(json.data) ? json.data : [])
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Unable to load runtime catalog')
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingRuntimes(false)
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setIsLoadingExercises(true)
    setError(null)

    const apiParams = new URLSearchParams()
    if (activeRuntime) apiParams.set('runtime', activeRuntime)
    if (filters.difficulty) apiParams.set('difficulty', filters.difficulty)
    if (filters.skill) apiParams.set('skill', filters.skill)
    if (filters.duration) apiParams.set('duration', filters.duration)
    if (filters.readiness) apiParams.set('readiness', filters.readiness)
    if (filters.q) apiParams.set('q', filters.q)
    apiParams.set('limit', '100')

    fetch(`/api/exercises?${apiParams.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load exercises (${res.status})`)
        const json = (await res.json()) as {
          success: boolean
          data: PublicBuildExerciseSummary[]
        }
        setExercises(Array.isArray(json.data) ? json.data : [])
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Unable to load build exercises')
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingExercises(false)
      })

    return () => controller.abort()
  }, [activeRuntime, filters.difficulty, filters.skill, filters.duration, filters.readiness, filters.q])

  const runtimeMap = useMemo(() => {
    const map = new Map<BuildExerciseRuntime, RuntimeDescriptorResponse>()
    for (const item of runtimes) {
      map.set(item.runtime, item)
    }
    return map
  }, [runtimes])

  const effectiveRuntimes = useMemo<RuntimeDescriptorResponse[]>(() => {
    return BUILD_TRACKS.map((track) => {
      const live = runtimeMap.get(track.runtime)
      if (live) return live
      return {
        runtime: track.runtime,
        label: track.label,
        shortLabel: track.shortLabel,
        description: track.description,
        skillDomains: track.skillDomains,
        available: track.defaultAvailable,
        availabilityStatus: track.defaultAvailable ? 'available' : 'unavailable',
        unavailableReason: track.defaultAvailable ? null : track.defaultUnavailableReason,
        publishedCount: 0,
      }
    })
  }, [runtimeMap])

  const selectedDescriptor = activeRuntime ? effectiveRuntimes.find((r) => r.runtime === activeRuntime) : undefined
  const selectedTrackMeta = activeRuntime ? BUILD_TRACK_MAP[activeRuntime] : undefined

  const availableSkills = useMemo(() => {
    const set = new Set<string>()
    if (selectedDescriptor) {
      for (const domain of selectedDescriptor.skillDomains) set.add(domain)
    } else {
      for (const track of BUILD_TRACKS) {
        for (const domain of track.skillDomains) set.add(domain)
      }
    }
    for (const ex of exercises) {
      for (const skill of ex.skillIds) set.add(skill)
    }
    return Array.from(set).sort()
  }, [selectedDescriptor, exercises])

  const updateFilters = (patch: Partial<BuildFilterState>, nextRuntime?: BuildExerciseRuntime | 'all'): void => {
    const merged: BuildFilterState = {
      difficulty: filters.difficulty,
      skill: filters.skill,
      duration: filters.duration,
      readiness: filters.readiness,
      q: filters.q,
      ...patch,
    }
    const targetRuntime = nextRuntime === 'all' ? undefined : (nextRuntime ?? activeRuntime)
    const pathname = targetRuntime ? `/build/${targetRuntime}` : '/build'
    const params = serializeBuildFilters(merged, location.search)
    const query = params.toString()
    navigate(query ? `${pathname}?${query}` : pathname, { replace: true })
  }

  const clearAllFilters = (): void => {
    setSearchDraft('')
    const pathname = activeRuntime ? `/build/${activeRuntime}` : '/build'
    const params = serializeBuildFilters({}, location.search)
    const query = params.toString()
    navigate(query ? `${pathname}?${query}` : pathname, { replace: true })
  }

  const hasActiveFilters = Boolean(
    filters.difficulty || filters.skill || filters.duration || filters.readiness || filters.q,
  )

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault()
    updateFilters({ q: searchDraft.trim() || undefined })
  }

  const availableCount = effectiveRuntimes.filter((r) => r.available).length
  const unavailableCount = effectiveRuntimes.length - availableCount

  return (
    <PageContainer className="pb-20 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <Layers size={14} />
            <span>Build Hub</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            {selectedDescriptor ? `${selectedDescriptor.label} Build Track` : 'Build Tracks'}
          </h1>
          <p className="text-sm text-foreground-muted max-w-2xl">
            {selectedDescriptor
              ? selectedDescriptor.description
              : 'Multi-file engineering exercises across 8 tracks. Runtimes not enabled on this host are clearly marked unavailable.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium tnum">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-accent-green/30 bg-accent-green/10 px-2.5 py-1 text-accent-green">
            <CheckCircle2 size={13} />
            {availableCount} Ready
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-accent-amber/30 bg-accent-amber/10 px-2.5 py-1 text-accent-amber">
            <Lock size={13} />
            {unavailableCount} Unavailable
          </span>
          <Link
            to={appendBranchbookParams('/review', location.search)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-elevated px-2.5 py-1 text-foreground hover:border-line-strong transition-colors"
          >
            Review Hub
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* 8-Track Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-9 gap-2">
        <button
          type="button"
          onClick={() => updateFilters({}, 'all')}
          className={`flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
            !activeRuntime
              ? 'border-accent/50 bg-accent/10 text-foreground'
              : 'border-line bg-surface-muted text-foreground-muted hover:border-line-strong hover:text-foreground'
          }`}
        >
          <span className="text-xs font-semibold">All Tracks</span>
          <span className="text-[10px] text-text-tertiary tnum">8 runtimes</span>
        </button>

        {effectiveRuntimes.map((track) => {
          const meta = BUILD_TRACK_MAP[track.runtime]
          const isSelected = activeRuntime === track.runtime
          return (
            <button
              key={track.runtime}
              type="button"
              onClick={() => updateFilters({}, track.runtime)}
              className={`flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-line-strong bg-surface-elevated text-foreground'
                  : 'border-line bg-surface-muted text-foreground-muted hover:border-line-strong hover:text-foreground'
              }`}
              style={isSelected ? { borderColor: `${meta.accent}80` } : undefined}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="text-xs font-semibold truncate" style={{ color: isSelected ? meta.accent : undefined }}>
                  {track.label}
                </span>
                {!track.available && (
                  <Lock size={11} className="shrink-0 text-accent-amber" aria-label="Unavailable runtime" />
                )}
              </div>
              <div className="flex w-full items-center justify-between gap-1 text-[10px]">
                <span className="text-text-tertiary tnum">
                  {isLoadingRuntimes ? '…' : `${track.publishedCount ?? 0} ex`}
                </span>
                <span
                  className={`font-semibold uppercase tracking-wide ${
                    track.available ? 'text-accent-green' : 'text-accent-amber'
                  }`}
                >
                  {track.available ? 'Ready' : 'Off'}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {/* Selected Runtime Unavailable Banner */}
      {selectedDescriptor && !selectedDescriptor.available && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-accent-amber/35 bg-accent-amber/10 px-4 py-3 text-sm text-foreground"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-accent-amber" />
          <div className="space-y-1 min-w-0">
            <p className="font-semibold text-accent-amber">
              {selectedDescriptor.label} runtime is unavailable on this host
            </p>
            <p className="text-xs text-foreground-muted">
              {selectedDescriptor.unavailableReason ??
                selectedTrackMeta?.defaultUnavailableReason ??
                'This runtime is not currently enabled on the server.'}{' '}
              You can inspect specifications and rubric details, but live launch execution is disabled until the runtime is enabled.
            </p>
          </div>
        </div>
      )}

      {/* URL-Synced Filter Bar */}
      <Card className="p-3 sm:p-4 space-y-3 border-line bg-surface-muted">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-tertiary mr-1">
            <Filter size={12} />
            <span>Filters</span>
          </div>

          <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[180px] max-w-sm">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search title, summary, or skill..."
              aria-label="Search build exercises"
              className="w-full rounded-lg border border-line bg-surface pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-text-tertiary focus:border-accent focus:outline-none"
            />
          </form>

          <select
            aria-label="Filter by difficulty"
            value={filters.difficulty ?? ''}
            onChange={(e) =>
              updateFilters({
                difficulty: (e.target.value || undefined) as BuildDifficulty | undefined,
              })
            }
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
          >
            <option value="">All difficulties</option>
            {BUILD_DIFFICULTIES.map((diff) => (
              <option key={diff} value={diff}>
                {diff.charAt(0).toUpperCase() + diff.slice(1)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by skill"
            value={filters.skill ?? ''}
            onChange={(e) => updateFilters({ skill: e.target.value || undefined })}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none max-w-[180px]"
          >
            <option value="">All skills</option>
            {availableSkills.map((skill) => (
              <option key={skill} value={skill}>
                {skill}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by duration"
            value={filters.duration ?? ''}
            onChange={(e) =>
              updateFilters({
                duration: (e.target.value || undefined) as BuildDurationBucket | undefined,
              })
            }
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
          >
            <option value="">Any duration</option>
            {BUILD_DURATION_BUCKETS.map((bucket) => (
              <option key={bucket} value={bucket}>
                {DURATION_LABELS[bucket]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by readiness"
            value={filters.readiness ?? ''}
            onChange={(e) =>
              updateFilters({
                readiness: (e.target.value || undefined) as BuildReadinessFilter | undefined,
              })
            }
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
          >
            <option value="">Any readiness</option>
            {BUILD_READINESS_FILTERS.map((readiness) => (
              <option key={readiness} value={readiness}>
                {READINESS_LABELS[readiness]}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors cursor-pointer"
            >
              <X size={12} />
              Clear
            </button>
          )}
        </div>
      </Card>

      {/* Content */}
      {error && (
        <div className="rounded-xl border border-accent-red/30 bg-accent-red/10 px-4 py-3 text-sm text-accent-red">
          {error}
        </div>
      )}

      {isLoadingExercises ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-xl border border-line bg-surface-muted animate-pulse" />
          ))}
        </div>
      ) : exercises.length === 0 ? (
        <Card className="p-8 text-center space-y-3 border-line bg-surface-muted">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-surface-elevated text-text-tertiary">
            <Sparkles size={20} />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground">
              {selectedDescriptor && !selectedDescriptor.available
                ? `${selectedDescriptor.label} track is not enabled yet`
                : 'No published build exercises match these filters'}
            </h2>
            <p className="text-xs text-foreground-muted max-w-md mx-auto">
              {selectedDescriptor && !selectedDescriptor.available
                ? selectedDescriptor.unavailableReason
                : hasActiveFilters
                  ? 'Try clearing or widening your difficulty, skill, duration, or readiness filters.'
                  : 'New exercises for this runtime will appear here as soon as they are published.'}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground hover:border-accent/60 transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {exercises.map((exercise) => {
            const track = runtimeMap.get(exercise.runtime)
            const trackMeta = BUILD_TRACK_MAP[exercise.runtime]
            const isAvailable = track ? track.available : trackMeta.defaultAvailable
            const durationBucket = buildDurationBucket(exercise.targetTimeMinutes)
            const detailHref = buildExerciseHref(exercise.id, location.search)

            return (
              <Card
                key={exercise.id}
                className="flex flex-col justify-between gap-4 p-4 border-line bg-surface-muted hover:border-line-strong transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                        style={{
                          color: trackMeta.accent,
                          borderColor: `${trackMeta.accent}40`,
                          backgroundColor: `${trackMeta.accent}14`,
                        }}
                      >
                        {trackMeta.label}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${DIFFICULTY_PILL[exercise.difficulty]}`}
                      >
                        {exercise.difficulty}
                      </span>
                    </div>

                    {isAvailable ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-accent-green/30 bg-accent-green/10 px-2 py-0.5 text-[10px] font-semibold text-accent-green">
                        <CheckCircle2 size={10} />
                        Ready
                      </span>
                    ) : (
                      <span
                        title={track?.unavailableReason ?? trackMeta.defaultUnavailableReason}
                        className="inline-flex items-center gap-1 rounded-md border border-accent-amber/30 bg-accent-amber/10 px-2 py-0.5 text-[10px] font-semibold text-accent-amber"
                      >
                        <Lock size={10} />
                        Unavailable
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <Link
                      to={detailHref}
                      className="block font-display text-base font-semibold text-foreground hover:text-accent transition-colors"
                    >
                      {exercise.title}
                    </Link>
                    <p className="text-xs text-foreground-muted line-clamp-2">{exercise.summary}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {exercise.skillIds.slice(0, 3).map((skill) => (
                      <span
                        key={skill}
                        className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-jetbrains text-foreground-muted"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-line">
                  <div className="flex items-center gap-3 text-[11px] text-text-tertiary tnum">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} />
                      {exercise.targetTimeMinutes}m · {durationBucket}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileCode2 size={12} />
                      {exercise.editableFiles.length} editable
                    </span>
                  </div>

                  <Link
                    to={detailHref}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isAvailable
                        ? 'border-accent/40 bg-accent/15 text-accent hover:bg-accent/25'
                        : 'border-line bg-surface text-foreground-muted hover:text-foreground hover:border-line-strong'
                    }`}
                  >
                    {isAvailable ? 'Inspect' : 'View spec'}
                    <ArrowRight size={12} />
                  </Link>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </PageContainer>
  )
}
