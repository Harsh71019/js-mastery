import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as telemetryService from '../services/telemetryService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import { type UpsertCodingSessionInput } from '../types/schemas/telemetrySchemas'

export const upsertSession = catchAsync(async (req: Request, res: Response) => {
  const sessionId = param(req, 'sessionId')
  const saved = await telemetryService.recordSession(sessionId, req.body as UpsertCodingSessionInput)
  res.json(success(saved))
})

export const getDashboard = catchAsync(async (_req: Request, res: Response) => {
  const data = await telemetryService.getTelemetryDashboard()
  res.json(success(data))
})

export const getProblemStats = catchAsync(async (req: Request, res: Response) => {
  const data = await telemetryService.getProblemTelemetry(param(req, 'problemId'))
  res.json(success(data))
})
