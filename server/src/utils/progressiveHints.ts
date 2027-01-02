import { dateAfter, practiceDate } from './daily'
import { canUseFeatureInMode, resolveCorePracticeMode, type CorePracticeMode } from './practiceModes'
import type { HelpTimelineEvent } from './attemptHistory'
import type { Bb02HelpLevel } from './bb02Contract'

export const PROGRESSIVE_HINT_KINDS = [
  'guiding_question',
  'concept',
  'api_pointer',
  'pseudocode',
  'worked_solution',
] as const

export type ProgressiveHintKind = (typeof PROGRESSIVE_HINT_KINDS)[number]
export type ProgressiveHintLevel = 1 | 2 | 3 | 4 | 5
export type SolutionUnlockReason = 'submitted' | 'gave_up' | 'solved'

export interface ProgressiveHintAuthorStep {
  level: ProgressiveHintLevel
  kind: ProgressiveHintKind
  title?: string
  content: string
}

export interface ProgressiveHintStep {
  level: ProgressiveHintLevel
  kind: ProgressiveHintKind
  title: string
  content: string
  helpLevel: Bb02HelpLevel
  authored: boolean
  gatedOnAttempt: boolean
}

export interface ProgressiveHintProblemInput {
  id: string
  title?: string | null
  description?: string | null
  patternTag?: string | null
  patternExplanation?: string | null
  whatShouldHappen?: ReadonlyArray<string | { text: string; pattern?: string }> | null
  skeletonHint?: string | null
  solution?: string | null
  approaches?: ReadonlyArray<{
    name?: string | null
    intuition?: string | null
    code?: string | null
    keyInvariant?: string | null
  }> | null
  functionName?: string | null
  optimalTimeComplexity?: string | null
  optimalSpaceComplexity?: string | null
  complexityExplanation?: string | null
  progressiveHints?: ReadonlyArray<ProgressiveHintAuthorStep> | null
}

export interface ProgressiveHintMetadataStep {
  level: ProgressiveHintLevel
  kind: ProgressiveHintKind
  title: string
  helpLevel: Bb02HelpLevel
  authored: boolean
  gatedOnAttempt: boolean
  requiresSubmissionOrGiveUp: boolean
}

export const HINT_STEP_DEFAULTS: Readonly<
  Record<ProgressiveHintLevel, { kind: ProgressiveHintKind; title: string; helpLevel: Bb02HelpLevel }>
> = {
  1: { kind: 'guiding_question', title: 'Guiding Question', helpLevel: 'hint' },
  2: { kind: 'concept', title: 'Concept & Invariant', helpLevel: 'hint' },
  3: { kind: 'api_pointer', title: 'API / Method Pointer', helpLevel: 'hint' },
  4: { kind: 'pseudocode', title: 'Pseudocode Outline', helpLevel: 'hint' },
  5: { kind: 'worked_solution', title: 'Final Worked Solution', helpLevel: 'solution' },
}

const API_PATTERNS: ReadonlyArray<{ regex: RegExp; label: string; tip: string }> = [
  { regex: /\bnew\s+Map\b/, label: 'Map', tip: 'Use `Map` (`get`, `set`, `has`) for O(1) key lookups without prototype collisions.' },
  { regex: /\bnew\s+Set\b/, label: 'Set', tip: 'Use `Set` (`add`, `has`, `size`) to track seen values or deduplicate in O(1) average time.' },
  { regex: /\.reduce\s*\(/, label: 'Array.prototype.reduce', tip: 'Use `.reduce((acc, item) => ..., initial)` to fold elements into a single accumulated value.' },
  { regex: /\.filter\s*\(/, label: 'Array.prototype.filter', tip: 'Use `.filter(predicate)` when you only want elements matching a condition.' },
  { regex: /\.map\s*\(/, label: 'Array.prototype.map', tip: 'Use `.map(transform)` to build a new array of equal length without mutating input.' },
  { regex: /\.sort\s*\(/, label: 'Array.prototype.sort', tip: 'Remember `.sort((a, b) => a - b)` needs a numeric comparator in JavaScript.' },
  { regex: /\.slice\s*\(/, label: 'Array.prototype.slice', tip: 'Use `.slice(start, end)` to extract a shallow sub-range without mutating the source.' },
  { regex: /\.splice\s*\(/, label: 'Array.prototype.splice', tip: 'Note `.splice()` mutates in place; prefer index pointers or `.slice()` if immutability matters.' },
  { regex: /\bObject\.entries\b/, label: 'Object.entries', tip: 'Use `Object.entries(obj)` to iterate `[key, value]` pairs cleanly.' },
  { regex: /\bObject\.keys\b/, label: 'Object.keys', tip: 'Use `Object.keys(obj)` to iterate own enumerable property names.' },
  { regex: /\bMath\.(?:max|min|floor|ceil|abs)\b/, label: 'Math utilities', tip: 'Use `Math.max` / `Math.min` / `Math.floor` / `Math.abs` to keep boundary updates clear.' },
  { regex: /\bwhile\s*\(/, label: 'while loop', tip: 'A `while` loop fits pointer convergence (`left < right`) or dynamic window shrinking.' },
  { regex: /\bfor\s*\(\s*(?:let|const)\s+\w+\s+of\b/, label: 'for...of', tip: 'Use `for...of` to iterate values directly when you do not need numeric indices.' },
]

const extractLogicStepTexts = (
  steps: ProgressiveHintProblemInput['whatShouldHappen'],
): string[] => {
  if (!Array.isArray(steps)) return []
  return steps
    .map((step) => (typeof step === 'string' ? step.trim() : step?.text?.trim() ?? ''))
    .filter(Boolean)
}

const deriveGuidingQuestion = (problem: ProgressiveHintProblemInput): string => {
  const pattern = (problem.patternTag ?? '').trim()
  const title = (problem.title ?? problem.id).trim()
  const firstStep = extractLogicStepTexts(problem.whatShouldHappen)[0]
  if (firstStep) {
    return `For "${title}", what information must you track on each step so you can satisfy: "${firstStep}"? What edge case (empty input, duplicates, or single item) would break a naive pass?`
  }
  if (pattern) {
    return `For "${title}", which core invariant of "${pattern}" lets you avoid redundant work? What happens on empty or boundary inputs?`
  }
  return `For "${title}", what state do you need to maintain across iterations, and what input boundary should you check first?`
}

const deriveConceptHint = (problem: ProgressiveHintProblemInput): string => {
  const pattern = (problem.patternTag ?? '').trim()
  const explanation = (problem.patternExplanation ?? '').trim()
  const primaryApproach = problem.approaches?.[0]
  const parts: string[] = []
  if (pattern) parts.push(`Core pattern: ${pattern}.`)
  if (explanation) parts.push(explanation)
  if (primaryApproach?.keyInvariant) parts.push(`Key invariant: ${primaryApproach.keyInvariant}`)
  if (primaryApproach?.intuition && parts.length < 3) parts.push(primaryApproach.intuition)
  if (problem.optimalTimeComplexity || problem.optimalSpaceComplexity) {
    parts.push(
      `Target complexity: ${problem.optimalTimeComplexity ?? 'O(n)'} time, ${problem.optimalSpaceComplexity ?? 'O(1)'} space.`,
    )
  }
  return parts.length > 0
    ? parts.join(' ')
    : 'Identify the single invariant that remains true after every loop iteration, and check how each element updates it.'
}

const deriveApiPointer = (problem: ProgressiveHintProblemInput): string => {
  const corpus = [
    problem.solution ?? '',
    problem.skeletonHint ?? '',
    problem.approaches?.map((a) => a.code ?? '').join('\n') ?? '',
  ].join('\n')

  const matched = API_PATTERNS.filter((entry) => entry.regex.test(corpus)).slice(0, 3)
  if (matched.length > 0) {
    return matched.map((m) => `• ${m.label}: ${m.tip}`).join('\n')
  }
  if (problem.skeletonHint?.trim()) {
    return `Consider this API/structure pointer:\n${problem.skeletonHint.trim()}`
  }
  return 'Use standard indexed `for` loops, early guard returns, and strict equality (`===` / `!==`). Consider a `Map` or `Set` if you catch yourself scanning repeatedly.'
}

const derivePseudocode = (problem: ProgressiveHintProblemInput): string => {
  const steps = extractLogicStepTexts(problem.whatShouldHappen)
  if (steps.length > 0) {
    const lines = [
      `function ${problem.functionName?.trim() || 'solve'}(input):`,
      '  1. Guard against empty or invalid edge-case input.',
      ...steps.slice(0, 6).map((s, idx) => `  ${idx + 2}. ${s}`),
      `  ${Math.min(steps.length, 6) + 2}. Return the accumulated result.`,
    ]
    return lines.join('\n')
  }
  if (problem.skeletonHint?.trim()) {
    return problem.skeletonHint.trim()
  }
  return [
    `function ${problem.functionName?.trim() || 'solve'}(input):`,
    '  1. Handle base/empty cases explicitly.',
    '  2. Initialize your tracking state (accumulator, pointers, or Map/Set).',
    '  3. Iterate once while preserving the loop invariant.',
    '  4. Return the final computed value.',
  ].join('\n')
}

const deriveWorkedSolution = (problem: ProgressiveHintProblemInput): string => {
  const primaryApproach = problem.approaches && problem.approaches.length > 0
    ? problem.approaches[problem.approaches.length - 1]
    : undefined
  const code = (primaryApproach?.code ?? problem.solution ?? '').trim()
  const parts: string[] = []
  if (primaryApproach?.name) parts.push(`Approach: ${primaryApproach.name}`)
  if (primaryApproach?.intuition) parts.push(primaryApproach.intuition)
  if (problem.complexityExplanation?.trim()) {
    parts.push(`Complexity: ${problem.complexityExplanation.trim()}`)
  } else if (problem.optimalTimeComplexity || problem.optimalSpaceComplexity) {
    parts.push(
      `Complexity: ${problem.optimalTimeComplexity ?? 'O(n)'} time, ${problem.optimalSpaceComplexity ?? 'O(1)'} space.`,
    )
  }
  if (code) {
    parts.push(`\`\`\`js\n${code}\n\`\`\``)
  }
  return parts.length > 0
    ? parts.join('\n\n')
    : 'No worked solution code is attached to this problem yet. Review your logic steps and complexity target to construct one.'
}

export const resolveProgressiveHints = (
  problem: ProgressiveHintProblemInput,
): ProgressiveHintStep[] => {
  const authoredByLevel = new Map<ProgressiveHintLevel, ProgressiveHintAuthorStep>()
  for (const step of problem.progressiveHints ?? []) {
    if (step && step.level >= 1 && step.level <= 5 && typeof step.content === 'string' && step.content.trim()) {
      authoredByLevel.set(step.level, step)
    }
  }

  const builders: Readonly<Record<ProgressiveHintLevel, () => string>> = {
    1: () => deriveGuidingQuestion(problem),
    2: () => deriveConceptHint(problem),
    3: () => deriveApiPointer(problem),
    4: () => derivePseudocode(problem),
    5: () => deriveWorkedSolution(problem),
  }

  return ([1, 2, 3, 4, 5] as const).map((level) => {
    const defaults = HINT_STEP_DEFAULTS[level]
    const authored = authoredByLevel.get(level)
    return {
      level,
      kind: authored?.kind ?? defaults.kind,
      title: authored?.title?.trim() || defaults.title,
      content: authored?.content.trim() || builders[level](),
      helpLevel: level === 5 ? 'solution' : 'hint',
      authored: Boolean(authored),
      gatedOnAttempt: level === 5,
    }
  })
}

export const getProgressiveHintMetadata = (
  problem: ProgressiveHintProblemInput,
): ProgressiveHintMetadataStep[] =>
  resolveProgressiveHints(problem).map((step) => ({
    level: step.level,
    kind: step.kind,
    title: step.title,
    helpLevel: step.helpLevel,
    authored: step.authored,
    gatedOnAttempt: step.gatedOnAttempt,
    requiresSubmissionOrGiveUp: step.level === 5,
  }))

export interface EvaluateHintRevealInput {
  problem: ProgressiveHintProblemInput
  mode?: string | null
  targetLevel: ProgressiveHintLevel
  revealedLevels?: readonly number[]
  firstHintLevel?: ProgressiveHintLevel | null
  firstHintAt?: string | null
  independentAttemptSealedAt?: string | null
  hasRecordedSubmission: boolean
  explicitGiveUp: boolean
  isSolved: boolean
  elapsedMs?: number
  nowIso?: string
  sessionId?: string
  confirmSealIndependentAttempt?: boolean
}

export type EvaluateHintRevealResult =
  | {
      allowed: false
      code: 'SOLUTION_REVEAL_GATED' | 'INDEPENDENT_SEAL_REQUIRED' | 'MODE_ASSISTANCE_BLOCKED'
      reason: string
      requiresSubmissionOrGiveUp?: boolean
      requiresSealConfirmation?: boolean
      sealedIndependentAttempt: boolean
    }
  | {
      allowed: true
      step: ProgressiveHintStep
      revealedLevels: ProgressiveHintLevel[]
      firstHintLevel: ProgressiveHintLevel
      firstHintAt: string
      sealedIndependentAttempt: boolean
      independentAttemptSealedAt: string | null
      sealedReason: string | null
      solutionUnlockReason: SolutionUnlockReason | null
      helpTimelineEvent: HelpTimelineEvent
      freshRetryDate: string
      retryInDays: number
      retryReason: string
    }

export const computeFreshRetrySchedule = (input: {
  highestHintLevel?: number | null
  explicitGiveUp?: boolean
  viewedSolution?: boolean
  passed?: boolean
  baseDate?: string
}): { freshRetryDate: string; retryInDays: number; retryReason: string } => {
  const baseDate = input.baseDate ?? practiceDate()
  const highestLevel = input.highestHintLevel ?? 0
  const sawSolution = Boolean(input.viewedSolution || highestLevel >= 5 || input.explicitGiveUp)

  if (sawSolution) {
    return {
      freshRetryDate: dateAfter(baseDate, 1),
      retryInDays: 1,
      retryReason: 'Worked solution viewed or gave up — schedule a fresh unassisted retry tomorrow.',
    }
  }
  if (highestLevel >= 3) {
    return {
      freshRetryDate: dateAfter(baseDate, 2),
      retryInDays: 2,
      retryReason: 'Used API pointer or pseudocode — retry independently in 2 days.',
    }
  }
  if (highestLevel >= 1) {
    return {
      freshRetryDate: dateAfter(baseDate, 3),
      retryInDays: 3,
      retryReason: 'Used light guiding hint — confirm independent recall in 3 days.',
    }
  }
  if (input.passed === false) {
    return {
      freshRetryDate: dateAfter(baseDate, 1),
      retryInDays: 1,
      retryReason: 'Attempt did not pass yet — retry cleanly tomorrow.',
    }
  }
  return {
    freshRetryDate: dateAfter(baseDate, 7),
    retryInDays: 7,
    retryReason: 'Passed independently — next spaced retention check in 7 days.',
  }
}

const normalizeLevels = (levels: readonly number[] | undefined): ProgressiveHintLevel[] => {
  const unique = new Set<ProgressiveHintLevel>()
  for (const level of levels ?? []) {
    if (level === 1 || level === 2 || level === 3 || level === 4 || level === 5) {
      unique.add(level)
    }
  }
  return Array.from(unique).sort((a, b) => a - b)
}

export const evaluateHintReveal = (
  input: EvaluateHintRevealInput,
): EvaluateHintRevealResult => {
  const nowIso = input.nowIso ?? new Date().toISOString()
  const coreMode: CorePracticeMode = resolveCorePracticeMode(input.mode)
  const hintModeCheck = canUseFeatureInMode(coreMode, 'progressive_hints')
  const solutionModeCheck = canUseFeatureInMode(coreMode, 'solution')
  const isLevel5 = input.targetLevel === 5

  // Strictly gate worked solution reveal on recorded submission, explicit give-up, or solved state
  if (isLevel5 && !input.hasRecordedSubmission && !input.explicitGiveUp && !input.isSolved) {
    return {
      allowed: false,
      code: 'SOLUTION_REVEAL_GATED',
      reason: 'Final worked solution is locked until you record a submission or explicitly give up.',
      requiresSubmissionOrGiveUp: true,
      sealedIndependentAttempt: Boolean(input.independentAttemptSealedAt),
    }
  }

  // In Independent / Real-world modes, require sealing the independent attempt before releasing help
  const modeBlocksHelp = isLevel5 ? !solutionModeCheck.allowed : !hintModeCheck.allowed
  const alreadySealed = Boolean(input.independentAttemptSealedAt)
  if (modeBlocksHelp && !alreadySealed && !input.confirmSealIndependentAttempt) {
    return {
      allowed: false,
      code: 'INDEPENDENT_SEAL_REQUIRED',
      reason: `${HINT_STEP_DEFAULTS[input.targetLevel].title} requires sealing your independent attempt before revealing help in ${coreMode.replace('_', '-')} mode.`,
      requiresSealConfirmation: true,
      sealedIndependentAttempt: false,
    }
  }

  const steps = resolveProgressiveHints(input.problem)
  const step = steps.find((s) => s.level === input.targetLevel)!
  const previousLevels = normalizeLevels(input.revealedLevels)
  const updatedLevels = normalizeLevels([...previousLevels, input.targetLevel])

  // Record first revealed level and timestamp monotonically — never overwrite
  const firstHintLevel: ProgressiveHintLevel = input.firstHintLevel ?? input.targetLevel
  const firstHintAt: string = input.firstHintAt ?? nowIso

  const independentAttemptSealedAt =
    input.independentAttemptSealedAt ?? (!input.isSolved ? nowIso : null)
  const sealedIndependentAttempt = Boolean(independentAttemptSealedAt)
  const sealedReason = sealedIndependentAttempt
    ? modeBlocksHelp
      ? `sealed_before_help_in_${coreMode}`
      : 'sealed_before_first_hint'
    : null

  const solutionUnlockReason: SolutionUnlockReason | null = isLevel5
    ? input.isSolved
      ? 'solved'
      : input.hasRecordedSubmission
        ? 'submitted'
        : 'gave_up'
    : null

  const eventKey = `${input.sessionId ?? input.problem.id}:hint-l${input.targetLevel}:${firstHintAt}`
  const helpTimelineEvent: HelpTimelineEvent = {
    eventKey,
    type: isLevel5 ? 'solution_peek' : 'hint',
    helpLevel: step.helpLevel,
    occurredAt: nowIso,
    elapsedMs: Math.max(0, Math.round(input.elapsedMs ?? 0)),
    beforeFirstPass: !input.isSolved,
    detail: `level:${step.level}:${step.kind}`,
  }

  const highestLevel = updatedLevels[updatedLevels.length - 1] ?? input.targetLevel
  const retry = computeFreshRetrySchedule({
    highestHintLevel: highestLevel,
    explicitGiveUp: input.explicitGiveUp,
    viewedSolution: isLevel5,
    passed: input.isSolved,
    baseDate: practiceDate(new Date(Date.parse(nowIso) || Date.now())),
  })

  return {
    allowed: true,
    step,
    revealedLevels: updatedLevels,
    firstHintLevel,
    firstHintAt,
    sealedIndependentAttempt,
    independentAttemptSealedAt,
    sealedReason,
    solutionUnlockReason,
    helpTimelineEvent,
    freshRetryDate: retry.freshRetryDate,
    retryInDays: retry.retryInDays,
    retryReason: retry.retryReason,
  }
}

export interface FailedCheckInput {
  label?: string
  input?: unknown
  expected?: unknown
  actual?: unknown
  error?: string
}

export interface FailedCheckExplanation {
  title: string
  explanation: string
  suggestedCheck: string
}

const formatCompact = (value: unknown): string => {
  if (value === undefined) return 'undefined'
  try {
    const serialized = JSON.stringify(value)
    return serialized.length > 100 ? `${serialized.slice(0, 97)}...` : serialized
  } catch {
    return String(value).slice(0, 100)
  }
}

export const explainFailedChecks = (input: {
  verdict?: string | null
  errorType?: string | null
  errorMessage?: string | null
  passedTests?: number | null
  totalTests?: number | null
  firstFailedTestIndex?: number | null
  failedTests?: readonly FailedCheckInput[]
}): FailedCheckExplanation[] => {
  const explanations: FailedCheckExplanation[] = []
  const verdict = (input.verdict ?? '').trim()
  const errorType = (input.errorType ?? '').trim()
  const errorMessage = (input.errorMessage ?? '').trim()

  if (Array.isArray(input.failedTests) && input.failedTests.length > 0) {
    for (const test of input.failedTests.slice(0, 4)) {
      const label = test.label?.trim() || 'Test case'
      if (test.error) {
        explanations.push({
          title: `${label} threw an error`,
          explanation: test.error.slice(0, 240),
          suggestedCheck: 'Check for null/undefined dereferences, missing base cases, or invalid loop indices.',
        })
      } else {
        explanations.push({
          title: `${label} mismatch`,
          explanation: `Expected ${formatCompact(test.expected)} but received ${formatCompact(test.actual)} for input ${formatCompact(test.input)}.`,
          suggestedCheck: 'Trace your accumulator/pointer state on this exact input to find where the actual value diverges.',
        })
      }
    }
    return explanations
  }

  if (verdict && verdict !== 'Accepted') {
    const testContext =
      typeof input.passedTests === 'number' && typeof input.totalTests === 'number'
        ? `Passed ${input.passedTests} of ${input.totalTests} checks` +
          (typeof input.firstFailedTestIndex === 'number'
            ? ` (first failure at test #${input.firstFailedTestIndex + 1}).`
            : '.')
        : 'Attempt did not pass all checks.'

    const normalized = `${verdict} ${errorType} ${errorMessage}`.toLowerCase()
    let suggestedCheck = 'Re-read edge cases (empty input, duplicates, single element, boundary indices) and trace by hand.'
    if (normalized.includes('timeout') || normalized.includes('time limit')) {
      suggestedCheck = 'Check for infinite loops (missing pointer advance) or O(n²) scans where a Map/Set or two-pointer pass applies.'
    } else if (normalized.includes('syntax')) {
      suggestedCheck = 'Verify matching brackets, parentheses, return placement, and valid JS syntax before re-running.'
    } else if (normalized.includes('typeerror') || normalized.includes('referenceerror')) {
      suggestedCheck = 'Confirm variable declarations, property names, and guard clauses for null/undefined inputs.'
    } else if (normalized.includes('wrong answer')) {
      suggestedCheck = 'Compare return type, ordering, and off-by-one loop bounds (`<` vs `<=`).'
    }

    explanations.push({
      title: errorType ? `${verdict} (${errorType})` : verdict,
      explanation: errorMessage ? `${testContext} ${errorMessage.slice(0, 240)}` : testContext,
      suggestedCheck,
    })
  }

  return explanations
}

export interface PostAttemptReviewResult {
  failedCheckExplanations: FailedCheckExplanation[]
  assistanceSummary: {
    usedAssistance: boolean
    firstHintLevel: ProgressiveHintLevel | null
    firstHintAt: string | null
    revealedLevels: ProgressiveHintLevel[]
    explicitGiveUp: boolean
    independentAttemptSealedAt: string | null
  }
  freshRetryDate: string
  retryInDays: number
  retryReason: string
  deterministicReview: {
    summary: string
    strengths: string[]
    focusAreas: string[]
    nextStep: string
  }
}

export const buildPostAttemptReview = (input: {
  problem: ProgressiveHintProblemInput
  verdict?: string | null
  errorType?: string | null
  errorMessage?: string | null
  passedTests?: number | null
  totalTests?: number | null
  firstFailedTestIndex?: number | null
  failedTests?: readonly FailedCheckInput[]
  code?: string
  revealedLevels?: readonly number[]
  firstHintLevel?: ProgressiveHintLevel | null
  firstHintAt?: string | null
  explicitGiveUp?: boolean
  independentAttemptSealedAt?: string | null
  baseDate?: string
}): PostAttemptReviewResult => {
  const revealedLevels = normalizeLevels(input.revealedLevels)
  const highestHintLevel = revealedLevels[revealedLevels.length - 1] ?? input.firstHintLevel ?? 0
  const explicitGiveUp = Boolean(input.explicitGiveUp)
  const passed = input.verdict === 'Accepted'
  const usedAssistance = revealedLevels.length > 0 || explicitGiveUp || Boolean(input.firstHintAt)

  const failedCheckExplanations = explainFailedChecks({
    verdict: input.verdict,
    errorType: input.errorType,
    errorMessage: input.errorMessage,
    passedTests: input.passedTests,
    totalTests: input.totalTests,
    firstFailedTestIndex: input.firstFailedTestIndex,
    failedTests: input.failedTests,
  })

  const retry = computeFreshRetrySchedule({
    highestHintLevel,
    explicitGiveUp,
    viewedSolution: revealedLevels.includes(5),
    passed,
    baseDate: input.baseDate,
  })

  const strengths: string[] = []
  const focusAreas: string[] = []
  const trimmedCode = (input.code ?? '').trim()

  if (input.independentAttemptSealedAt) {
    strengths.push('Independent attempt was cleanly sealed before viewing assistance.')
  }
  if (typeof input.passedTests === 'number' && typeof input.totalTests === 'number' && input.totalTests > 0) {
    if (passed) {
      strengths.push(`Passed all ${input.totalTests} checks.`)
    } else if (input.passedTests > 0) {
      strengths.push(`Passed ${input.passedTests}/${input.totalTests} checks — core structure is working.`)
    }
  }
  if (trimmedCode.length > 0 && /===(?!=)|!==/.test(trimmedCode)) {
    strengths.push('Uses strict equality checks (`===` / `!==`).')
  }
  if (strengths.length === 0) {
    strengths.push('Attempt recorded — ready for targeted diagnosis.')
  }

  if (failedCheckExplanations.length > 0) {
    focusAreas.push(failedCheckExplanations[0]!.suggestedCheck)
  }
  if (revealedLevels.includes(5) || explicitGiveUp) {
    focusAreas.push('Close the worked solution and re-implement the key invariant from a blank editor.')
  } else if (highestHintLevel >= 3) {
    focusAreas.push('Revisit the API pointer and loop structure so you can recall them without pseudocode.')
  } else if (highestHintLevel >= 1) {
    focusAreas.push('Practice deriving the guiding question and invariant on your own during the retry.')
  }
  if (input.problem.patternTag) {
    focusAreas.push(`Reinforce the "${input.problem.patternTag}" pattern on a fresh problem variant.`)
  }
  if (focusAreas.length === 0) {
    focusAreas.push('Verify boundary inputs and explain your time/space trade-off out loud.')
  }

  const summary = passed
    ? usedAssistance
      ? 'Passed with assistance recorded — complete an unassisted retry on the scheduled date to earn independent mastery.'
      : 'Passed cleanly with no hints revealed — nice independent solve!'
    : failedCheckExplanations.length > 0
      ? `Review the failed check below${usedAssistance ? ' and note your assistance level' : ''}, then retry cleanly on ${retry.freshRetryDate}.`
      : 'Offline deterministic review ready. No source code was transmitted to any external AI provider.'

  const nextStep = passed && !usedAssistance
    ? `Next retention check scheduled for ${retry.freshRetryDate}.`
    : `Retry this problem independently on ${retry.freshRetryDate} without opening hints.`

  return {
    failedCheckExplanations,
    assistanceSummary: {
      usedAssistance,
      firstHintLevel: input.firstHintLevel ?? revealedLevels[0] ?? null,
      firstHintAt: input.firstHintAt ?? null,
      revealedLevels,
      explicitGiveUp,
      independentAttemptSealedAt: input.independentAttemptSealedAt ?? null,
    },
    freshRetryDate: retry.freshRetryDate,
    retryInDays: retry.retryInDays,
    retryReason: retry.retryReason,
    deterministicReview: {
      summary,
      strengths,
      focusAreas,
      nextStep,
    },
  }
}
