import { Router } from 'express'
import { z } from 'zod'
import { validate } from '../middleware/validate'
import { strictLimiter } from '../middleware/rateLimiter'
import * as branchbookController from '../controllers/branchbookController'

const CreateTokenSchema = z.object({
  label: z.string().trim().min(1).max(80),
  expiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
})

export const branchbookTokenRouter = Router()
branchbookTokenRouter.post('/', strictLimiter, validate(CreateTokenSchema), branchbookController.createToken)
branchbookTokenRouter.get('/', branchbookController.listTokens)
branchbookTokenRouter.delete('/:tokenId', branchbookController.revokeToken)

export const branchbookFeedRouter = Router()
branchbookFeedRouter.get('/summary', branchbookController.getSummary)
branchbookFeedRouter.get('/events', branchbookController.getEvents)
branchbookFeedRouter.get('/stats', branchbookController.getStats)
branchbookFeedRouter.get('/changes', branchbookController.getChanges)
branchbookFeedRouter.get('/stream', branchbookController.streamChanges)
