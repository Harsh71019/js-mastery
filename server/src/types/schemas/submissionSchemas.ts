import { z } from 'zod'
import { Verdict } from '../../constants'
import { BB02_ID_REGEX } from '../../utils/bb02Contract'
import { validateSafeRelativePath } from '../../utils/buildExerciseValidation'
import {
  DeclaredExternalHelpSchema,
  HelpTimelineEventSchema,
  SubmittedFileSnapshotSchema,
} from './telemetrySchemas'

export const CreateSubmissionSchema = z
  .object({
    submissionId: z.uuid().optional(),
    eventKey: z.string().min(1).max(160).optional(),
    sessionId: z.uuid().optional(),
    variantId: z.string().regex(BB02_ID_REGEX).optional(),
    attemptNumber: z.number().int().positive().max(100_000).optional(),
    recall: z.boolean().optional(),
    clientFallback: z.boolean().optional(),
    verdict: z
      .enum([
        Verdict.Accepted,
        Verdict.WrongAnswer,
        Verdict.Error,
        Verdict.TimeLimitExceeded,
        Verdict.MemoryLimitExceeded,
      ])
      .optional(),
    code: z.string().min(1).max(200_000).optional(),
    query: z.string().min(1).max(200_000).optional(),
    files: z
      .array(
        SubmittedFileSnapshotSchema.refine((f) => validateSafeRelativePath(f.path).valid, {
          message: 'Invalid relative file path',
        }),
      )
      .min(1)
      .max(50)
      .optional(),
    outcomeAuthority: z
      .enum(['server_verified', 'client_sandbox', 'mock_session', 'self_reported', 'unknown'])
      .optional(),
    practiceMode: z
      .enum(['learn', 'practice', 'independent', 'real_world', 'recall', 'drill', 'mock', 'oa'])
      .optional(),
    autocompleteEnabled: z.boolean().nullable().optional(),
    pasteCount: z.number().int().min(0).max(1_000_000).optional(),
    pasteCharsTotal: z.number().int().min(0).max(5_000_000).optional(),
    declaredNoOutsideHelp: z.boolean().nullable().optional(),
    declaredExternalHelp: DeclaredExternalHelpSchema.optional(),
    helpTimeline: z.array(HelpTimelineEventSchema).max(200).optional(),
    executionTimeMs: z.number().min(0).optional(),
    cpuTimeMs: z.number().min(0).optional(),
    memoryBytes: z.number().min(0).optional(),
    memoryUsageMb: z.number().min(0).optional(),
    passedTests: z.number().int().min(0).optional(),
    totalTests: z.number().int().min(0).optional(),
    firstFailedTestIndex: z.number().int().min(0).nullable().optional(),
    errorType: z.string().max(64).optional(),
    errorMessage: z.string().max(500).optional(),
    codeLines: z.number().int().min(0).optional(),
    codeChars: z.number().int().min(0).optional(),
    diffLines: z.number().int().min(0).optional(),
    solveDurationMs: z.number().min(0).optional(),
    timeToDiagnoseMs: z.number().min(0).optional(),
    usedHint: z.boolean().optional(),
    viewedSolution: z.boolean().optional(),
    usedMentor: z.boolean().optional(),
  })
  .refine(
    (data) => Boolean(data.code || data.query || (data.files && data.files.length > 0)),
    { message: 'One of code, query, or files is required' },
  )

export const SubmissionReflectionSchema = z.object({
  confidence: z.enum(['shaky', 'solid', 'mastered']).optional(),
  perceivedDifficulty: z.enum(['easy', 'fair', 'hard']).optional(),
  approach: z.enum(['optimal', 'brute-force', 'needed-hint']).optional(),
}).refine(
  (data) => data.confidence !== undefined || data.perceivedDifficulty !== undefined || data.approach !== undefined,
  { message: 'At least one reflection field is required' },
)

export const SubmissionComplexitySchema = z.object({
  selectedTimeComplexity: z.string().trim().min(1).max(64),
  selectedSpaceComplexity: z.string().trim().min(1).max(64),
})

export type CreateSubmissionInput = z.infer<typeof CreateSubmissionSchema>
export type SubmissionReflectionInput = z.infer<typeof SubmissionReflectionSchema>
export type SubmissionComplexityInput = z.infer<typeof SubmissionComplexitySchema>
