import { z } from 'zod'

const DIFFICULTIES = ['Beginner', 'Easy', 'Medium', 'Hard'] as const
const MODES = ['mock_interview', 'oa'] as const
const VERDICTS = [
  'accepted',
  'wrong-answer',
  'time-limit-exceeded',
  'memory-limit-exceeded',
  'error',
  'not-submitted',
] as const

export const MockChecklistPatchSchema = z
  .object({
    clarify: z.boolean().optional(),
    bruteForce: z.boolean().optional(),
    optimize: z.boolean().optional(),
    code: z.boolean().optional(),
    edgeCases: z.boolean().optional(),
    dryRun: z.boolean().optional(),
  })
  .strict()

export const MockTelemetryPatchSchema = z
  .object({
    firstKeystrokeMs: z.number().min(0).max(86_400_000).nullable().optional(),
    timeToFirstRunMs: z.number().min(0).max(86_400_000).nullable().optional(),
    timeToFirstPassMs: z.number().min(0).max(86_400_000).nullable().optional(),
    activeDurationMs: z.number().min(0).max(86_400_000).optional(),
    keystrokeCount: z.number().int().min(0).max(1_000_000).optional(),
    pasteCount: z.number().int().min(0).max(10_000).optional(),
    runCount: z.number().int().min(0).max(10_000).optional(),
    runsPassedCount: z.number().int().min(0).max(10_000).optional(),
    runsFailedCount: z.number().int().min(0).max(10_000).optional(),
    tabSwitchCount: z.number().int().min(0).max(10_000).optional(),
    customTestCasesAdded: z.number().int().min(0).max(500).optional(),
    usedHint: z.boolean().optional(),
    viewedSolution: z.boolean().optional(),
    usedMentor: z.boolean().optional(),
    errorTypes: z.array(z.string().max(100)).max(200).optional(),
  })
  .strict()

export const MockResultPatchSchema = z
  .object({
    submitted: z.boolean().optional(),
    verdict: z.enum(VERDICTS).optional(),
    passedTests: z.number().int().min(0).max(10_000).optional(),
    totalTests: z.number().int().min(0).max(10_000).optional(),
    hiddenTestsPassed: z.number().int().min(0).max(10_000).optional(),
    hiddenTestsTotal: z.number().int().min(0).max(10_000).optional(),
    executionTimeMs: z.number().min(0).max(300_000).nullable().optional(),
  })
  .strict()

export const StartMockSessionSchema = z.object({
  mode: z.enum(MODES),
  durationMinutes: z.number().int().min(15).max(120).optional(),
  problemCount: z.number().int().min(1).max(3).optional(),
  company: z.string().trim().min(1).max(60).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  patternTag: z.string().trim().min(1).max(80).optional(),
  preferUnseen: z.boolean().optional().default(true),
})

export const CheckpointMockSessionSchema = z.object({
  problemId: z.string().trim().min(1).max(120),
  code: z.string().max(100_000).optional(),
  codingSessionId: z.string().trim().min(1).max(120).nullable().optional(),
  checklist: MockChecklistPatchSchema.optional(),
  telemetry: MockTelemetryPatchSchema.optional(),
  result: MockResultPatchSchema.optional(),
})

export const SubmitMockProblemPayloadSchema = z.object({
  problemId: z.string().trim().min(1).max(120),
  code: z.string().max(100_000).optional(),
  codingSessionId: z.string().trim().min(1).max(120).nullable().optional(),
  checklist: MockChecklistPatchSchema.optional(),
  telemetry: MockTelemetryPatchSchema.optional(),
  result: MockResultPatchSchema.optional(),
})

export const SubmitMockSessionSchema = z.object({
  endedReason: z.enum(['submitted', 'expired', 'abandoned']).optional().default('submitted'),
  problems: z.array(SubmitMockProblemPayloadSchema).max(5).optional(),
})

export type StartMockSessionInput = z.infer<typeof StartMockSessionSchema>
export type CheckpointMockSessionInput = z.infer<typeof CheckpointMockSessionSchema>
export type SubmitMockSessionInput = z.infer<typeof SubmitMockSessionSchema>
