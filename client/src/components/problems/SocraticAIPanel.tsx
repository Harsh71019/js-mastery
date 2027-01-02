import React, { useMemo, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import {
  useAiAssistant,
  type ActiveProviderBadge,
  type AiProvider,
  type ProblemAiContext,
} from '@/hooks/useAiAssistant'

type AiTab = 'pitch' | 'coach' | 'review'

interface SocraticAIPanelProps {
  readonly problemId: string
  readonly problemTitle: string
  readonly problemDescription: string
  readonly patternTag?: string
  readonly difficulty?: string
  readonly optimalTimeComplexity?: string
  readonly optimalSpaceComplexity?: string
  readonly code: string
  readonly isAccepted: boolean
  readonly isSolved: boolean
  readonly executionTimeMs?: number
  readonly memoryUsageMb?: number
}

const NUDGE_PROMPTS: ReadonlyArray<{
  readonly label: string
  readonly hintLevel: 1 | 2 | 3
  readonly prompt: string
}> = [
  {
    label: 'Clarify constraints',
    hintLevel: 1,
    prompt: 'Before I code, what key constraint or input case should I clarify first?',
  },
  {
    label: 'Pattern nudge',
    hintLevel: 2,
    prompt: 'I am stuck choosing the right invariant. Give me a subtle pattern nudge without code.',
  },
  {
    label: 'Edge-case check',
    hintLevel: 2,
    prompt: 'Challenge my thinking with the trickiest edge case for this problem.',
  },
  {
    label: 'Step outline',
    hintLevel: 3,
    prompt: 'Help me decompose the steps at a high level without writing any code.',
  },
]

const getBadgeMeta = (badge: ActiveProviderBadge | null): { label: string; className: string } => {
  if (!badge) {
    return {
      label: 'Detecting AI…',
      className: 'bg-bg-tertiary border-border-default text-text-secondary',
    }
  }
  if (badge.fallback || badge.provider === 'fallback') {
    return {
      label: 'Offline Fallback',
      className: 'bg-accent-amber/10 border-accent-amber/30 text-accent-amber',
    }
  }
  if (badge.provider === 'ollama') {
    return {
      label: badge.model ? `Ollama · ${badge.model}` : 'Ollama (LAN)',
      className: 'bg-accent-green/10 border-accent-green/30 text-accent-green',
    }
  }
  return {
    label: badge.model ? `Gemini · ${badge.model}` : 'Gemini API',
    className: 'bg-accent-blue/10 border-accent-blue/30 text-accent-blue',
  }
}

const getScoreTone = (score: number): string => {
  if (score >= 8) return 'text-accent-green border-accent-green/30 bg-accent-green/10'
  if (score >= 5) return 'text-accent-amber border-accent-amber/30 bg-accent-amber/10'
  return 'text-accent-red border-accent-red/30 bg-accent-red/10'
}

export const SocraticAIPanel: React.FC<SocraticAIPanelProps> = ({
  problemId,
  problemTitle,
  problemDescription,
  patternTag,
  difficulty,
  optimalTimeComplexity,
  optimalSpaceComplexity,
  code,
  isAccepted,
  isSolved,
  executionTimeMs,
  memoryUsageMb,
}) => {
  const [activeTab, setActiveTab] = useState<AiTab>('pitch')
  const [pitchText, setPitchText] = useState('')
  const [coachInput, setCoachInput] = useState('')
  const [hintLevel, setHintLevel] = useState<1 | 2 | 3>(1)
  const [shareCodeInCoach, setShareCodeInCoach] = useState(false)
  const [optInDraftReview, setOptInDraftReview] = useState(false)
  const [consentSendReviewCode, setConsentSendReviewCode] = useState(false)

  const {
    status,
    selectedProvider,
    setSelectedProvider,
    activeBadge,
    isLoadingStatus,
    isLoadingSocratic,
    isLoadingPitch,
    isLoadingReview,
    error,
    messages,
    pitchResult,
    reviewResult,
    fetchStatus,
    askSocratic,
    gradePitch,
    reviewCode,
    clearConversation,
    clearError,
  } = useAiAssistant(problemId)

  const context: ProblemAiContext = useMemo(
    () => ({
      problemId,
      problemTitle,
      problemDescription,
      patternTag,
      difficulty,
      optimalTimeComplexity,
      optimalSpaceComplexity,
    }),
    [
      problemId,
      problemTitle,
      problemDescription,
      patternTag,
      difficulty,
      optimalTimeComplexity,
      optimalSpaceComplexity,
    ],
  )

  const badgeMeta = getBadgeMeta(activeBadge)
  const canRunReview =
    (isAccepted || isSolved || optInDraftReview) &&
    (selectedProvider === 'fallback' || consentSendReviewCode)

  const handleGradePitch = async (e: React.FormEvent) => {
    e.preventDefault()
    await gradePitch(context, pitchText)
  }

  const handleSendCoach = async (promptText: string, level: 1 | 2 | 3 = hintLevel) => {
    if (!promptText.trim() || isLoadingSocratic) return
    setCoachInput('')
    setHintLevel(level)
    await askSocratic(
      context,
      promptText,
      level,
      shareCodeInCoach ? code : undefined,
      shareCodeInCoach,
    )
  }

  const handleRunReview = async () => {
    await reviewCode(context, code, {
      accepted: isAccepted || isSolved,
      executionTimeMs,
      memoryUsageMb,
      consentToSendCode: selectedProvider !== 'fallback' && consentSendReviewCode,
    })
  }

  return (
    <div className="flex flex-col gap-4 min-h-0">
      {/* Header & Provider Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-default">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-accent-purple/10 border border-accent-purple/25 text-accent-purple shrink-0">
            <Bot size={15} />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-text-primary">
              Socratic AI Interviewer
            </h2>
            <p className="text-[11px] text-text-tertiary truncate">
              Pitch, coach without spoilers, or review after passing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            title={activeBadge?.reason ?? 'Active AI provider'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-semibold font-mono ${badgeMeta.className}`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            <span>{badgeMeta.label}</span>
          </span>

          <select
            aria-label="AI provider preference"
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value as AiProvider)}
            className="h-7 px-2 rounded-md bg-bg-tertiary border border-border-default text-[11px] text-text-primary focus:outline-none focus:border-accent-blue"
          >
            <option value="auto">Auto</option>
            <option value="ollama">
              Ollama {status?.providers.ollama.reachable ? '(online)' : '(offline)'}
            </option>
            <option value="gemini">
              Gemini {status?.providers.gemini.configured ? '(ready)' : '(no key)'}
            </option>
            <option value="fallback">Offline Fallback</option>
          </select>

          <button
            type="button"
            onClick={() => void fetchStatus()}
            disabled={isLoadingStatus}
            title="Refresh AI provider status"
            aria-label="Refresh AI provider status"
            className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-border-default bg-bg-secondary text-text-secondary hover:text-text-primary hover:border-border-hover cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12} className={isLoadingStatus ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* 3 Mode Tabs */}
      <div
        role="tablist"
        aria-label="AI Coach modes"
        className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-bg-secondary border border-border-default"
      >
        {(
          [
            { id: 'pitch', label: 'Approach Pitch', icon: <Lightbulb size={12} /> },
            { id: 'coach', label: 'Socratic Coach', icon: <MessageSquare size={12} /> },
            { id: 'review', label: 'Post-Solve Review', icon: <Code2 size={12} /> },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                clearError()
                setActiveTab(tab.id)
              }}
              className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-bg-tertiary text-text-primary border border-border-hover'
                  : 'text-text-secondary border border-transparent hover:text-text-primary'
              }`}
            >
              <span className={isActive ? 'text-accent-blue' : ''}>{tab.icon}</span>
              <span className="truncate">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 rounded-lg bg-accent-red/10 border border-accent-red/30 text-xs text-accent-red"
        >
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={clearError}
            className="text-[10px] font-bold uppercase tracking-wider hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: Approach Pitch */}
      {activeTab === 'pitch' && (
        <div className="flex flex-col gap-4">
          <div className="p-3 rounded-lg bg-bg-secondary border border-border-default text-xs text-text-secondary leading-relaxed">
            Summarize your strategy in 2–3 sentences before coding: mention your data structure/pattern,
            loop invariant or steps, and expected Big-O. No code is transmitted from your editor.
          </div>

          <form onSubmit={handleGradePitch} className="flex flex-col gap-2.5">
            <label htmlFor="ai-pitch-input" className="text-[11px] font-semibold uppercase tracking-wider text-text-tertiary">
              Your 2–3 Sentence Approach Pitch
            </label>
            <textarea
              id="ai-pitch-input"
              rows={4}
              value={pitchText}
              onChange={(e) => setPitchText(e.target.value)}
              placeholder="e.g., I'll maintain a Map from value to index in a single pass. For each element, I check if the complement exists in O(1); if so, I return both indices, otherwise I store the current value. That gives O(n) time and O(n) space."
              className="w-full rounded-lg bg-bg-primary border border-border-default p-3 text-xs text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-accent-blue resize-y"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-text-tertiary font-mono">
                {pitchText.trim().length} / 2000 chars
              </span>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isLoadingPitch}
                disabled={pitchText.trim().length < 10}
              >
                <Sparkles size={12} />
                <span>Grade Pitch</span>
              </Button>
            </div>
          </form>

          {pitchResult && (
            <div className="flex flex-col gap-3 p-4 rounded-xl bg-bg-secondary border border-border-default">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                    Interviewer Feedback
                  </h3>
                  <p className="text-[11px] text-text-secondary mt-0.5">{pitchResult.summary}</p>
                </div>
                <div
                  className={`px-3 py-1.5 rounded-lg border font-mono text-sm font-bold shrink-0 ${getScoreTone(pitchResult.clarityScore)}`}
                >
                  {pitchResult.clarityScore}/10
                </div>
              </div>

              {pitchResult.fallback && (
                <div className="px-2.5 py-1.5 rounded-md bg-accent-amber/10 border border-accent-amber/25 text-[11px] text-accent-amber">
                  Fallback heuristic used — AI provider was unavailable
                  {pitchResult.fallbackReason ? ` (${pitchResult.fallbackReason})` : ''}.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-bg-primary border border-border-default">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-green mb-2">
                    <CheckCircle2 size={12} />
                    <span>Strengths</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-text-secondary list-disc pl-4">
                    {pitchResult.strengths.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-bg-primary border border-border-default">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-amber mb-2">
                    <AlertTriangle size={12} />
                    <span>Potential Flaws</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-text-secondary list-disc pl-4">
                    {pitchResult.potentialFlaws.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-accent-blue/10 border border-accent-blue/25">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-blue mb-1">
                  <HelpCircle size={12} />
                  <span>Clarifying Question</span>
                </div>
                <p className="text-xs text-text-primary">{pitchResult.clarifyingQuestion}</p>
              </div>

              <div className="text-xs text-text-secondary">
                <span className="font-semibold text-text-primary">Next step: </span>
                {pitchResult.suggestedNextStep}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Socratic Coach */}
      {activeTab === 'coach' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-2 p-3 rounded-lg bg-accent-purple/10 border border-accent-purple/25 text-[11px] text-text-secondary leading-relaxed">
            <ShieldCheck size={14} className="text-accent-purple shrink-0 mt-0.5" />
            <span>
              <strong className="text-text-primary">Socratic Guardrail Active:</strong> The coach is
              blocked from dumping full solutions or copy-pasteable code blocks. Expect questions and
              progressive nudges instead.
            </span>
          </div>

          {/* Nudge Level Selector & Quick Prompts */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-tertiary">
                  Nudge level:
                </span>
                {([1, 2, 3] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setHintLevel(lvl)}
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                      hintLevel === lvl
                        ? 'bg-accent-blue/15 border-accent-blue/40 text-accent-blue'
                        : 'bg-bg-secondary border-border-default text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    L{lvl}
                  </button>
                ))}
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearConversation}
                  className="inline-flex items-center gap-1 text-[10px] text-text-tertiary hover:text-text-primary cursor-pointer"
                >
                  <Trash2 size={11} />
                  <span>Clear chat</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {NUDGE_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={isLoadingSocratic}
                  onClick={() => void handleSendCoach(item.prompt, item.hintLevel)}
                  className="px-2.5 py-1 rounded-full border border-border-default bg-bg-secondary hover:border-border-hover hover:bg-bg-tertiary text-[11px] text-text-secondary hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Conversation Thread */}
          <div className="min-h-[180px] max-h-[340px] overflow-y-auto p-3 rounded-xl bg-bg-primary border border-border-default flex flex-col gap-3">
            {messages.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center text-center text-text-tertiary gap-1.5">
                <MessageSquare size={22} className="opacity-40" />
                <p className="text-xs text-text-secondary font-medium">
                  Start an interview-style dialogue
                </p>
                <p className="text-[11px] max-w-xs">
                  Pick a quick nudge above or describe where you are stuck.
                </p>
              </div>
            ) : (
              messages.map((msg, index) => (
                <div
                  key={index}
                  className={`flex flex-col gap-1.5 p-3 rounded-lg border text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'ml-6 bg-bg-tertiary border-border-hover text-text-primary'
                      : 'mr-4 bg-bg-secondary border-border-default text-text-secondary'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                    <span className={msg.role === 'user' ? 'text-text-tertiary' : 'text-accent-blue'}>
                      {msg.role === 'user' ? 'You' : `Interviewer · L${msg.nudgeLevel ?? 1}`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {msg.guardrailTriggered && (
                        <span className="px-1.5 py-0.5 rounded bg-accent-purple/15 text-accent-purple border border-accent-purple/30 text-[9px]">
                          Code Filtered
                        </span>
                      )}
                      {msg.role === 'assistant' && msg.fallback && (
                        <span className="px-1.5 py-0.5 rounded bg-accent-amber/10 text-accent-amber border border-accent-amber/25 text-[9px]">
                          Fallback
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.followUpQuestion && msg.followUpQuestion !== msg.content && (
                    <p className="text-text-primary border-l-2 border-accent-blue pl-2.5 mt-1 text-[11px]">
                      {msg.followUpQuestion}
                    </p>
                  )}
                </div>
              ))
            )}
            {isLoadingSocratic && (
              <div className="mr-4 p-3 rounded-lg bg-bg-secondary border border-border-default text-xs text-text-tertiary animate-pulse">
                Thinking of a sharp follow-up question…
              </div>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-[11px] text-text-secondary cursor-pointer select-none">
            <input
              type="checkbox"
              checked={shareCodeInCoach}
              onChange={(e) => setShareCodeInCoach(e.target.checked)}
              className="rounded border-border-default bg-bg-primary accent-accent-blue"
            />
            <span>Explicitly include current editor code snippet for this message (off by default)</span>
          </label>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleSendCoach(coachInput, hintLevel)
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={coachInput}
              onChange={(e) => setCoachInput(e.target.value)}
              placeholder="Explain your idea or ask a clarifying question…"
              className="flex-1 min-w-0 rounded-lg bg-bg-primary border border-border-default px-3 py-2 text-xs text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-accent-blue"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isLoadingSocratic}
              disabled={!coachInput.trim()}
            >
              <Send size={12} />
              <span>Ask</span>
            </Button>
          </form>
        </div>
      )}

      {/* TAB 3: Post-Solve Review */}
      {activeTab === 'review' && (
        <div className="flex flex-col gap-4">
          <div className="p-3.5 rounded-xl bg-bg-secondary border border-border-default flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs text-text-secondary leading-relaxed">
                <p className="font-semibold text-text-primary mb-0.5">
                  Explicit Opt-In Code Review
                </p>
                <p className="text-[11px]">
                  Your source code is never sent automatically. Click below to review readability,
                  naming, edge cases, and Big-O trade-offs.
                </p>
              </div>
              {isAccepted || isSolved ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-green/10 border border-accent-green/30 text-accent-green text-[10px] font-bold uppercase shrink-0">
                  <CheckCircle2 size={11} />
                  Accepted
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg-tertiary border border-border-default text-text-tertiary text-[10px] font-bold uppercase shrink-0">
                  Not Accepted Yet
                </span>
              )}
            </div>

            {!isAccepted && !isSolved && (
              <label className="inline-flex items-center gap-2 text-[11px] text-text-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={optInDraftReview}
                  onChange={(e) => setOptInDraftReview(e.target.checked)}
                  className="rounded border-border-default bg-bg-primary accent-accent-blue"
                />
                <span>Opt in to review my current draft code before passing all tests</span>
              </label>
            )}

            {selectedProvider !== 'fallback' && (
              <label className="inline-flex items-center gap-2 text-[11px] text-text-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={consentSendReviewCode}
                  onChange={(e) => setConsentSendReviewCode(e.target.checked)}
                  className="rounded border-border-default bg-bg-primary accent-accent-blue"
                />
                <span>I consent to sending my source code to the selected AI provider (or switch to Offline Fallback)</span>
              </label>
            )}

            <div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleRunReview()}
                isLoading={isLoadingReview}
                disabled={!canRunReview || !code.trim()}
              >
                <Code2 size={12} />
                <span>
                  {selectedProvider === 'fallback'
                    ? 'Run Offline Static Review'
                    : 'Send Code for Post-Solve Review'}
                </span>
              </Button>
            </div>
          </div>

          {reviewResult && (
            <div className="flex flex-col gap-3 p-4 rounded-xl bg-bg-secondary border border-border-default">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                    Code Review Summary
                  </h3>
                  <p className="text-[11px] text-text-secondary mt-0.5">
                    {reviewResult.overallSummary}
                  </p>
                </div>
                <div
                  className={`px-3 py-1.5 rounded-lg border font-mono text-sm font-bold shrink-0 ${getScoreTone(reviewResult.readabilityScore)}`}
                >
                  {reviewResult.readabilityScore}/10
                </div>
              </div>

              {reviewResult.fallback && (
                <div className="px-2.5 py-1.5 rounded-md bg-accent-amber/10 border border-accent-amber/25 text-[11px] text-accent-amber">
                  Fallback static review used — AI provider was unavailable
                  {reviewResult.fallbackReason ? ` (${reviewResult.fallbackReason})` : ''}.
                </div>
              )}

              {/* Big-O Trade-offs */}
              <div className="p-3 rounded-lg bg-bg-primary border border-border-default flex flex-col gap-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-accent-blue">
                  Big-O Trade-offs
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-bg-tertiary border border-border-default text-text-primary">
                    Time: {reviewResult.bigOTradeoffs.estimatedTime}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-bg-tertiary border border-border-default text-text-primary">
                    Space: {reviewResult.bigOTradeoffs.estimatedSpace}
                  </span>
                </div>
                <p className="text-xs text-text-secondary">{reviewResult.bigOTradeoffs.assessment}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-bg-primary border border-border-default">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-text-primary mb-2">
                    Readability
                  </div>
                  <ul className="space-y-1.5 text-xs text-text-secondary list-disc pl-4">
                    {reviewResult.readabilityNotes.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-bg-primary border border-border-default">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-text-primary mb-2">
                    Variable Naming
                  </div>
                  <ul className="space-y-1.5 text-xs text-text-secondary list-disc pl-4">
                    {reviewResult.variableNaming.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-bg-primary border border-border-default">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-amber mb-2">
                  <AlertTriangle size={12} />
                  <span>Edge Cases to Double-Check</span>
                </div>
                <ul className="space-y-1.5 text-xs text-text-secondary list-disc pl-4">
                  {reviewResult.missedEdgeCases.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded-lg bg-accent-green/10 border border-accent-green/25">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-green mb-2">
                  <CheckCircle2 size={12} />
                  <span>Concrete Improvements</span>
                </div>
                <ul className="space-y-1.5 text-xs text-text-primary list-disc pl-4">
                  {reviewResult.concreteImprovements.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
