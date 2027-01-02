import express, { type NextFunction, type Request, type Response } from 'express'
import compression from 'compression'
import cors from 'cors'
import helmet from 'helmet'
import mongoose from 'mongoose'
import pinoHttp from 'pino-http'
import { env } from './config/env'
import { logger } from './config/logger'
import tracker from './routes/tracker'
import { requestId } from './middleware/requestId'
import { isBranchbookStreamRequest, requestTimeout } from './middleware/timeout'
import { errorHandler } from './middleware/errorHandler'
import { defaultLimiter, strictLimiter } from './middleware/rateLimiter'
import { attachUserId, ownerAuth, ownerSessions } from './middleware/ownerAuth'
import { adminAuth } from './middleware/adminAuth'
import { branchbookAuth } from './middleware/branchbookAuth'
import { branchbookFeedRouter, branchbookTokenRouter } from './routes/branchbook'
import problemsRouter from './routes/problems'
import progressRouter from './routes/progress'
import adminRouter from './routes/admin'
import dailyRouter from './routes/daily'
import submissionsRouter from './routes/submissions'
import visitsRouter from './routes/visits'
import articlesRouter from './routes/articleRoutes'
import notesRouter from './routes/notes'
import studyListsRouter from './routes/studyLists'
import telemetryRouter from './routes/telemetry'
import mockSessionsRouter from './routes/mockSessions'
import targetStudyPlansRouter from './routes/targetStudyPlans'
import behavioralStoriesRouter from './routes/behavioralStories'
import aiRouter from './routes/ai'
import {
  buildExercisesRouter,
  adminBuildExercisesRouter,
} from './routes/buildExercises'
import docsRouter from './routes/docs'

export const app = express()
app.set('trust proxy', env.TRUST_PROXY_HOPS)

const allowedOrigins = (env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(helmet())
app.use(
  compression({
    filter: (req, res) => {
      if (
        isBranchbookStreamRequest(req) ||
        req.headers.accept?.includes('text/event-stream')
      ) {
        return false
      }
      return compression.filter(req, res)
    },
  }),
)
app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : env.NODE_ENV === 'production' ? false : '*',
    credentials: allowedOrigins.length > 0,
  }),
)
app.use(requestId)
app.use(
  pinoHttp({
    logger,
    redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
    genReqId: (req) => (req as Request & { id?: string }).id ?? '',
    customLogLevel: (_req, res) => {
      if (res.statusCode >= 500) return 'error'
      if (res.statusCode >= 400) return 'warn'
      return 'info'
    },
  }),
)
const defaultJsonParser = express.json({ limit: '1mb' })
app.use(defaultLimiter)
app.use(requestTimeout)
app.use((req, res, next) => {
  if (req.method === 'POST' && req.path === '/api/progress/import') {
    next()
    return
  }
  defaultJsonParser(req, res, next)
})

app.get('/api/health', (_req: Request, res: Response) => {
  const dbState = mongoose.connection.readyState
  const isHealthy = dbState === 1
  const dbStatus = isHealthy ? 'connected' : 'disconnected'
  res.status(isHealthy ? 200 : 503).json({
    ok: isHealthy,
    db: dbStatus,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  })
})

const metricsAuth = (req: Request, res: Response, next: NextFunction): void => {
  if (req.headers.authorization?.startsWith('Bearer ')) {
    adminAuth(req, res, next)
    return
  }
  ownerAuth(req, res, next)
}

app.get('/api/metrics', metricsAuth, (_req: Request, res: Response) => {
  const dbState = mongoose.connection.readyState
  const isHealthy = dbState === 1
  const mem = process.memoryUsage()
  const cpu = process.cpuUsage()
  res.set('Cache-Control', 'no-store').status(200).json({
    ok: isHealthy,
    db: isHealthy ? 'connected' : 'disconnected',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    process: {
      pid: process.pid,
      nodeVersion: process.version,
    },
    metrics: {
      memory: {
        rssMb: Number((mem.rss / 1024 / 1024).toFixed(2)),
        heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(2)),
        heapTotalMb: Number((mem.heapTotal / 1024 / 1024).toFixed(2)),
        externalMb: Number((mem.external / 1024 / 1024).toFixed(2)),
      },
      cpu: {
        userMicroseconds: cpu.user,
        systemMicroseconds: cpu.system,
      },
    },
  })
})

if (env.NODE_ENV !== 'production') {
  app.use('/api', docsRouter)
} else {
  app.use(['/api/openapi.json', '/api/docs'], (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route not found' })
  })
}

app.use(attachUserId)
app.use('/api/owner-session', ownerSessions)
app.use('/api/admin/problems', strictLimiter, adminAuth, adminRouter)
app.use('/api/admin/exercises', strictLimiter, adminAuth, adminBuildExercisesRouter)
app.use('/api/problems', problemsRouter)
app.use('/api/integrations/branchbook/v1', branchbookAuth, branchbookFeedRouter)
app.use('/api', ownerAuth)
app.use('/api/integrations/branchbook/tokens', branchbookTokenRouter)
app.use('/api/progress', progressRouter)
app.use('/api/daily', dailyRouter)
app.use('/api/tracker', tracker)
app.use('/api/submissions', submissionsRouter)
app.use('/api/visits', visitsRouter)
app.use('/api/articles', articlesRouter)
app.use('/api/notes', notesRouter)
app.use('/api/lists', studyListsRouter)
app.use('/api/telemetry', telemetryRouter)
app.use('/api/mock-sessions', mockSessionsRouter)
app.use('/api/study-plans/custom', targetStudyPlansRouter)
app.use('/api/behavioral-stories', behavioralStoriesRouter)
app.use('/api/ai', aiRouter)
app.use('/api/exercises', buildExercisesRouter)

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route not found' })
})

app.use(errorHandler)
