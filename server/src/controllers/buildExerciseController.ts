import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import { AppError, BadRequestError } from '../middleware/AppError'
import * as buildExerciseService from '../services/buildExerciseService'
import { ListBuildExercisesQuerySchema } from '../types/schemas/buildExerciseSchemas'
import { paginated, success } from '../utils/apiResponse'
import { param } from '../utils/param'

export const listRuntimes = catchAsync(async (_req: Request, res: Response) => {
  const signal = res.locals.abortSignal as AbortSignal | undefined
  const runtimes = await buildExerciseService.listBuildRuntimes(signal)
  res.json(success(runtimes))
})

export const getReviewHub = catchAsync(async (req: Request, res: Response) => {
  if (!req.userId) {
    throw new AppError(401, 'Sign-in required')
  }
  const signal = res.locals.abortSignal as AbortSignal | undefined
  const hub = await buildExerciseService.getReviewHub(req.userId, signal)
  res.json(success(hub))
})

export const listPublished = catchAsync(async (req: Request, res: Response) => {
  const parsed = ListBuildExercisesQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new BadRequestError(message)
  }
  const signal = res.locals.abortSignal as AbortSignal | undefined
  const result = await buildExerciseService.listPublishedExercises(parsed.data, signal, req.userId)
  res.json(paginated(result.exercises, result.pagination))
})

export const getPublishedById = catchAsync(async (req: Request, res: Response) => {
  const signal = res.locals.abortSignal as AbortSignal | undefined
  const exercise = await buildExerciseService.getPublishedExerciseById(param(req, 'id'), signal)
  res.json(success(exercise))
})

export const createExercise = catchAsync(async (req: Request, res: Response) => {
  const created = await buildExerciseService.createOrReplaceExercise(req.body)
  res.status(201).json(success(created))
})

export const replaceExercise = catchAsync(async (req: Request, res: Response) => {
  const updated = await buildExerciseService.createOrReplaceExercise(req.body, param(req, 'id'))
  res.json(success(updated))
})

export const putReferenceSolution = catchAsync(async (req: Request, res: Response) => {
  const saved = await buildExerciseService.upsertReferenceSolution(
    param(req, 'id'),
    param(req, 'variantId'),
    req.body,
  )
  res.json(success(saved))
})

export const getReferenceSolution = catchAsync(async (req: Request, res: Response) => {
  const signal = res.locals.abortSignal as AbortSignal | undefined
  const solution = await buildExerciseService.getReferenceSolution(
    param(req, 'id'),
    param(req, 'variantId'),
    signal,
  )
  res.json(success(solution))
})
