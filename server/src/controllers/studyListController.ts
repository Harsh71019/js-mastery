import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as studyListService from '../services/studyListService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import type {
  CreateStudyListInput,
  ModifyListProblemInput,
  UpdateStudyListInput,
} from '../types/schemas/studyListSchemas'

export const listAll = catchAsync(async (req: Request, res: Response) => {
  const lists = await studyListService.listStudyLists(req.userId)
  res.json(success(lists))
})

export const getOne = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const data = await studyListService.getStudyListWithProblems(id, req.userId)
  res.json(success(data))
})

export const create = catchAsync(async (req: Request, res: Response) => {
  const input = req.body as CreateStudyListInput
  const created = await studyListService.createStudyList(input, req.userId)
  res.status(201).json(success(created))
})

export const update = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const input = req.body as UpdateStudyListInput
  const updated = await studyListService.updateStudyList(id, input, req.userId)
  res.json(success(updated))
})

export const remove = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const result = await studyListService.deleteStudyList(id, req.userId)
  res.json(success(result))
})

export const addProblem = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const { problemId } = req.body as ModifyListProblemInput
  const updated = await studyListService.addProblemToList(id, problemId, req.userId)
  res.json(success(updated))
})

export const removeProblem = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const problemId = param(req, 'problemId')
  const updated = await studyListService.removeProblemFromList(id, problemId, req.userId)
  res.json(success(updated))
})

export const toggleBookmark = catchAsync(async (req: Request, res: Response) => {
  const { problemId } = req.body as ModifyListProblemInput
  const result = await studyListService.toggleBookmark(problemId, req.userId)
  res.json(success(result))
})
