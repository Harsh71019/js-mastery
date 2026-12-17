import { Router } from 'express'
import * as studyListController from '../controllers/studyListController'
import { validate } from '../middleware/validate'
import {
  CreateStudyListSchema,
  ModifyListProblemSchema,
  UpdateStudyListSchema,
} from '../types/schemas/studyListSchemas'

const router = Router()

router.get('/', studyListController.listAll)
router.post('/', validate(CreateStudyListSchema), studyListController.create)
router.post(
  '/bookmarks/toggle',
  validate(ModifyListProblemSchema),
  studyListController.toggleBookmark,
)
router.get('/:id', studyListController.getOne)
router.patch('/:id', validate(UpdateStudyListSchema), studyListController.update)
router.delete('/:id', studyListController.remove)
router.post(
  '/:id/problems',
  validate(ModifyListProblemSchema),
  studyListController.addProblem,
)
router.delete('/:id/problems/:problemId', studyListController.removeProblem)

export default router
