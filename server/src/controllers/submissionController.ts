import { isPaired } from '../routes/tracker'
import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import { NotFoundError } from '../middleware/AppError'
import * as submissionService from '../services/submissionService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import {
  type CreateSubmissionInput,
  type SubmissionReflectionInput,
  type SubmissionComplexityInput,
} from '../types/schemas/submissionSchemas'

export const create = catchAsync(async (req: Request, res: Response) => {
  const body = req.body as CreateSubmissionInput
  const problemId = param(req, 'problemId')
  const archive = req.get('X-JSM-Archive') === '1' && await isPaired(req)
  const result = await submissionService.createSubmission({ ...body, problemId, archive }, req.userId)
  res.status(201).json(success(result))
})

export const list = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await submissionService.listSubmissions(param(req, 'problemId'), req.userId)))
})

export const getOne = catchAsync(async (req: Request, res: Response) => {
  const submission = await submissionService.getSubmission(
    param(req, 'problemId'),
    param(req, 'submissionId'),
    req.userId,
  )
  if (!submission) {
    throw new NotFoundError('Submission not found')
  }
  res.json(success(submission))
})

export const getDistribution = catchAsync(async (req: Request, res: Response) => {
  const distribution = await submissionService.getProblemDistribution(param(req, 'problemId'))
  res.json(success(distribution))
})

export const saveReflection = catchAsync(async (req: Request, res: Response) => {
  const updated = await submissionService.saveReflection(
    param(req, 'problemId'),
    param(req, 'submissionId'),
    req.body as SubmissionReflectionInput,
    req.userId,
  )
  if (!updated) {
    throw new NotFoundError('Submission not found')
  }
  res.json(success(updated))
})

export const saveComplexity = catchAsync(async (req: Request, res: Response) => {
  const result = await submissionService.gradeAndSaveComplexity(
    param(req, 'problemId'),
    param(req, 'submissionId'),
    req.body as SubmissionComplexityInput,
    req.userId,
  )
  res.json(success(result))
})
