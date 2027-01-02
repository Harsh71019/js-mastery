import { z } from 'zod'
import { BB02_HELP_LEVELS, BB02_ID_REGEX } from '../../utils/bb02Contract'
import { HELP_TIMELINE_EVENT_TYPES, LIFECYCLE_EVENT_TYPES } from '../../utils/attemptHistory'

const nonNegMs = z.number().min(0).max(24 * 60 * 60 * 1000)
const nonNegInt = z.number().int().min(0).max(1_000_000)

const executionAuthorityEnum = z.enum([
  'server_verified',
  'client_sandbox',
  'mock_session',
  'self_reported',
  'unknown',
])

export const SubmittedFileSnapshotSchema = z.object({
  path: z.string().min(1).max(240),
  content: z.string().max(200_000),
  language: z.string().max(32).optional(),
})

export const FrozenAttemptSnapshotSchema = z.object({
  eventKey: z.string().min(1).max(160),
  recordedAt: z.iso.datetime({ offset: true }),
  verdict: z.string().min(1).max(64),
  outcomeAuthority: executionAuthorityEnum,
  code: z.string().max(200_000).optional(),
  query: z.string().max(200_000).optional(),
  files: z.array(SubmittedFileSnapshotSchema).max(50).optional(),
  passedTests: nonNegInt.optional(),
  totalTests: nonNegInt.optional(),
  errorType: z.string().max(64).optional(),
  activeMsAtAttempt: nonNegMs.optional(),
})

export const FirstRunSnapshotSchema = z.object({
  eventKey: z.string().min(1).max(160),
  recordedAt: z.iso.datetime({ offset: true }),
  elapsedMs: nonNegMs,
  verdict: z.string().min(1).max(64),
  passedTests: nonNegInt.optional(),
  totalTests: nonNegInt.optional(),
  outcomeAuthority: executionAuthorityEnum,
})

export const FirstPassSnapshotSchema = z.object({
  eventKey: z.string().min(1).max(160),
  recordedAt: z.iso.datetime({ offset: true }),
  elapsedMs: nonNegMs,
  submissionId: z.string().max(128).optional(),
  outcomeAuthority: executionAuthorityEnum,
  wasAssisted: z.boolean(),
  helpLevelAtPass: z.enum(BB02_HELP_LEVELS),
  independenceStatusAtPass: z.enum([
    'independent',
    'assisted',
    'ineligible_mode',
    'unverified',
    'not_passed',
    'unknown',
  ]),
})

export const HelpTimelineEventSchema = z.object({
  eventKey: z.string().min(1).max(160),
  type: z.enum(HELP_TIMELINE_EVENT_TYPES),
  helpLevel: z.enum(BB02_HELP_LEVELS),
  occurredAt: z.iso.datetime({ offset: true }),
  elapsedMs: nonNegMs,
  beforeFirstPass: z.boolean(),
  detail: z.string().max(240).optional(),
})

export const DeclaredExternalHelpSchema = z.object({
  declared: z.boolean().nullable(),
  sources: z.array(z.string().max(64)).max(16).default([]),
  declaredAt: z.iso.datetime({ offset: true }).optional(),
})

export const SessionLifecycleEventSchema = z.object({
  eventKey: z.string().min(1).max(160),
  type: z.enum(LIFECYCLE_EVENT_TYPES),
  occurredAt: z.iso.datetime({ offset: true }),
  activeMsSnapshot: nonNegMs,
})

export const ModeTransitionEventSchema = z.object({
  eventKey: z.string().min(1).max(160),
  fromMode: z.string().min(1).max(40),
  toMode: z.string().min(1).max(40),
  occurredAt: z.iso.datetime({ offset: true }),
  elapsedMs: nonNegMs,
  preservedAttemptSessionId: z.string().max(128).optional(),
  reason: z.string().max(240).optional(),
})

export const UpsertCodingSessionSchema = z.object({
  problemId: z.string().min(1).max(128),
  problemTitle: z.string().max(256).optional(),
  category: z.string().max(128).optional(),
  difficulty: z.string().max(64).optional(),
  patternTag: z.string().max(128).optional(),
  problemType: z.enum(['coding', 'debug', 'mcq', 'trick', 'ui', 'flash_drill']).optional(),
  mode: z
    .enum(['practice', 'recall', 'drill', 'learn', 'independent', 'real_world', 'mock', 'oa'])
    .optional(),
  executionAuthority: z
    .enum(['server_verified', 'client_sandbox', 'mock_session', 'self_reported', 'unknown'])
    .optional(),
  declaredNoOutsideHelp: z.boolean().nullable().optional(),
  qualifyingVerdict: z.string().max(64).nullable().optional(),
  clientRevision: z.number().int().min(0).max(1_000_000_000).optional(),
  eventKey: z.string().min(1).max(160).optional(),
  attemptNumber: z.number().int().positive().max(100_000).optional(),
  exerciseKind: z.enum(['problem', 'build', 'sql']).optional(),
  variantId: z.string().regex(BB02_ID_REGEX).optional(),
  transferFamily: z.string().regex(BB02_ID_REGEX).optional(),
  skillIds: z.array(z.string().regex(BB02_ID_REGEX)).max(32).optional(),
  outcomeAuthority: executionAuthorityEnum.optional(),
  declaredExternalHelp: DeclaredExternalHelpSchema.optional(),
  firstSubmittedAttempt: FrozenAttemptSnapshotSchema.optional(),
  firstRun: FirstRunSnapshotSchema.optional(),
  firstPass: FirstPassSnapshotSchema.optional(),
  helpTimeline: z.array(HelpTimelineEventSchema).max(200).optional(),
  lifecycleEvents: z.array(SessionLifecycleEventSchema).max(200).optional(),
  processedEventKeys: z.array(z.string().min(1).max(160)).max(500).optional(),
  outcomeLockedAt: z.iso.datetime({ offset: true }).optional(),
  initialMode: z
    .enum(['practice', 'recall', 'drill', 'learn', 'independent', 'real_world', 'mock', 'oa'])
    .optional(),
  preservedAttemptSessionId: z.string().min(1).max(128).optional(),
  modeContractAcknowledgedAt: z.iso.datetime({ offset: true }).optional(),
  autocompleteEnabled: z.boolean().nullable().optional(),
  modeTransitions: z.array(ModeTransitionEventSchema).max(50).optional(),
  bb02Revision: z.number().int().positive().max(1_000_000).optional(),

  startedAt: z.iso.datetime({ offset: true }),
  endedAt: z.iso.datetime({ offset: true }),
  activeDurationMs: nonNegMs.default(0),
  totalDurationMs: nonNegMs.default(0),
  firstKeystrokeMs: nonNegMs.nullable().optional(),
  timeToFirstRunMs: nonNegMs.nullable().optional(),
  timeToFirstPassMs: nonNegMs.nullable().optional(),

  keystrokeCount: nonNegInt.default(0),
  charsTyped: nonNegInt.default(0),
  charsDeleted: nonNegInt.default(0),
  undoCount: nonNegInt.default(0),
  pasteCount: nonNegInt.default(0),
  pasteCharsTotal: nonNegInt.default(0),
  resetCount: nonNegInt.default(0),
  formatCount: nonNegInt.default(0),
  copyCount: nonNegInt.default(0),
  finalCodeLines: nonNegInt.default(0),
  finalCodeChars: nonNegInt.default(0),
  peakCodeChars: nonNegInt.default(0),
  longestPauseMs: nonNegMs.default(0),
  stallCount: nonNegInt.default(0),

  viewedThinking: z.boolean().default(false),
  thinkingTimeMs: nonNegMs.default(0),
  viewedSimulation: z.boolean().default(false),
  simulationTimeMs: nonNegMs.default(0),
  viewedSolution: z.boolean().default(false),
  solutionTimeMs: nonNegMs.default(0),
  viewedSolutionBeforeSolve: z.boolean().default(false),
  firstHintAtMs: nonNegMs.nullable().optional(),
  firstHintLevel: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).nullable().optional(),
  firstHintAt: z.iso.datetime({ offset: true }).nullable().optional(),
  revealedHintLevels: z.array(z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])).max(5).optional(),
  gaveUpAt: z.iso.datetime({ offset: true }).nullable().optional(),
  solutionUnlockReason: z.enum(['submitted', 'gave_up', 'solved']).nullable().optional(),
  independentAttemptSealedAt: z.iso.datetime({ offset: true }).nullable().optional(),
  solutionPeekAtMs: nonNegMs.nullable().optional(),
  openedSkeletonHint: z.boolean().default(false),
  openedSkeletonHintBeforeSolve: z.boolean().optional(),
  openedMentorCount: nonNegInt.default(0),
  openedMentorBeforeSolve: z.boolean().optional(),
  viewedThinkingBeforeSolve: z.boolean().optional(),
  viewedSimulationBeforeSolve: z.boolean().optional(),
  openedNotes: z.boolean().default(false),
  openedNotesBeforeSolve: z.boolean().optional(),
  customTestCasesAdded: nonNegInt.default(0),
  tabSwitchCount: nonNegInt.default(0),

  runCount: nonNegInt.default(0),
  submitCount: nonNegInt.default(0),
  runsPassedCount: nonNegInt.default(0),
  runsFailedCount: nonNegInt.default(0),
  verdicts: z.array(z.string().max(64)).max(100).default([]),
  errorTypes: z.array(z.string().max(64)).max(100).default([]),
  runPassCurve: z.array(z.number().min(0).max(100)).max(100).default([]),
  errorRecoveryMsList: z.array(nonNegMs).max(50).default([]),
  jsIdioms: z.array(z.string().max(64)).max(30).default([]),
  bestRuntimeMs: z.number().min(0).nullable().optional(),
  bestMemoryMb: z.number().min(0).nullable().optional(),

  solved: z.boolean().default(false),
  solvedIndependently: z.boolean().default(false),
  isFinal: z.boolean().default(false),

  confidence: z.enum(['shaky', 'solid', 'mastered']).optional(),
  perceivedDifficulty: z.enum(['easy', 'fair', 'hard']).optional(),
  approach: z.enum(['optimal', 'brute-force', 'needed-hint']).optional(),

  selectedTimeComplexity: z.string().trim().min(1).max(64).optional(),
  selectedSpaceComplexity: z.string().trim().min(1).max(64).optional(),
  timeComplexityCorrect: z.boolean().optional(),
  spaceComplexityCorrect: z.boolean().optional(),
  complexityCorrect: z.boolean().optional(),

  followUpUnlocked: z.boolean().default(false),
  followUpAttempts: nonNegInt.default(0),
  followUpPassedCount: nonNegInt.default(0),
  followUpSolved: z.boolean().default(false),
})

export type UpsertCodingSessionInput = z.infer<typeof UpsertCodingSessionSchema>
