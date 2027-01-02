import { logger } from '../config/logger'
import {
  CodeReviewPayloadSchema,
  PitchGradePayloadSchema,
  type AiProvider,
  type AiStatusResponse,
  type CodeReviewRequestInput,
  type CodeReviewResponse,
  type PitchGradeRequestInput,
  type PitchGradeResponse,
  type SocraticMessage,
  type SocraticRequestInput,
  type SocraticResponse,
} from '../types/schemas/aiSchemas'

const DEFAULT_OLLAMA_BASE_URL = 'http://192.168.0.34:11434'
const DEFAULT_OLLAMA_MODEL = 'qwen2.5-coder:7b'
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash'
const DEFAULT_AI_TIMEOUT_MS = 12_000
const DEFAULT_OLLAMA_PROBE_TIMEOUT_MS = 1_500
const DEFAULT_OLLAMA_AUTO_TIMEOUT_MS = 4_500

interface ResolvedAiConfig {
  readonly ollamaBaseUrl: string
  readonly ollamaModel: string
  readonly geminiApiKey: string | undefined
  readonly geminiModel: string
  readonly timeoutMs: number
}

interface ChatMessage {
  readonly role: 'system' | 'user' | 'assistant'
  readonly content: string
}

interface LlmCallResult {
  readonly text: string
  readonly provider: Exclude<AiProvider, 'auto' | 'fallback'>
  readonly model: string
}

interface RoutedResult {
  readonly ok: true
  readonly result: LlmCallResult
}

interface RoutedFailure {
  readonly ok: false
  readonly reason: string
}

const clampTimeoutMs = (raw: string | undefined, fallback: number): number => {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback
  return Math.max(250, Math.min(25_000, Math.floor(parsed)))
}

const normalizeBaseUrl = (raw: string | undefined, fallback: string): string => {
  const value = (raw ?? '').trim() || fallback
  return value.replace(/\/+$/, '')
}

const extractSafeHost = (baseUrl: string): string | null => {
  try {
    const parsed = new URL(baseUrl)
    return parsed.host || null
  } catch {
    return null
  }
}

export const resolveAiConfig = (): ResolvedAiConfig => {
  const geminiKeyRaw = (process.env.GEMINI_API_KEY ?? '').trim()
  return {
    ollamaBaseUrl: normalizeBaseUrl(process.env.OLLAMA_BASE_URL, DEFAULT_OLLAMA_BASE_URL),
    ollamaModel: (process.env.OLLAMA_MODEL ?? '').trim() || DEFAULT_OLLAMA_MODEL,
    geminiApiKey: geminiKeyRaw.length > 0 ? geminiKeyRaw : undefined,
    geminiModel: (process.env.GEMINI_MODEL ?? '').trim() || DEFAULT_GEMINI_MODEL,
    timeoutMs: clampTimeoutMs(process.env.AI_TIMEOUT_MS, DEFAULT_AI_TIMEOUT_MS),
  }
}

const createTimeoutSignal = (
  timeoutMs: number,
  externalSignal?: AbortSignal,
): { signal: AbortSignal; cleanup: () => void } => {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort(new Error(`AI provider request timed out after ${timeoutMs}ms`))
  }, timeoutMs)

  const onExternalAbort = () => controller.abort(externalSignal?.reason ?? new Error('Aborted'))
  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort()
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    },
  }
}

const describeError = (err: unknown): string => {
  if (err instanceof Error) {
    if (err.name === 'AbortError' || /timed out/i.test(err.message)) {
      return 'Provider request timed out'
    }
    return err.message.slice(0, 120)
  }
  return 'Provider unavailable'
}

const callOllamaChat = async (
  config: ResolvedAiConfig,
  messages: readonly ChatMessage[],
  options: { timeoutMs: number; jsonMode: boolean; temperature: number; signal?: AbortSignal },
): Promise<LlmCallResult> => {
  const { signal, cleanup } = createTimeoutSignal(options.timeoutMs, options.signal)
  try {
    const response = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.ollamaModel,
        messages,
        stream: false,
        ...(options.jsonMode ? { format: 'json' } : {}),
        options: {
          temperature: options.temperature,
        },
      }),
      signal,
    })

    if (!response.ok) {
      throw new Error(`Ollama returned HTTP ${response.status}`)
    }

    const payload = (await response.json()) as {
      message?: { content?: unknown }
      response?: unknown
    }
    const text =
      typeof payload.message?.content === 'string'
        ? payload.message.content.trim()
        : typeof payload.response === 'string'
          ? payload.response.trim()
          : ''

    if (!text) {
      throw new Error('Ollama returned an empty response')
    }

    return {
      text,
      provider: 'ollama',
      model: config.ollamaModel,
    }
  } finally {
    cleanup()
  }
}

const callGeminiGenerate = async (
  config: ResolvedAiConfig,
  messages: readonly ChatMessage[],
  options: { timeoutMs: number; jsonMode: boolean; temperature: number; signal?: AbortSignal },
): Promise<LlmCallResult> => {
  if (!config.geminiApiKey) {
    throw new Error('Gemini API key not configured')
  }

  const systemParts = messages
    .filter((m) => m.role === 'system')
    .map((m) => ({ text: m.content }))

  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }))

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent`
  const { signal, cleanup } = createTimeoutSignal(options.timeoutMs, options.signal)
  try {
    // Pass API key via header so it never appears in URLs, logs, or stack traces
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.geminiApiKey,
      },
      body: JSON.stringify({
        ...(systemParts.length > 0 ? { systemInstruction: { parts: systemParts } } : {}),
        contents,
        generationConfig: {
          temperature: options.temperature,
          ...(options.jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      }),
      signal,
    })

    if (!response.ok) {
      throw new Error(`Gemini returned HTTP ${response.status}`)
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: unknown }>
        }
      }>
    }
    const text =
      payload.candidates?.[0]?.content?.parts
        ?.map((part) => (typeof part.text === 'string' ? part.text : ''))
        .join('')
        .trim() ?? ''

    if (!text) {
      throw new Error('Gemini returned an empty response')
    }

    return {
      text,
      provider: 'gemini',
      model: config.geminiModel,
    }
  } finally {
    cleanup()
  }
}

const routeLlmRequest = async (
  requestedProvider: AiProvider,
  messages: readonly ChatMessage[],
  options: { jsonMode: boolean; temperature: number; signal?: AbortSignal },
): Promise<RoutedResult | RoutedFailure> => {
  if (requestedProvider === 'fallback') {
    return { ok: false, reason: 'Offline coaching mode selected' }
  }

  const config = resolveAiConfig()
  const attemptOrder: Array<'ollama' | 'gemini'> =
    requestedProvider === 'ollama'
      ? ['ollama']
      : requestedProvider === 'gemini'
        ? ['gemini']
        : config.geminiApiKey
          ? ['ollama', 'gemini']
          : ['ollama']

  const failures: string[] = []

  for (const candidate of attemptOrder) {
    if (options.signal?.aborted) {
      return { ok: false, reason: 'Request cancelled' }
    }

    if (candidate === 'gemini' && !config.geminiApiKey) {
      failures.push('gemini: not configured')
      continue
    }

    try {
      const candidateTimeoutMs =
        candidate === 'ollama' && requestedProvider === 'auto' && Boolean(config.geminiApiKey)
          ? Math.min(config.timeoutMs, DEFAULT_OLLAMA_AUTO_TIMEOUT_MS)
          : config.timeoutMs

      const result =
        candidate === 'ollama'
          ? await callOllamaChat(config, messages, { ...options, timeoutMs: candidateTimeoutMs })
          : await callGeminiGenerate(config, messages, { ...options, timeoutMs: candidateTimeoutMs })

      return { ok: true, result }
    } catch (err) {
      const reason = describeError(err)
      failures.push(`${candidate}: ${reason}`)
      logger.warn({ provider: candidate, reason }, 'AI provider call failed, trying next option')
    }
  }

  return {
    ok: false,
    reason: failures.length > 0 ? failures.join(' | ') : 'No AI provider reachable',
  }
}

export const extractJsonObject = (rawText: string): unknown => {
  const trimmed = rawText.trim()
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenceMatch?.[1]?.trim() ?? trimmed

  try {
    return JSON.parse(candidate)
  } catch {
    const start = candidate.indexOf('{')
    const end = candidate.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1))
    }
    throw new Error('Response did not contain valid JSON')
  }
}

const FENCED_CODE_BLOCK_RE = /```[\s\S]*?```/g
const FUNCTION_SIGNATURE_RE =
  /\b(?:function\s+[a-zA-Z_$][\w$]*\s*\(|(?:const|let|var)\s+[a-zA-Z_$][\w$]*\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[a-zA-Z_$][\w$]*\s*=>))/
const CODE_STATEMENT_RE =
  /(?:^\s*(?:const|let|var|for|while|if|else|return|switch|class|export|function)\b|[;{}]\s*$)/m

const countNonEmptyLines = (text: string): number =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean).length

const looksLikeCodeDump = (text: string): boolean => {
  const blocks = text.match(FENCED_CODE_BLOCK_RE) ?? []
  let totalFencedChars = 0

  for (const block of blocks) {
    const inner = block.replace(/^```[a-zA-Z0-9_-]*\s*/, '').replace(/```$/, '').trim()
    totalFencedChars += inner.length
    const lines = countNonEmptyLines(inner)
    if (lines >= 4) return true
    if (inner.length >= 140) return true
    if (FUNCTION_SIGNATURE_RE.test(inner) && /\breturn\b/.test(inner)) return true
    if (/\b(?:for|while)\s*\(/.test(inner) && inner.includes('{') && inner.includes('}')) return true
  }

  if (totalFencedChars >= 180) return true

  // Also detect unfenced multi-line JS function dumps
  const withoutFences = text.replace(FENCED_CODE_BLOCK_RE, '\n')
  const rawLines = withoutFences
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  if (FUNCTION_SIGNATURE_RE.test(withoutFences) && /\breturn\b/.test(withoutFences) && rawLines.length >= 4) {
    return true
  }

  const codeLikeLines = rawLines.filter((line) => CODE_STATEMENT_RE.test(line))
  if (codeLikeLines.length >= 5) return true

  return false
}

const buildGuardrailReplacement = (hintLevel: number, patternTag?: string): {
  reply: string
  followUpQuestion: string
} => {
  const patternHint = patternTag ? `the "${patternTag}" pattern` : 'your core data structure'
  if (hintLevel <= 1) {
    return {
      reply:
        "I held back a code dump to keep this interview-realistic. Let's reason through the invariant first instead of jumping to implementation.",
      followUpQuestion: `In plain English, what state do you need to track across iterations when applying ${patternHint}?`,
    }
  }
  if (hintLevel === 2) {
    return {
      reply: `I stripped out a full code snippet so you stay in the driver's seat. Focus on the decision rule inside a single step of ${patternHint} before writing code.`,
      followUpQuestion:
        'At each element, what exact condition tells you to update your best answer, advance a pointer, or store a value?',
    }
  }
  return {
    reply:
      "I blocked a full solution snippet to protect your practice. Break your approach into 3 short bullets: (1) initial state, (2) per-iteration transition, and (3) loop exit/return condition.",
    followUpQuestion:
      'Which of those three bullets feels least certain right now, and how would you trace it on the smallest non-empty example?',
  }
}

const extractFollowUpQuestion = (text: string, fallbackQuestion: string): string => {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
  const lastQuestion = [...sentences].reverse().find((sentence) => sentence.endsWith('?'))
  return lastQuestion ?? fallbackQuestion
}

/**
 * Socratic guardrail sanitizer: strips or replaces any full code dumps / solution leaks
 * returned by an LLM so the coach strictly guides with questions and nudges.
 */
export const sanitizeSocraticOutput = (
  rawReply: string,
  hintLevel: number,
  patternTag?: string,
): { reply: string; followUpQuestion: string; guardrailTriggered: boolean } => {
  const trimmed = rawReply.trim()
  if (!trimmed || looksLikeCodeDump(trimmed)) {
    const replacement = buildGuardrailReplacement(hintLevel, patternTag)
    return { ...replacement, guardrailTriggered: true }
  }

  // Strip any leftover small fenced block just to keep coaching concise and non-copy-pasteable
  const hadSmallFence = FENCED_CODE_BLOCK_RE.test(trimmed)
  const cleaned = trimmed
    .replace(FENCED_CODE_BLOCK_RE, ' [code snippet withheld] ')
    .replace(/\s{2,}/g, ' ')
    .trim()

  const defaultQuestion =
    'What edge case or invariant would you verify next before running your code?'
  return {
    reply: cleaned || buildGuardrailReplacement(hintLevel, patternTag).reply,
    followUpQuestion: extractFollowUpQuestion(cleaned, defaultQuestion),
    guardrailTriggered: hadSmallFence,
  }
}

const buildProblemContextBlock = (input: {
  problemId: string
  problemTitle?: string
  problemDescription?: string
  patternTag?: string
  difficulty?: string
  optimalTimeComplexity?: string
  optimalSpaceComplexity?: string
}): string => {
  const lines = [`Problem ID: ${input.problemId}`]
  if (input.problemTitle) lines.push(`Title: ${input.problemTitle}`)
  if (input.difficulty) lines.push(`Difficulty: ${input.difficulty}`)
  if (input.patternTag) lines.push(`Pattern: ${input.patternTag}`)
  if (input.optimalTimeComplexity) lines.push(`Target Time: ${input.optimalTimeComplexity}`)
  if (input.optimalSpaceComplexity) lines.push(`Target Space: ${input.optimalSpaceComplexity}`)
  if (input.problemDescription) {
    lines.push(`Description: ${input.problemDescription.slice(0, 2500)}`)
  }
  return lines.join('\n')
}

const buildSocraticFallback = (
  input: SocraticRequestInput,
  reason: string,
): SocraticResponse => {
  const msg = input.userMessage.toLowerCase()
  const pattern = input.patternTag ? input.patternTag : 'the underlying iteration pattern'
  const title = input.problemTitle ?? input.problemId

  let reply: string
  let followUpQuestion: string

  if (/edge|corner|empty|null|duplicate|negative/.test(msg)) {
    reply = `Good instinct to pressure-test edge cases for ${title}. Check what happens with empty input, a single element, all-identical values, and boundary indices before committing to a loop condition.`
    followUpQuestion =
      'Which single edge case would most likely break a naive loop invariant here, and what should your function return for it?'
  } else if (/complex|big.?o|time|space|optim|fast|slow/.test(msg)) {
    reply = `To move past a brute-force scan on ${title}, ask what work you are recomputing on every iteration. Trading a small amount of state (an index, running aggregate, or hash lookup) often removes the inner loop.`
    followUpQuestion =
      'Inside your inner loop, what question are you asking repeatedly that you could answer in O(1) with extra memory or pointer ordering?'
  } else if (input.hintLevel === 1) {
    reply = `Before writing code for ${title}, lock down the contract and a tiny dry run. Trace one happy-path input and one tricky input by hand so you can see the exact value that changes each step.`
    followUpQuestion =
      'What are the input constraints and what is the simplest brute-force approach you could describe in one sentence?'
  } else if (input.hintLevel === 2) {
    reply = `Consider how ${pattern} narrows what you need to inspect on each step. Keep track of one invariant that stays true before and after every iteration.`
    followUpQuestion =
      'If you only get to keep 2–3 state variables while scanning the input once, what would each variable represent?'
  } else {
    reply = `Let's structure the solution without writing it out yet: (1) initialize your minimal tracking state, (2) decide the update rule inside the loop, and (3) confirm the exact return value after the loop ends.`
    followUpQuestion =
      'Walk through step (2) on the smallest non-trivial example — when do you update your answer versus skip?'
  }

  return {
    reply,
    nudgeLevel: input.hintLevel,
    followUpQuestion,
    guardrailTriggered: false,
    provider: 'fallback',
    model: null,
    fallback: true,
    fallbackReason: reason,
  }
}

export const askSocraticCoach = async (
  input: SocraticRequestInput,
  signal?: AbortSignal,
): Promise<SocraticResponse> => {
  const systemPrompt = [
    'You are a strict FAANG technical interviewer and Socratic JavaScript coach.',
    'Rules (NON-NEGOTIABLE):',
    '- NEVER provide a full solution, complete function, or copy-pasteable code block.',
    '- Do NOT write fenced code blocks (no triple backticks).',
    '- Keep your response concise (2-4 sentences) and end with ONE sharp clarifying question.',
    `- Current nudge level: ${input.hintLevel}/3 (1=clarifying questions, 2=pattern/invariant hint, 3=high-level step outline without code).`,
    'Context:',
    buildProblemContextBlock(input),
  ].join('\n')

  const recentHistory: ChatMessage[] = (input.history ?? []).slice(-10).map((m: SocraticMessage) => ({
    role: m.role,
    content: m.content,
  }))

  const userContent = input.codeSnippet
    ? `${input.userMessage}\n\n(Optional draft code shared explicitly by candidate for targeted coaching — do not rewrite it:)\n${input.codeSnippet.slice(0, 3000)}`
    : input.userMessage

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...recentHistory,
    { role: 'user', content: userContent },
  ]

  const effectiveProvider: AiProvider =
    input.consentToSendCode === false && Boolean(input.codeSnippet) ? 'fallback' : input.provider
  const routed = await routeLlmRequest(effectiveProvider, messages, {
    jsonMode: false,
    temperature: 0.4,
    signal,
  })

  if (!routed.ok) {
    return buildSocraticFallback(input, routed.reason)
  }

  const sanitized = sanitizeSocraticOutput(routed.result.text, input.hintLevel, input.patternTag)
  return {
    reply: sanitized.reply,
    nudgeLevel: input.hintLevel,
    followUpQuestion: sanitized.followUpQuestion,
    guardrailTriggered: sanitized.guardrailTriggered,
    provider: routed.result.provider,
    model: routed.result.model,
    fallback: false,
  }
}

const buildPitchFallback = (
  input: PitchGradeRequestInput,
  reason: string,
): PitchGradeResponse => {
  const pitch = input.pitch.trim()
  const lower = pitch.toLowerCase()
  const wordCount = pitch.split(/\s+/).filter(Boolean).length

  const mentionsDataStructure =
    /\b(map|hashmap|hash map|set|array|stack|queue|heap|pointer|pointers|window|object|dict|dp|memo|cache|binary search|sort)\b/.test(
      lower,
    )
  const mentionsComplexity =
    /\bo\s*\([^)]+\)|\btime\b|\bspace\b|\blinear\b|\bconstant\b|\blogarithmic\b|\bquadratic\b/.test(
      lower,
    )
  const mentionsEdgeCase =
    /\bedge|empty|null|undefined|duplicate|single|negative|bound|overflow|zero\b/.test(lower)
  const mentionsInvariantOrStep =
    /\bthen\b|\biterate|loop|scan|update|maintain|track|compare|move|shrink|expand|return\b/.test(
      lower,
    )

  let score = 3
  if (wordCount >= 18 && wordCount <= 120) score += 2
  else if (wordCount >= 10) score += 1
  if (mentionsDataStructure) score += 2
  if (mentionsComplexity) score += 1
  if (mentionsEdgeCase) score += 1
  if (mentionsInvariantOrStep) score += 1
  score = Math.max(1, Math.min(10, score))

  const strengths: string[] = []
  const potentialFlaws: string[] = []

  if (mentionsDataStructure) {
    strengths.push('Names a concrete data structure or algorithmic pattern to anchor the approach.')
  } else {
    potentialFlaws.push('Does not explicitly name the data structure or pattern driving the algorithm.')
  }

  if (mentionsInvariantOrStep) {
    strengths.push('Outlines the step-by-step iteration flow clearly enough to start dry-running.')
  } else {
    potentialFlaws.push('Missing the exact per-step transition or stopping condition inside the loop.')
  }

  if (mentionsComplexity) {
    strengths.push('Calls out runtime or memory complexity trade-offs up front.')
  } else {
    potentialFlaws.push('Does not state expected Big-O time and space complexity.')
  }

  if (!mentionsEdgeCase) {
    potentialFlaws.push('Does not address edge cases (empty input, duplicates, or boundary indices).')
  } else {
    strengths.push('Anticipates edge cases before jumping into code.')
  }

  if (wordCount > 140) {
    potentialFlaws.push('Pitch runs long for an interview opener — tighten it to 2–3 crisp sentences.')
  }

  if (strengths.length === 0) {
    strengths.push('Attempted to verbalize an approach before coding, which builds interview communication.')
  }
  if (potentialFlaws.length === 0) {
    potentialFlaws.push('Double-check your loop invariant with a small concrete example before coding.')
  }

  return {
    clarityScore: score,
    summary: `Heuristic pitch review (AI offline): scored ${score}/10 based on pattern clarity, step logic, complexity, and edge-case coverage.`,
    strengths: strengths.slice(0, 4),
    potentialFlaws: potentialFlaws.slice(0, 4),
    clarifyingQuestion: mentionsEdgeCase
      ? 'What is the exact invariant that guarantees you never skip a valid answer?'
      : 'How does your approach behave on an empty input, a single element, or duplicate values?',
    suggestedNextStep:
      input.optimalTimeComplexity && !mentionsComplexity
        ? `Revise your pitch to mention expected time/space (target around ${input.optimalTimeComplexity}) and trace one small example.`
        : 'Dry-run your pitch on the example input by hand, tracking each state variable before typing code.',
    provider: 'fallback',
    model: null,
    fallback: true,
    fallbackReason: reason,
  }
}

export const gradeApproachPitch = async (
  input: PitchGradeRequestInput,
  signal?: AbortSignal,
): Promise<PitchGradeResponse> => {
  const systemPrompt = [
    'You are a FAANG coding interviewer evaluating a candidate\'s 2-3 sentence approach pitch BEFORE they write code.',
    'Do NOT write a full code solution.',
    'Return ONLY valid JSON matching this exact shape:',
    '{',
    '  "clarityScore": <integer 1-10>,',
    '  "summary": "<1-2 sentence assessment>",',
    '  "strengths": ["<concise strength>"],',
    '  "potentialFlaws": ["<concise flaw or gap>"],',
    '  "clarifyingQuestion": "<one sharp interviewer question>",',
    '  "suggestedNextStep": "<one concrete next step>"',
    '}',
    'Context:',
    buildProblemContextBlock(input),
  ].join('\n')

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Candidate approach pitch:\n${input.pitch}` },
  ]

  const routed = await routeLlmRequest(input.provider, messages, {
    jsonMode: true,
    temperature: 0.2,
    signal,
  })

  if (!routed.ok) {
    return buildPitchFallback(input, routed.reason)
  }

  try {
    const rawJson = extractJsonObject(routed.result.text)
    const parsed = PitchGradePayloadSchema.safeParse(rawJson)
    if (!parsed.success) {
      logger.warn({ provider: routed.result.provider }, 'Pitch grade JSON failed schema validation')
      return buildPitchFallback(input, 'Model returned an unexpected JSON shape')
    }
    return {
      ...parsed.data,
      provider: routed.result.provider,
      model: routed.result.model,
      fallback: false,
    }
  } catch {
    logger.warn({ provider: routed.result.provider }, 'Pitch grade response was malformed JSON')
    return buildPitchFallback(input, 'Model returned malformed JSON')
  }
}

const buildCodeReviewFallback = (
  input: CodeReviewRequestInput,
  reason: string,
): CodeReviewResponse => {
  const code = input.code
  const lines = code.split('\n').filter((line) => line.trim().length > 0)
  const loopMatches = code.match(/\b(for|while)\s*\(/g) ?? []
  const hasNestedLoop =
    /\b(?:for|while)\s*\([^)]*\)\s*\{[\s\S]{0,600}\b(?:for|while)\s*\(/.test(code)
  const usesMapOrSet = /\bnew\s+(?:Map|Set)\b/.test(code)
  const usesVar = /\bvar\s+[a-zA-Z_$]/.test(code)
  const usesLooseEq = /[^=!]==[^=]|[^!]!=[^=]/.test(code)
  const usesSortWithoutComparator = /\.sort\s*\(\s*\)/.test(code)
  const hasEarlyReturn = /\bif\s*\([^)]*(?:\.length\s*(?:===?|<=|<)\s*[01]|!\s*[a-zA-Z_$])[^)]*\)\s*return\b/.test(
    code,
  )
  const singleLetterVars = [
    ...new Set(
      [...code.matchAll(/\b(?:const|let|var)\s+([a-zA-Z])\s*=/g)]
        .map((match) => match[1])
        .filter((name): name is string => Boolean(name && !['i', 'j', 'k'].includes(name))),
    ),
  ]

  let readabilityScore = 8
  const readabilityNotes: string[] = []
  const variableNaming: string[] = []
  const missedEdgeCases: string[] = []
  const concreteImprovements: string[] = []

  if (usesVar) {
    readabilityScore -= 1
    readabilityNotes.push('Uses function-scoped `var` instead of block-scoped `const`/`let`.')
    concreteImprovements.push('Replace `var` declarations with `const` by default and `let` only when reassigned.')
  } else {
    readabilityNotes.push('Uses modern block-scoped declarations cleanly.')
  }

  if (usesLooseEq) {
    readabilityScore -= 1
    readabilityNotes.push('Uses loose equality (`==` / `!=`), which can trigger subtle JS type coercion.')
    concreteImprovements.push('Switch loose equality checks to strict `===` / `!==`.')
  }

  if (lines.length > 45) {
    readabilityScore -= 1
    readabilityNotes.push(`Solution spans ${lines.length} non-empty lines — check if a helper function improves scanability.`)
  } else {
    readabilityNotes.push(`Compact structure (${lines.length} non-empty lines) that is easy to scan in an interview.`)
  }

  if (singleLetterVars.length > 0) {
    readabilityScore -= 1
    variableNaming.push(
      `Consider descriptive names for single-letter variable(s): ${singleLetterVars.slice(0, 4).join(', ')}.`,
    )
    concreteImprovements.push(
      `Rename ${singleLetterVars.slice(0, 3).join(', ')} to reflect domain meaning (e.g., \`seen\`, \`left\`, \`windowSum\`).`,
    )
  } else {
    variableNaming.push('Variable names look readable aside from standard loop indices.')
  }

  if (!hasEarlyReturn) {
    missedEdgeCases.push('Verify empty/minimal input handling explicitly with an early guard clause.')
  } else {
    missedEdgeCases.push('Includes an early guard clause — still double-check duplicates and extreme boundary values.')
  }

  if (usesSortWithoutComparator) {
    missedEdgeCases.push('`.sort()` without a comparator sorts lexicographically in JS (e.g. `10` before `2`).')
    concreteImprovements.push('Pass an explicit comparator `(a, b) => a - b` when sorting numbers.')
  }

  const estimatedTime = hasNestedLoop
    ? 'O(n²) (nested loop pattern detected)'
    : /\.sort\s*\(/.test(code)
      ? 'O(n log n) (sorting detected)'
      : loopMatches.length > 0
        ? 'O(n) (linear loop detected)'
        : 'O(1) – O(n) (verify built-in helper complexity)'

  const estimatedSpace = usesMapOrSet
    ? 'O(n) (Map/Set auxiliary storage)'
    : 'O(1) auxiliary (verify array/string copies)'

  if (hasNestedLoop && input.optimalTimeComplexity && !input.optimalTimeComplexity.includes('n²') && !input.optimalTimeComplexity.includes('n^2')) {
    concreteImprovements.push(
      `Nested loops may be slower than target ${input.optimalTimeComplexity}; consider a Map/Set or two-pointer pass.`,
    )
  }

  if (concreteImprovements.length === 0) {
    concreteImprovements.push(
      'Walk through time/space trade-offs aloud and test whether any intermediate array allocations can be avoided.',
    )
  }

  return {
    overallSummary:
      'Heuristic post-solve review (AI offline): checked JS conventions, naming clarity, guard clauses, and rough Big-O structure.',
    readabilityScore: Math.max(1, Math.min(10, readabilityScore)),
    readabilityNotes: readabilityNotes.slice(0, 4),
    variableNaming: variableNaming.slice(0, 4),
    missedEdgeCases: missedEdgeCases.slice(0, 4),
    bigOTradeoffs: {
      estimatedTime,
      estimatedSpace,
      assessment: input.optimalTimeComplexity
        ? `Compare your implementation against the problem target (${input.optimalTimeComplexity} time, ${input.optimalSpaceComplexity ?? 'check space'}).`
        : 'Confirm loop bounds and any built-in array methods (`includes`, `indexOf`, `slice`) that may add hidden O(n) work.',
    },
    concreteImprovements: concreteImprovements.slice(0, 4),
    provider: 'fallback',
    model: null,
    fallback: true,
    fallbackReason: reason,
  }
}

export const reviewAcceptedCode = async (
  input: CodeReviewRequestInput,
  signal?: AbortSignal,
): Promise<CodeReviewResponse> => {
  const perfLine =
    input.executionTimeMs !== undefined || input.memoryUsageMb !== undefined
      ? `Runtime: ${input.executionTimeMs ?? 'n/a'}ms, Memory: ${input.memoryUsageMb ?? 'n/a'}MB`
      : 'Runtime/memory metrics not supplied.'

  const systemPrompt = [
    'You are a senior staff engineer conducting a post-solve JavaScript code review.',
    'Evaluate readability, variable naming, missed edge cases, Big-O trade-offs, and concrete improvements.',
    'Return ONLY valid JSON matching this exact shape:',
    '{',
    '  "overallSummary": "<1-2 sentence summary>",',
    '  "readabilityScore": <integer 1-10>,',
    '  "readabilityNotes": ["<note>"],',
    '  "variableNaming": ["<naming feedback>"],',
    '  "missedEdgeCases": ["<edge case to double-check>"],',
    '  "bigOTradeoffs": {',
    '    "estimatedTime": "<e.g. O(n)>",',
    '    "estimatedSpace": "<e.g. O(n)>",',
    '    "assessment": "<trade-off evaluation>"',
    '  },',
    '  "concreteImprovements": ["<actionable improvement>"]',
    '}',
    'Context:',
    buildProblemContextBlock(input),
    `Submission status: ${input.accepted ? 'Accepted' : 'In Progress'}`,
    perfLine,
  ].join('\n')

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Please review this JavaScript solution:\n${input.code.slice(0, 12_000)}` },
  ]

  const effectiveProvider: AiProvider =
    input.consentToSendCode === false ? 'fallback' : input.provider
  const routed = await routeLlmRequest(effectiveProvider, messages, {
    jsonMode: true,
    temperature: 0.2,
    signal,
  })

  if (!routed.ok) {
    return buildCodeReviewFallback(input, routed.reason)
  }

  try {
    const rawJson = extractJsonObject(routed.result.text)
    const parsed = CodeReviewPayloadSchema.safeParse(rawJson)
    if (!parsed.success) {
      logger.warn({ provider: routed.result.provider }, 'Code review JSON failed schema validation')
      return buildCodeReviewFallback(input, 'Model returned an unexpected JSON shape')
    }
    return {
      ...parsed.data,
      provider: routed.result.provider,
      model: routed.result.model,
      fallback: false,
    }
  } catch {
    logger.warn({ provider: routed.result.provider }, 'Code review response was malformed JSON')
    return buildCodeReviewFallback(input, 'Model returned malformed JSON')
  }
}

const probeOllama = async (baseUrl: string): Promise<boolean> => {
  const { signal, cleanup } = createTimeoutSignal(DEFAULT_OLLAMA_PROBE_TIMEOUT_MS)
  try {
    const response = await fetch(`${baseUrl}/api/tags`, { method: 'GET', signal })
    return response.ok
  } catch {
    return false
  } finally {
    cleanup()
  }
}

export const getAiStatus = async (): Promise<AiStatusResponse> => {
  const config = resolveAiConfig()
  const ollamaReachable = await probeOllama(config.ollamaBaseUrl)
  const defaultProvider: AiProvider = ollamaReachable
    ? 'ollama'
    : config.geminiApiKey
      ? 'gemini'
      : 'fallback'

  return {
    defaultProvider,
    socraticGuardrailsEnabled: true,
    providers: {
      ollama: {
        configured: true,
        reachable: ollamaReachable,
        model: config.ollamaModel,
        baseUrlHost: extractSafeHost(config.ollamaBaseUrl),
      },
      gemini: {
        configured: Boolean(config.geminiApiKey),
        model: config.geminiModel,
      },
      fallback: {
        configured: true,
      },
    },
  }
}
