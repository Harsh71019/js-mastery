import { daysBetween, practiceDate } from './daily'

interface ReadingStreakState {
  readingStreak: number
  longestReadingStreak: number
  lastArticleReadAt?: string | null
}

export const getUpdatedReadingStreak = (
  current: ReadingStreakState,
  todayDate: string, // YYYY-MM-DD
): { readingStreak: number; longestReadingStreak: number; lastArticleReadAt: string } => {
  // lastArticleReadAt is a full ISO timestamp in the DB, but we only care about the date for streaks
  const lastRead = current.lastArticleReadAt ?? ''
  const lastReadDate = lastRead.includes('T') && Number.isFinite(Date.parse(lastRead))
    ? practiceDate(new Date(lastRead))
    : lastRead

  if (lastReadDate === todayDate) {
    return {
      readingStreak: current.readingStreak,
      longestReadingStreak: current.longestReadingStreak,
      lastArticleReadAt: current.lastArticleReadAt || new Date().toISOString()
    }
  }

  const daysDiff =
    lastReadDate === ''
      ? 1
      : daysBetween(todayDate, lastReadDate)

  const nextStreak = daysDiff === 1 ? current.readingStreak + 1 : 1
  const nextLongest = Math.max(current.longestReadingStreak, nextStreak)

  return {
    readingStreak: nextStreak,
    longestReadingStreak: nextLongest,
    lastArticleReadAt: new Date().toISOString()
  }
}
