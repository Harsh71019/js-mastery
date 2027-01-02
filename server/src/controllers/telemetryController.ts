import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as telemetryService from '../services/telemetryService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import { type UpsertCodingSessionInput } from '../types/schemas/telemetrySchemas'
import type { TelemetryDashboardFilters, TelemetryRange } from '../utils/telemetryAnalytics'

const VALID_RANGES = new Set<TelemetryRange>(['7d', '30d', '90d', 'all'])

export const upsertSession = catchAsync(async (req: Request, res: Response) => {
  const sessionId = param(req, 'sessionId')
  const saved = await telemetryService.recordSession(sessionId, req.body as UpsertCodingSessionInput, req.userId)
  res.json(success(saved))
})

export const getDashboard = catchAsync(async (req: Request, res: Response) => {
  const rawRange = typeof req.query.range === 'string' ? req.query.range : undefined
  const filters: TelemetryDashboardFilters = {
    ...(rawRange && VALID_RANGES.has(rawRange as TelemetryRange) ? { range: rawRange as TelemetryRange } : {}),
    ...(typeof req.query.difficulty === 'string' && req.query.difficulty ? { difficulty: req.query.difficulty } : {}),
    ...(typeof req.query.pattern === 'string' && req.query.pattern ? { pattern: req.query.pattern } : {}),
    ...(typeof req.query.mode === 'string' && req.query.mode ? { mode: req.query.mode } : {}),
    ...(typeof req.query.problemType === 'string' && req.query.problemType ? { problemType: req.query.problemType } : {}),
  }
  const signal = res.locals.abortSignal as AbortSignal | undefined
  const data = await telemetryService.getTelemetryDashboard(filters, signal, req.userId)
  res.json(success(data))
})

export const getProblemStats = catchAsync(async (req: Request, res: Response) => {
  const data = await telemetryService.getProblemTelemetry(param(req, 'problemId'), req.userId)
  res.json(success(data))
})

export const getProblemHistory = catchAsync(async (req: Request, res: Response) => {
  const variantId =
    typeof req.query.variantId === 'string' && req.query.variantId.trim()
      ? req.query.variantId.trim()
      : undefined
  const data = await telemetryService.getProblemAttemptHistory(
    param(req, 'problemId'),
    req.userId,
    variantId,
  )
  res.json(success(data))
})
