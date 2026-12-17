const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: process.env.PRACTICE_TIME_ZONE || 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const dayMs = 86_400_000

export const practiceDate = (date = new Date()): string => calendar.format(date)

export const daysBetween = (later: string, earlier: string): number =>
  (Date.parse(later) - Date.parse(earlier)) / dayMs

export const dateAfter = (date: string, days: number): string =>
  new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10)

export const selectDailyIndex = (totalProblems: number, date: string): number =>
  totalProblems === 0 ? 0 : Math.abs(Date.parse(date) / dayMs) % totalProblems
