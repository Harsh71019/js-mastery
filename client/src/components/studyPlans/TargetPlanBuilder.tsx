import React, { useMemo, useState } from 'react'
import { Calendar, Clock, Building2, Layers, Sparkles, X } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { COMPANIES } from '@/data/companies'
import type {
  CreateTargetPlanRequest,
  StudyPlanTrack,
  TargetStudyPlan,
} from '@/types/targetStudyPlan'

interface TargetPlanBuilderProps {
  initialPlan?: TargetStudyPlan | null
  submitting: boolean
  error?: string | null
  onSubmit: (payload: CreateTargetPlanRequest) => Promise<void>
  onCancel?: () => void
}

const PRESET_OPTIONS: readonly { weeks: 4 | 8 | 12; label: string; tag: string }[] = [
  { weeks: 4, label: '4 Weeks', tag: 'Sprint' },
  { weeks: 8, label: '8 Weeks', tag: 'Balanced' },
  { weeks: 12, label: '12 Weeks', tag: 'Deep Mastery' },
]

const HOUR_PRESETS = [5, 10, 15, 20, 25] as const

const TRACK_OPTIONS: readonly {
  id: StudyPlanTrack
  title: string
  subtitle: string
}[] = [
  {
    id: 'swe',
    title: 'SWE / Algorithms',
    subtitle: 'Blind 75, FAANG DSA, trees, graphs, DP & patterns',
  },
  {
    id: 'frontend',
    title: 'Frontend JS & UI',
    subtitle: 'JS internals, polyfills, closures & DOM UI sandbox',
  },
  {
    id: 'fullstack',
    title: 'Fullstack Blend',
    subtitle: 'Balanced DSA patterns + frontend JS & UI engineering',
  },
]

const addDaysIso = (days: number): string => {
  const date = new Date(Date.now() + days * 86_400_000)
  return date.toISOString().slice(0, 10)
}

export const TargetPlanBuilder: React.FC<TargetPlanBuilderProps> = ({
  initialPlan,
  submitting,
  error,
  onSubmit,
  onCancel,
}) => {
  const [dateMode, setDateMode] = useState<'preset' | 'custom'>(
    initialPlan && !initialPlan.config.presetWeeks ? 'custom' : 'preset',
  )
  const [presetWeeks, setPresetWeeks] = useState<4 | 8 | 12>(
    initialPlan?.config.presetWeeks ?? 8,
  )
  const [targetDate, setTargetDate] = useState<string>(
    initialPlan?.config.targetDate ?? addDaysIso(55),
  )
  const [hoursPerWeek, setHoursPerWeek] = useState<number>(
    initialPlan?.config.hoursPerWeek ?? 10,
  )
  const [track, setTrack] = useState<StudyPlanTrack>(initialPlan?.config.track ?? 'swe')
  const [targetCompany, setTargetCompany] = useState<string>(
    initialPlan?.config.targetCompany ?? '',
  )
  const [localError, setLocalError] = useState<string | null>(null)

  const minDate = useMemo(() => addDaysIso(6), [])
  const maxDate = useMemo(() => addDaysIso(179), [])

  const estimatedDailyMinutes = Math.max(20, Math.round((hoursPerWeek * 60) / 7))
  const estimatedDays = useMemo(() => {
    if (dateMode === 'preset') return presetWeeks * 7
    const diff = Math.round((Date.parse(targetDate) - Date.now()) / 86_400_000) + 1
    return Number.isFinite(diff) ? Math.max(1, diff) : 56
  }, [dateMode, presetWeeks, targetDate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    if (dateMode === 'custom' && (!targetDate || estimatedDays < 7)) {
      setLocalError('Pick a target interview date at least 7 days from today.')
      return
    }

    const payload: CreateTargetPlanRequest = {
      hoursPerWeek,
      track,
      targetCompany: targetCompany || null,
      ...(dateMode === 'preset' ? { presetWeeks } : { targetDate }),
    }
    await onSubmit(payload)
  }

  return (
    <Card className="border-accent/25 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="grid h-6 w-6 place-items-center rounded-lg border border-accent/25 bg-accent/10 text-accent">
              <Sparkles size={13} aria-hidden="true" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent font-geist">
              FAANG in X Weeks
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-text-primary font-display">
            {initialPlan ? 'Update Your Target-Date Plan' : 'Build Your Dynamic Study Plan'}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-text-secondary">
            Blends high-yield new problems with your FSRS retention queue and weak-topic picks, and auto-rebalances if you miss days or finish early.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close builder"
            className="min-h-10 min-w-10 grid place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Timeline: Preset vs Custom Date */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground-muted font-geist">
              <Calendar size={13} className="text-accent" />
              Target Interview Timeline
            </label>
            <div className="inline-flex rounded-full border border-line bg-bg-secondary p-0.5 text-[11px] font-geist">
              <button
                type="button"
                onClick={() => setDateMode('preset')}
                className={`rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer ${
                  dateMode === 'preset'
                    ? 'bg-accent text-accent-foreground'
                    : 'text-foreground-muted hover:text-foreground'
                }`}
              >
                Presets
              </button>
              <button
                type="button"
                onClick={() => setDateMode('custom')}
                className={`rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer ${
                  dateMode === 'custom'
                    ? 'bg-accent text-accent-foreground'
                    : 'text-foreground-muted hover:text-foreground'
                }`}
              >
                Exact Date
              </button>
            </div>
          </div>

          {dateMode === 'preset' ? (
            <div className="grid grid-cols-3 gap-2.5">
              {PRESET_OPTIONS.map((option) => {
                const active = presetWeeks === option.weeks
                return (
                  <button
                    key={option.weeks}
                    type="button"
                    onClick={() => setPresetWeeks(option.weeks)}
                    className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-accent/60 bg-accent/10 shadow-glow'
                        : 'border-line bg-bg-secondary/70 hover:border-line-strong'
                    }`}
                  >
                    <div className="text-sm font-bold text-text-primary">{option.label}</div>
                    <div className="mt-0.5 text-[11px] text-text-secondary">{option.tag}</div>
                  </button>
                )
              })}
            </div>
          ) : (
            <input
              type="date"
              value={targetDate}
              min={minDate}
              max={maxDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full sm:max-w-xs rounded-xl border border-line bg-bg-secondary px-3.5 py-2.5 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          )}
        </div>

        {/* Hours per week */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="hours-per-week-slider"
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground-muted font-geist"
            >
              <Clock size={13} className="text-accent-amber" />
              Weekly Commitment
            </label>
            <span className="text-xs font-bold text-text-primary font-geist tnum">
              {hoursPerWeek} hrs / week · ~{estimatedDailyMinutes} min/day
            </span>
          </div>
          <input
            id="hours-per-week-slider"
            type="range"
            min={2}
            max={40}
            step={1}
            value={hoursPerWeek}
            onChange={(e) => setHoursPerWeek(Number(e.target.value))}
            className="w-full accent-accent cursor-pointer"
          />
          <div className="flex flex-wrap gap-2">
            {HOUR_PRESETS.map((hrs) => (
              <button
                key={hrs}
                type="button"
                onClick={() => setHoursPerWeek(hrs)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold font-geist transition-colors cursor-pointer ${
                  hoursPerWeek === hrs
                    ? 'border-accent/60 bg-accent/15 text-accent'
                    : 'border-line bg-bg-secondary text-foreground-muted hover:text-foreground'
                }`}
              >
                {hrs}h/wk
              </button>
            ))}
          </div>
        </div>

        {/* Track Selector */}
        <div className="flex flex-col gap-2.5">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground-muted font-geist">
            <Layers size={13} className="text-accent-purple" />
            Target Role Track
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {TRACK_OPTIONS.map((option) => {
              const active = track === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTrack(option.id)}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-accent-purple/60 bg-accent-purple/10'
                      : 'border-line bg-bg-secondary/70 hover:border-line-strong'
                  }`}
                >
                  <div className="text-sm font-bold text-text-primary">{option.title}</div>
                  <div className="mt-1 text-[11px] leading-relaxed text-text-secondary">
                    {option.subtitle}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Optional Target Company */}
        <div className="flex flex-col gap-2.5">
          <label
            htmlFor="target-company-select"
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground-muted font-geist"
          >
            <Building2 size={13} className="text-accent-green" />
            Target Company (Optional)
          </label>
          <select
            id="target-company-select"
            value={targetCompany}
            onChange={(e) => setTargetCompany(e.target.value)}
            className="w-full sm:max-w-xs rounded-xl border border-line bg-bg-secondary px-3.5 py-2.5 text-sm text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="">Any FAANG / Top Tech</option>
            {COMPANIES.map((company) => (
              <option key={company.slug} value={company.slug}>
                {company.name} ({company.tier})
              </option>
            ))}
          </select>
        </div>

        {(localError || error) && (
          <p role="alert" className="text-xs font-medium text-accent-red">
            {localError || error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="text-xs text-text-secondary font-geist tnum">
            {estimatedDays} days · ~{estimatedDailyMinutes} min/day · FSRS + Weak Topics blended
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="active-press inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground border border-white/15 shadow-glow hover:bg-accent-strong transition-all disabled:opacity-60 cursor-pointer"
          >
            <Sparkles size={15} />
            {submitting
              ? 'Generating Schedule…'
              : initialPlan
                ? 'Save & Regenerate Plan'
                : 'Generate Dynamic Plan'}
          </button>
        </div>
      </form>
    </Card>
  )
}
