import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as aiService from '../services/aiService'
import { success } from '../utils/apiResponse'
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
  const data = await aiService.askSocraticCoach(
    req.body as SocraticRequestInput,
    getSignal(res),
  )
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
  const data = await aiService.reviewAcceptedCode(
    req.body as CodeReviewRequestInput,
    getSignal(res),
  )
  res.set('Cache-Control', 'no-store').json(success(data))
})
