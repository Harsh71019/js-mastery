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
