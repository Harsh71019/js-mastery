import { type Request, type Response, type NextFunction } from 'express'
import { runWithRequestContext } from '../utils/requestContext'

export const REQUEST_TIMEOUT_MS = 30_000
export const SSE_BRANCHBOOK_STREAM_PATH = '/api/integrations/branchbook/v1/stream'

export const isBranchbookStreamRequest = (req: Request): boolean => {
  const rawPath = (req.originalUrl || req.path || '').split('?')[0] ?? ''
  return rawPath === SSE_BRANCHBOOK_STREAM_PATH || rawPath === `${SSE_BRANCHBOOK_STREAM_PATH}/`
}

export const requestTimeout = (req: Request, res: Response, next: NextFunction): void => {
  const controller = new AbortController()
  const isSseStream = isBranchbookStreamRequest(req)
  const deadlineMs = Date.now() + REQUEST_TIMEOUT_MS
  res.locals.abortSignal = controller.signal
  res.locals.timedOut = false

  let timer: NodeJS.Timeout | null = null
  if (!isSseStream) {
    timer = setTimeout(() => {
      res.locals.timedOut = true
      controller.abort(new Error('Request timeout'))
      if (!res.headersSent) {
        res.status(503).json({ error: 'Request timeout' })
      }
    }, REQUEST_TIMEOUT_MS)
    timer.unref()
  }

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  res.on('finish', clearTimer)
  res.on('close', () => {
    clearTimer()
    if (!res.writableEnded) {
      controller.abort(new Error('Client closed connection'))
    }
  })

  req.on('aborted', () => {
    clearTimer()
    controller.abort(new Error('Request aborted'))
  })

  runWithRequestContext({ signal: controller.signal, deadlineMs }, next)
}
