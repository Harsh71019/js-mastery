import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  Clock,
  Eye,
  Lightbulb,
  Lock,
  ShieldAlert,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'

type HintLevel = 1 | 2 | 3 | 4 | 5

interface HintMetadataStep {
  readonly level: HintLevel
  readonly kind: 'guiding_question' | 'concept' | 'api_pointer' | 'pseudocode' | 'worked_solution'
  readonly title: string
  readonly helpLevel: string
  readonly authored: boolean
  readonly gatedOnAttempt: boolean
  readonly requiresSubmissionOrGiveUp: boolean
}

interface RevealedHintStep extends HintMetadataStep {
  readonly content: string
}

interface RevealHintSuccess {
  readonly allowed: true
  readonly step: RevealedHintStep
  readonly revealedLevels: readonly HintLevel[]
  readonly firstHintLevel: HintLevel
  readonly firstHintAt: string
  readonly sealedIndependentAttempt: boolean
  readonly independentAttemptSealedAt: string | null
  readonly solutionUnlockReason: 'submitted' | 'gave_up' | 'solved' | null
  readonly freshRetryDate: string
  readonly retryInDays: number
  readonly retryReason: string
}

interface ProgressiveHintsPanelProps {
  readonly problemId: string
  readonly mode: string
  readonly hasRecordedSubmission: boolean
  readonly explicitGiveUp: boolean
  readonly isSolved: boolean
  readonly sessionId?: string
  readonly elapsedMs?: number
  readonly firstHintLevel: HintLevel | null
  readonly firstHintAt: string | null
  readonly revealedLevels: readonly HintLevel[]
  readonly independentAttemptSealedAt: string | null
  readonly onHintRevealed: (payload: {
    level: HintLevel
    firstHintLevel: HintLevel
    firstHintAt: string
    revealedLevels: readonly HintLevel[]
    independentAttemptSealedAt: string | null
    solutionUnlockReason: 'submitted' | 'gave_up' | 'solved' | null
    freshRetryDate: string
  }) => void
  readonly onExplicitGiveUp: () => void
}

const DEFAULT_STEPS: readonly HintMetadataStep[] = [
  { level: 1, kind: 'guiding_question', title: 'Guiding Question', helpLevel: 'hint', authored: false, gatedOnAttempt: false, requiresSubmissionOrGiveUp: false },
  { level: 2, kind: 'concept', title: 'Concept & Invariant', helpLevel: 'hint', authored: false, gatedOnAttempt: false, requiresSubmissionOrGiveUp: false },
  { level: 3, kind: 'api_pointer', title: 'API / Method Pointer', helpLevel: 'hint', authored: false, gatedOnAttempt: false, requiresSubmissionOrGiveUp: false },
  { level: 4, kind: 'pseudocode', title: 'Pseudocode Outline', helpLevel: 'hint', authored: false, gatedOnAttempt: false, requiresSubmissionOrGiveUp: false },
  { level: 5, kind: 'worked_solution', title: 'Final Worked Solution', helpLevel: 'solution', authored: false, gatedOnAttempt: true, requiresSubmissionOrGiveUp: true },
]

export const ProgressiveHintsPanel = ({
  problemId,
  mode,
  hasRecordedSubmission,
  explicitGiveUp,
  isSolved,
  sessionId,
  elapsedMs = 0,
  firstHintLevel,
  firstHintAt,
  revealedLevels,
  independentAttemptSealedAt,
  onHintRevealed,
  onExplicitGiveUp,
}: ProgressiveHintsPanelProps): React.JSX.Element => {
  const [steps, setSteps] = useState<readonly HintMetadataStep[]>(DEFAULT_STEPS)
  const [contentByLevel, setContentByLevel] = useState<Partial<Record<HintLevel, string>>>({})
  const [loadingLevel, setLoadingLevel] = useState<HintLevel | null>(null)
  const [pendingSealLevel, setPendingSealLevel] = useState<HintLevel | null>(null)
  const [confirmGiveUpOpen, setConfirmGiveUpOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [freshRetryDate, setFreshRetryDate] = useState<string | null>(null)
  const [retryReason, setRetryReason] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setContentByLevel({})
    setError(null)
    setPendingSealLevel(null)
    setConfirmGiveUpOpen(false)
    setFreshRetryDate(null)
    setRetryReason(null)
    fetch(`/api/problems/${encodeURIComponent(problemId)}/hints`)
      .then(async (res) => {
        if (!res.ok) return
        const json = (await res.json()) as { data?: { steps?: HintMetadataStep[] } }
        if (!cancelled && Array.isArray(json.data?.steps) && json.data.steps.length === 5) {
          setSteps(json.data.steps)
        }
      })
      .catch(() => {
        // Keep default 5-step metadata when offline
      })
    return () => {
      cancelled = true
    }
  }, [problemId])

  const revealStep = useCallback(
    async (
      level: HintLevel,
      options?: { confirmSealIndependentAttempt?: boolean; forceGiveUp?: boolean },
    ) => {
      setLoadingLevel(level)
      setError(null)
      try {
        const res = await fetch(`/api/problems/${encodeURIComponent(problemId)}/hints/reveal`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            level,
            mode,
            revealedLevels,
            firstHintLevel,
            firstHintAt,
            independentAttemptSealedAt,
            hasRecordedSubmission,
            explicitGiveUp: Boolean(explicitGiveUp || options?.forceGiveUp),
            isSolved,
            elapsedMs,
            sessionId,
            confirmSealIndependentAttempt: Boolean(options?.confirmSealIndependentAttempt),
          }),
        })

        const json = (await res.json()) as {
          success?: boolean
          data?: RevealHintSuccess
          error?: string
          code?: string
          requiresSealConfirmation?: boolean
          requiresSubmissionOrGiveUp?: boolean
        }

        if (!res.ok || !json.data) {
          if (json.code === 'INDEPENDENT_SEAL_REQUIRED') {
            setPendingSealLevel(level)
          }
          setError(json.error ?? 'Could not reveal this hint step.')
          return
        }

        const payload = json.data
        setPendingSealLevel(null)
        setConfirmGiveUpOpen(false)
        setContentByLevel((prev) => ({ ...prev, [level]: payload.step.content }))
        setFreshRetryDate(payload.freshRetryDate)
        setRetryReason(payload.retryReason)
        onHintRevealed({
          level,
          firstHintLevel: payload.firstHintLevel,
          firstHintAt: payload.firstHintAt,
          revealedLevels: payload.revealedLevels,
          independentAttemptSealedAt: payload.independentAttemptSealedAt,
          solutionUnlockReason: payload.solutionUnlockReason,
          freshRetryDate: payload.freshRetryDate,
        })
      } catch {
        setError('Unable to reach the hint service. Try again.')
      } finally {
        setLoadingLevel(null)
      }
    },
    [
      problemId,
      mode,
      revealedLevels,
      firstHintLevel,
      firstHintAt,
      independentAttemptSealedAt,
      hasRecordedSubmission,
      explicitGiveUp,
      isSolved,
      elapsedMs,
      sessionId,
      onHintRevealed,
    ],
  )

  const handleGiveUpAndUnlock = async () => {
    onExplicitGiveUp()
    await revealStep(5, { forceGiveUp: true, confirmSealIndependentAttempt: true })
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border-default bg-bg-secondary p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb size={14} className="text-accent-amber" />
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-text-primary font-geist">
            Progressive Hints (5 Steps)
          </h3>
        </div>
        {firstHintLevel !== null && firstHintAt && (
          <span className="inline-flex items-center gap-1 rounded-full border border-accent-amber/30 bg-accent-amber/10 px-2.5 py-0.5 text-[10px] font-mono text-accent-amber">
            <Clock size={10} />
            First help: L{firstHintLevel} · {new Date(firstHintAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>

      {independentAttemptSealedAt && (
        <div className="flex items-center gap-2 rounded-lg border border-accent-blue/25 bg-accent-blue/10 px-2.5 py-1.5 text-[11px] text-accent-blue">
          <ShieldAlert size={12} className="shrink-0" />
          <span>Independent attempt sealed before assistance was revealed.</span>
        </div>
      )}

      {pendingSealLevel !== null && (
        <div className="flex flex-col gap-2 rounded-lg border border-accent-amber/35 bg-accent-amber/10 p-3 text-xs text-text-primary">
          <p className="font-semibold">Seal your independent attempt before revealing Step {pendingSealLevel}?</p>
          <p className="text-[11px] text-text-secondary">
            In {mode.replace('_', '-')} mode, your pre-help work is locked as your independent attempt and this solve will be recorded as assisted.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="primary"
              onClick={() => void revealStep(pendingSealLevel, { confirmSealIndependentAttempt: true })}
              isLoading={loadingLevel === pendingSealLevel}
            >
              Seal attempt &amp; reveal Step {pendingSealLevel}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setPendingSealLevel(null)
                setError(null)
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {error && pendingSealLevel === null && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-accent-red/30 bg-accent-red/10 px-2.5 py-1.5 text-[11px] text-accent-red">
          <AlertTriangle size={12} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {steps.map((step) => {
          const isRevealed = Boolean(contentByLevel[step.level])
          const isSolutionStep = step.level === 5
          const solutionLocked = isSolutionStep && !hasRecordedSubmission && !explicitGiveUp && !isSolved
          const prevUnrevealed = step.level > 1 && !revealedLevels.includes((step.level - 1) as HintLevel) && !isSolutionStep

          return (
            <div
              key={step.level}
              className="rounded-lg border border-border-default bg-bg-primary p-3 flex flex-col gap-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-bg-tertiary border border-border-default font-mono text-[10px] font-bold text-text-secondary">
                    {step.level}
                  </span>
                  <span className="text-xs font-semibold text-text-primary truncate">
                    {step.title}
                  </span>
                  {step.authored && (
                    <span className="rounded-full border border-accent-green/25 bg-accent-green/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-accent-green">
                      Authored
                    </span>
                  )}
                </div>

                {!isRevealed && !solutionLocked && (
                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={loadingLevel === step.level}
                    onClick={() => void revealStep(step.level)}
                    className="h-7 px-2.5 text-[10px] uppercase tracking-wider font-geist border border-border-default hover:border-accent-blue/40"
                  >
                    <Eye size={11} />
                    <span>{prevUnrevealed ? `Reveal Step ${step.level}` : 'Reveal'}</span>
                    <ChevronRight size={11} />
                  </Button>
                )}

                {!isRevealed && solutionLocked && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-text-tertiary">
                    <Lock size={11} />
                    Submit or give up
                  </span>
                )}
              </div>

              {isRevealed && (
                <div className="whitespace-pre-wrap rounded-md border border-white/5 bg-bg-secondary p-2.5 text-xs text-text-secondary leading-relaxed font-mono">
                  {contentByLevel[step.level]}
                </div>
              )}

              {!isRevealed && solutionLocked && (
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] text-text-tertiary">
                    Final worked solution stays locked until you record a submission or explicitly give up.
                  </p>
                  {!confirmGiveUpOpen ? (
                    <button
                      type="button"
                      onClick={() => setConfirmGiveUpOpen(true)}
                      className="self-start text-[10px] font-bold uppercase tracking-wider text-accent-amber hover:underline cursor-pointer"
                    >
                      Give up &amp; unlock worked solution
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 rounded-md border border-accent-amber/30 bg-accent-amber/10 p-2">
                      <span className="text-[11px] text-text-primary">
                        This seals your independent attempt and marks this solve assisted. Continue?
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        isLoading={loadingLevel === 5}
                        onClick={() => void handleGiveUpAndUnlock()}
                        className="h-7 px-2.5 text-[10px] uppercase tracking-wider border border-accent-amber/40 text-accent-amber"
                      >
                        Confirm give up
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirmGiveUpOpen(false)}
                        className="h-7 px-2 text-[10px]"
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {freshRetryDate && (
        <div className="flex items-start gap-2 rounded-lg border border-accent-green/25 bg-accent-green/10 px-3 py-2 text-[11px] text-accent-green">
          <Calendar size={13} className="shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Fresh retry date: {freshRetryDate}</span>
            {retryReason && <p className="text-text-secondary mt-0.5">{retryReason}</p>}
          </div>
        </div>
      )}
    </div>
  )
}
