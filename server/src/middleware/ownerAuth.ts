import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { Router, type Request, type RequestHandler } from 'express'
import { env } from '../config/env'
import { strictLimiter } from './rateLimiter'

const sessionCookie = 'jsm_owner'
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000

export const matchesSecret = (value: string, expected: string): boolean =>
  timingSafeEqual(
    createHash('sha256').update(value).digest(),
    createHash('sha256').update(expected).digest(),
  )

const signExpiry = (expiry: string, secret: string): string =>
  createHmac('sha256', secret).update('jsm-owner:' + expiry).digest('hex')

const isOwner = (req: Request): boolean => {
  if (!env.OWNER_TOKEN) return env.NODE_ENV !== 'production'
  const cookie = req.headers.cookie?.split(/;\s*/).find(value => value.startsWith(sessionCookie + '='))
  const value = cookie?.slice(sessionCookie.length + 1) ?? ''
  const [expiry, signature] = value.split('.')
  return Boolean(expiry && signature && /^\d{13}$/.test(expiry) &&
    Number(expiry) > Date.now() && matchesSecret(signature, signExpiry(expiry, env.OWNER_TOKEN)))
}

export const ownerAuth: RequestHandler = (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (isOwner(req)) {
    next()
    return
  }
  res.status(401).json({ error: 'Owner sign-in required' })
}

export const ownerSessions = Router()
ownerSessions.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store').json({
    authenticated: isOwner(req),
    configured: Boolean(env.OWNER_TOKEN) || env.NODE_ENV !== 'production',
  })
})
ownerSessions.post('/', strictLimiter, (req, res) => {
  res.set('Cache-Control', 'no-store')
  const token: unknown = req.body?.token
  if (!env.OWNER_TOKEN) {
    res.status(503).json({ error: 'Owner access is not configured' })
    return
  }
  if (typeof token !== 'string' || !matchesSecret(token, env.OWNER_TOKEN)) {
    res.status(401).json({ error: 'Invalid owner token' })
    return
  }

  const expiry = String(Date.now() + sessionLifetimeMs)
  res.cookie(sessionCookie, expiry + '.' + signExpiry(expiry, env.OWNER_TOKEN), {
    path: '/api',
    httpOnly: true,
    sameSite: 'strict',
    secure: env.NODE_ENV === 'production' || req.secure,
    maxAge: sessionLifetimeMs,
  }).json({ authenticated: true, configured: true })
})
