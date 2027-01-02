import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as progressService from '../services/progressService'
import { getPracticeNext } from '../services/practiceNextService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import {
  type SolveBodyInput,
  type AttemptBodyInput,
  type FollowUpProgressBodyInput,
  type ImportBodyInput,
} from '../types/schemas/progressSchemas'

export const get = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await progressService.getProgress(req.userId)))
})

export const solve = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await progressService.solveProgress(param(req, 'problemId'), req.body as SolveBodyInput, undefined, req.userId)))
})

export const attempt = catchAsync(async (req: Request, res: Response) => {
  const { executionTimeMs, memoryUsageMb, memoryBytes, title, category, difficulty, type } = req.body as AttemptBodyInput
  res.json(
    success(
      await progressService.attemptProgress(
        param(req, 'problemId'),
        executionTimeMs,
        memoryUsageMb,
        memoryBytes,
        undefined,
        { title, category, difficulty, type },
        req.userId,
      ),
    ),
  )
})

export const recall = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await progressService.recallProgress(param(req, 'problemId'), req.userId)))
})

export const skipRecall = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await progressService.skipRecallProgress(param(req, 'problemId'), req.userId)))
})

export const recordFollowUp = catchAsync(async (req: Request, res: Response) => {
  res.json(
    success(
      await progressService.recordFollowUpProgress(
        param(req, 'problemId'),
        req.body as FollowUpProgressBodyInput,
        req.userId,
      ),
    ),
  )
})

export const reset = catchAsync(async (req: Request, res: Response) => {
  await progressService.resetProgress(req.userId)
  res.status(204).send()
})

export const reviewQueue = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await progressService.getReviewQueue(req.userId)))
})

export const practiceNext = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await getPracticeNext(req.userId)))
})

export const activity = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await progressService.getActivity(req.userId)))
})

export const executionTimes = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await progressService.getExecutionTimes(req.userId)))
})

export const dismissBanner = catchAsync(async (req: Request, res: Response) => {
  const rawMilestone = param(req, 'milestone')
  if (!/^\d+$/.test(rawMilestone)) {
    res.status(400).json({ error: 'milestone must be a non-negative integer' })
    return
  }
  const milestone = Number(rawMilestone)
  res.json(success(await progressService.dismissBanner(milestone, req.userId)))
})

export const importProg = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await progressService.importProgress(req.body as ImportBodyInput, req.userId)))
})

export const exportProg = catchAsync(async (req: Request, res: Response) => {
  const { data, filename } = await progressService.exportProgress(req.userId)
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.setHeader('Content-Type', 'application/json')
  res.send(JSON.stringify(data, null, 2))
})
