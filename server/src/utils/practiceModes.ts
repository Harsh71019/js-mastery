export const CORE_PRACTICE_MODES = ['learn', 'practice', 'independent', 'real_world'] as const
export type CorePracticeMode = (typeof CORE_PRACTICE_MODES)[number]

export const ALL_PRACTICE_MODES = [
  'learn',
  'practice',
  'independent',
  'real_world',
  'recall',
  'drill',
  'mock',
  'oa',
] as const
export type AnyPracticeMode = (typeof ALL_PRACTICE_MODES)[number]

export type ModeFeature =
  | 'solution'
  | 'skeleton_hint'
  | 'thinking'
  | 'simulation'
  | 'progressive_hints'
  | 'mentor'
  | 'ai_coach'
  | 'ai_completion'
  | 'docs'
  | 'notes'
  | 'optional_autocomplete'

export type GuardedShortcut =
  | 'run'
  | 'submit'
  | 'open_solution'
  | 'open_skeleton'
  | 'open_mentor'
  | 'open_ai'
  | 'trigger_ai_completion'

export const HONESTY_NOTICE =
  'Self-declared and workspace-recorded only — YeetCode does not claim automatic AI detection.' as const

export interface PracticeModeContract {
  readonly mode: CorePracticeMode
  readonly label: string
  readonly shortDescription: string
  readonly startsBlankEditable: boolean
  readonly eligibleForIndependentMastery: boolean
  readonly allowSolution: boolean
  readonly allowSkeletonHint: boolean
  readonly allowThinking: boolean
  readonly allowSimulation: boolean
  readonly allowProgressiveHints: boolean
  readonly allowMentor: boolean
  readonly allowAiCoach: boolean
  readonly allowAiCompletion: boolean
  readonly allowDocs: boolean
  readonly allowNotes: boolean
  readonly allowOptionalAutocomplete: boolean
  readonly allowedTools: readonly string[]
  readonly restrictedTools: readonly string[]
  readonly honestyNotice: string
}

export const PRACTICE_MODE_CONTRACTS: Readonly<Record<CorePracticeMode, PracticeModeContract>> = {
  learn: {
    mode: 'learn',
    label: 'Learn',
    shortDescription: 'Explore examples, explanations, solution walkthroughs, and coach guidance.',
    startsBlankEditable: false,
    eligibleForIndependentMastery: false,
    allowSolution: true,
    allowSkeletonHint: true,
    allowThinking: true,
    allowSimulation: true,
    allowProgressiveHints: true,
    allowMentor: true,
    allowAiCoach: true,
    allowAiCompletion: true,
    allowDocs: true,
    allowNotes: true,
    allowOptionalAutocomplete: true,
    allowedTools: [
      'Examples & walkthroughs',
      'Logic steps & trace simulation',
      'Progressive & skeleton hints',
      'Solution & explanations',
      'Language documentation',
      'Personal notes',
      'JS Mentor & AI Coach',
      'Optional autocomplete',
    ],
    restrictedTools: ['Does not count toward independent mastery'],
    honestyNotice: HONESTY_NOTICE,
  },
  practice: {
    mode: 'practice',
    label: 'Practice',
    shortDescription: 'Solve with documentation and progressive hints; assistance is recorded.',
    startsBlankEditable: false,
    eligibleForIndependentMastery: true,
    allowSolution: true,
    allowSkeletonHint: true,
    allowThinking: true,
    allowSimulation: true,
    allowProgressiveHints: true,
    allowMentor: true,
    allowAiCoach: true,
    allowAiCompletion: false,
    allowDocs: true,
    allowNotes: true,
    allowOptionalAutocomplete: true,
    allowedTools: [
      'Language documentation',
      'Progressive & skeleton hints (marks assisted if used pre-pass)',
      'Personal notes',
      'Optional autocomplete',
      'Diagnostics & test runner',
    ],
    restrictedTools: ['AI inline completion disabled', 'Pre-pass solution/mentor marks attempt assisted'],
    honestyNotice: HONESTY_NOTICE,
  },
  independent: {
    mode: 'independent',
    label: 'Independent',
    shortDescription: 'Blank editable files, fixed environment only, diagnostics, and tests.',
    startsBlankEditable: true,
    eligibleForIndependentMastery: true,
    allowSolution: false,
    allowSkeletonHint: false,
    allowThinking: false,
    allowSimulation: false,
    allowProgressiveHints: false,
    allowMentor: false,
    allowAiCoach: false,
    allowAiCompletion: false,
    allowDocs: false,
    allowNotes: false,
    allowOptionalAutocomplete: true,
    allowedTools: [
      'Fixed runtime environment & test suite',
      'Compiler/runtime diagnostics',
      'Blank editable files only',
      'Optional non-AI autocomplete (recorded)',
    ],
    restrictedTools: [
      'Solution & starter skeleton',
      'Thinking, simulation & progressive hints',
      'JS Mentor, AI Coach & AI completion',
      'Notes',
    ],
    honestyNotice: HONESTY_NOTICE,
  },
  real_world: {
    mode: 'real_world',
    label: 'Real-world',
    shortDescription: 'Reference documentation and notes allowed, but no generated code.',
    startsBlankEditable: false,
    eligibleForIndependentMastery: true,
    allowSolution: false,
    allowSkeletonHint: false,
    allowThinking: false,
    allowSimulation: false,
    allowProgressiveHints: false,
    allowMentor: false,
    allowAiCoach: false,
    allowAiCompletion: false,
    allowDocs: true,
    allowNotes: true,
    allowOptionalAutocomplete: true,
    allowedTools: [
      'Language & API documentation',
      'Personal notes',
      'Optional non-AI autocomplete',
      'Diagnostics & test runner',
    ],
    restrictedTools: [
      'Generated code & AI completion',
      'JS Mentor & AI Coach',
      'Solution & skeleton hints (pre-pass)',
    ],
    honestyNotice: HONESTY_NOTICE,
  },
}

export const isCorePracticeMode = (value: string | null | undefined): value is CorePracticeMode =>
  value === 'learn' || value === 'practice' || value === 'independent' || value === 'real_world'

export const resolveCorePracticeMode = (mode: string | null | undefined): CorePracticeMode => {
  const normalized = (mode ?? 'practice').trim().toLowerCase()
  if (isCorePracticeMode(normalized)) return normalized
  if (normalized === 'recall' || normalized === 'mock' || normalized === 'oa') return 'independent'
  if (normalized === 'drill') return 'learn'
  return 'practice'
}

export const getModeContract = (mode: string | null | undefined): PracticeModeContract =>
  PRACTICE_MODE_CONTRACTS[resolveCorePracticeMode(mode)]

const FEATURE_CONTRACT_KEY: Readonly<Record<ModeFeature, keyof PracticeModeContract>> = {
  solution: 'allowSolution',
  skeleton_hint: 'allowSkeletonHint',
  thinking: 'allowThinking',
  simulation: 'allowSimulation',
  progressive_hints: 'allowProgressiveHints',
  mentor: 'allowMentor',
  ai_coach: 'allowAiCoach',
  ai_completion: 'allowAiCompletion',
  docs: 'allowDocs',
  notes: 'allowNotes',
  optional_autocomplete: 'allowOptionalAutocomplete',
}

const FEATURE_LABELS: Readonly<Record<ModeFeature, string>> = {
  solution: 'Solution view',
  skeleton_hint: 'Skeleton hint',
  thinking: 'Logic steps',
  simulation: 'Trace simulation',
  progressive_hints: 'Progressive hints',
  mentor: 'JS Mentor',
  ai_coach: 'AI Coach',
  ai_completion: 'AI completion',
  docs: 'Documentation',
  notes: 'Notes',
  optional_autocomplete: 'Optional autocomplete',
}

export const canUseFeatureInMode = (
  mode: string | null | undefined,
  feature: ModeFeature,
): { allowed: boolean; reason?: string } => {
  const contract = getModeContract(mode)
  const key = FEATURE_CONTRACT_KEY[feature]
  const allowed = Boolean(contract[key])
  if (allowed) return { allowed: true }
  return {
    allowed: false,
    reason: `${FEATURE_LABELS[feature]} is disabled in ${contract.label} mode.`,
  }
}

const SHORTCUT_TO_FEATURE: Readonly<Partial<Record<GuardedShortcut, ModeFeature>>> = {
  open_solution: 'solution',
  open_skeleton: 'skeleton_hint',
  open_mentor: 'mentor',
  open_ai: 'ai_coach',
  trigger_ai_completion: 'ai_completion',
}

export const guardKeyboardShortcut = (
  mode: string | null | undefined,
  shortcut: GuardedShortcut,
): { allowed: boolean; blockedReason?: string } => {
  const feature = SHORTCUT_TO_FEATURE[shortcut]
  if (!feature) return { allowed: true }
  const check = canUseFeatureInMode(mode, feature)
  return check.allowed
    ? { allowed: true }
    : { allowed: false, blockedReason: check.reason }
}

export interface SubmissionModeSummary {
  mode: CorePracticeMode
  label: string
  allowedTools: readonly string[]
  restrictedTools: readonly string[]
  autocompleteEnabled: boolean | null
  pasteCount: number
  pasteCharsTotal: number
  declaredNoOutsideHelp: boolean | null
  declaredExternalHelp: {
    declared: boolean | null
    sources: readonly string[]
    declaredAt?: string
  }
  honestyNotice: string
}

export const buildSubmissionModeSummary = (input: {
  mode?: string | null
  autocompleteEnabled?: boolean | null
  pasteCount?: number | null
  pasteCharsTotal?: number | null
  declaredNoOutsideHelp?: boolean | null
  declaredExternalHelp?: {
    declared?: boolean | null
    sources?: readonly string[]
    declaredAt?: string | null
  } | null
}): SubmissionModeSummary => {
  const contract = getModeContract(input.mode)
  const declaredExternalHelp = {
    declared:
      typeof input.declaredExternalHelp?.declared === 'boolean'
        ? input.declaredExternalHelp.declared
        : typeof input.declaredNoOutsideHelp === 'boolean'
          ? !input.declaredNoOutsideHelp
          : null,
    sources: input.declaredExternalHelp?.sources ?? [],
    ...(typeof input.declaredExternalHelp?.declaredAt === 'string'
      ? { declaredAt: input.declaredExternalHelp.declaredAt }
      : {}),
  }
  const declaredNoOutsideHelp =
    typeof input.declaredNoOutsideHelp === 'boolean'
      ? input.declaredNoOutsideHelp
      : declaredExternalHelp.declared === true
        ? false
        : declaredExternalHelp.declared === false
          ? true
          : null

  return {
    mode: contract.mode,
    label: contract.label,
    allowedTools: contract.allowedTools,
    restrictedTools: contract.restrictedTools,
    autocompleteEnabled:
      typeof input.autocompleteEnabled === 'boolean' ? input.autocompleteEnabled : null,
    pasteCount: Math.max(0, Math.round(input.pasteCount ?? 0)),
    pasteCharsTotal: Math.max(0, Math.round(input.pasteCharsTotal ?? 0)),
    declaredNoOutsideHelp,
    declaredExternalHelp,
    honestyNotice: HONESTY_NOTICE,
  }
}
