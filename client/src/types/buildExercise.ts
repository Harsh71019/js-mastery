export type BuildExerciseRuntime =
  | 'javascript'
  | 'typescript'
  | 'react'
  | 'nextjs'
  | 'nodejs'
  | 'nestjs'
  | 'postgresql'
  | 'fullstack'

export type BuildExerciseMode = 'learn' | 'practice' | 'independent' | 'real_world'

export type BuildExerciseDifficulty = 'easy' | 'medium' | 'hard'

export type BuildExerciseStatus = 'draft' | 'published'

export type BuildExerciseFileLanguage =
  | 'javascript'
  | 'typescript'
  | 'tsx'
  | 'jsx'
  | 'sql'
  | 'json'
  | 'css'
  | 'html'
  | 'markdown'

export type BuildSetupPurpose = 'config' | 'schema' | 'seed' | 'harness' | 'types' | 'asset'

export type BuildVariantKind = 'primary' | 'transfer' | 'reassessment'

export interface BuildEditableFile {
  path: string
  language: BuildExerciseFileLanguage
  starterContent: string
  independentBlankContent?: string
  description?: string
}

export interface BuildFixedSetupFile {
  path: string
  language: BuildExerciseFileLanguage
  content: string
  readOnly: true
  purpose: BuildSetupPurpose
}

export interface BuildAllowedTools {
  modes: BuildExerciseMode[]
  docsAllowed: boolean
  progressiveHintsAllowed: boolean
  aiAssistanceAllowed: boolean
  externalPackages: string[]
}

export interface BuildVisibleExample {
  id: string
  title: string
  description: string
  inputSummary: string
  expectedSummary: string
  datasetName?: string
}

export interface BuildRubricCriterion {
  id: string
  label: string
  description: string
  weight: number
  required?: boolean
}

export interface BuildGradingRubric {
  passingScore: number
  criteria: BuildRubricCriterion[]
}

export interface PublicBuildVariant {
  variantId: string
  kind: BuildVariantKind
  title: string
  promptDelta: string
  transferFamily?: string
  editableFileOverrides?: BuildEditableFile[]
  fixedSetupOverrides?: BuildFixedSetupFile[]
  targetTimeMinutes?: number
  privateCheckOverrideCount?: number
}

/**
 * Public client-facing representation of a Build exercise.
 * Private grading checks, private variant overrides, hints, and reference
 * solutions are strictly omitted by the server.
 */
export interface PublicBuildExercise {
  schemaVersion: number
  contractVersion: number
  id: string
  title: string
  summary: string
  prompt: string
  status: BuildExerciseStatus
  difficulty: BuildExerciseDifficulty
  runtime: BuildExerciseRuntime
  frameworkVersion?: string
  skillIds: string[]
  prerequisiteExerciseIds: string[]
  prerequisiteSkillIds: string[]
  transferFamily: string
  targetTimeMinutes: number
  allowedTools: BuildAllowedTools
  editableFiles: BuildEditableFile[]
  fixedSetupFiles: BuildFixedSetupFile[]
  visibleExamples: BuildVisibleExample[]
  privateCheckCount: number
  rubric: BuildGradingRubric
  variants: PublicBuildVariant[]
}
