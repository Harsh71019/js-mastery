import { Router } from 'express'
import * as targetStudyPlanController from '../controllers/targetStudyPlanController'
import { validate } from '../middleware/validate'
import {
  CreateTargetStudyPlanSchema,
  RebalanceTargetStudyPlanSchema,
  UpdateTargetStudyPlanSchema,
} from '../types/schemas/targetStudyPlanSchemas'

const router = Router()

router.get('/', targetStudyPlanController.listPlans)
router.get('/active', targetStudyPlanController.getActivePlan)
router.post(
  '/active/rebalance',
  validate(RebalanceTargetStudyPlanSchema),
  targetStudyPlanController.rebalanceActivePlan,
)
router.post('/', validate(CreateTargetStudyPlanSchema), targetStudyPlanController.createPlan)
router.get('/:planId', targetStudyPlanController.getPlan)
router.patch(
  '/:planId',
  validate(UpdateTargetStudyPlanSchema),
  targetStudyPlanController.updatePlan,
)
router.post(
  '/:planId/rebalance',
  validate(RebalanceTargetStudyPlanSchema),
  targetStudyPlanController.rebalancePlan,
)
router.delete('/:planId', targetStudyPlanController.archivePlan)

export default router
