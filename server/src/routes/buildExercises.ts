import { Router } from 'express'
import * as buildExerciseController from '../controllers/buildExerciseController'

export const buildExercisesRouter = Router()
buildExercisesRouter.get('/', buildExerciseController.listPublished)
buildExercisesRouter.get('/:id', buildExerciseController.getPublishedById)

export const adminBuildExercisesRouter = Router()
adminBuildExercisesRouter.post('/', buildExerciseController.createExercise)
adminBuildExercisesRouter.put('/:id', buildExerciseController.replaceExercise)
adminBuildExercisesRouter.put(
  '/:id/reference-solutions/:variantId',
  buildExerciseController.putReferenceSolution,
)
adminBuildExercisesRouter.get(
  '/:id/reference-solutions/:variantId',
  buildExerciseController.getReferenceSolution,
)

export default buildExercisesRouter
