import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as visitService from '../services/visitService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'

export const stats = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await visitService.getVisitStats(req.userId)))
})

export const record = catchAsync(async (req: Request, res: Response) => {
  await visitService.recordVisit(param(req, 'problemId'), req.userId)
  res.status(201).json(success({ ok: true }))
})
