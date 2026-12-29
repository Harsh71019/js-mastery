import { Router } from 'express'
import * as mockSessionController from '../controllers/mockSessionController'
import { validate } from '../middleware/validate'
import {
  CheckpointMockSessionSchema,
  StartMockSessionSchema,
  SubmitMockSessionSchema,
} from '../types/schemas/mockSessionSchemas'

const router = Router()

router.get('/', mockSessionController.listSessions)
router.get('/active', mockSessionController.getActiveSession)
router.post('/', validate(StartMockSessionSchema), mockSessionController.startSession)
router.get('/:sessionId', mockSessionController.getSession)
router.patch(
  '/:sessionId/checkpoint',
  validate(CheckpointMockSessionSchema),
  mockSessionController.checkpointSession,
)
router.post(
  '/:sessionId/submit',
  validate(SubmitMockSessionSchema),
  mockSessionController.submitSession,
)
router.post('/:sessionId/abandon', mockSessionController.abandonSession)

export default router
