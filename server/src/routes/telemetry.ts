import { Router } from 'express'
import * as telemetryController from '../controllers/telemetryController'
import { validate } from '../middleware/validate'
import { UpsertCodingSessionSchema } from '../types/schemas/telemetrySchemas'

const router = Router()

router.get('/dashboard', telemetryController.getDashboard)
router.get('/problems/:problemId/history', telemetryController.getProblemHistory)
router.get('/problems/:problemId', telemetryController.getProblemStats)
router.put('/sessions/:sessionId', validate(UpsertCodingSessionSchema), telemetryController.upsertSession)
// POST alias for navigator.sendBeacon which only supports POST
router.post('/sessions/:sessionId', validate(UpsertCodingSessionSchema), telemetryController.upsertSession)

export default router
