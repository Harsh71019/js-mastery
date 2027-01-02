import {
  BuildExerciseReferenceSolutionSchema,
  BuildExerciseSchema,
  type BuildExerciseInput,
  type BuildExerciseReferenceSolutionInput,
  type BuildVariant,
} from '../types/schemas/buildExerciseSchemas'

export interface ExerciseValidationIssue {
  field: string
  message: string
}

export type SafePathResult =
  | { valid: true; path: string }
  | { valid: false; reason: string }

const WINDOWS_DRIVE_REGEX = /^[a-zA-Z]:/
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_REGEX = /[\u0000-\u001f\u007f]/
const FORBIDDEN_SEGMENT_NAMES = new Set(['.git', 'node_modules'])

/**
 * Validates that a build exercise file path is a safe, relative POSIX path
 * without traversal, absolute prefixes, backslashes, control chars, or
 * sensitive/generated directories (.env*, .git, node_modules).
 */
export const validateSafeRelativePath = (rawPath: string): SafePathResult => {
  if (typeof rawPath !== 'string') {
    return { valid: false, reason: 'path must be a string' }
  }
  if (rawPath.length === 0) {
    return { valid: false, reason: 'path must not be empty' }
  }
  if (rawPath.length > 240) {
    return { valid: false, reason: 'path exceeds 240 characters' }
  }
  if (rawPath !== rawPath.trim()) {
    return { valid: false, reason: 'path must not have leading or trailing whitespace' }
  }
  if (CONTROL_CHAR_REGEX.test(rawPath)) {
    return { valid: false, reason: 'path must not contain control characters' }
  }
  if (rawPath.includes('\\')) {
    return { valid: false, reason: 'path must use POSIX forward slashes only' }
  }
  if (rawPath.startsWith('/')) {
    return { valid: false, reason: 'absolute paths are forbidden' }
  }
  if (WINDOWS_DRIVE_REGEX.test(rawPath)) {
    return { valid: false, reason: 'Windows drive prefixes are forbidden' }
  }
  if (rawPath.endsWith('/')) {
    return { valid: false, reason: 'path must reference a file, not a directory' }
  }

  const segments = rawPath.split('/')
  for (const segment of segments) {
    if (segment.length === 0) {
      return { valid: false, reason: 'path must not contain empty segments (//)' }
    }
    if (segment === '.' || segment === '..') {
      return { valid: false, reason: `path segment "${segment}" is forbidden` }
    }
    const lower = segment.toLowerCase()
    if (FORBIDDEN_SEGMENT_NAMES.has(lower)) {
      return { valid: false, reason: `path segment "${segment}" is forbidden` }
    }
    if (lower === '.env' || lower.startsWith('.env.')) {
      return { valid: false, reason: `environment file "${segment}" is forbidden` }
    }
  }

  return { valid: true, path: rawPath }
}

const RUBRIC_WEIGHT_EPSILON = 0.001

const checkFilePaths = (
  files: ReadonlyArray<{ path: string }>,
  fieldPrefix: string,
  issues: ExerciseValidationIssue[],
): Set<string> => {
  const seen = new Set<string>()
  for (let i = 0; i < files.length; i++) {
    const file = files[i]!
    const res = validateSafeRelativePath(file.path)
    if (!res.valid) {
      issues.push({ field: `${fieldPrefix}[${i}].path`, message: res.reason })
      continue
    }
    if (seen.has(res.path)) {
      issues.push({ field: `${fieldPrefix}[${i}].path`, message: `duplicate path "${res.path}"` })
    } else {
      seen.add(res.path)
    }
  }
  return seen
}

const checkPrivateChecks = (
  checks: ReadonlyArray<{ id: string; criterionId: string; kind: string; checkCode?: string; sqlFixture?: unknown }>,
  criterionIds: ReadonlySet<string>,
  fieldPrefix: string,
  issues: ExerciseValidationIssue[],
): void => {
  const seenCheckIds = new Set<string>()
  for (let i = 0; i < checks.length; i++) {
    const check = checks[i]!
    if (seenCheckIds.has(check.id)) {
      issues.push({ field: `${fieldPrefix}[${i}].id`, message: `duplicate check id "${check.id}"` })
    } else {
      seenCheckIds.add(check.id)
    }
    if (!criterionIds.has(check.criterionId)) {
      issues.push({
        field: `${fieldPrefix}[${i}].criterionId`,
        message: `unknown rubric criterion "${check.criterionId}"`,
      })
    }
    if (check.kind === 'sql_result' && !check.sqlFixture) {
      issues.push({
        field: `${fieldPrefix}[${i}].sqlFixture`,
        message: 'sql_result checks require sqlFixture',
      })
    }
    if (check.kind !== 'sql_result' && !check.checkCode && !check.sqlFixture) {
      issues.push({
        field: `${fieldPrefix}[${i}].checkCode`,
        message: `check kind "${check.kind}" requires checkCode`,
      })
    }
  }
}

export interface ValidateBuildExerciseResult {
  valid: boolean
  data?: BuildExerciseInput
  issues: ExerciseValidationIssue[]
}

export const validateBuildExercise = (input: unknown): ValidateBuildExerciseResult => {
  const parsed = BuildExerciseSchema.safeParse(input)
  if (!parsed.success) {
    return {
      valid: false,
      issues: parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'root',
        message: issue.message,
      })),
    }
  }

  const exercise = parsed.data
  const issues: ExerciseValidationIssue[] = []

  // 1. Validate file paths and collisions between editable and fixed setup files
  const editablePaths = checkFilePaths(exercise.editableFiles, 'editableFiles', issues)
  const fixedPaths = checkFilePaths(exercise.fixedSetupFiles, 'fixedSetupFiles', issues)
  for (const p of editablePaths) {
    if (fixedPaths.has(p)) {
      issues.push({
        field: 'fixedSetupFiles',
        message: `path "${p}" cannot be both editable and fixed setup`,
      })
    }
  }

  // 2. Rubric criteria uniqueness & weight sum == 100
  const criterionIds = new Set<string>()
  let weightSum = 0
  for (let i = 0; i < exercise.rubric.criteria.length; i++) {
    const c = exercise.rubric.criteria[i]!
    if (criterionIds.has(c.id)) {
      issues.push({
        field: `rubric.criteria[${i}].id`,
        message: `duplicate rubric criterion id "${c.id}"`,
      })
    } else {
      criterionIds.add(c.id)
    }
    weightSum += c.weight
  }
  if (Math.abs(weightSum - 100) > RUBRIC_WEIGHT_EPSILON) {
    issues.push({
      field: 'rubric.criteria',
      message: `rubric criterion weights must sum to 100 (got ${weightSum})`,
    })
  }

  // 3. Visible example ID uniqueness
  const exampleIds = new Set<string>()
  for (let i = 0; i < exercise.visibleExamples.length; i++) {
    const ex = exercise.visibleExamples[i]!
    if (exampleIds.has(ex.id)) {
      issues.push({
        field: `visibleExamples[${i}].id`,
        message: `duplicate visible example id "${ex.id}"`,
      })
    } else {
      exampleIds.add(ex.id)
    }
  }

  // 4. Private checks linkage to rubric criteria
  checkPrivateChecks(exercise.privateChecks, criterionIds, 'privateChecks', issues)

  // 5. Variants uniqueness, primary requirement, and override validation
  const variantIds = new Set<string>()
  let hasPrimary = false
  for (let i = 0; i < exercise.variants.length; i++) {
    const variant = exercise.variants[i]!
    if (variantIds.has(variant.variantId)) {
      issues.push({
        field: `variants[${i}].variantId`,
        message: `duplicate variantId "${variant.variantId}"`,
      })
    } else {
      variantIds.add(variant.variantId)
    }
    if (variant.kind === 'primary') {
      hasPrimary = true
    }
    if (variant.editableFileOverrides) {
      checkFilePaths(
        variant.editableFileOverrides,
        `variants[${i}].editableFileOverrides`,
        issues,
      )
    }
    if (variant.fixedSetupOverrides) {
      checkFilePaths(
        variant.fixedSetupOverrides,
        `variants[${i}].fixedSetupOverrides`,
        issues,
      )
    }
    if (variant.editableFileOverrides && variant.fixedSetupOverrides) {
      const ovEditable = new Set(variant.editableFileOverrides.map((f) => f.path))
      for (const f of variant.fixedSetupOverrides) {
        if (ovEditable.has(f.path)) {
          issues.push({
            field: `variants[${i}].fixedSetupOverrides`,
            message: `override path "${f.path}" cannot be both editable and fixed setup`,
          })
        }
      }
    }
    if (variant.privateCheckOverrides) {
      checkPrivateChecks(
        variant.privateCheckOverrides,
        criterionIds,
        `variants[${i}].privateCheckOverrides`,
        issues,
      )
    }
  }
  if (!hasPrimary) {
    issues.push({
      field: 'variants',
      message: 'at least one variant must have kind "primary"',
    })
  }

  // 6. Reject direct self-prerequisite link
  if (exercise.prerequisiteExerciseIds.includes(exercise.id)) {
    issues.push({
      field: 'prerequisiteExerciseIds',
      message: `exercise "${exercise.id}" cannot list itself as a prerequisite`,
    })
  }

  if (issues.length > 0) {
    return { valid: false, issues }
  }
  return { valid: true, data: exercise, issues: [] }
}

export interface PrerequisiteNode {
  id: string
  prerequisiteExerciseIds?: readonly string[]
}

/**
 * 3-color DFS cycle detector over exercise prerequisite links.
 * Returns each discovered cycle as an ordered list of exercise IDs ending
 * with the repeated starting node (e.g. ['a', 'b', 'a']).
 */
export const detectPrerequisiteCycles = (nodes: readonly PrerequisiteNode[]): string[][] => {
  const adjacency = new Map<string, readonly string[]>()
  for (const node of nodes) {
    adjacency.set(node.id, node.prerequisiteExerciseIds ?? [])
  }

  const WHITE = 0
  const GRAY = 1
  const BLACK = 2

  const color = new Map<string, number>()
  const stack: string[] = []
  const cycles: string[][] = []
  const seenCycleKeys = new Set<string>()

  const dfs = (id: string): void => {
    color.set(id, GRAY)
    stack.push(id)

    for (const prereq of adjacency.get(id) ?? []) {
      const state = color.get(prereq) ?? WHITE
      if (state === GRAY) {
        const startIdx = stack.indexOf(prereq)
        if (startIdx >= 0) {
          const cycle = [...stack.slice(startIdx), prereq]
          const key = cycle.slice(0, -1).join('->')
          if (!seenCycleKeys.has(key)) {
            seenCycleKeys.add(key)
            cycles.push(cycle)
          }
        }
      } else if (state === WHITE && adjacency.has(prereq)) {
        dfs(prereq)
      }
    }

    stack.pop()
    color.set(id, BLACK)
  }

  for (const node of nodes) {
    if ((color.get(node.id) ?? WHITE) === WHITE) {
      dfs(node.id)
    }
  }

  return cycles
}

export interface ValidateReferenceSolutionResult {
  valid: boolean
  data?: BuildExerciseReferenceSolutionInput
  issues: ExerciseValidationIssue[]
}

export const validateReferenceSolution = (
  solutionInput: unknown,
  exercise: BuildExerciseInput,
): ValidateReferenceSolutionResult => {
  const parsed = BuildExerciseReferenceSolutionSchema.safeParse(solutionInput)
  if (!parsed.success) {
    return {
      valid: false,
      issues: parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'root',
        message: issue.message,
      })),
    }
  }

  const solution = parsed.data
  const issues: ExerciseValidationIssue[] = []

  if (solution.exerciseId !== exercise.id) {
    issues.push({
      field: 'exerciseId',
      message: `expected exerciseId "${exercise.id}", got "${solution.exerciseId}"`,
    })
  }

  const variant = exercise.variants.find((v) => v.variantId === solution.variantId)
  if (!variant) {
    issues.push({
      field: 'variantId',
      message: `variant "${solution.variantId}" does not exist on exercise "${exercise.id}"`,
    })
  }

  const solutionPaths = checkFilePaths(solution.files, 'files', issues)
  const allowedEditablePaths = new Set(
    (variant?.editableFileOverrides ?? exercise.editableFiles).map((f) => f.path),
  )

  for (const p of solutionPaths) {
    if (!allowedEditablePaths.has(p)) {
      issues.push({
        field: 'files',
        message: `reference solution path "${p}" is not an editable file for variant "${solution.variantId}"`,
      })
    }
  }

  if (issues.length > 0) {
    return { valid: false, issues }
  }
  return { valid: true, data: solution, issues: [] }
}

export interface PublicBuildVariant {
  variantId: string
  kind: BuildVariant['kind']
  title: string
  promptDelta: string
  transferFamily?: string
  editableFileOverrides?: BuildVariant['editableFileOverrides']
  fixedSetupOverrides?: BuildVariant['fixedSetupOverrides']
  targetTimeMinutes?: number
  privateCheckOverrideCount?: number
}

export interface PublicBuildExercise {
  schemaVersion: number
  contractVersion: number
  id: string
  title: string
  summary: string
  prompt: string
  status: BuildExerciseInput['status']
  difficulty: BuildExerciseInput['difficulty']
  runtime: BuildExerciseInput['runtime']
  frameworkVersion?: string
  skillIds: string[]
  prerequisiteExerciseIds: string[]
  prerequisiteSkillIds: string[]
  transferFamily: string
  targetTimeMinutes: number
  allowedTools: BuildExerciseInput['allowedTools']
  editableFiles: BuildExerciseInput['editableFiles']
  fixedSetupFiles: BuildExerciseInput['fixedSetupFiles']
  visibleExamples: BuildExerciseInput['visibleExamples']
  privateCheckCount: number
  rubric: BuildExerciseInput['rubric']
  variants: PublicBuildVariant[]
}

/**
 * Strips private grading checks, variant private check overrides, hints, and any
 * accidental reference solution fields before returning an exercise to clients.
 */
export const sanitizePublicBuildExercise = (
  raw: Record<string, unknown>,
  knownPrivateCheckCount?: number,
): PublicBuildExercise => {
  const {
    privateChecks,
    referenceSolution: _refSol,
    referenceSolutions: _refSols,
    hints: _hints,
    _id: _mongoId,
    __v: _version,
    variants,
    ...rest
  } = raw as Record<string, unknown> & {
    privateChecks?: unknown[]
    variants?: Array<Record<string, unknown>>
  }

  const sanitizedVariants: PublicBuildVariant[] = Array.isArray(variants)
    ? variants.map((variant) => {
        const {
          privateCheckOverrides,
          referenceSolution: _vRefSol,
          referenceSolutions: _vRefSols,
          ...variantRest
        } = variant as Record<string, unknown> & { privateCheckOverrides?: unknown[] }
        return {
          ...(variantRest as unknown as Omit<PublicBuildVariant, 'privateCheckOverrideCount'>),
          ...(Array.isArray(privateCheckOverrides)
            ? { privateCheckOverrideCount: privateCheckOverrides.length }
            : {}),
        }
      })
    : []

  const privateCheckCount =
    typeof knownPrivateCheckCount === 'number'
      ? knownPrivateCheckCount
      : Array.isArray(privateChecks)
        ? privateChecks.length
        : typeof raw.privateCheckCount === 'number'
          ? raw.privateCheckCount
          : 0

  return {
    ...(rest as unknown as Omit<PublicBuildExercise, 'privateCheckCount' | 'variants'>),
    privateCheckCount,
    variants: sanitizedVariants,
  }
}
