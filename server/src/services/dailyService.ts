import type { ClientSession } from 'mongoose'
import * as problemRepo from '../repositories/problemRepository'
import * as progressRepo from '../repositories/progressRepository'
import { ConflictError, NotFoundError } from '../middleware/AppError'
import { practiceDate, selectDailyIndex } from '../utils/daily'
import { updateDailyStreak } from '../utils/dailyStreak'
import { serializeProgress } from '../utils/serializeProgress'

type ProgressDocument = Awaited<ReturnType<typeof progressRepo.findOrCreate>>

const DAILY_ID_CACHE_TTL_MS = 5 * 60 * 1000
let cachedDailyProblem: { date: string; id: string; expiresAt: number } | null = null

export const invalidateDailyProblemCache = (): void => {
  cachedDailyProblem = null
}

export const getDailyProblemId = async (date: string, session?: ClientSession) => {
  const now = Date.now()
  if (!session && cachedDailyProblem && cachedDailyProblem.date === date && cachedDailyProblem.expiresAt > now) {
    return cachedDailyProblem.id
  }
  const ids = await problemRepo.findAllPublishedIds(session)
  const id = ids[selectDailyIndex(ids.length, date)]?.id
  if (id) {
    cachedDailyProblem = { date, id, expiresAt: now + DAILY_ID_CACHE_TTL_MS }
  }
  return id
}

export const getDailyProblem = async () => {
  const date = practiceDate()
  const id = await getDailyProblemId(date)
  if (!id) return null

  const [problem, progress] = await Promise.all([
    problemRepo.findByIdPublished(id),
    progressRepo.findOneLean(),
  ])
  if (!problem) return null

  return { problem, date, alreadyCompleted: progress?.completedDailies.includes(date) ?? false }
}

export const markDailyComplete = (doc: ProgressDocument, date: string) => {
  const updated = updateDailyStreak({
    dailyStreak: doc.dailyStreak,
    longestDailyStreak: doc.longestDailyStreak,
    lastDailySolvedAt: doc.lastDailySolvedAt ?? undefined,
    completedDailies: doc.completedDailies,
  }, date)
  doc.set(updated)
}

export const completeDaily = () => progressRepo.retryProgressWrite(async () => {
  const date = practiceDate()
  const id = await getDailyProblemId(date)
  if (!id) throw new NotFoundError('No daily challenge available')
  const [doc, problemProgress] = await Promise.all([
    progressRepo.findOrCreate(),
    progressRepo.findProblemProgress(id),
  ])
  if (!doc.completedDailies.includes(date)) {
    const solvedAt = problemProgress?.solvedAt
    const solveTime = solvedAt ? new Date(solvedAt) : null
    if (!solveTime || !Number.isFinite(solveTime.getTime()) || practiceDate(solveTime) !== date) {
      throw new ConflictError('Solve today’s problem to complete the daily challenge')
    }
    markDailyComplete(doc, date)
    await doc.save()
  }
  const problems = await progressRepo.findAllProblemProgress()
  return serializeProgress(doc, problems)
})
