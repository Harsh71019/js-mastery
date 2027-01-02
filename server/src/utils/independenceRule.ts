export const INDEPENDENCE_RULE_VERSION = 'v1' as const

export type PracticeMode =
  | 'practice'
  | 'recall'
  | 'drill'
  | 'learn'
  | 'independent'
  | 'real_world'
  | 'mock'
  | 'oa'

export type SessionProblemType = 'coding' | 'debug' | 'mcq' | 'trick' | 'ui' | 'flash_drill'

export type ExecutionAuthority =
  | 'server_verified'
  | 'client_sandbox'
  | 'mock_session'
  | 'self_reported'
  | 'unknown'

export type IndependenceStatus =
  | 'independent'
  | 'assisted'
  | 'ineligible_mode'
  | 'unverified'
  | 'not_passed'
  | 'unknown'

export type IndependenceReason =
  | 'not_solved'
  | 'non_qualifying_verdict'
  | 'disallowed_mode'
  | 'disallowed_problem_type'
  | 'viewed_solution_before_pass'
  | 'used_skeleton_hint_before_pass'
  | 'used_mentor_before_pass'
  | 'viewed_thinking_before_pass'
  | 'viewed_simulation_before_pass'
  | 'opened_notes_before_pass'
  | 'declared_outside_help'
  | 'missing_outside_help_declaration'
  | 'unknown_execution_authority'
  | 'self_reported_execution_authority'
  | 'paste_observed'
  | 'post_pass_aid_ignored'
  | 'qualified_independent'

export interface IndependenceAssessment {
  readonly ruleVersion: typeof INDEPENDENCE_RULE_VERSION
  readonly status: IndependenceStatus
  readonly allowedMode: boolean
  readonly qualifyingVerdict: boolean
  readonly declaredNoOutsideHelp: boolean | null
  readonly disallowedAidBeforePass: boolean
  readonly executionAuthority: ExecutionAuthority
  readonly pasteObserved: boolean
  readonly reasons: readonly IndependenceReason[]
  readonly evaluatedAt: string
}

export interface IndependenceInput {
  readonly mode?: string | null
  readonly problemType?: string | null
  readonly solved?: boolean | null
  readonly qualifyingVerdict?: string | null
  readonly verdicts?: readonly string[] | null
  readonly executionAuthority?: string | null
  readonly declaredNoOutsideHelp?: boolean | null

  // Timing used only to disambiguate pre-pass vs post-pass on older payloads
  readonly timeToFirstPassMs?: number | null
  readonly firstHintAtMs?: number | null
  readonly solutionPeekAtMs?: number | null

  // Assistance signals (legacy booleans + explicit pre-pass booleans)
  readonly viewedSolution?: boolean | null
  readonly viewedSolutionBeforeSolve?: boolean | null
  readonly openedSkeletonHint?: boolean | null
  readonly openedSkeletonHintBeforeSolve?: boolean | null
  readonly openedMentorCount?: number | null
  readonly openedMentorBeforeSolve?: boolean | null
  readonly viewedThinking?: boolean | null
  readonly viewedThinkingBeforeSolve?: boolean | null
  readonly viewedSimulation?: boolean | null
  readonly viewedSimulationBeforeSolve?: boolean | null
  readonly openedNotes?: boolean | null
  readonly openedNotesBeforeSolve?: boolean | null

  // Paste signals (surfaced transparently without claiming AI detection)
  readonly pasteCount?: number | null
  readonly pasteCharsTotal?: number | null

  readonly evaluatedAt?: string
}

export const ALLOWED_MODES_FOR_INDEPENDENCE: ReadonlySet<string> = new Set([
  'practice',
  'recall',
  'independent',
  'real_world',
  'mock',
  'oa',
])

export const ALLOWED_PROBLEM_TYPES_FOR_INDEPENDENCE: ReadonlySet<string> = new Set([
  'coding',
  'debug',
  'ui',
])

export const QUALIFYING_VERDICTS: ReadonlySet<string> = new Set(['accepted'])

export const AUTHORITATIVE_EXECUTION_AUTHORITIES: ReadonlySet<ExecutionAuthority> = new Set([
  'server_verified',
  'client_sandbox',
  'mock_session',
])

export const normalizeExecutionAuthority = (
  value: string | null | undefined,
): ExecutionAuthority => {
  if (
    value === 'server_verified' ||
    value === 'client_sandbox' ||
    value === 'mock_session' ||
    value === 'self_reported' ||
    value === 'unknown'
  ) {
    return value
  }
  return 'unknown'
}

const hasQualifyingVerdict = (input: IndependenceInput): boolean => {
  const candidates: string[] = []
  if (typeof input.qualifyingVerdict === 'string' && input.qualifyingVerdict.trim().length > 0) {
    candidates.push(input.qualifyingVerdict.trim().toLowerCase())
  }
  for (const v of input.verdicts ?? []) {
    if (typeof v === 'string' && v.trim().length > 0) {
      candidates.push(v.trim().toLowerCase())
    }
  }
  return candidates.some((v) => QUALIFYING_VERDICTS.has(v))
}

const isAidBeforePass = (
  explicitBeforeSolve: boolean | null | undefined,
  totalUsed: boolean,
  aidAtMs: number | null | undefined,
  timeToFirstPassMs: number | null | undefined,
): { beforePass: boolean; postPassOnly: boolean } => {
  if (typeof explicitBeforeSolve === 'boolean') {
    return {
      beforePass: explicitBeforeSolve,
      postPassOnly: !explicitBeforeSolve && totalUsed,
    }
  }
  if (!totalUsed) {
    return { beforePass: false, postPassOnly: false }
  }
  // If we have reliable timestamps showing the aid occurred strictly after first pass, treat as post-pass.
  if (
    typeof aidAtMs === 'number' &&
    typeof timeToFirstPassMs === 'number' &&
    aidAtMs > timeToFirstPassMs
  ) {
    return { beforePass: false, postPassOnly: true }
  }
  return { beforePass: true, postPassOnly: false }
}

/**
 * Computes the versioned, honest independence assessment for a CodingSession.
 *
 * Separates 4 distinct dimensions:
 * 1. Practice mode & problem type eligibility (`allowedMode`)
 * 2. Assistance used before the first pass (`disallowedAidBeforePass`, `declaredNoOutsideHelp`)
 * 3. Execution authority (`server_verified` | `client_sandbox` | `mock_session` | `self_reported` | `unknown`)
 * 4. Qualifying outcome (`qualifyingVerdict`)
 *
 * Unknowns stay unknown: a missing `declaredNoOutsideHelp` (`null`/`undefined`) or missing
 * `executionAuthority` (`unknown`) is never assumed to be independent.
 */
export const evaluateIndependence = (input: IndependenceInput): IndependenceAssessment => {
  const mode = (input.mode ?? 'practice').trim().toLowerCase()
  const problemType = (input.problemType ?? 'coding').trim().toLowerCase()
  const executionAuthority = normalizeExecutionAuthority(input.executionAuthority)
  const declaredNoOutsideHelp =
    typeof input.declaredNoOutsideHelp === 'boolean' ? input.declaredNoOutsideHelp : null
  const pasteObserved = (input.pasteCount ?? 0) > 0 || (input.pasteCharsTotal ?? 0) > 0

  const modeAllowed = ALLOWED_MODES_FOR_INDEPENDENCE.has(mode)
  const typeAllowed = ALLOWED_PROBLEM_TYPES_FOR_INDEPENDENCE.has(problemType)
  const allowedMode = modeAllowed && typeAllowed

  const solved = Boolean(input.solved)
  const qualifyingVerdict = solved && hasQualifyingVerdict(input)

  const reasons: IndependenceReason[] = []
  let postPassAidSeen = false

  if (!solved) reasons.push('not_solved')
  else if (!qualifyingVerdict) reasons.push('non_qualifying_verdict')

  if (!modeAllowed) reasons.push('disallowed_mode')
  if (!typeAllowed) reasons.push('disallowed_problem_type')

  // Check each pre-pass aid signal independently. Post-pass viewing must never revoke credit.
  const solutionCheck = isAidBeforePass(
    input.viewedSolutionBeforeSolve,
    Boolean(input.viewedSolution),
    input.solutionPeekAtMs,
    input.timeToFirstPassMs,
  )
  if (solutionCheck.beforePass) reasons.push('viewed_solution_before_pass')
  if (solutionCheck.postPassOnly) postPassAidSeen = true

  const skeletonCheck = isAidBeforePass(
    input.openedSkeletonHintBeforeSolve,
    Boolean(input.openedSkeletonHint),
    undefined,
    input.timeToFirstPassMs,
  )
  if (skeletonCheck.beforePass) reasons.push('used_skeleton_hint_before_pass')
  if (skeletonCheck.postPassOnly) postPassAidSeen = true

  const mentorCheck = isAidBeforePass(
    input.openedMentorBeforeSolve,
    (input.openedMentorCount ?? 0) > 0,
    undefined,
    input.timeToFirstPassMs,
  )
  if (mentorCheck.beforePass) reasons.push('used_mentor_before_pass')
  if (mentorCheck.postPassOnly) postPassAidSeen = true

  const thinkingCheck = isAidBeforePass(
    input.viewedThinkingBeforeSolve,
    Boolean(input.viewedThinking),
    undefined,
    input.timeToFirstPassMs,
  )
  if (thinkingCheck.beforePass) reasons.push('viewed_thinking_before_pass')
  if (thinkingCheck.postPassOnly) postPassAidSeen = true

  const simulationCheck = isAidBeforePass(
    input.viewedSimulationBeforeSolve,
    Boolean(input.viewedSimulation),
    undefined,
    input.timeToFirstPassMs,
  )
  if (simulationCheck.beforePass) reasons.push('viewed_simulation_before_pass')
  if (simulationCheck.postPassOnly) postPassAidSeen = true

  const notesCheck = isAidBeforePass(
    input.openedNotesBeforeSolve,
    Boolean(input.openedNotes),
    undefined,
    input.timeToFirstPassMs,
  )
  if (notesCheck.beforePass) reasons.push('opened_notes_before_pass')
  if (notesCheck.postPassOnly) postPassAidSeen = true

  const disallowedAidBeforePass =
    solutionCheck.beforePass ||
    skeletonCheck.beforePass ||
    mentorCheck.beforePass ||
    thinkingCheck.beforePass ||
    simulationCheck.beforePass ||
    notesCheck.beforePass

  if (declaredNoOutsideHelp === false) {
    reasons.push('declared_outside_help')
  } else if (declaredNoOutsideHelp === null) {
    reasons.push('missing_outside_help_declaration')
  }

  if (executionAuthority === 'unknown') {
    reasons.push('unknown_execution_authority')
  } else if (executionAuthority === 'self_reported') {
    reasons.push('self_reported_execution_authority')
  }

  if (pasteObserved) {
    reasons.push('paste_observed')
  }
  if (postPassAidSeen) {
    reasons.push('post_pass_aid_ignored')
  }

  let status: IndependenceStatus
  if (!qualifyingVerdict) {
    status = 'not_passed'
  } else if (!allowedMode) {
    status = 'ineligible_mode'
  } else if (disallowedAidBeforePass || declaredNoOutsideHelp === false) {
    status = 'assisted'
  } else if (executionAuthority === 'unknown') {
    status = 'unknown'
  } else if (executionAuthority === 'self_reported') {
    status = 'unverified'
  } else if (declaredNoOutsideHelp === null) {
    status = 'unknown'
  } else {
    status = 'independent'
    reasons.push('qualified_independent')
  }

  return {
    ruleVersion: INDEPENDENCE_RULE_VERSION,
    status,
    allowedMode,
    qualifyingVerdict,
    declaredNoOutsideHelp,
    disallowedAidBeforePass,
    executionAuthority,
    pasteObserved,
    reasons,
    evaluatedAt: input.evaluatedAt ?? new Date().toISOString(),
  }
}

export const isLegacyIndependenceSession = (doc: {
  independenceAssessment?: { ruleVersion?: string | null } | null
}): boolean => !doc.independenceAssessment?.ruleVersion
