import 'dotenv/config'
import mongoose from 'mongoose'
import { env } from './config/env'
import { setOwner } from './models/Owner'

async function main() {
  let input = ''
  for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk
  await mongoose.connect(env.MONGODB_URI)
  await setOwner(process.argv[2] ?? '', input.replace(/\r?\n$/, ''))
}
main().catch(() => {
  console.error('Could not configure YeetCode sign-in')
  process.exitCode = 1
}).finally(() => mongoose.disconnect())
