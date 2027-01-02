import React, { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCode2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { PageContainer } from '@/components/ui/PageContainer'
import { Card } from '@/components/ui/Card'
import { appendBranchbookParams } from '@/utils/branchbookDeepLink'
import {
  BUILD_TRACK_MAP,
  type BuildDifficulty,
  type PublicBuildExerciseSummary,
  type RuntimeDescriptorResponse,
} from '@/utils/buildCatalog'

const DIFFICULTY_STYLES: Record<BuildDifficulty, string> = {
  easy: 'border-accent-green/30 bg-accent-green/10 text-accent-green',
  medium: 'border-accent-amber/30 bg-accent-amber/10 text-accent-amber',
  hard: 'border-accent-red/30 bg-accent-red/10 text-accent-red',
}

const MODE_LABELS: Readonly<Record<string, { label: string; description: string }>> = {
  learn: {
    label: 'Learn',
    description: 'Walkthroughs, documentation, and progressive hints allowed.',
  },
  practice: {
    label: 'Practice',
    description: 'Docs and hints available; assistance is recorded honestly.',
  },
  independent: {
    label: 'Independent',
    description: 'Blank editable files, fixed setup only, zero hints or AI assistance.',
  },
  real_world: {
    label: 'Real-world',
    description: 'Reference docs and notes allowed; no generated code.',
  },
}

export const BuildExercisePage = (): React.JSX.Element => {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedMode = searchParams.get('mode') ?? 'practice'

  const [exercise, setExercise] = useState<PublicBuildExerciseSummary | null>(null)
  const [runtimes, setRuntimes] = useState<RuntimeDescriptorResponse[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    setIsLoading(true)
    setError(null)

    Promise.all([
      fetch(`/api/exercises/${encodeURIComponent(id)}`, { signal: controller.signal }).then(async (res) => {
        if (res.status === 404) throw new Error('Build exercise not found.')
        if (!res.ok) throw new Error(`Failed to load exercise (${res.status})`)
        const json = (await res.json()) as { success: boolean; data: PublicBuildExerciseSummary }
        return json.data
      }),
      fetch('/api/exercises/runtimes', { signal: controller.signal })
        .then(async (res) => {
          if (!res.ok) return [] as RuntimeDescriptorResponse[]
          const json = (await res.json()) as { success: boolean; data: RuntimeDescriptorResponse[] }
          return Array.isArray(json.data) ? json.data : []
        })
        .catch(() => [] as RuntimeDescriptorResponse[]),
    ])
      .then(([ex, rt]) => {
        setExercise(ex)
        setRuntimes(rt)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Unable to load build exercise')
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })

    return () => controller.abort()
  }, [id])

  const runtimeDescriptor = useMemo(() => {
    if (!exercise) return undefined
    return runtimes.find((r) => r.runtime === exercise.runtime)
  }, [exercise, runtimes])

  if (isLoading) {
    return (
      <PageContainer className="space-y-4">
        <div className="h-8 w-48 rounded-lg bg-surface-muted animate-pulse" />
        <div className="h-44 rounded-xl bg-surface-muted animate-pulse" />
        <div className="h-64 rounded-xl bg-surface-muted animate-pulse" />
      </PageContainer>
    )
  }

  if (error || !exercise) {
    return (
      <PageContainer className="space-y-4">
        <Link
          to={appendBranchbookParams('/build', location.search)}
          className="inline-flex items-center gap-1.5 text-xs text-foreground-muted hover:text-foreground"
        >
          <ArrowLeft size={14} />
          Back to Build Hub
        </Link>
        <Card className="p-6 border-accent-red/30 bg-accent-red/10 text-accent-red text-sm">
          {error ?? 'Build exercise not found.'}
        </Card>
      </PageContainer>
    )
  }

  const trackMeta = BUILD_TRACK_MAP[exercise.runtime]
  const isAvailable = runtimeDescriptor ? runtimeDescriptor.available : trackMeta.defaultAvailable
  const unavailableReason =
    runtimeDescriptor?.unavailableReason ?? trackMeta.defaultUnavailableReason
  const allowedModes = exercise.allowedTools.modes
  const activeMode = allowedModes.includes(requestedMode) ? requestedMode : (allowedModes[0] ?? 'practice')

  const selectMode = (mode: string): void => {
    const next = new URLSearchParams(searchParams)
    next.set('mode', mode)
    setSearchParams(next, { replace: true })
  }

  return (
    <PageContainer className="pb-20 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={appendBranchbookParams(`/build/${exercise.runtime}`, location.search)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft size={14} />
          Back to {trackMeta.label} Track
        </Link>
        <span className="text-[11px] font-jetbrains text-text-tertiary">
          {exercise.id}
        </span>
      </div>

      {/* Header */}
      <Card className="p-5 space-y-4 border-line bg-surface-muted">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                style={{
                  color: trackMeta.accent,
                  borderColor: `${trackMeta.accent}40`,
                  backgroundColor: `${trackMeta.accent}14`,
                }}
              >
                {trackMeta.label}
                {exercise.frameworkVersion ? ` · ${exercise.frameworkVersion}` : ''}
              </span>
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${DIFFICULTY_STYLES[exercise.difficulty]}`}
              >
                {exercise.difficulty}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-text-tertiary tnum">
                <Clock size={12} />
                {exercise.targetTimeMinutes} min
              </span>
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              {exercise.title}
            </h1>
            <p className="text-sm text-foreground-muted max-w-3xl">{exercise.summary}</p>
          </div>

          <div className="shrink-0">
            {isAvailable ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-accent-green/35 bg-accent-green/10 px-3 py-1.5 text-xs font-semibold text-accent-green">
                <CheckCircle2 size={14} />
                Runtime Ready
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-accent-amber/35 bg-accent-amber/10 px-3 py-1.5 text-xs font-semibold text-accent-amber">
                <Lock size={14} />
                Runtime Unavailable
              </span>
            )}
          </div>
        </div>

        {/* Skills & Transfer Family */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-line">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-tertiary">
            Skills:
          </span>
          {exercise.skillIds.map((skill) => (
            <span
              key={skill}
              className="rounded border border-line bg-surface px-2 py-0.5 text-[11px] font-jetbrains text-foreground-muted"
            >
              {skill}
            </span>
          ))}
          <span className="ml-auto text-[11px] text-text-tertiary">
            Family: <span className="font-jetbrains text-foreground-muted">{exercise.transferFamily}</span>
          </span>
        </div>
      </Card>

      {/* Runtime Availability Banner */}
      {!isAvailable && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-accent-amber/35 bg-accent-amber/10 px-4 py-3 text-sm"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-accent-amber" />
          <div className="space-y-1">
            <p className="font-semibold text-accent-amber">
              Interactive execution for {trackMeta.label} is unavailable on this host
            </p>
            <p className="text-xs text-foreground-muted">{unavailableReason}</p>
          </div>
        </div>
      )}

      {/* Mode Selector */}
      <Card className="p-4 space-y-3 border-line bg-surface-muted">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
            Practice Mode Contract
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-tertiary">
            <span>Docs: {exercise.allowedTools.docsAllowed ? 'Allowed' : 'Restricted'}</span>
            <span>·</span>
            <span>Hints: {exercise.allowedTools.progressiveHintsAllowed ? 'Allowed' : 'Restricted'}</span>
            <span>·</span>
            <span>AI: {exercise.allowedTools.aiAssistanceAllowed ? 'Allowed' : 'Restricted'}</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {allowedModes.map((mode) => {
            const meta = MODE_LABELS[mode] ?? { label: mode, description: '' }
            const selected = mode === activeMode
            return (
              <button
                key={mode}
                type="button"
                onClick={() => selectMode(mode)}
                className={`rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'border-accent/60 bg-accent/10 text-foreground'
                    : 'border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground'
                }`}
              >
                <p className="text-xs font-semibold">{meta.label}</p>
                <p className="mt-0.5 text-[11px] text-text-tertiary">{meta.description}</p>
              </button>
            )
          })}
        </div>
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={!isAvailable}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              isAvailable
                ? 'border-accent/50 bg-accent text-accent-foreground hover:bg-accent-strong cursor-pointer'
                : 'border-line bg-surface text-text-tertiary cursor-not-allowed opacity-70'
            }`}
          >
            {isAvailable ? <Sparkles size={13} /> : <Lock size={13} />}
            {isAvailable
              ? `Ready in ${MODE_LABELS[activeMode]?.label ?? activeMode} Mode`
              : `Launch Disabled (${trackMeta.label} unavailable)`}
          </button>
        </div>
      </Card>

      {/* Prompt + Files Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 p-5 space-y-3 border-line bg-surface-muted">
          <h2 className="text-sm font-semibold text-foreground">Specification</h2>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground-muted">
            {exercise.prompt}
          </div>
        </Card>

        <Card className="p-5 space-y-4 border-line bg-surface-muted">
          <div className="space-y-2">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <FileCode2 size={15} className="text-accent" />
              Editable Files ({exercise.editableFiles.length})
            </h2>
            <ul className="space-y-1.5">
              {exercise.editableFiles.map((file) => (
                <li
                  key={file.path}
                  className="rounded-lg border border-line bg-surface px-3 py-2 space-y-0.5"
                >
                  <p className="font-jetbrains text-xs text-foreground truncate">{file.path}</p>
                  {file.description && (
                    <p className="text-[11px] text-text-tertiary">{file.description}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2 pt-2 border-t border-line">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-tertiary">
              <Lock size={12} />
              Fixed Setup Files ({exercise.fixedSetupFiles.length})
            </h3>
            {exercise.fixedSetupFiles.length === 0 ? (
              <p className="text-xs text-text-tertiary">No read-only setup files.</p>
            ) : (
              <ul className="space-y-1.5">
                {exercise.fixedSetupFiles.map((file) => (
                  <li
                    key={file.path}
                    className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-1.5"
                  >
                    <span className="font-jetbrains text-[11px] text-foreground-muted truncate">
                      {file.path}
                    </span>
                    <span className="shrink-0 rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-[10px] uppercase text-text-tertiary">
                      {file.purpose}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      {/* Visible Examples & Rubric */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3 border-line bg-surface-muted">
          <h2 className="text-sm font-semibold text-foreground">
            Visible Examples ({exercise.visibleExamples.length})
          </h2>
          <div className="space-y-3">
            {exercise.visibleExamples.map((example) => (
              <div
                key={example.id}
                className="rounded-lg border border-line bg-surface p-3.5 space-y-2"
              >
                <p className="text-xs font-semibold text-foreground">{example.title}</p>
                <p className="text-xs text-foreground-muted">{example.description}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded border border-line bg-surface-muted p-2">
                    <p className="uppercase tracking-wider text-text-tertiary text-[9px] font-semibold mb-1">
                      Input
                    </p>
                    <p className="font-jetbrains text-foreground-muted whitespace-pre-wrap">
                      {example.inputSummary}
                    </p>
                  </div>
                  <div className="rounded border border-line bg-surface-muted p-2">
                    <p className="uppercase tracking-wider text-text-tertiary text-[9px] font-semibold mb-1">
                      Expected
                    </p>
                    <p className="font-jetbrains text-foreground-muted whitespace-pre-wrap">
                      {example.expectedSummary}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3 border-line bg-surface-muted">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <ShieldCheck size={15} className="text-accent-green" />
              Grading Rubric
            </h2>
            <span className="text-xs text-foreground-muted tnum">
              Pass: {exercise.rubric.passingScore}% · {exercise.privateCheckCount} private checks
            </span>
          </div>

          <div className="space-y-2">
            {exercise.rubric.criteria.map((criterion) => (
              <div
                key={criterion.id}
                className="rounded-lg border border-line bg-surface p-3 flex items-start justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold text-foreground">{criterion.label}</p>
                    {criterion.required && (
                      <span className="rounded border border-accent-amber/30 bg-accent-amber/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-accent-amber">
                        Required
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-foreground-muted">{criterion.description}</p>
                </div>
                <span className="shrink-0 font-jetbrains text-xs font-semibold text-accent tnum">
                  {criterion.weight}%
                </span>
              </div>
            ))}
          </div>

          {exercise.variants.length > 0 && (
            <div className="pt-3 border-t border-line space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-text-tertiary">
                Variants ({exercise.variants.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {exercise.variants.map((variant) => (
                  <span
                    key={variant.variantId}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] text-foreground-muted"
                  >
                    <span className="uppercase text-[9px] font-semibold text-accent">
                      {variant.kind}
                    </span>
                    <span>{variant.title}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>
    </PageContainer>
  )
}
