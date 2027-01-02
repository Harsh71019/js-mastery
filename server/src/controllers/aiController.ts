import { type Request, type Response } from 'express'
import { ForbiddenError } from '../middleware/AppError'
import { catchAsync } from '../middleware/catchAsync'
import * as aiService from '../services/aiService'
import { success } from '../utils/apiResponse'
import { canUseFeatureInMode } from '../utils/practiceModes'
import type {
  CodeReviewRequestInput,
  PitchGradeRequestInput,
  SocraticRequestInput,
} from '../types/schemas/aiSchemas'

const getSignal = (res: Response): AbortSignal | undefined =>
  res.locals.abortSignal instanceof AbortSignal ? res.locals.abortSignal : undefined

export const getStatus = catchAsync(async (_req: Request, res: Response) => {
  const data = await aiService.getAiStatus()
  res.set('Cache-Control', 'no-store').json(success(data))
})

export const socratic = catchAsync(async (req: Request, res: Response) => {
  const body = req.body as SocraticRequestInput
  if (body.mode) {
    const check = canUseFeatureInMode(body.mode, 'ai_coach')
    if (!check.allowed) {
      throw new ForbiddenError(check.reason ?? 'AI Coach is disabled in this mode.')
    }
  }
  const safeBody: SocraticRequestInput =
    body.consentToSendCode === false ? { ...body, codeSnippet: undefined } : body
  const data = await aiService.askSocraticCoach(safeBody, getSignal(res))
  res.set('Cache-Control', 'no-store').json(success(data))
})

export const pitchGrade = catchAsync(async (req: Request, res: Response) => {
  const data = await aiService.gradeApproachPitch(
    req.body as PitchGradeRequestInput,
    getSignal(res),
  )
  res.set('Cache-Control', 'no-store').json(success(data))
})

export const codeReview = catchAsync(async (req: Request, res: Response) => {
  const body = req.body as CodeReviewRequestInput
  if (body.mode && !body.accepted) {
    const check = canUseFeatureInMode(body.mode, 'ai_coach')
    if (!check.allowed) {
      throw new ForbiddenError(check.reason ?? 'Pre-pass AI code review is disabled in this mode.')
    }
  }
  const safeBody: CodeReviewRequestInput =
    body.consentToSendCode === false ? { ...body, provider: 'fallback' } : body
  const data = await aiService.reviewAcceptedCode(safeBody, getSignal(res))
  res.set('Cache-Control', 'no-store').json(success(data))
})
