import { Router } from 'express'
import * as problemController from '../controllers/problemController'
import { ownerAuth } from '../middleware/ownerAuth'
import { strictLimiter } from '../middleware/rateLimiter'
import { adminAuth } from '../middleware/adminAuth'
import { validate } from '../middleware/validate'
import {
  CreateProblemSchema,
  BulkCreateProblemSchema,
  EvaluateProblemSchema,
  RevealHintRequestSchema,
  PostAttemptReviewRequestSchema,
} from '../types/schemas/problemSchemas'

const router = Router()

router.post('/',                     strictLimiter, adminAuth, validate(CreateProblemSchema), problemController.createOne)
router.post('/bulk',                 strictLimiter, adminAuth, validate(BulkCreateProblemSchema), problemController.bulkCreate)
router.use(ownerAuth)
router.get('/',                      problemController.list)
router.get('/patterns/roadmap',      problemController.patternRoadmap)
router.get('/patterns/flash-drill',  problemController.patternFlashDrill)
router.get('/patterns',              problemController.patterns)
router.get('/categories/counts',     problemController.categoryCounts)
router.get('/collections/counts',    problemController.collectionCounts)
router.get('/companies/counts',      problemController.companyCounts)
router.get('/company-playbooks',     problemController.companyPlaybooks)
router.get('/company-playbooks/:slug', problemController.companyPlaybookBySlug)
router.get('/study-plans',           problemController.studyPlans)
router.get('/quiz/stats',            problemController.quizStats)
router.get('/:id/workspace',         problemController.getWorkspace)
router.get('/:id/hints',             problemController.getHints)
router.post('/:id/hints/reveal',     validate(RevealHintRequestSchema), problemController.revealHint)
router.post('/:id/post-attempt-review', validate(PostAttemptReviewRequestSchema), problemController.postAttemptReview)
router.get('/:id/submit-tests',      problemController.submitTests)
router.post('/:id/evaluate',         validate(EvaluateProblemSchema), problemController.evaluate)
router.get('/:id',                   problemController.getById)

export default router
