import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as behavioralStoryService from '../services/behavioralStoryService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import type {
  CreateBehavioralStoryInput,
  PracticeBehavioralStoryInput,
  UpdateBehavioralStoryInput,
} from '../types/schemas/behavioralStorySchemas'

const queryString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined

export const listStories = catchAsync(async (req: Request, res: Response) => {
  const data = await behavioralStoryService.listBehavioralStories({
    theme: queryString(req.query.theme),
    company: queryString(req.query.company),
    search: queryString(req.query.search),
    dueOnly: req.query.dueOnly === 'true' || req.query.dueOnly === '1',
  }, req.userId)
  res.json(success(data))
})

export const getRecallQueue = catchAsync(async (req: Request, res: Response) => {
  const rawLimit = Number(req.query.limit)
  const data = await behavioralStoryService.getRecallQueue({
    theme: queryString(req.query.theme),
    limit: Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : undefined,
    includeUpcoming: req.query.includeUpcoming === 'true' || req.query.includeUpcoming === '1',
  }, req.userId)
  res.json(success(data))
})

export const getStory = catchAsync(async (req: Request, res: Response) => {
  const data = await behavioralStoryService.getBehavioralStory(param(req, 'storyId'), req.userId)
  res.json(success(data))
})

export const createStory = catchAsync(async (req: Request, res: Response) => {
  const data = await behavioralStoryService.createBehavioralStory(
    req.body as CreateBehavioralStoryInput,
    req.userId,
  )
  res.status(201).json(success(data))
})

export const updateStory = catchAsync(async (req: Request, res: Response) => {
  const data = await behavioralStoryService.updateBehavioralStory(
    param(req, 'storyId'),
    req.body as UpdateBehavioralStoryInput,
    req.userId,
  )
  res.json(success(data))
})

export const practiceStory = catchAsync(async (req: Request, res: Response) => {
  const data = await behavioralStoryService.recordBehavioralRecall(
    param(req, 'storyId'),
    req.body as PracticeBehavioralStoryInput,
    req.userId,
  )
  res.json(success(data))
})

export const deleteStory = catchAsync(async (req: Request, res: Response) => {
  const data = await behavioralStoryService.deleteBehavioralStory(param(req, 'storyId'), req.userId)
  res.json(success(data))
})
