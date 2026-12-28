import { Router } from 'express'
import * as submissionController from '../controllers/submissionController'
import { validate } from '../middleware/validate'
import { CreateSubmissionSchema, SubmissionReflectionSchema } from '../types/schemas/submissionSchemas'

const router = Router()

router.post('/:problemId', validate(CreateSubmissionSchema), submissionController.create)
router.get('/:problemId', submissionController.list)
router.get('/:problemId/distribution', submissionController.getDistribution)
router.get('/:problemId/:submissionId', submissionController.getOne)
router.patch(
  '/:problemId/:submissionId/reflection',
  validate(SubmissionReflectionSchema),
  submissionController.saveReflection,
)

export default router
