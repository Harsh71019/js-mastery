import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as mockSessionService from '../services/mockSessionService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import type {
  CheckpointMockSessionInput,
  StartMockSessionInput,
  SubmitMockSessionInput,
} from '../types/schemas/mockSessionSchemas'

export const listSessions = catchAsync(async (_req: Request, res: Response) => {
  const sessions = await mockSessionService.listMockSessions()
  res.json(success(sessions))
})

export const getActiveSession = catchAsync(async (_req: Request, res: Response) => {
  const active = await mockSessionService.getActiveMockSession()
  res.json(success(active))
})

export const getSession = catchAsync(async (req: Request, res: Response) => {
  const data = await mockSessionService.getMockSession(param(req, 'sessionId'))
  res.json(success(data))
})

export const startSession = catchAsync(async (req: Request, res: Response) => {
  const data = await mockSessionService.startMockSession(req.body as StartMockSessionInput)
  res.status(201).json(success(data))
})

export const checkpointSession = catchAsync(async (req: Request, res: Response) => {
  const data = await mockSessionService.checkpointMockSession(
    param(req, 'sessionId'),
    req.body as CheckpointMockSessionInput,
  )
  res.json(success(data))
})

export const submitSession = catchAsync(async (req: Request, res: Response) => {
  const data = await mockSessionService.submitMockSession(
    param(req, 'sessionId'),
    req.body as SubmitMockSessionInput,
  )
  res.json(success(data))
})

export const abandonSession = catchAsync(async (req: Request, res: Response) => {
  const data = await mockSessionService.abandonMockSession(param(req, 'sessionId'))
  res.json(success(data))
})
