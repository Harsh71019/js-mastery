import { BadRequestError, NotFoundError } from '../middleware/AppError'
import * as buildExerciseRepo from '../repositories/buildExerciseRepository'
import type {
  BuildExerciseInput,
  ListBuildExercisesQuery,
} from '../types/schemas/buildExerciseSchemas'
import {
  detectPrerequisiteCycles,
  sanitizePublicBuildExercise,
  validateBuildExercise,
  validateReferenceSolution,
  type PublicBuildExercise,
} from '../utils/buildExerciseValidation'

export interface PublicBuildExerciseListResult {
  exercises: PublicBuildExercise[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export const listPublishedExercises = async (
  query: ListBuildExercisesQuery,
  signal?: AbortSignal,
): Promise<PublicBuildExerciseListResult> => {
  const page = query.page ?? 1
  const limit = query.limit ?? 20
  const skip = (page - 1) * limit

  const filter: Record<string, unknown> = { status: 'published' }
  if (query.runtime) filter.runtime = query.runtime
  if (query.difficulty) filter.difficulty = query.difficulty
  if (query.skillId) filter.skillIds = query.skillId
  if (query.transferFamily) filter.transferFamily = query.transferFamily

  const [docs, total] = await buildExerciseRepo.findPublicList(filter, skip, limit, signal)
  const exercises = docs.map((doc) =>
    sanitizePublicBuildExercise(doc as unknown as Record<string, unknown>),
  )

  return {
    exercises,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  }
}

export const getPublishedExerciseById = async (
  id: string,
  signal?: AbortSignal,
): Promise<PublicBuildExercise> => {
  const doc = await buildExerciseRepo.findPublicById(id, signal)
  if (!doc) {
    throw new NotFoundError(`Build exercise "${id}" not found`)
  }
  return sanitizePublicBuildExercise(doc as unknown as Record<string, unknown>)
}

const formatIssues = (issues: ReadonlyArray<{ field: string; message: string }>): string =>
  issues.map((i) => `${i.field}: ${i.message}`).join('; ')

const assertNoPrerequisiteCycle = async (
  candidate: Pick<BuildExerciseInput, 'id' | 'prerequisiteExerciseIds'>,
): Promise<void> => {
  const existing = await buildExerciseRepo.findAllPrerequisiteLinks()
  const nodeMap = new Map<string, { id: string; prerequisiteExerciseIds: string[] }>()
  for (const row of existing) {
    nodeMap.set(row.id, {
      id: row.id,
      prerequisiteExerciseIds: Array.isArray(row.prerequisiteExerciseIds)
        ? row.prerequisiteExerciseIds
        : [],
    })
  }
  nodeMap.set(candidate.id, {
    id: candidate.id,
    prerequisiteExerciseIds: candidate.prerequisiteExerciseIds,
  })

  const cycles = detectPrerequisiteCycles(Array.from(nodeMap.values()))
  if (cycles.length > 0) {
    const formatted = cycles.map((c) => c.join(' -> ')).join('; ')
    throw new BadRequestError(`Circular prerequisite link detected: ${formatted}`)
  }
}

export const createOrReplaceExercise = async (
  input: unknown,
  expectedId?: string,
) => {
  const validation = validateBuildExercise(input)
  if (!validation.valid || !validation.data) {
    throw new BadRequestError(formatIssues(validation.issues))
  }
  const exercise = validation.data
  if (expectedId && exercise.id !== expectedId) {
    throw new BadRequestError(`Exercise id mismatch: URL "${expectedId}" vs body "${exercise.id}"`)
  }

  await assertNoPrerequisiteCycle(exercise)
  const saved = await buildExerciseRepo.upsertExercise(exercise)
  return sanitizePublicBuildExercise(
    saved as unknown as Record<string, unknown>,
    exercise.privateChecks.length,
  )
}

export const upsertReferenceSolution = async (
  exerciseId: string,
  variantId: string,
  input: unknown,
) => {
  const exerciseDoc = await buildExerciseRepo.findFullById(exerciseId)
  if (!exerciseDoc) {
    throw new NotFoundError(`Build exercise "${exerciseId}" not found`)
  }

  const exerciseValidation = validateBuildExercise(exerciseDoc)
  if (!exerciseValidation.valid || !exerciseValidation.data) {
    throw new BadRequestError(`Stored exercise "${exerciseId}" is invalid`)
  }

  const candidate =
    input && typeof input === 'object' && !Array.isArray(input)
      ? { ...(input as Record<string, unknown>), exerciseId, variantId }
      : input

  const solutionValidation = validateReferenceSolution(candidate, exerciseValidation.data)
  if (!solutionValidation.valid || !solutionValidation.data) {
    throw new BadRequestError(formatIssues(solutionValidation.issues))
  }

  return buildExerciseRepo.upsertReferenceSolution(solutionValidation.data)
}

export const getReferenceSolution = async (
  exerciseId: string,
  variantId: string,
  signal?: AbortSignal,
) => {
  const solution = await buildExerciseRepo.findReferenceSolution(exerciseId, variantId, signal)
  if (!solution) {
    throw new NotFoundError(
      `Reference solution not found for exercise "${exerciseId}" variant "${variantId}"`,
    )
  }
  return solution
}
