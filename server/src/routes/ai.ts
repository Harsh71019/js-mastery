import { Router } from 'express'
import * as aiController from '../controllers/aiController'
import { strictLimiter } from '../middleware/rateLimiter'
import { validate } from '../middleware/validate'
import {
  CodeReviewRequestSchema,
  PitchGradeRequestSchema,
  SocraticRequestSchema,
} from '../types/schemas/aiSchemas'

const router = Router()

router.get('/status', aiController.getStatus)
router.post('/socratic', strictLimiter, validate(SocraticRequestSchema), aiController.socratic)
router.post('/pitch-grade', strictLimiter, validate(PitchGradeRequestSchema), aiController.pitchGrade)
router.post('/code-review', strictLimiter, validate(CodeReviewRequestSchema), aiController.codeReview)

export default router
