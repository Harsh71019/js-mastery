import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { Router, type Request, type RequestHandler } from 'express'
import { Owner, getOwnerSessionKey, hashPassword, rotateOwnerSessionKey } from '../models/Owner'
import { env } from '../config/env'
import { USER_ID } from '../constants'
import { strictLimiter } from './rateLimiter'

const sessionCookie = 'yeetcode_session'
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000

const cookieOptions = (req: Request) => ({
  path: '/api',
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: env.NODE_ENV === 'production' || req.secure,
})

export const matchesSecret = (value: string, expected: string): boolean =>
  timingSafeEqual(
    createHash('sha256').update(value).digest(),
    createHash('sha256').update(expected).digest(),
  )

const signExpiry = (expiry: string, secret: string): string =>
  createHmac('sha256', secret).update('yeetcode:' + expiry).digest('hex')

const isOwner = (req: Request, key?: string): boolean => {
  if (!key) return false
  const cookie = req.headers.cookie?.split(/;\s*/).find(value => value.startsWith(sessionCookie + '='))
  const value = cookie?.slice(sessionCookie.length + 1) ?? ''
  const [expiry, signature] = value.split('.')
  return Boolean(expiry && signature && /^\d{13}$/.test(expiry) &&
    Number(expiry) > Date.now() && matchesSecret(signature, signExpiry(expiry, key)))
}

export const attachUserId: RequestHandler = (req, _res, next) => {
  if (!req.userId) {
    req.userId = USER_ID
  }
  next()
}

export const ownerAuth: RequestHandler = async (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  try {
    if (isOwner(req, await getOwnerSessionKey())) {
      req.userId = USER_ID
      next()
    } else {
      res.status(401).json({ error: 'Sign-in required' })
    }
  } catch (error) { next(error) }
}

export const ownerSessions = Router()
ownerSessions.get('/', async (req, res, next) => {
  try {
    const key = await getOwnerSessionKey()
    res.set('Cache-Control', 'no-store').json({ authenticated: isOwner(req, key), configured: Boolean(key) })
  } catch (error) { next(error) }
})

ownerSessions.delete('/', async (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  try {
    if (req.query.all === 'true') {
      const key = await getOwnerSessionKey()
      if (!isOwner(req, key)) {
        res.status(401).json({ error: 'Sign-in required' })
        return
      }
      await rotateOwnerSessionKey()
    }
    res.clearCookie(sessionCookie, cookieOptions(req)).json({ authenticated: false })
  } catch (error) { next(error) }
})

const lockMs = 15 * 60 * 1000
const maxFailures = 3
ownerSessions.post('/', strictLimiter, async (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  try {
    const { email, password } = req.body ?? {}
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 1024) {
      res.status(400).json({ error: 'Email and password required' })
      return
    }
    const owner = await Owner.findById('owner').lean()
    if (!owner) {
      res.status(503).json({ error: 'Sign-in unavailable' })
      return
    }
    const locked = (until: number) => {
      const seconds = Math.max(1, Math.ceil((until - Date.now()) / 1000))
      res.set('Retry-After', String(seconds)).status(429).json({ error: 'Account locked', seconds })
    }
    if (owner.lockedUntil > Date.now()) {
      locked(owner.lockedUntil)
      return
    }
    const hash = await hashPassword(password, owner.salt)
    const valid = matchesSecret(hash, owner.passwordHash) && email.trim().toLowerCase() === owner.email
    const now = Date.now()
    // Serialize attempts across replicas and reject in-flight checks after a lock or password reset.
    const updated = await Owner.findOneAndUpdate(
      { _id: owner._id, sessionKey: owner.sessionKey, lockedUntil: { $lte: now } },
      [
        { $set: { failures: valid ? 0 : { $add: ['$failures', 1] } } },
        { $set: {
          lockedUntil: { $cond: [{ $gte: ['$failures', maxFailures] }, now + lockMs, 0] },
          failures: { $cond: [{ $gte: ['$failures', maxFailures] }, 0, '$failures'] },
        } },
      ], { new: true },
    ).lean()
    if (!updated || updated.lockedUntil > now) {
      locked(updated?.lockedUntil ?? (await Owner.findById('owner').lean())?.lockedUntil ?? now)
      return
    }
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password', remaining: maxFailures - updated.failures })
      return
    }
    const expiry = String(now + sessionLifetimeMs)
    res.cookie(sessionCookie, expiry + '.' + signExpiry(expiry, owner.sessionKey), {
      ...cookieOptions(req),
      maxAge: sessionLifetimeMs,
    }).json({ authenticated: true, configured: true })
  } catch (error) { next(error) }
})
