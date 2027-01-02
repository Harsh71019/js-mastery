import React, { useEffect, useState } from 'react'
import {
  X,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Eye,
  EyeOff,
  CheckCircle2,
  Building2,
  ArrowRight,
} from 'lucide-react'
import { OverlayDialog } from '@/components/ui/OverlayDialog'
import {
  THEME_META,
  type BehavioralStory,
  type RecallOutcome,
} from '@/types/behavioralStory'

const RECALL_SECONDS = 120
const MAX_REVIEW_INTERVAL = 64

interface QuickRecallModalProps {
  readonly queue: readonly BehavioralStory[]
  readonly mutating: boolean
  readonly onRate: (
    storyId: string,
    outcome: RecallOutcome,
    durationSeconds: number,
  ) => Promise<void>
  readonly onClose: () => void
}

const formatClock = (seconds: number): string => {
  const safe = Math.max(0, seconds)
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

const previewInterval = (current: number, outcome: RecallOutcome): number => {
  const safe = Math.max(1, current || 1)
  if (outcome === 'again') return 1
  if (outcome === 'easy') return Math.min(Math.max(3, Math.round(safe * 3)), MAX_REVIEW_INTERVAL)
  return Math.min(Math.max(2, Math.round(safe * 2)), MAX_REVIEW_INTERVAL)
}

export const QuickRecallModal = ({
  queue,
  mutating,
  onRate,
  onClose,
}: QuickRecallModalProps): React.JSX.Element => {
  const [index, setIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(RECALL_SECONDS)
  const [running, setRunning] = useState(true)
  const [revealed, setRevealed] = useState(false)
  const [showTitleHint, setShowTitleHint] = useState(false)
  const [completedCount, setCompletedCount] = useState(0)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const currentStory = queue[index] ?? null
  const isFinished = !currentStory || index >= queue.length

  useEffect(() => {
    if (!running || isFinished || secondsLeft <= 0) return
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running, isFinished, secondsLeft])

  const resetTimer = () => {
    setSecondsLeft(RECALL_SECONDS)
    setRunning(true)
  }

  const handleReveal = () => {
    setRevealed(true)
    setRunning(false)
  }

  const handleRate = async (outcome: RecallOutcome) => {
    if (!currentStory || mutating) return
    setSubmitError(null)
    const elapsed = RECALL_SECONDS - secondsLeft
    try {
      await onRate(currentStory.storyId, outcome, Math.max(0, elapsed))
      setCompletedCount((prev) => prev + 1)
      setIndex((prev) => prev + 1)
      setRevealed(false)
      setShowTitleHint(false)
      setSecondsLeft(RECALL_SECONDS)
      setRunning(true)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save recall result')
    }
  }

  const progressPct = Math.round(((RECALL_SECONDS - secondsLeft) / RECALL_SECONDS) * 100)
  const timerColor =
    secondsLeft === 0
      ? 'text-accent-red'
      : secondsLeft <= 30
        ? 'text-accent-amber'
        : 'text-foreground'

  return (
    <OverlayDialog
      label="Quick Recall Practice Mode"
      onDismiss={onClose}
      dismissOnBackdrop
      className="flex items-center justify-center bg-black/80 p-3 sm:p-6"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-line-strong bg-surface-muted text-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-surface-elevated text-accent">
              <Timer size={14} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                2-Minute Quick Recall
              </h2>
              <p className="text-[11px] text-foreground-muted tnum">
                {isFinished
                  ? `Session complete — ${completedCount} practiced`
                  : `Story ${index + 1} of ${queue.length}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Recall"
            className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface-muted text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        {isFinished ? (
          <div className="flex flex-col items-center justify-center gap-4 px-6 py-14 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-full border border-accent-green/30 bg-accent-green/10 text-accent-green">
              <CheckCircle2 size={24} />
            </div>
            <div className="space-y-1 max-w-md">
              <h3 className="text-lg font-semibold text-foreground">
                Recall Drill Complete
              </h3>
              <p className="text-sm text-foreground-muted">
                You practiced <span className="font-semibold text-foreground">{completedCount}</span>{' '}
                {completedCount === 1 ? 'story' : 'stories'}. Spaced-recall intervals have been updated.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer"
            >
              Back to Vault
              <ArrowRight size={14} />
            </button>
          </div>
        ) : (
          <div className="custom-scrollbar flex-1 overflow-y-auto px-5 py-5 space-y-5">
            {submitError && (
              <div
                role="alert"
                className="rounded-lg border border-accent-red/40 bg-accent-red/10 px-3.5 py-2 text-xs text-accent-red"
              >
                {submitError}
              </div>
            )}

            {/* 2-Minute Countdown Strip */}
            <div className="rounded-lg border border-line bg-surface p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-3">
                  <span className={`font-jetbrains text-3xl font-semibold tnum ${timerColor}`}>
                    {formatClock(secondsLeft)}
                  </span>
                  <span className="text-xs text-foreground-muted">
                    {secondsLeft === 0
                      ? 'Time is up — wrap up your Result & Metrics'
                      : 'Speak your STAR answer out loud in under 2 minutes'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRunning((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground hover:border-line-strong cursor-pointer"
                  >
                    {running ? <Pause size={13} /> : <Play size={13} />}
                    {running ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={resetTimer}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-muted px-2.5 py-1.5 text-xs font-medium text-foreground-muted hover:border-line-strong hover:text-foreground cursor-pointer"
                    title="Reset 2:00 timer"
                  >
                    <RotateCcw size={13} />
                    Reset
                  </button>
                </div>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                <div
                  className={`h-full transition-[width] duration-300 ${
                    secondsLeft === 0
                      ? 'bg-accent-red'
                      : secondsLeft <= 30
                        ? 'bg-accent-amber'
                        : 'bg-accent'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Prompt & Theme Card */}
            <div className="rounded-lg border border-line bg-surface p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {currentStory.themes.map((theme) => (
                    <span
                      key={theme}
                      className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${THEME_META[theme].badgeClass}`}
                    >
                      {theme}
                    </span>
                  ))}
                  {currentStory.companies.map((company) => (
                    <span
                      key={company}
                      className="inline-flex items-center gap-1 rounded border border-line bg-surface-muted px-2 py-0.5 text-[11px] text-foreground-muted"
                    >
                      <Building2 size={10} />
                      {company}
                    </span>
                  ))}
                </div>

                {!revealed && (
                  <button
                    type="button"
                    onClick={() => setShowTitleHint((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground-muted hover:text-foreground cursor-pointer"
                  >
                    {showTitleHint ? <EyeOff size={12} /> : <Eye size={12} />}
                    {showTitleHint ? 'Hide story title' : 'Peek story title'}
                  </button>
                )}
              </div>

              <p className="text-base sm:text-lg font-medium leading-relaxed text-foreground">
                “{currentStory.effectivePrompt}”
              </p>

              {(showTitleHint || revealed) && (
                <div className="pt-1 border-t border-line/70 flex items-center justify-between gap-2 text-xs text-foreground-muted">
                  <span>
                    Story: <strong className="text-foreground">{currentStory.title}</strong>
                  </span>
                  <span className="tnum">
                    Practiced {currentStory.practiceCount}× · Interval {currentStory.reviewInterval}d
                  </span>
                </div>
              )}
            </div>

            {/* Hidden STAR Notes Curtain vs Revealed Notes */}
            {!revealed ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line-strong bg-surface/60 px-6 py-10 text-center">
                <p className="text-xs text-foreground-muted max-w-md">
                  STAR notes are hidden while you recall out loud. Cover Context (15s), Task (15s), Action (60s), and Result + Metrics (30s).
                </p>
                <button
                  type="button"
                  onClick={handleReveal}
                  className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer"
                >
                  <Eye size={14} />
                  Reveal STAR Notes
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-lg border border-line bg-surface p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent-blue">
                      <span>S — Situation</span>
                    </div>
                    <p className="text-xs leading-relaxed text-foreground-muted whitespace-pre-wrap">
                      {currentStory.situation}
                    </p>
                  </div>

                  <div className="rounded-lg border border-line bg-surface p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent-purple">
                      <span>T — Task</span>
                    </div>
                    <p className="text-xs leading-relaxed text-foreground-muted whitespace-pre-wrap">
                      {currentStory.task}
                    </p>
                  </div>

                  <div className="rounded-lg border border-line bg-surface p-3.5 space-y-1.5 md:col-span-2">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent-amber">
                      <span>A — Action</span>
                    </div>
                    <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">
                      {currentStory.action}
                    </p>
                  </div>

                  <div className="rounded-lg border border-line bg-surface p-3.5 space-y-1.5 md:col-span-2">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent-green">
                      <span>R — Result</span>
                    </div>
                    <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">
                      {currentStory.result}
                    </p>
                    {currentStory.metrics && (
                      <div className="mt-2 rounded border border-accent-green/25 bg-accent-green/5 px-3 py-1.5 font-jetbrains text-xs text-accent-green">
                        Metrics: {currentStory.metrics}
                      </div>
                    )}
                  </div>
                </div>

                {/* Spaced-Recall Self-Rating */}
                <div className="rounded-lg border border-line bg-surface p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      How sharp was your 2-minute delivery?
                    </span>
                    <span className="text-[11px] text-foreground-muted">
                      Updates next spaced-recall date
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => handleRate('again')}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-accent-red/35 bg-accent-red/10 px-3 py-2.5 text-accent-red hover:bg-accent-red/20 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-semibold">Again</span>
                      <span className="text-[10px] opacity-80 tnum">
                        Review in {previewInterval(currentStory.reviewInterval, 'again')}d
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => handleRate('good')}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-accent-blue/35 bg-accent-blue/10 px-3 py-2.5 text-accent-blue hover:bg-accent-blue/20 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-semibold">Good</span>
                      <span className="text-[10px] opacity-80 tnum">
                        Review in {previewInterval(currentStory.reviewInterval, 'good')}d
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => handleRate('easy')}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-accent-green/35 bg-accent-green/10 px-3 py-2.5 text-accent-green hover:bg-accent-green/20 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-semibold">Crisp / Easy</span>
                      <span className="text-[10px] opacity-80 tnum">
                        Review in {previewInterval(currentStory.reviewInterval, 'easy')}d
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </OverlayDialog>
  )
}
