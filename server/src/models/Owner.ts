import { randomBytes, scrypt } from 'node:crypto'
import { Schema, model } from 'mongoose'

export const Owner = model('Owner', new Schema({
  _id: { type: String, required: true },
  email: { type: String, required: true },
  salt: { type: String, required: true },
  passwordHash: { type: String, required: true },
  sessionKey: { type: String, required: true },
  failures: { type: Number, required: true },
  lockedUntil: { type: Number, required: true },
}))

export function hashPassword(password: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 ** 2 },
      (error, key) => error ? reject(error) : resolve(key.toString('hex')))
  })
}

export async function setOwner(email: string, password: string) {
  if (!email.includes('@') || !password || password.length > 1024) throw new Error('Invalid credentials')
  const salt = randomBytes(16).toString('hex')
  const passwordHash = await hashPassword(password, salt)
  await Owner.updateOne({ _id: 'owner' }, { $set: {
    email: email.trim().toLowerCase(), salt, passwordHash,
    sessionKey: randomBytes(32).toString('hex'), failures: 0, lockedUntil: 0,
  } }, { upsert: true })
}
