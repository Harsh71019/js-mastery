import { z } from 'zod'
import { Difficulty, ProblemType, ProblemStatus } from '../../constants'
import { COMPANY_RECENCY_VALUES } from '../../utils/companyStats'

export const CompanyStatSchema = z.object({
  slug:      z.string().trim().min(1).max(64),
  frequency: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  recency:   z.enum(COMPANY_RECENCY_VALUES),
})

const TestCaseSchema = z.object({
  input:            z.unknown(),
  expected:         z.unknown().optional(),
  label:            z.string().optional(),
  hidden:           z.boolean().optional(),
  isEval:           z.boolean().optional(),
  isGenerator:      z.boolean().optional(),
  isIterable:       z.boolean().optional(),
  isAsyncGenerator: z.boolean().optional(),
  isAsyncIterable:  z.boolean().optional(),
  take:             z.number().optional(),
  testRunnerWrapper: z.string().optional(),
  spreadInput:      z.boolean().optional(),
})

const TraceTableSchema = z.object({
  inputLabel: z.string(),
  columns:    z.array(z.string()),
  rows:       z.array(z.unknown()),
})

export const FollowUpSchema = z.object({
  prompt:            z.string().trim().min(1).max(2000),
  constraintHint:    z.string().trim().min(1).max(1000),
  tests:             z.array(TestCaseSchema).min(1),
  optimalComplexity: z.string().trim().min(1).max(256),
  functionName:      z.string().trim().min(1).optional(),
  testRunnerWrapper: z.string().optional(),
  solution:          z.string().optional(),
})

export const ApproachSchema = z.object({
  name:            z.string().trim().min(1).max(120),
  intuition:       z.string().trim().min(1).max(2000),
  timeComplexity:  z.string().trim().min(1).max(64),
  spaceComplexity: z.string().trim().min(1).max(64),
  code:            z.string().trim().min(1),
  keyInvariant:    z.string().trim().min(1).max(1000),
})

export const UiCheckSchema = z.object({
  id:       z.string().trim().min(1).max(100),
  label:    z.string().trim().min(1).max(300),
  testCode: z.string().trim().min(1),
})

export const ProgressiveHintStepSchema = z.object({
  level:   z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  kind:    z.enum(['guiding_question', 'concept', 'api_pointer', 'pseudocode', 'worked_solution']),
  title:   z.string().trim().min(1).max(120).optional(),
  content: z.string().trim().min(1).max(8000),
})

export const RevealHintRequestSchema = z.object({
  level:                         z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  mode:                          z.enum(['learn', 'practice', 'independent', 'real_world', 'recall', 'drill', 'mock', 'oa']).optional(),
  revealedLevels:                z.array(z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])).max(5).optional(),
  firstHintLevel:                z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).nullable().optional(),
  firstHintAt:                   z.iso.datetime({ offset: true }).nullable().optional(),
  independentAttemptSealedAt:    z.iso.datetime({ offset: true }).nullable().optional(),
  hasRecordedSubmission:         z.boolean().optional().default(false),
  explicitGiveUp:                z.boolean().optional().default(false),
  isSolved:                      z.boolean().optional().default(false),
  elapsedMs:                     z.number().min(0).max(24 * 60 * 60 * 1000).optional(),
  sessionId:                     z.string().min(1).max(128).optional(),
  confirmSealIndependentAttempt: z.boolean().optional().default(false),
})

export const PostAttemptReviewRequestSchema = z.object({
  verdict:                    z.string().max(64).nullable().optional(),
  errorType:                  z.string().max(64).nullable().optional(),
  errorMessage:               z.string().max(1000).nullable().optional(),
  passedTests:                z.number().int().min(0).max(1000).nullable().optional(),
  totalTests:                 z.number().int().min(0).max(1000).nullable().optional(),
  firstFailedTestIndex:       z.number().int().min(0).max(1000).nullable().optional(),
  failedTests:                z.array(z.object({
    label:    z.string().max(200).optional(),
    input:    z.unknown().optional(),
    expected: z.unknown().optional(),
    actual:   z.unknown().optional(),
    error:    z.string().max(500).optional(),
  })).max(10).optional(),
  code:                       z.string().max(30_000).optional(),
  revealedLevels:             z.array(z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])).max(5).optional(),
  firstHintLevel:             z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).nullable().optional(),
  firstHintAt:                z.iso.datetime({ offset: true }).nullable().optional(),
  explicitGiveUp:             z.boolean().optional().default(false),
  independentAttemptSealedAt: z.iso.datetime({ offset: true }).nullable().optional(),
  aiOptIn:                    z.boolean().optional().default(false),
  consentToSendCode:          z.boolean().optional().default(false),
  provider:                   z.enum(['off', 'auto', 'ollama', 'gemini', 'fallback']).optional().default('off'),
  executionTimeMs:            z.number().min(0).max(300_000).optional(),
  memoryUsageMb:              z.number().min(0).max(4096).optional(),
  mode:                       z.enum(['learn', 'practice', 'independent', 'real_world', 'recall', 'drill', 'mock', 'oa']).optional(),
})

const BaseProblemSchema = z.object({
  id:                 z.string().min(1),
  title:              z.string().min(1),
  type:               z.enum([ProblemType.Coding, ProblemType.Mcq, ProblemType.Trick, ProblemType.Debug, ProblemType.Ui]).optional(),
  category:           z.string().min(1),
  difficulty:         z.enum([Difficulty.Beginner, Difficulty.Easy, Difficulty.Medium, Difficulty.Hard]),
  description:        z.string().optional(),
  patternTag:         z.string().min(1),
  patternExplanation: z.string().min(1),
  estimatedMinutes:   z.number().positive(),
  status:             z.enum([ProblemStatus.Draft, ProblemStatus.Published]).optional(),
  collectionId:       z.string().optional(),
  companies:          z.array(z.string().min(1)).optional(),
  companyStats:       z.array(CompanyStatSchema).optional(),
})

export const CreateProblemSchema = BaseProblemSchema.extend({
  functionName:       z.string().optional(),
  whatShouldHappen:   z.array(z.string()).optional(),
  starterCode:        z.string().optional(),
  solution:           z.string().optional(),
  approaches:         z.array(ApproachSchema).min(1).max(6).optional(),
  traceTable:         TraceTableSchema.optional(),
  skeletonHint:       z.string().optional(),
  progressiveHints:   z.array(ProgressiveHintStepSchema).max(5).optional(),
  testRunnerWrapper:  z.string().optional(),
  tests:              z.array(TestCaseSchema).optional(),
  followUps:          z.array(FollowUpSchema).optional(),
  optimalTimeComplexity:  z.string().trim().min(1).max(64).optional(),
  optimalSpaceComplexity: z.string().trim().min(1).max(64).optional(),
  complexityExplanation:  z.string().trim().min(1).max(1000).optional(),
  options:            z.array(z.string()).optional(),
  correctIndex:       z.number().int().min(0).optional(),
  explanation:        z.string().optional(),
  codeSnippet:        z.string().optional(),
  gotchaExplanation:  z.string().optional(),
  starterHtml:        z.string().optional(),
  starterCss:         z.string().optional(),
  starterJs:          z.string().optional(),
  solutionHtml:       z.string().optional(),
  solutionCss:        z.string().optional(),
  solutionJs:         z.string().optional(),
  uiChecks:           z.array(UiCheckSchema).min(1).optional(),
})

export const BulkCreateProblemSchema = z.array(CreateProblemSchema).min(1)

export const PatchProblemSchema = BaseProblemSchema.partial().omit({ id: true }).extend({
  functionName:       z.string().optional(),
  whatShouldHappen:   z.array(z.string()).optional(),
  starterCode:        z.string().optional(),
  solution:           z.string().optional(),
  approaches:         z.array(ApproachSchema).min(1).max(6).optional(),
  traceTable:         TraceTableSchema.optional(),
  skeletonHint:       z.string().optional(),
  progressiveHints:   z.array(ProgressiveHintStepSchema).max(5).optional(),
  testRunnerWrapper:  z.string().optional(),
  tests:              z.array(TestCaseSchema).optional(),
  followUps:          z.array(FollowUpSchema).optional(),
  optimalTimeComplexity:  z.string().trim().min(1).max(64).optional(),
  optimalSpaceComplexity: z.string().trim().min(1).max(64).optional(),
  complexityExplanation:  z.string().trim().min(1).max(1000).optional(),
  options:            z.array(z.string()).optional(),
  correctIndex:       z.number().int().min(0).optional(),
  explanation:        z.string().optional(),
  codeSnippet:        z.string().optional(),
  gotchaExplanation:  z.string().optional(),
  starterHtml:        z.string().optional(),
  starterCss:         z.string().optional(),
  starterJs:          z.string().optional(),
  solutionHtml:       z.string().optional(),
  solutionCss:        z.string().optional(),
  solutionJs:         z.string().optional(),
  uiChecks:           z.array(UiCheckSchema).min(1).optional(),
})

export const EvaluateProblemSchema = z.object({
  code:          z.string().min(1).max(200_000),
  followUpIndex: z.number().int().min(0).max(20).optional(),
  mode:          z.enum(['submit', 'oa', 'mock_interview']).optional().default('submit'),
})

export type EvaluateProblemInput = z.infer<typeof EvaluateProblemSchema>
export type RevealHintRequestInput = z.infer<typeof RevealHintRequestSchema>
export type PostAttemptReviewRequestInput = z.infer<typeof PostAttemptReviewRequestSchema>
export type CreateProblemInput = z.infer<typeof CreateProblemSchema>
export type PatchProblemInput  = z.infer<typeof PatchProblemSchema>


const filterValue = z.string().trim().max(128).optional()
const pageNumber = z.string().regex(/^\d{1,7}$/).optional()
export const ProblemListQuerySchema = z.object({
  page: pageNumber,
  limit: pageNumber,
  category: filterValue,
  difficulty: filterValue,
  search: filterValue,
  type: z.enum(['coding', 'mcq', 'trick', 'debug', 'quiz', 'ui', 'practice']).optional(),
  patternTag: filterValue,
  collectionId: filterValue,
  company: filterValue,
  recency: z.enum(['30d', '3m', '6m', '1y', 'all']).optional(),
  minFrequency: z.string().regex(/^[1-5]$/).optional(),
  sort: z.enum(['default', 'frequency', 'recency']).optional(),
  studyListId: filterValue,
  status: z.enum(['all', 'solved', 'unsolved']).optional(),
})
