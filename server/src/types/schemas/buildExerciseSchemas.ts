import { z } from 'zod'
import { BB02_CONTRACT_VERSION, BB02_ID_REGEX } from '../../utils/bb02Contract'

export const BUILD_EXERCISE_SCHEMA_VERSION = 1 as const

export const BUILD_EXERCISE_RUNTIMES = [
  'javascript',
  'typescript',
  'react',
  'nextjs',
  'nodejs',
  'nestjs',
  'postgresql',
  'fullstack',
] as const
export type BuildExerciseRuntime = (typeof BUILD_EXERCISE_RUNTIMES)[number]

export const BUILD_EXERCISE_MODES = [
  'learn',
  'practice',
  'independent',
  'real_world',
] as const
export type BuildExerciseMode = (typeof BUILD_EXERCISE_MODES)[number]

export const BUILD_EXERCISE_DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export type BuildExerciseDifficulty = (typeof BUILD_EXERCISE_DIFFICULTIES)[number]

export const BUILD_EXERCISE_STATUSES = ['draft', 'published'] as const
export type BuildExerciseStatus = (typeof BUILD_EXERCISE_STATUSES)[number]

export const BUILD_EXERCISE_FILE_LANGUAGES = [
  'javascript',
  'typescript',
  'tsx',
  'jsx',
  'sql',
  'json',
  'css',
  'html',
  'markdown',
] as const
export type BuildExerciseFileLanguage = (typeof BUILD_EXERCISE_FILE_LANGUAGES)[number]

export const BUILD_SETUP_PURPOSES = [
  'config',
  'schema',
  'seed',
  'harness',
  'types',
  'asset',
] as const
export type BuildSetupPurpose = (typeof BUILD_SETUP_PURPOSES)[number]

export const BUILD_CHECK_KINDS = [
  'unit',
  'behavior',
  'sql_result',
  'http',
  'integration',
  'typecheck',
  'lint',
] as const
export type BuildCheckKind = (typeof BUILD_CHECK_KINDS)[number]

export const BUILD_VARIANT_KINDS = ['primary', 'transfer', 'reassessment'] as const
export type BuildVariantKind = (typeof BUILD_VARIANT_KINDS)[number]

export const BUILD_HINT_KINDS = [
  'guiding_question',
  'concept',
  'api_pointer',
  'pseudocode',
] as const
export type BuildHintKind = (typeof BUILD_HINT_KINDS)[number]

const bb02IdSchema = z
  .string()
  .regex(BB02_ID_REGEX, 'must match BB02 opaque ID pattern (lowercase letters, digits, dots, hyphens; 1-80 chars)')

const nonEmptyUniqueBb02Ids = (min: number, max: number) =>
  z
    .array(bb02IdSchema)
    .min(min)
    .max(max)
    .refine((ids) => new Set(ids).size === ids.length, 'must contain unique IDs')

export const EditableFileSchema = z.object({
  path: z.string().min(1).max(240),
  language: z.enum(BUILD_EXERCISE_FILE_LANGUAGES),
  starterContent: z.string(),
  independentBlankContent: z.string().optional(),
  description: z.string().max(400).optional(),
})

export const FixedSetupFileSchema = z.object({
  path: z.string().min(1).max(240),
  language: z.enum(BUILD_EXERCISE_FILE_LANGUAGES),
  content: z.string(),
  readOnly: z.literal(true),
  purpose: z.enum(BUILD_SETUP_PURPOSES),
})

export const AllowedToolsSchema = z.object({
  modes: z
    .array(z.enum(BUILD_EXERCISE_MODES))
    .min(1)
    .max(BUILD_EXERCISE_MODES.length)
    .refine((modes) => new Set(modes).size === modes.length, 'modes must be unique'),
  docsAllowed: z.boolean(),
  progressiveHintsAllowed: z.boolean(),
  aiAssistanceAllowed: z.boolean(),
  externalPackages: z.array(z.string().min(1).max(128)).max(50).default([]),
})

export const VisibleExampleSchema = z.object({
  id: bb02IdSchema,
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(1000),
  inputSummary: z.string().trim().min(1).max(1000),
  expectedSummary: z.string().trim().min(1).max(1000),
  datasetName: z.string().trim().min(1).max(120).optional(),
})

export const PrivateCheckSchema = z.object({
  id: bb02IdSchema,
  label: z.string().trim().min(1).max(200),
  kind: z.enum(BUILD_CHECK_KINDS),
  weight: z.number().positive().max(100),
  criterionId: bb02IdSchema,
  checkCode: z.string().min(1).max(100_000).optional(),
  sqlFixture: z
    .object({
      datasetId: bb02IdSchema,
      seedSql: z.string().min(1).max(100_000),
      expectedRows: z.array(z.record(z.string(), z.unknown())),
      orderSensitive: z.boolean().default(false),
    })
    .optional(),
  timeoutMs: z.number().int().positive().max(60_000).optional(),
})

export const RubricCriterionSchema = z.object({
  id: bb02IdSchema,
  label: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(1000),
  weight: z.number().positive().max(100),
  required: z.boolean().optional(),
})

export const GradingRubricSchema = z.object({
  passingScore: z.number().min(1).max(100),
  criteria: z.array(RubricCriterionSchema).min(1).max(20),
})

export const BuildVariantSchema = z.object({
  variantId: bb02IdSchema,
  kind: z.enum(BUILD_VARIANT_KINDS),
  title: z.string().trim().min(1).max(160),
  promptDelta: z.string().trim().min(1).max(2000),
  transferFamily: bb02IdSchema.optional(),
  editableFileOverrides: z.array(EditableFileSchema).optional(),
  fixedSetupOverrides: z.array(FixedSetupFileSchema).optional(),
  privateCheckOverrides: z.array(PrivateCheckSchema).min(1).optional(),
  targetTimeMinutes: z.number().positive().max(480).optional(),
})

export const ProgressiveHintSchema = z.object({
  level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  kind: z.enum(BUILD_HINT_KINDS),
  content: z.string().trim().min(1).max(4000),
})

export const BuildExerciseSchema = z.object({
  schemaVersion: z.literal(BUILD_EXERCISE_SCHEMA_VERSION),
  contractVersion: z.literal(BB02_CONTRACT_VERSION).default(BB02_CONTRACT_VERSION),
  id: bb02IdSchema,
  title: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(500),
  prompt: z.string().trim().min(1).max(20_000),
  status: z.enum(BUILD_EXERCISE_STATUSES).default('published'),
  difficulty: z.enum(BUILD_EXERCISE_DIFFICULTIES),
  runtime: z.enum(BUILD_EXERCISE_RUNTIMES),
  frameworkVersion: z.string().trim().min(1).max(64).optional(),
  skillIds: nonEmptyUniqueBb02Ids(1, 32),
  prerequisiteExerciseIds: nonEmptyUniqueBb02Ids(0, 32).default([]),
  prerequisiteSkillIds: nonEmptyUniqueBb02Ids(0, 32).default([]),
  transferFamily: bb02IdSchema,
  targetTimeMinutes: z.number().positive().max(480),
  allowedTools: AllowedToolsSchema,
  editableFiles: z.array(EditableFileSchema).min(1).max(50),
  fixedSetupFiles: z.array(FixedSetupFileSchema).max(50).default([]),
  visibleExamples: z.array(VisibleExampleSchema).min(1).max(20),
  privateChecks: z.array(PrivateCheckSchema).min(1).max(100),
  rubric: GradingRubricSchema,
  variants: z.array(BuildVariantSchema).min(1).max(20),
  hints: z.array(ProgressiveHintSchema).max(10).optional(),
})

export type BuildExerciseInput = z.infer<typeof BuildExerciseSchema>
export type EditableFile = z.infer<typeof EditableFileSchema>
export type FixedSetupFile = z.infer<typeof FixedSetupFileSchema>
export type PrivateCheck = z.infer<typeof PrivateCheckSchema>
export type BuildVariant = z.infer<typeof BuildVariantSchema>
export type GradingRubric = z.infer<typeof GradingRubricSchema>

export const ReferenceSolutionFileSchema = z.object({
  path: z.string().min(1).max(240),
  language: z.enum(BUILD_EXERCISE_FILE_LANGUAGES),
  content: z.string(),
})

export const BuildExerciseReferenceSolutionSchema = z.object({
  schemaVersion: z.literal(BUILD_EXERCISE_SCHEMA_VERSION),
  exerciseId: bb02IdSchema,
  variantId: bb02IdSchema,
  files: z.array(ReferenceSolutionFileSchema).min(1).max(50),
  explanation: z.string().trim().min(1).max(10_000),
  keyDecisions: z.array(z.string().trim().min(1).max(500)).default([]),
})

export type BuildExerciseReferenceSolutionInput = z.infer<
  typeof BuildExerciseReferenceSolutionSchema
>

export const BUILD_DURATION_BUCKETS = ['quick', 'standard', 'deep'] as const
export const BUILD_READINESS_FILTERS = [
  'ready',
  'unavailable',
  'needs_review',
  'mastered',
] as const

export const ListBuildExercisesQuerySchema = z.object({
  runtime: z.enum(BUILD_EXERCISE_RUNTIMES).optional(),
  difficulty: z.enum(BUILD_EXERCISE_DIFFICULTIES).optional(),
  skillId: bb02IdSchema.optional(),
  skill: z.string().trim().min(1).max(80).optional(),
  transferFamily: bb02IdSchema.optional(),
  duration: z.enum(BUILD_DURATION_BUCKETS).optional(),
  readiness: z.enum(BUILD_READINESS_FILTERS).optional(),
  q: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().positive().max(1000).optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
})

export type ListBuildExercisesQuery = z.infer<typeof ListBuildExercisesQuerySchema>
