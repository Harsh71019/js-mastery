import { Router } from 'express'
import * as articleController from '../controllers/articleController'
import { validate } from '../middleware/validate'
import { ArticleNoteSchema, ArticleQuizSubmissionSchema } from '../types/schemas/articleSchemas'

const router = Router()

// Specific routes first
router.get('/', articleController.getArticles)
router.get('/stats', articleController.getArticleStats)
router.get('/daily', articleController.getDailyArticle)

// Parameterized routes
router.get('/:id', articleController.getArticleById)
router.post('/complete/:id', articleController.completeArticle)
router.post('/bookmark/:id', articleController.toggleBookmarkArticle)
router.post('/notes/:id', validate(ArticleNoteSchema), articleController.saveArticleNote)
router.post('/quiz/:id', validate(ArticleQuizSubmissionSchema), articleController.submitArticleQuiz)

export default router
