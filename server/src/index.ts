import dotenv from 'dotenv'
import path from 'path'

dotenv.config()
dotenv.config({ path: path.resolve(__dirname, '../.env') })
dotenv.config({ path: path.resolve(process.cwd(), 'server/.env') })

import './config/env'
import http from 'http'
import mongoose from 'mongoose'
import { connectDb } from './db'
import { env } from './config/env'
import { logger } from './config/logger'
import { app } from './app'

// ── Process-level error guards ────────────────────────────────────────────────

process.on('unhandledRejection', (reason) => {
  logger.fatal({ reason }, 'Unhandled promise rejection')
  process.exit(1)
})

process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception')
  process.exit(1)
})

// ── Graceful shutdown ─────────────────────────────────────────────────────────

const shutdown = (server: http.Server, signal: string) => {
  logger.info(`${signal} received — shutting down gracefully`)

  const forceTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out after 10s — forcing exit')
    process.exit(1)
  }, 10_000)
  forceTimer.unref()

  server.close(async () => {
    logger.info('HTTP server closed')
    clearTimeout(forceTimer)
    try {
      await mongoose.disconnect()
      logger.info('MongoDB disconnected')
      process.exit(0)
    } catch (err) {
      logger.error({ err }, 'Error during shutdown')
      process.exit(1)
    }
  })
}

// ── Start ─────────────────────────────────────────────────────────────────────

const start = async (): Promise<void> => {
  await connectDb()

  const server = http.createServer(app)
  server.keepAliveTimeout = 65_000
  server.headersTimeout = 66_000

  server.listen(parseInt(env.PORT), () => logger.info(`Server running on port ${env.PORT}`))

  process.on('SIGTERM', () => shutdown(server, 'SIGTERM'))
  process.on('SIGINT', () => shutdown(server, 'SIGINT'))
}

start().catch((error: unknown) => {
  logger.error({ err: error }, 'Failed to start server')
  process.exit(1)
})
