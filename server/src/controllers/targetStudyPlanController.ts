import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as targetStudyPlanService from '../services/targetStudyPlanService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import type {
  CreateTargetStudyPlanInput,
  RebalanceTargetStudyPlanInput,
  UpdateTargetStudyPlanInput,
} from '../types/schemas/targetStudyPlanSchemas'

export const listPlans = catchAsync(async (req: Request, res: Response) => {
  const data = await targetStudyPlanService.listTargetStudyPlans(req.userId)
  res.json(success(data))
})

export const getActivePlan = catchAsync(async (req: Request, res: Response) => {
  const data = await targetStudyPlanService.getActiveTargetStudyPlan(req.userId)
  res.json(success(data))
})

export const getPlan = catchAsync(async (req: Request, res: Response) => {
  const data = await targetStudyPlanService.getTargetStudyPlan(param(req, 'planId'), req.userId)
  res.json(success(data))
})

export const createPlan = catchAsync(async (req: Request, res: Response) => {
  const data = await targetStudyPlanService.createTargetStudyPlan(
    req.body as CreateTargetStudyPlanInput,
    req.userId,
  )
  res.status(201).json(success(data))
})

export const updatePlan = catchAsync(async (req: Request, res: Response) => {
  const data = await targetStudyPlanService.updateTargetStudyPlan(
    param(req, 'planId'),
    req.body as UpdateTargetStudyPlanInput,
    req.userId,
  )
  res.json(success(data))
})

export const rebalanceActivePlan = catchAsync(async (req: Request, res: Response) => {
  const data = await targetStudyPlanService.rebalanceTargetStudyPlan(
    'active',
    req.body as RebalanceTargetStudyPlanInput,
    req.userId,
  )
  res.json(success(data))
})

export const rebalancePlan = catchAsync(async (req: Request, res: Response) => {
  const data = await targetStudyPlanService.rebalanceTargetStudyPlan(
    param(req, 'planId'),
    req.body as RebalanceTargetStudyPlanInput,
    req.userId,
  )
  res.json(success(data))
})

export const archivePlan = catchAsync(async (req: Request, res: Response) => {
  const data = await targetStudyPlanService.archiveTargetStudyPlan(param(req, 'planId'), req.userId)
  res.json(success(data))
})
