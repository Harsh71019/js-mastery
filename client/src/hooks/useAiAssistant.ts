import { useCallback, useEffect, useRef, useState } from 'react'

export type AiProvider = 'auto' | 'ollama' | 'gemini' | 'fallback'

export interface AiStatus {
  readonly defaultProvider: AiProvider
  readonly socraticGuardrailsEnabled: true
  readonly providers: {
    readonly ollama: {
      readonly configured: boolean
      readonly reachable: boolean
      readonly model: string
      readonly baseUrlHost: string | null
    }
    readonly gemini: {
      readonly configured: boolean
      readonly model: string
    }
    readonly fallback: {
      readonly configured: true
    }
  }
}

export interface SocraticMessage {
  readonly role: 'user' | 'assistant'
  readonly content: string
  readonly followUpQuestion?: string
  readonly nudgeLevel?: number
  readonly guardrailTriggered?: boolean
  readonly provider?: AiProvider
  readonly model?: string | null
  readonly fallback?: boolean
}

export interface SocraticResponse {
  readonly reply: string
  readonly nudgeLevel: number
  readonly followUpQuestion: string
  readonly guardrailTriggered: boolean
  readonly provider: AiProvider
  readonly model: string | null
  readonly fallback: boolean
  readonly fallbackReason?: string
}

export interface PitchGradeResponse {
  readonly clarityScore: number
  readonly summary: string
  readonly strengths: readonly string[]
  readonly potentialFlaws: readonly string[]
  readonly clarifyingQuestion: string
  readonly suggestedNextStep: string
  readonly provider: AiProvider
  readonly model: string | null
  readonly fallback: boolean
  readonly fallbackReason?: string
}

export interface CodeReviewResponse {
  readonly overallSummary: string
  readonly readabilityScore: number
  readonly readabilityNotes: readonly string[]
  readonly variableNaming: readonly string[]
  readonly missedEdgeCases: readonly string[]
  readonly bigOTradeoffs: {
    readonly estimatedTime: string
    readonly estimatedSpace: string
    readonly assessment: string
  }
  readonly concreteImprovements: readonly string[]
  readonly provider: AiProvider
  readonly model: string | null
  readonly fallback: boolean
  readonly fallbackReason?: string
}

export interface ProblemAiContext {
  readonly problemId: string
  readonly problemTitle?: string
  readonly problemDescription?: string
  readonly patternTag?: string
  readonly difficulty?: string
  readonly optimalTimeComplexity?: string
  readonly optimalSpaceComplexity?: string
}

export interface ActiveProviderBadge {
  readonly provider: AiProvider
  readonly model: string | null
  readonly fallback: boolean
  readonly reason?: string
}

interface ApiEnvelope<T> {
  readonly success: boolean
  readonly data: T
}

const AI_REQUEST_TIMEOUT_MS = 18_000

const extractApiError = async (response: Response): Promise<string> => {
  try {
    const body = (await response.json()) as { error?: string; message?: string }
    return body.error ?? body.message ?? `Request failed (${response.status})`
  } catch {
    return `Request failed (${response.status})`
  }
}

export const useAiAssistant = (problemId: string) => {
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [selectedProvider, setSelectedProvider] = useState<AiProvider>('auto')
  const [activeBadge, setActiveBadge] = useState<ActiveProviderBadge | null>(null)
  const [isLoadingStatus, setIsLoadingStatus] = useState(false)
  const [isLoadingSocratic, setIsLoadingSocratic] = useState(false)
  const [isLoadingPitch, setIsLoadingPitch] = useState(false)
  const [isLoadingReview, setIsLoadingReview] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [messages, setMessages] = useState<readonly SocraticMessage[]>([])
  const [pitchResult, setPitchResult] = useState<PitchGradeResponse | null>(null)
  const [reviewResult, setReviewResult] = useState<CodeReviewResponse | null>(null)

  const abortRef = useRef<AbortController | null>(null)

  const cancelInFlight = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
  }, [])

  // Reset per-problem conversation & review state when navigating problems
  useEffect(() => {
    cancelInFlight()
    setMessages([])
    setPitchResult(null)
    setReviewResult(null)
    setError(null)
    return () => cancelInFlight()
  }, [problemId, cancelInFlight])

  const fetchStatus = useCallback(async () => {
    setIsLoadingStatus(true)
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 6_000)
    try {
      const response = await fetch('/api/ai/status', { signal: controller.signal })
      if (!response.ok) return
      const json = (await response.json()) as ApiEnvelope<AiStatus>
      if (json.data) {
        setStatus(json.data)
        setActiveBadge((prev) =>
          prev ?? {
            provider: json.data.defaultProvider,
            model:
              json.data.defaultProvider === 'ollama'
                ? json.data.providers.ollama.model
                : json.data.defaultProvider === 'gemini'
                  ? json.data.providers.gemini.model
                  : null,
            fallback: json.data.defaultProvider === 'fallback',
          },
        )
      }
    } catch {
      // Status probe is best-effort; UI still works with fallback
    } finally {
      window.clearTimeout(timer)
      setIsLoadingStatus(false)
    }
  }, [])

  useEffect(() => {
    void fetchStatus()
  }, [fetchStatus])

  const postAi = useCallback(
    async <T,>(path: string, body: Record<string, unknown>): Promise<T | null> => {
      cancelInFlight()
      const controller = new AbortController()
      abortRef.current = controller
      const timer = window.setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS)
      setError(null)

      try {
        const response = await fetch(path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        })

        if (!response.ok) {
          setError(await extractApiError(response))
          return null
        }

        const json = (await response.json()) as ApiEnvelope<T>
        return json.data
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setError('AI request timed out or was cancelled. Please try again.')
        } else {
          setError('Unable to reach the AI endpoint. Check your connection and retry.')
        }
        return null
      } finally {
        window.clearTimeout(timer)
        if (abortRef.current === controller) {
          abortRef.current = null
        }
      }
    },
    [cancelInFlight],
  )

  const askSocratic = useCallback(
    async (
      context: ProblemAiContext,
      userMessage: string,
      hintLevel: 1 | 2 | 3,
      codeSnippet?: string,
      consentToSendCode = false,
    ): Promise<SocraticResponse | null> => {
      const trimmed = userMessage.trim()
      if (!trimmed) return null

      const historyPayload = messages.slice(-10).map((msg) => ({
        role: msg.role,
        content: msg.content,
      }))

      setMessages((prev) => [...prev, { role: 'user', content: trimmed }])
      setIsLoadingSocratic(true)

      try {
        const data = await postAi<SocraticResponse>('/api/ai/socratic', {
          problemId: context.problemId,
          problemTitle: context.problemTitle,
          problemDescription: context.problemDescription,
          patternTag: context.patternTag,
          difficulty: context.difficulty,
          userMessage: trimmed,
          history: historyPayload,
          hintLevel,
          ...(codeSnippet && consentToSendCode ? { codeSnippet, consentToSendCode: true } : { consentToSendCode: false }),
          provider: selectedProvider,
        })

        if (!data) return null

        setActiveBadge({
          provider: data.provider,
          model: data.model,
          fallback: data.fallback,
          reason: data.fallbackReason,
        })

        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: data.reply,
            followUpQuestion: data.followUpQuestion,
            nudgeLevel: data.nudgeLevel,
            guardrailTriggered: data.guardrailTriggered,
            provider: data.provider,
            model: data.model,
            fallback: data.fallback,
          },
        ])
        return data
      } finally {
        setIsLoadingSocratic(false)
      }
    },
    [messages, postAi, selectedProvider],
  )

  const gradePitch = useCallback(
    async (context: ProblemAiContext, pitch: string): Promise<PitchGradeResponse | null> => {
      const trimmed = pitch.trim()
      if (trimmed.length < 10) {
        setError('Write at least 10 characters explaining your approach before grading.')
        return null
      }

      setIsLoadingPitch(true)
      try {
        const data = await postAi<PitchGradeResponse>('/api/ai/pitch-grade', {
          problemId: context.problemId,
          problemTitle: context.problemTitle,
          problemDescription: context.problemDescription,
          patternTag: context.patternTag,
          difficulty: context.difficulty,
          optimalTimeComplexity: context.optimalTimeComplexity,
          optimalSpaceComplexity: context.optimalSpaceComplexity,
          pitch: trimmed,
          provider: selectedProvider,
        })

        if (!data) return null

        setPitchResult(data)
        setActiveBadge({
          provider: data.provider,
          model: data.model,
          fallback: data.fallback,
          reason: data.fallbackReason,
        })
        return data
      } finally {
        setIsLoadingPitch(false)
      }
    },
    [postAi, selectedProvider],
  )

  const reviewCode = useCallback(
    async (
      context: ProblemAiContext,
      code: string,
      meta: { accepted: boolean; executionTimeMs?: number; memoryUsageMb?: number; consentToSendCode?: boolean },
    ): Promise<CodeReviewResponse | null> => {
      if (!code.trim()) {
        setError('Your editor is empty. Write a solution before requesting a review.')
        return null
      }

      setIsLoadingReview(true)
      try {
        const data = await postAi<CodeReviewResponse>('/api/ai/code-review', {
          problemId: context.problemId,
          problemTitle: context.problemTitle,
          problemDescription: context.problemDescription,
          patternTag: context.patternTag,
          difficulty: context.difficulty,
          optimalTimeComplexity: context.optimalTimeComplexity,
          optimalSpaceComplexity: context.optimalSpaceComplexity,
          code,
          accepted: meta.accepted,
          consentToSendCode: meta.consentToSendCode ?? true,
          ...(meta.executionTimeMs !== undefined ? { executionTimeMs: meta.executionTimeMs } : {}),
          ...(meta.memoryUsageMb !== undefined ? { memoryUsageMb: meta.memoryUsageMb } : {}),
          provider: selectedProvider,
        })

        if (!data) return null

        setReviewResult(data)
        setActiveBadge({
          provider: data.provider,
          model: data.model,
          fallback: data.fallback,
          reason: data.fallbackReason,
        })
        return data
      } finally {
        setIsLoadingReview(false)
      }
    },
    [postAi, selectedProvider],
  )

  const clearConversation = useCallback(() => {
    setMessages([])
    setError(null)
  }, [])

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  return {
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
    cancelInFlight,
  }
}
