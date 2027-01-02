import React, { useState } from 'react'
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'

type HintLevel = 1 | 2 | 3 | 4 | 5

interface FailedCheckExplanation {
  readonly title: string
  readonly explanation: string
  readonly suggestedCheck: string
}

interface PostAttemptReviewResponse {
  readonly problemId: string
  readonly failedCheckExplanations: readonly FailedCheckExplanation[]
  readonly assistanceSummary: {
    readonly usedAssistance: boolean
    readonly firstHintLevel: HintLevel | null
    readonly firstHintAt: string | null
    readonly revealedLevels: readonly HintLevel[]
    readonly explicitGiveUp: boolean
    readonly independentAttemptSealedAt: string | null
  }
  readonly freshRetryDate: string
  readonly retryInDays: number
  readonly retryReason: string
  readonly deterministicReview: {
    readonly summary: string
    readonly strengths: readonly string[]
    readonly focusAreas: readonly string[]
    readonly nextStep: string
  }
  readonly aiTransmitted: boolean
  readonly aiReview: {
    readonly overallSummary: string
    readonly readabilityScore: number
    readonly concreteImprovements: readonly string[]
    readonly provider: string
    readonly model: string | null
    readonly fallback: boolean
  } | null
}

interface PostAttemptReviewPanelProps {
  readonly problemId: string
  readonly mode: string
  readonly code: string
  readonly verdict: string | null
  readonly passedTests?: number
  readonly totalTests?: number
  readonly errorMessage?: string | null
  readonly firstHintLevel: HintLevel | null
  readonly firstHintAt: string | null
  readonly revealedLevels: readonly HintLevel[]
  readonly explicitGiveUp: boolean
  readonly independentAttemptSealedAt: string | null
}

export const PostAttemptReviewPanel = ({
  problemId,
  mode,
  code,
  verdict,
  passedTests,
  totalTests,
  errorMessage,
  firstHintLevel,
  firstHintAt,
  revealedLevels,
  explicitGiveUp,
  independentAttemptSealedAt,
}: PostAttemptReviewPanelProps): React.JSX.Element => {
  const [aiOptIn, setAiOptIn] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [review, setReview] = useState<PostAttemptReviewResponse | null>(null)

  const handleGenerateReview = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/problems/${encodeURIComponent(problemId)}/post-attempt-review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verdict,
          errorMessage: errorMessage ?? undefined,
          passedTests,
          totalTests,
          code: aiOptIn ? code : undefined,
          revealedLevels,
          firstHintLevel,
          firstHintAt,
          explicitGiveUp,
          independentAttemptSealedAt,
          aiOptIn,
          consentToSendCode: aiOptIn,
          provider: aiOptIn ? 'auto' : 'off',
          mode,
        }),
      })
      const json = (await res.json()) as { data?: PostAttemptReviewResponse; error?: string }
      if (!res.ok || !json.data) {
        setError(json.error ?? 'Failed to generate post-attempt review.')
        return
      }
      setReview(json.data)
    } catch {
      setError('Unable to reach review endpoint.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border-default bg-bg-secondary p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck size={14} className="text-accent-blue" />
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-text-primary font-geist">
            Post-Attempt Review
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-border-default bg-bg-tertiary px-2 py-0.5 text-[10px] font-mono text-text-secondary">
          <WifiOff size={10} />
          Offline Ready
        </span>
      </div>

      <label className="inline-flex items-start gap-2 text-[11px] text-text-secondary cursor-pointer select-none">
        <input
          type="checkbox"
          checked={aiOptIn}
          onChange={(e) => setAiOptIn(e.target.checked)}
          className="mt-0.5 rounded border-border-default bg-bg-primary accent-accent-blue"
        />
        <span>
          Opt in to send my code to the AI reviewer (#119). Left unchecked, zero source code leaves this app and deterministic offline review runs.
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="primary"
          onClick={() => void handleGenerateReview()}
          isLoading={isLoading}
        >
          <Sparkles size={12} />
          <span>{aiOptIn ? 'Generate Review (AI Opt-In)' : 'Generate Offline Review'}</span>
        </Button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-accent-red/30 bg-accent-red/10 px-2.5 py-1.5 text-[11px] text-accent-red">
          <AlertCircle size={12} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {review && (
        <div className="flex flex-col gap-3 rounded-lg border border-border-default bg-bg-primary p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-text-primary font-medium">{review.deterministicReview.summary}</p>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent-green/30 bg-accent-green/10 px-2.5 py-0.5 text-[10px] font-bold text-accent-green">
              <Calendar size={10} />
              Retry: {review.freshRetryDate}
            </span>
          </div>

          <p className="text-[11px] text-text-tertiary">{review.retryReason}</p>

          {review.failedCheckExplanations.length > 0 && (
            <div className="flex flex-col gap-2 rounded-md border border-accent-red/25 bg-accent-red/10 p-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-accent-red">
                Failed Check Explanation
              </span>
              {review.failedCheckExplanations.map((item, idx) => (
                <div key={idx} className="text-xs text-text-secondary">
                  <p className="font-semibold text-text-primary">{item.title}</p>
                  <p className="mt-0.5">{item.explanation}</p>
                  <p className="mt-0.5 text-[11px] text-accent-amber">Check: {item.suggestedCheck}</p>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-md border border-border-default bg-bg-secondary p-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-accent-green">
                Strengths
              </span>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-text-secondary">
                {review.deterministicReview.strengths.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-md border border-border-default bg-bg-secondary p-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-accent-amber">
                Focus Next
              </span>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-text-secondary">
                {review.deterministicReview.focusAreas.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          </div>

          {!review.aiTransmitted && (
            <div className="flex items-center gap-1.5 text-[11px] text-text-tertiary">
              <CheckCircle2 size={12} className="text-accent-green shrink-0" />
              <span>Zero source code transmitted to any external AI provider.</span>
            </div>
          )}

          {review.aiReview && (
            <div className="rounded-md border border-accent-blue/25 bg-accent-blue/10 p-2.5 text-xs text-text-secondary">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-accent-blue">
                  AI Reviewer ({review.aiReview.provider}{review.aiReview.model ? ` · ${review.aiReview.model}` : ''})
                </span>
                <span className="font-mono text-[10px] font-bold text-text-primary">
                  {review.aiReview.readabilityScore}/10
                </span>
              </div>
              <p className="text-text-primary">{review.aiReview.overallSummary}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
