import { dateAfter, daysBetween, practiceDate } from './daily'
import type { EvaluatedRetentionItem } from './retention'
import type {
  ITargetStudyPlan,
  QuotaItemSource,
  RebalanceReason,
  StudyPlanTrack,
  TargetPlanDay,
  TargetPlanItem,
} from '../models/TargetStudyPlan'

export const MIN_PLAN_DAYS = 7
export const MAX_PLAN_DAYS = 180
export const MIN_DAILY_MINUTES = 20

export interface StudyPlanCandidate {
  id: string
  title: string
  type?: string | null
  category: string
  difficulty: string
  patternTag?: string | null
  collectionId?: string | null
  companies?: string[]
  estimatedMinutes?: number
}

export interface WeakTopicSeed {
  problemId: string
  category: string
  reason: string
}

export interface ProgressSnapshotEntry {
  problemId: string
  solvedAt?: string | null
  lastReviewedAt?: string | null
  lastRecalledAt?: string | null
}

export interface GenerateScheduleInput {
  startDate: string
  targetDate: string
  hoursPerWeek: number
  track: StudyPlanTrack
  targetCompany: string | null
  candidates: readonly StudyPlanCandidate[]
  solvedIds: ReadonlySet<string>
  retentionQueue: readonly EvaluatedRetentionItem[]
  weakTopicSeeds: readonly WeakTopicSeed[]
  carryOverItems?: readonly TargetPlanItem[]
  excludeProblemIds?: ReadonlySet<string>
  startDayIndex?: number
}

export interface PaceAndRebalanceStatus {
  paceStatus: 'on_track' | 'behind' | 'ahead' | 'completed'
  needsRebalance: boolean
  missedDaysCount: number
  missedItemsCount: number
  completedEarlyCount: number
  daysRemaining: number
  daysElapsed: number
  totalDays: number
}

export interface PlanProgressStats {
  totalItems: number
  completedItems: number
  completionPct: number
  todayTotalItems: number
  todayCompletedItems: number
  todayTargetMinutes: number
  todayEstimatedMinutes: number
  todayCompletedMinutes: number
  sourceBreakdown: {
    new: number
    retention: number
    weak_topic: number
  }
}

export interface HydratedTargetStudyPlan extends ITargetStudyPlan {
  today: string
  todayQuota: TargetPlanDay | null
  progress: PlanProgressStats
  rebalanceStatus: PaceAndRebalanceStatus
}

const SWE_CORE_CATEGORIES = new Set([
  'arrays',
  'strings',
  'two-pointer',
  'sliding-window',
  'prefix-suffix',
  'linked-lists',
  'trees',
  'graphs',
  'dp',
  'intervals',
  'matrix',
  'binary',
  'heaps',
  'tricky-patterns',
])

const FRONTEND_CORE_CATEGORIES = new Set([
  'ui-components',
  'polyfills',
  'functions-and-closures',
  'objects-and-classes',
  'maps-and-sets',
  'array-methods',
  'object-loops',
  'array-building',
  'for-in-for-of',
  'strings',
  'arrays',
  'trees',
])

const FULLSTACK_CORE_CATEGORIES = new Set([
  'arrays',
  'strings',
  'two-pointer',
  'sliding-window',
  'trees',
  'graphs',
  'dp',
  'intervals',
  'polyfills',
  'functions-and-closures',
  'objects-and-classes',
  'maps-and-sets',
  'ui-components',
  'array-methods',
])

const DIFFICULTY_RANK: Record<string, number> = {
  Beginner: 0,
  Easy: 1,
  Medium: 2,
  Hard: 3,
}

export const computeDailyTargetMinutes = (hoursPerWeek: number): number =>
  Math.max(MIN_DAILY_MINUTES, Math.round((hoursPerWeek * 60) / 7))

export const resolveTargetDate = (
  startDate: string,
  targetDate?: string,
  presetWeeks?: 4 | 8 | 12 | null,
): { targetDate: string; presetWeeks: 4 | 8 | 12 | null; totalDays: number } => {
  const resolvedTarget =
    targetDate ??
    dateAfter(startDate, Math.max(MIN_PLAN_DAYS, (presetWeeks ?? 8) * 7) - 1)

  const rawSpan = Math.round(daysBetween(resolvedTarget, startDate)) + 1
  if (rawSpan < MIN_PLAN_DAYS) {
    throw new Error(`Target date must be at least ${MIN_PLAN_DAYS} days from start date (${startDate})`)
  }
  if (rawSpan > MAX_PLAN_DAYS) {
    throw new Error(`Target date cannot exceed ${MAX_PLAN_DAYS} days from start date`)
  }

  return {
    targetDate: resolvedTarget,
    presetWeeks: presetWeeks ?? null,
    totalDays: rawSpan,
  }
}

export const buildDefaultPlanTitle = (
  totalDays: number,
  track: StudyPlanTrack,
  targetCompany: string | null,
): string => {
  const weeks = Math.max(1, Math.round(totalDays / 7))
  const trackLabel = track === 'swe' ? 'SWE' : track === 'frontend' ? 'Frontend' : 'Fullstack'
  const companyLabel = targetCompany
    ? ` · ${targetCompany.charAt(0).toUpperCase()}${targetCompany.slice(1)}`
    : ''
  return `FAANG in ${weeks} Week${weeks === 1 ? '' : 's'} — ${trackLabel}${companyLabel}`
}

const normalizeCompany = (value: string | null | undefined): string | null => {
  if (!value) return null
  const trimmed = value.trim().toLowerCase()
  return trimmed.length > 0 ? trimmed : null
}

const trackCategories = (track: StudyPlanTrack): Set<string> => {
  if (track === 'frontend') return FRONTEND_CORE_CATEGORIES
  if (track === 'fullstack') return FULLSTACK_CORE_CATEGORIES
  return SWE_CORE_CATEGORIES
}

export const scoreCandidateForTrack = (
  candidate: StudyPlanCandidate,
  track: StudyPlanTrack,
  targetCompany: string | null,
  solvedIds: ReadonlySet<string>,
): number => {
  let score = 0
  const normalizedCompany = normalizeCompany(targetCompany)
  const companies = (candidate.companies ?? []).map((c) => c.toLowerCase())

  if (!solvedIds.has(candidate.id)) {
    score += 35
  }

  if (normalizedCompany && companies.includes(normalizedCompany)) {
    score += 45
  } else if (companies.length > 0) {
    score += Math.min(12, companies.length * 3)
  }

  const coreSet = trackCategories(track)
  if (coreSet.has(candidate.category)) {
    score += 25
  }

  const problemType = candidate.type ?? 'coding'
  if (track === 'frontend') {
    if (problemType === 'ui') score += 30
    if (candidate.collectionId === 'js-pro-mastery') score += 20
  } else if (track === 'fullstack') {
    if (problemType === 'ui') score += 15
    if (
      candidate.collectionId === 'blind75' ||
      candidate.collectionId === 'faang-grind' ||
      candidate.collectionId === 'js-pro-mastery'
    ) {
      score += 15
    }
  } else {
    if (problemType === 'coding') score += 10
    if (candidate.collectionId === 'blind75' || candidate.collectionId === 'faang-grind') {
      score += 20
    } else if (candidate.collectionId === 'pattern-variations') {
      score += 12
    }
  }

  return score
}

const toPlanItem = (
  candidate: StudyPlanCandidate,
  source: QuotaItemSource,
  reason: string,
): TargetPlanItem => ({
  problemId: candidate.id,
  title: candidate.title,
  difficulty: candidate.difficulty,
  category: candidate.category,
  patternTag: candidate.patternTag ?? '',
  type: candidate.type ?? 'coding',
  estimatedMinutes: Math.max(5, Math.min(90, candidate.estimatedMinutes ?? 20)),
  companies: [...(candidate.companies ?? [])],
  source,
  reason,
  completed: false,
  completedAt: null,
})

const retentionToPlanItem = (item: EvaluatedRetentionItem): TargetPlanItem => ({
  problemId: item.id,
  title: item.title,
  difficulty: item.difficulty,
  category: item.category,
  patternTag: item.patternTag ?? '',
  type: item.type ?? 'coding',
  estimatedMinutes: Math.max(5, Math.min(60, item.estimatedMinutes ?? 15)),
  companies: [],
  source: 'retention',
  reason: `FSRS review · ${Math.round(item.retrievability)}% retention (${item.memoryState})`,
  completed: false,
  completedAt: null,
})

const desiredDifficultyForDay = (dayOffset: number, totalDays: number): number => {
  if (totalDays <= 1) return 2
  const progress = dayOffset / (totalDays - 1)
  if (progress < 0.25) return 1 // Easy / Beginner warm-up
  if (progress < 0.75) return 2 // Medium core
  return 3 // Hard / Medium peak
}

export const generateDayByDaySchedule = (input: GenerateScheduleInput): TargetPlanDay[] => {
  const {
    startDate,
    targetDate,
    hoursPerWeek,
    track,
    targetCompany,
    candidates,
    solvedIds,
    retentionQueue,
    weakTopicSeeds,
    carryOverItems = [],
    excludeProblemIds = new Set<string>(),
    startDayIndex = 1,
  } = input

  const totalDays = Math.max(1, Math.round(daysBetween(targetDate, startDate)) + 1)
  const targetMinutes = computeDailyTargetMinutes(hoursPerWeek)
  const normalizedCompany = normalizeCompany(targetCompany)

  const candidateMap = new Map(candidates.map((c) => [c.id, c]))
  const usedNewOrWeak = new Set<string>(excludeProblemIds)

  // 1. Prepare carried-over uncompleted items (from rebalance)
  const carryPool: TargetPlanItem[] = []
  const carrySeen = new Set<string>()
  for (const item of carryOverItems) {
    if (item.completed || carrySeen.has(item.problemId)) continue
    carrySeen.add(item.problemId)
    carryPool.push({ ...item, completed: false, completedAt: null })
    if (item.source !== 'retention') {
      usedNewOrWeak.add(item.problemId)
    }
  }

  // 2. Prepare FSRS retention queue items
  const retentionPool: TargetPlanItem[] = retentionQueue
    .filter((item) => !carrySeen.has(item.id))
    .map(retentionToPlanItem)

  // 3. Prepare weak-topic items (explicit seed + extra unseen problems in weak categories)
  const weakPool: TargetPlanItem[] = []
  const weakCategories: string[] = []
  for (const seed of weakTopicSeeds) {
    if (seed.category && !weakCategories.includes(seed.category)) {
      weakCategories.push(seed.category)
    }
    if (usedNewOrWeak.has(seed.problemId) || solvedIds.has(seed.problemId)) continue
    const candidate = candidateMap.get(seed.problemId)
    if (!candidate) continue
    usedNewOrWeak.add(candidate.id)
    weakPool.push(toPlanItem(candidate, 'weak_topic', seed.reason))
  }

  if (weakCategories.length > 0) {
    const extraWeak = candidates
      .filter(
        (c) =>
          weakCategories.includes(c.category) &&
          !solvedIds.has(c.id) &&
          !usedNewOrWeak.has(c.id),
      )
      .sort(
        (a, b) =>
          scoreCandidateForTrack(b, track, targetCompany, solvedIds) -
            scoreCandidateForTrack(a, track, targetCompany, solvedIds) ||
          (DIFFICULTY_RANK[a.difficulty] ?? 2) - (DIFFICULTY_RANK[b.difficulty] ?? 2) ||
          a.id.localeCompare(b.id),
      )
      .slice(0, Math.min(12, Math.max(3, Math.ceil(totalDays / 3))))

    for (const candidate of extraWeak) {
      usedNewOrWeak.add(candidate.id)
      weakPool.push(
        toPlanItem(
          candidate,
          'weak_topic',
          `Weak-topic drill · ${candidate.category.replace(/-/g, ' ')}`,
        ),
      )
    }
  }

  // 4. Rank remaining high-yield new problems
  const scoredNewPool = candidates
    .filter((c) => !usedNewOrWeak.has(c.id))
    .map((c) => ({
      candidate: c,
      score: scoreCandidateForTrack(c, track, targetCompany, solvedIds),
      diffRank: DIFFICULTY_RANK[c.difficulty] ?? 2,
      unsolved: !solvedIds.has(c.id),
    }))
    .sort(
      (a, b) =>
        Number(b.unsolved) - Number(a.unsolved) ||
        b.score - a.score ||
        a.diffRank - b.diffRank ||
        a.candidate.id.localeCompare(b.candidate.id),
    )

  const remainingNewPool = [...scoredNewPool]
  const schedule: TargetPlanDay[] = []

  const pickNextNew = (desiredDiff: number, dayUsedIds: Set<string>, remainingBudget: number) => {
    let bestIdx = -1
    let bestMetric = -Infinity
    const scanLimit = Math.min(remainingNewPool.length, 40)

    for (let i = 0; i < scanLimit; i++) {
      const entry = remainingNewPool[i]
      if (!entry || dayUsedIds.has(entry.candidate.id)) continue
      const diffPenalty = Math.abs(entry.diffRank - desiredDiff) * 14
      const est = entry.candidate.estimatedMinutes ?? 20
      const fitBonus = est <= remainingBudget + 10 ? 8 : -6
      const metric = entry.score - diffPenalty + fitBonus
      if (metric > bestMetric) {
        bestMetric = metric
        bestIdx = i
      }
    }

    if (bestIdx === -1) return null
    const [picked] = remainingNewPool.splice(bestIdx, 1)
    if (!picked) return null
    const companyMatch =
      normalizedCompany &&
      (picked.candidate.companies ?? []).some((c) => c.toLowerCase() === normalizedCompany)
    const reasonParts: string[] = []
    if (companyMatch && targetCompany) {
      reasonParts.push(
        `${targetCompany.charAt(0).toUpperCase()}${targetCompany.slice(1)} high-yield`,
      )
    } else {
      reasonParts.push(`${track.toUpperCase()} high-yield`)
    }
    if (picked.candidate.patternTag) {
      reasonParts.push(picked.candidate.patternTag)
    }
    return toPlanItem(picked.candidate, 'new', reasonParts.join(' · '))
  }

  let retentionCursor = 0
  let weakCursor = 0

  for (let offset = 0; offset < totalDays; offset++) {
    const date = dateAfter(startDate, offset)
    const dayItems: TargetPlanItem[] = []
    const dayUsedIds = new Set<string>()
    let usedMinutes = 0

    const canFit = (minutes: number): boolean =>
      dayItems.length === 0 || usedMinutes + minutes <= targetMinutes + 10

    const addItem = (item: TargetPlanItem): boolean => {
      if (dayUsedIds.has(item.problemId)) return false
      if (!canFit(item.estimatedMinutes)) return false
      dayItems.push(item)
      dayUsedIds.add(item.problemId)
      usedMinutes += item.estimatedMinutes
      return true
    }

    // A. Blend FSRS retention items (prioritize Day 1 and every 2 days while available)
    if (retentionCursor < retentionPool.length && (offset === 0 || offset % 2 === 0)) {
      const retentionBudget = Math.max(15, Math.round(targetMinutes * 0.35))
      let retentionMinutes = 0
      while (
        retentionCursor < retentionPool.length &&
        retentionMinutes < retentionBudget &&
        dayItems.length < 2
      ) {
        const nextRet = retentionPool[retentionCursor]
        if (!nextRet || !addItem(nextRet)) break
        retentionMinutes += nextRet.estimatedMinutes
        retentionCursor++
      }
    }

    // B. Blend carried-over missed items on early days
    while (carryPool.length > 0 && usedMinutes < targetMinutes * 0.75) {
      const nextCarry = carryPool[0]
      if (!nextCarry || !addItem(nextCarry)) break
      carryPool.shift()
    }

    // C. Blend weak-topic reinforcement (Day 1 and every 2-3 days)
    if (weakCursor < weakPool.length && (offset === 0 || offset % 2 === 1)) {
      const nextWeak = weakPool[weakCursor]
      if (nextWeak && addItem(nextWeak)) {
        weakCursor++
      }
    }

    // D. Fill remaining daily minute budget with high-yield new problems
    const desiredDiff = desiredDifficultyForDay(offset, totalDays)
    while (usedMinutes < targetMinutes && remainingNewPool.length > 0 && dayItems.length < 8) {
      const nextNew = pickNextNew(desiredDiff, dayUsedIds, targetMinutes - usedMinutes)
      if (!nextNew) break
      if (!addItem(nextNew)) {
        // Put back if it couldn't fit and stop filling this day
        break
      }
    }

    // E. Fallback: if day is still empty and carry/weak/retention remain, pop one
    if (dayItems.length === 0) {
      if (carryPool.length > 0) {
        addItem(carryPool.shift()!)
      } else if (weakCursor < weakPool.length) {
        addItem(weakPool[weakCursor++]!)
      } else if (retentionCursor < retentionPool.length) {
        addItem(retentionPool[retentionCursor++]!)
      }
    }

    schedule.push({
      dayIndex: startDayIndex + offset,
      date,
      targetMinutes,
      estimatedMinutes: usedMinutes,
      items: dayItems,
    })
  }

  return schedule
}

const isTimestampOnOrAfterDate = (iso: string | null | undefined, dateStr: string): boolean => {
  if (!iso) return false
  const parsed = new Date(iso)
  if (!Number.isFinite(parsed.getTime())) return false
  return practiceDate(parsed) >= dateStr
}

export const hydrateTargetStudyPlan = (
  plan: ITargetStudyPlan,
  progressMap: ReadonlyMap<string, ProgressSnapshotEntry>,
  today = practiceDate(),
): HydratedTargetStudyPlan => {
  let totalItems = 0
  let completedItems = 0
  let missedDaysCount = 0
  let missedItemsCount = 0
  let completedEarlyCount = 0
  const sourceBreakdown = { new: 0, retention: 0, weak_topic: 0 }

  const hydratedSchedule: TargetPlanDay[] = plan.schedule.map((day) => {
    let dayHasMissed = false
    const hydratedItems: TargetPlanItem[] = day.items.map((item) => {
      totalItems++
      sourceBreakdown[item.source] = (sourceBreakdown[item.source] ?? 0) + 1

      const entry = progressMap.get(item.problemId)
      let completed = item.completed
      let completedAt = item.completedAt

      if (!completed && entry) {
        if (item.source === 'retention') {
          const reviewedIso = entry.lastReviewedAt || entry.lastRecalledAt || entry.solvedAt
          if (isTimestampOnOrAfterDate(reviewedIso, day.date)) {
            completed = true
            completedAt = reviewedIso ?? null
          }
        } else if (entry.solvedAt) {
          completed = true
          completedAt = entry.solvedAt
        }
      }

      if (completed) {
        completedItems++
        if (day.date > today) {
          completedEarlyCount++
        }
      } else if (day.date < today) {
        missedItemsCount++
        dayHasMissed = true
      }

      return { ...item, completed, completedAt }
    })

    if (dayHasMissed) {
      missedDaysCount++
    }

    return {
      ...day,
      items: hydratedItems,
    }
  })

  const todayQuota = hydratedSchedule.find((day) => day.date === today) ?? null
  const todayTotalItems = todayQuota?.items.length ?? 0
  const todayCompletedItems = todayQuota?.items.filter((i) => i.completed).length ?? 0
  const todayCompletedMinutes =
    todayQuota?.items
      .filter((i) => i.completed)
      .reduce((sum, i) => sum + i.estimatedMinutes, 0) ?? 0

  const totalDays = hydratedSchedule.length
  const daysRemaining = Math.max(0, Math.round(daysBetween(plan.config.targetDate, today)) + 1)
  const daysElapsed = Math.max(0, Math.min(totalDays, Math.round(daysBetween(today, plan.config.startDate))))

  let paceStatus: PaceAndRebalanceStatus['paceStatus'] = 'on_track'
  if (totalItems > 0 && completedItems >= totalItems) {
    paceStatus = 'completed'
  } else if (missedItemsCount > 0) {
    paceStatus = 'behind'
  } else if (completedEarlyCount > 0 || (todayTotalItems > 0 && todayCompletedItems === todayTotalItems && daysRemaining > 1)) {
    paceStatus = 'ahead'
  }

  const needsRebalance = paceStatus === 'behind' || completedEarlyCount > 0

  return {
    ...plan,
    schedule: hydratedSchedule,
    today,
    todayQuota,
    progress: {
      totalItems,
      completedItems,
      completionPct: totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0,
      todayTotalItems,
      todayCompletedItems,
      todayTargetMinutes: todayQuota?.targetMinutes ?? computeDailyTargetMinutes(plan.config.hoursPerWeek),
      todayEstimatedMinutes: todayQuota?.estimatedMinutes ?? 0,
      todayCompletedMinutes,
      sourceBreakdown,
    },
    rebalanceStatus: {
      paceStatus,
      needsRebalance,
      missedDaysCount,
      missedItemsCount,
      completedEarlyCount,
      daysRemaining,
      daysElapsed,
      totalDays,
    },
  }
}

export const rebalanceSchedule = (params: {
  plan: HydratedTargetStudyPlan
  today: string
  candidates: readonly StudyPlanCandidate[]
  solvedIds: ReadonlySet<string>
  retentionQueue: readonly EvaluatedRetentionItem[]
  weakTopicSeeds: readonly WeakTopicSeed[]
  requestedReason?: RebalanceReason
}): {
  schedule: TargetPlanDay[]
  targetDate: string
  record: {
    rebalancedAt: string
    reason: RebalanceReason
    missedItemsCarried: number
    completedEarlyCount: number
    remainingDays: number
  }
} => {
  const { plan, today, candidates, solvedIds, retentionQueue, weakTopicSeeds, requestedReason } =
    params

  // Preserve past days (only keeping their completed items) and today's already-completed items
  const preservedPastDays: TargetPlanDay[] = []
  const missedItems: TargetPlanItem[] = []
  const completedTodayItems: TargetPlanItem[] = []
  const alreadyScheduledOrCompletedIds = new Set<string>()
  let completedEarlyCount = 0

  for (const day of plan.schedule) {
    if (day.date < today) {
      const done = day.items.filter((i) => i.completed)
      const missed = day.items.filter((i) => !i.completed)
      for (const item of done) {
        if (item.source !== 'retention') alreadyScheduledOrCompletedIds.add(item.problemId)
      }
      missedItems.push(...missed)
      preservedPastDays.push({
        ...day,
        items: done,
        estimatedMinutes: done.reduce((sum, i) => sum + i.estimatedMinutes, 0),
      })
    } else if (day.date === today) {
      const done = day.items.filter((i) => i.completed)
      for (const item of done) {
        completedTodayItems.push(item)
        if (item.source !== 'retention') alreadyScheduledOrCompletedIds.add(item.problemId)
      }
    } else {
      for (const item of day.items) {
        if (item.completed) {
          completedEarlyCount++
          if (item.source !== 'retention') alreadyScheduledOrCompletedIds.add(item.problemId)
        }
      }
    }
  }

  // If today is past targetDate, extend targetDate by 7 days so remaining work has a valid runway
  const effectiveTargetDate =
    plan.config.targetDate >= today ? plan.config.targetDate : dateAfter(today, 6)

  const futureSchedule = generateDayByDaySchedule({
    startDate: today,
    targetDate: effectiveTargetDate,
    hoursPerWeek: plan.config.hoursPerWeek,
    track: plan.config.track,
    targetCompany: plan.config.targetCompany,
    candidates,
    solvedIds,
    retentionQueue,
    weakTopicSeeds,
    carryOverItems: missedItems,
    excludeProblemIds: alreadyScheduledOrCompletedIds,
    startDayIndex: preservedPastDays.length + 1,
  })

  // Merge today's already-completed items back into today's slot so progress isn't lost
  const todayDay = futureSchedule[0]
  if (completedTodayItems.length > 0 && todayDay) {
    const completedIds = new Set(completedTodayItems.map((i) => i.problemId))
    const remainingTodayItems = todayDay.items.filter((i) => !completedIds.has(i.problemId))
    const mergedItems = [...completedTodayItems, ...remainingTodayItems]
    todayDay.items = mergedItems
    todayDay.estimatedMinutes = mergedItems.reduce((sum, i) => sum + i.estimatedMinutes, 0)
  }

  const combinedSchedule = [...preservedPastDays, ...futureSchedule].map((day, idx) => ({
    ...day,
    dayIndex: idx + 1,
  }))

  const inferredReason: RebalanceReason =
    requestedReason ??
    (missedItems.length > 0
      ? 'missed_days'
      : completedEarlyCount > 0
        ? 'ahead_of_schedule'
        : 'manual')

  return {
    schedule: combinedSchedule,
    targetDate: effectiveTargetDate,
    record: {
      rebalancedAt: new Date().toISOString(),
      reason: inferredReason,
      missedItemsCarried: missedItems.length,
      completedEarlyCount,
      remainingDays: futureSchedule.length,
    },
  }
}
