import { z } from 'zod'

const nonNegMs = z.number().min(0).max(24 * 60 * 60 * 1000)
const nonNegInt = z.number().int().min(0).max(1_000_000)

export const UpsertCodingSessionSchema = z.object({
  problemId: z.string().min(1).max(128),
  problemTitle: z.string().max(256).optional(),
  category: z.string().max(128).optional(),
  difficulty: z.string().max(64).optional(),
  patternTag: z.string().max(128).optional(),
  mode: z.enum(['practice', 'recall']).optional(),

  startedAt: z.iso.datetime({ offset: true }),
  endedAt: z.iso.datetime({ offset: true }),
  activeDurationMs: nonNegMs.default(0),
  totalDurationMs: nonNegMs.default(0),
  firstKeystrokeMs: nonNegMs.nullable().optional(),
  timeToFirstRunMs: nonNegMs.nullable().optional(),
  timeToFirstPassMs: nonNegMs.nullable().optional(),

  keystrokeCount: nonNegInt.default(0),
  pasteCount: nonNegInt.default(0),
  pasteCharsTotal: nonNegInt.default(0),
  resetCount: nonNegInt.default(0),
  formatCount: nonNegInt.default(0),
  copyCount: nonNegInt.default(0),
  finalCodeLines: nonNegInt.default(0),
  finalCodeChars: nonNegInt.default(0),
  peakCodeChars: nonNegInt.default(0),

  viewedThinking: z.boolean().default(false),
  thinkingTimeMs: nonNegMs.default(0),
  viewedSimulation: z.boolean().default(false),
  simulationTimeMs: nonNegMs.default(0),
  viewedSolution: z.boolean().default(false),
  solutionTimeMs: nonNegMs.default(0),
  viewedSolutionBeforeSolve: z.boolean().default(false),
  openedSkeletonHint: z.boolean().default(false),
  openedMentorCount: nonNegInt.default(0),
  openedNotes: z.boolean().default(false),
  customTestCasesAdded: nonNegInt.default(0),
  tabSwitchCount: nonNegInt.default(0),

  runCount: nonNegInt.default(0),
  submitCount: nonNegInt.default(0),
  runsPassedCount: nonNegInt.default(0),
  runsFailedCount: nonNegInt.default(0),
  verdicts: z.array(z.string().max(64)).max(100).default([]),
  errorTypes: z.array(z.string().max(64)).max(100).default([]),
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
