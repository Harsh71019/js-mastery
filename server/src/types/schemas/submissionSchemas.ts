import { z } from 'zod'
import { Verdict } from '../../constants'

export const CreateSubmissionSchema = z.object({
  submissionId: z.uuid().optional(),
  sessionId: z.uuid().optional(),
  recall: z.boolean().optional(),
  clientFallback: z.boolean().optional(),
  verdict: z.enum([
    Verdict.Accepted,
    Verdict.WrongAnswer,
    Verdict.Error,
    Verdict.TimeLimitExceeded,
    Verdict.MemoryLimitExceeded,
  ]).optional(),
  code: z.string().min(1).max(200_000),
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
