import { isPaired } from '../routes/tracker'
import { Verdict } from '../constants'
import { findMongoIdByProblemId } from '../repositories/problemRepository'
import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import { NotFoundError } from '../middleware/AppError'
import * as submissionService from '../services/submissionService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import { type CreateSubmissionInput } from '../types/schemas/submissionSchemas'

export const create = catchAsync(async (req: Request, res: Response) => {
  const { verdict, code, executionTimeMs, cpuTimeMs, memoryBytes, memoryUsageMb } =
    req.body as CreateSubmissionInput
  const problemId = param(req, 'problemId')
  const archive = verdict === Verdict.Accepted && req.get('X-JSM-Archive') === '1' &&
    await isPaired(req) && Boolean(await findMongoIdByProblemId(problemId))
  const result = await submissionService.createSubmission({
    problemId,
    archive,
    verdict,
    code,
    executionTimeMs,
    cpuTimeMs,
    memoryBytes,
    memoryUsageMb,
  })
  res.status(201).json(success(result))
})

export const list = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await submissionService.listSubmissions(param(req, 'problemId'))))
})

export const getOne = catchAsync(async (req: Request, res: Response) => {
  const submission = await submissionService.getSubmission(
    param(req, 'problemId'),
    param(req, 'submissionId'),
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
