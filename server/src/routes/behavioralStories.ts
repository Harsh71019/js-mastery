import { Router } from 'express'
import * as behavioralStoryController from '../controllers/behavioralStoryController'
import { validate } from '../middleware/validate'
import {
  CreateBehavioralStorySchema,
  PracticeBehavioralStorySchema,
  UpdateBehavioralStorySchema,
} from '../types/schemas/behavioralStorySchemas'

const router = Router()

// Specific routes before parameterized /:storyId routes
router.get('/', behavioralStoryController.listStories)
router.get('/recall-queue', behavioralStoryController.getRecallQueue)
router.post('/', validate(CreateBehavioralStorySchema), behavioralStoryController.createStory)

router.get('/:storyId', behavioralStoryController.getStory)
router.patch(
  '/:storyId',
  validate(UpdateBehavioralStorySchema),
  behavioralStoryController.updateStory,
)
router.post(
  '/:storyId/practice',
  validate(PracticeBehavioralStorySchema),
  behavioralStoryController.practiceStory,
)
router.delete('/:storyId', behavioralStoryController.deleteStory)

export default router
