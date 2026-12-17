import { dateAfter, practiceDate } from './daily'

export interface ActivityDay {
  date: string
  count: number
}

export interface ActivityData {
  days: ActivityDay[]
  maxCount: number
  totalSolvedInWindow: number
}

export const getDailyActivity = (
  solvedProblems: Map<string, { solvedAt?: string }> | Record<string, { solvedAt?: string }>,
  readingHistory: { articleId?: string; date?: string }[] = [],
  windowDays = 371,
): ActivityData => {
  const countByDate = new Map<string, number>()

  const entries: { solvedAt?: string }[] =
    solvedProblems instanceof Map
      ? Array.from(solvedProblems.values())
      : Object.values(solvedProblems ?? {})

  for (const entry of entries) {
    if (!entry?.solvedAt) continue
    const parsed = Date.parse(entry.solvedAt)
    if (isNaN(parsed)) continue
    const dateStr = entry.solvedAt.length === 10 ? entry.solvedAt : practiceDate(new Date(parsed))
    countByDate.set(dateStr, (countByDate.get(dateStr) ?? 0) + 1)
  }

  for (const entry of readingHistory) {
    if (!entry.date) continue
    countByDate.set(entry.date, (countByDate.get(entry.date) ?? 0) + 1)
  }

  const today = practiceDate()

  const days: ActivityDay[] = []
  let maxCount = 0
  let totalSolvedInWindow = 0

  for (let offset = windowDays - 1; offset >= 0; offset--) {
    const dateStr = dateAfter(today, -offset)
    const count = countByDate.get(dateStr) ?? 0
    days.push({ date: dateStr, count })
    if (count > maxCount) maxCount = count
    totalSolvedInWindow += count
  }

  return { days, maxCount, totalSolvedInWindow }
}
