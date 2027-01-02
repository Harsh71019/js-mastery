import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import { NotFoundError } from '../middleware/AppError'
import * as problemService from '../services/problemService'
import * as patternRoadmapService from '../services/patternRoadmapService'
import * as companyPlaybookService from '../services/companyPlaybookService'
import { getStudyPlans } from '../services/studyPlanService'
import { success, paginated } from '../utils/apiResponse'
import { param } from '../utils/param'
import {
  ProblemListQuerySchema,
  type EvaluateProblemInput,
  type RevealHintRequestInput,
  type PostAttemptReviewRequestInput,
} from '../types/schemas/problemSchemas'

export const list = catchAsync(async (req: Request, res: Response) => {
  const query = ProblemListQuerySchema.parse(req.query)
  const result = await problemService.listProblems({ ...query, query }, req.userId)
  res.json(paginated(result.problems as never[], result.pagination))
})

export const patterns = catchAsync(async (_req: Request, res: Response) => {
  res.json(success(await problemService.getPatterns()))
})

export const patternRoadmap = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await patternRoadmapService.getPatternRoadmap(req.userId)))
})

export const patternFlashDrill = catchAsync(async (req: Request, res: Response) => {
  const rawCount = typeof req.query.count === 'string' ? Number.parseInt(req.query.count, 10) : undefined
  const count = rawCount && Number.isFinite(rawCount) ? rawCount : 8
  const rawPatternId = typeof req.query.patternId === 'string' ? req.query.patternId.trim() : ''
  const patternId =
    rawPatternId && patternRoadmapService.isValidPatternNodeId(rawPatternId)
      ? rawPatternId
      : undefined
  res.json(success(await patternRoadmapService.getPatternFlashDrill({ count, patternId })))
})

export const categoryCounts = catchAsync(async (_req: Request, res: Response) => {
  res.json(success(await problemService.getCategoryCounts()))
})

export const collectionCounts = catchAsync(async (_req: Request, res: Response) => {
  res.json(success(await problemService.getCollectionCounts()))
})

export const companyCounts = catchAsync(async (_req: Request, res: Response) => {
  res.json(success(await problemService.getCompanyCounts()))
})

export const companyPlaybooks = catchAsync(async (_req: Request, res: Response) => {
  res.json(success(await companyPlaybookService.getCompanyPlaybooks()))
})

export const companyPlaybookBySlug = catchAsync(async (req: Request, res: Response) => {
  const slug = param(req, 'slug')
  const recency = typeof req.query.recency === 'string' ? req.query.recency.trim() : undefined
  const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty.trim() : undefined
  const rawMinFreq = typeof req.query.minFrequency === 'string' ? Number.parseInt(req.query.minFrequency, 10) : undefined
  const minFrequency = rawMinFreq && Number.isFinite(rawMinFreq) && rawMinFreq >= 1 && rawMinFreq <= 5
    ? rawMinFreq
    : undefined
  const sort = req.query.sort === 'recency' ? 'recency' : 'frequency'

  const playbook = await companyPlaybookService.getCompanyPlaybookBySlug(slug, {
    recency,
    difficulty,
    minFrequency,
    sort,
  })
  if (!playbook) {
    throw new NotFoundError('Company playbook not found')
  }
  res.json(success(playbook))
})

export const studyPlans = catchAsync(async (_req: Request, res: Response) => {
  res.json(success(await getStudyPlans()))
})

export const quizStats = catchAsync(async (req: Request, res: Response) => {
  res.json(success(await problemService.getQuizStats(req.userId)))
})

export const submitTests = catchAsync(async (req: Request, res: Response) => {
  const data = await problemService.getSubmitTests(param(req, 'id'))
  if (data === null) {
    throw new NotFoundError('Problem not found')
  }
  res.json(success(data))
})

export const evaluate = catchAsync(async (req: Request, res: Response) => {
  const data = await problemService.evaluateProblemCode(
    param(req, 'id'),
    req.body as EvaluateProblemInput,
  )
  res.json(success(data))
})

export const getById = catchAsync(async (req: Request, res: Response) => {
  const problem = await problemService.getProblemById(param(req, 'id'))
  if (!problem) {
    throw new NotFoundError('Problem not found')
  }
  res.json(success(problem))
})

export const getWorkspace = catchAsync(async (req: Request, res: Response) => {
  const workspace = await problemService.getProblemWorkspace(param(req, 'id'), req.userId)
  if (!workspace) {
    throw new NotFoundError('Problem not found')
  }
  res.json(success(workspace))
})

export const getHints = catchAsync(async (req: Request, res: Response) => {
  const hints = await problemService.getProblemHints(param(req, 'id'))
  res.set('Cache-Control', 'no-store').json(success(hints))
})

export const revealHint = catchAsync(async (req: Request, res: Response) => {
  const result = await problemService.revealProblemHint(
    param(req, 'id'),
    req.body as RevealHintRequestInput,
  )
  if (!result.allowed) {
    res.set('Cache-Control', 'no-store').status(403).json({
      success: false,
      error: result.reason,
      code: result.code,
      requiresSubmissionOrGiveUp: result.requiresSubmissionOrGiveUp ?? false,
      requiresSealConfirmation: result.requiresSealConfirmation ?? false,
      sealedIndependentAttempt: result.sealedIndependentAttempt,
    })
    return
  }
  res.set('Cache-Control', 'no-store').json(success(result))
})

export const postAttemptReview = catchAsync(async (req: Request, res: Response) => {
  const signal =
    res.locals.abortSignal instanceof AbortSignal ? res.locals.abortSignal : undefined
  const data = await problemService.getPostAttemptReview(
    param(req, 'id'),
    req.body as PostAttemptReviewRequestInput,
    signal,
  )
  res.set('Cache-Control', 'no-store').json(success(data))
})

export const createOne = catchAsync(async (req: Request, res: Response) => {
  const { id, created } = await problemService.createProblem(req.body as Record<string, unknown>)
  res.status(created ? 201 : 200).json(success({ id }))
})

export const bulkCreate = catchAsync(async (req: Request, res: Response) => {
  const result = await problemService.bulkCreateProblems(req.body as Record<string, unknown>[])
  res.status(201).json(success(result))
})
