import { type Request, type Response, type NextFunction } from 'express'

const TIMEOUT_MS = 30_000

export const requestTimeout = (req: Request, res: Response, next: NextFunction): void => {
  const controller = new AbortController()
  res.locals.abortSignal = controller.signal
  res.locals.timedOut = false

  const timer = setTimeout(() => {
    res.locals.timedOut = true
    controller.abort(new Error('Request timeout'))
    if (!res.headersSent) {
      res.status(503).json({ error: 'Request timeout' })
    }
  }, TIMEOUT_MS)
  timer.unref()

  res.on('finish', () => clearTimeout(timer))
  res.on('close', () => {
    clearTimeout(timer)
    if (!res.writableEnded) {
      controller.abort(new Error('Client closed connection'))
    }
  })

  req.on('aborted', () => {
    clearTimeout(timer)
    controller.abort(new Error('Request aborted'))
  })

  next()
}
