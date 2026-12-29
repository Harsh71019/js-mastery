import express, { Router } from 'express'
import * as progressController from '../controllers/progressController'
import { validate } from '../middleware/validate'
import {
  SolveBodySchema,
  AttemptBodySchema,
  FollowUpProgressBodySchema,
  ImportBodySchema,
} from '../types/schemas/progressSchemas'

const router = Router()

router.get('/',                          progressController.get)
router.post('/solve/:problemId',         validate(SolveBodySchema),  progressController.solve)
router.post('/attempt/:problemId',       validate(AttemptBodySchema), progressController.attempt)
router.post('/follow-up/:problemId',     validate(FollowUpProgressBodySchema), progressController.recordFollowUp)
router.post('/recall/:problemId',        progressController.recall)
router.post('/recall-skip/:problemId',   progressController.skipRecall)
router.delete('/',                       progressController.reset)
router.get('/review-queue',              progressController.reviewQueue)
router.get('/practice-next',            progressController.practiceNext)
router.get('/activity',                  progressController.activity)
router.get('/execution-times',           progressController.executionTimes)
router.put('/dismiss-banner/:milestone', progressController.dismissBanner)
router.post('/import',                   express.json({ limit: '16mb' }), validate(ImportBodySchema), progressController.importProg)
router.get('/export',                    progressController.exportProg)

export default router
