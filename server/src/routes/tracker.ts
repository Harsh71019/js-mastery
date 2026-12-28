import { createHash, randomBytes } from 'node:crypto'
import { Router, type Request } from 'express'
import mongoose from 'mongoose'
import { env } from '../config/env'
import { catchAsync } from '../middleware/catchAsync'
import { strictLimiter } from '../middleware/rateLimiter'

const tracker = Router()
const devices = () => mongoose.connection.collection('trackerDevices')
const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const cookieName = 'jsm_device'

export const isPaired = async (req: Request): Promise<boolean> => {
  const cookie = req.headers.cookie?.split(/;\s*/).find(value => value.startsWith(cookieName + '='))
  const token = cookie?.slice(cookieName.length + 1)
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false
  return Boolean(await devices().findOne({ session: digest(token), expires: { $gt: new Date() } }))
}

tracker.get('/', catchAsync(async (req, res) => {
  res.set('Cache-Control', 'no-store').json({ paired: await isPaired(req) })
}))

tracker.post('/pair', strictLimiter, catchAsync(async (req, res) => {
  const code: unknown = req.body?.code
  if (typeof code !== 'string' || !/^[a-f0-9]{32}$/.test(code)) {
    res.status(400).json({ error: 'Invalid pairing code' })
    return
  }
  const token = randomBytes(32).toString('hex')
  const maxAge = 180 * 86400 * 1000
  const paired = await devices().updateOne(
    { invite: digest(code), expires: { $gt: new Date() } },
    { $unset: { invite: '' }, $set: { session: digest(token), expires: new Date(Date.now() + maxAge) } },
  )
  if (!paired.modifiedCount) {
    res.status(403).json({ error: 'Invalid or expired pairing code' })
    return
  }
  res.cookie(cookieName, token, {
    path: '/api', sameSite: 'strict', httpOnly: true, maxAge,
    secure: env.NODE_ENV === 'production' || req.secure,
  }).json({ paired: true })
}))

export default tracker
