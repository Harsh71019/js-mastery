import { type Request, type Response } from 'express'
import { catchAsync } from '../middleware/catchAsync'
import * as articleService from '../services/articleService'
import { success } from '../utils/apiResponse'
import { param } from '../utils/param'
import {
  ArticleQuerySchema,
  type ArticleNoteInput,
  type ArticleQuizSubmissionInput,
} from '../types/schemas/articleSchemas'

export const getArticles = catchAsync(async (req: Request, res: Response) => {
  const parsed = ArticleQuerySchema.parse(req.query)
  const articles = await articleService.listArticles({
    company: parsed.company,
    region: parsed.region,
    tag: parsed.tag,
    difficulty: parsed.difficulty,
    domain: parsed.domain,
    search: parsed.search,
    page: parsed.page,
    limit: parsed.limit,
  })
  res.json(success(articles))
})

export const getArticleStats = catchAsync(async (req: Request, res: Response) => {
  const stats = await articleService.getArticleStats(req.userId)
  res.json(success(stats))
})

export const getDailyArticle = catchAsync(async (req: Request, res: Response) => {
  const result = await articleService.getDailyArticle(req.userId)
  res.json(success(result))
})

export const getArticleById = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const result = await articleService.getArticleById(id, req.userId)
  res.json(success(result))
})

export const completeArticle = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const result = await articleService.completeArticle(id, req.userId)
  res.json(success(result))
})

export const toggleBookmarkArticle = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const result = await articleService.toggleBookmarkArticle(id, req.userId)
  res.json(success(result))
})

export const saveArticleNote = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const { note } = req.body as ArticleNoteInput
  const result = await articleService.saveArticleNote(id, note, req.userId)
  res.json(success(result))
})

export const submitArticleQuiz = catchAsync(async (req: Request, res: Response) => {
  const id = param(req, 'id')
  const { answers } = req.body as ArticleQuizSubmissionInput
  const result = await articleService.submitArticleQuiz(id, answers, req.userId)
  res.json(success(result))
})
