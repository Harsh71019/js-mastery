import { randomUUID } from 'node:crypto'
import { USER_ID } from '../constants'
import { BadRequestError, NotFoundError } from '../middleware/AppError'
import type { ITargetStudyPlan, RebalanceReason, StudyPlanTrack } from '../models/TargetStudyPlan'
import * as problemRepo from '../repositories/problemRepository'
import * as progressRepo from '../repositories/progressRepository'
import * as targetStudyPlanRepo from '../repositories/targetStudyPlanRepository'
import * as dailyService from './dailyService'
import * as practiceNextService from './practiceNextService'
import { practiceDate } from '../utils/daily'
import {
  buildDefaultPlanTitle,
  generateDayByDaySchedule,
  hydrateTargetStudyPlan,
  rebalanceSchedule,
  resolveTargetDate,
  type HydratedTargetStudyPlan,
  type ProgressSnapshotEntry,
  type StudyPlanCandidate,
  type WeakTopicSeed,
} from '../utils/targetStudyPlan'
import type {
  CreateTargetStudyPlanInput,
  RebalanceTargetStudyPlanInput,
  UpdateTargetStudyPlanInput,
} from '../types/schemas/targetStudyPlanSchemas'

const loadPlanningContext = async (track: StudyPlanTrack, userId = USER_ID) => {
  const includeUi = track === 'frontend' || track === 'fullstack'
  const [candidatesRaw, progressEntries, retentionSummary, practiceNext] = await Promise.all([
    problemRepo.findPublishedStudyPlanCandidates(includeUi),
    progressRepo.findAllProblemProgress({}, userId),
    dailyService.getDailyRetentionSummary(userId),
    practiceNextService.getPracticeNext(userId),
  ])

  const candidates: StudyPlanCandidate[] = candidatesRaw.map((p) => ({
    id: p.id,
    title: p.title,
    type: p.type ?? 'coding',
    category: p.category,
    difficulty: p.difficulty,
    patternTag: p.patternTag ?? '',
    collectionId: p.collectionId ?? 'general',
    companies: Array.isArray(p.companies) ? p.companies : [],
    estimatedMinutes: p.estimatedMinutes ?? 20,
  }))

  const progressMap = new Map<string, ProgressSnapshotEntry>()
  const solvedIds = new Set<string>()
  for (const entry of progressEntries) {
    progressMap.set(entry.problemId, {
      problemId: entry.problemId,
      solvedAt: entry.solvedAt ?? null,
      lastReviewedAt: entry.lastReviewedAt ?? null,
      lastRecalledAt: entry.lastRecalledAt ?? null,
    })
    if (entry.solvedAt) {
      solvedIds.add(entry.problemId)
    }
  }

  const weakTopicSeeds: WeakTopicSeed[] = []
  if (practiceNext && practiceNext.reason.kind === 'weak-topic') {
    weakTopicSeeds.push({
      problemId: practiceNext.problem.id,
      category: practiceNext.problem.category,
      reason: `Weak topic (${practiceNext.reason.struggledCount} recent struggles in ${practiceNext.problem.category.replace(/-/g, ' ')})`,
    })
  }

  return {
    candidates,
    progressMap,
    solvedIds,
    retentionQueue: retentionSummary.retentionQueue,
    weakTopicSeeds,
  }
}

const loadProgressMap = async (userId = USER_ID): Promise<Map<string, ProgressSnapshotEntry>> => {
  const entries = await progressRepo.findAllProblemProgress({}, userId)
  return new Map(
    entries.map((entry) => [
      entry.problemId,
      {
        problemId: entry.problemId,
        solvedAt: entry.solvedAt ?? null,
        lastReviewedAt: entry.lastReviewedAt ?? null,
        lastRecalledAt: entry.lastRecalledAt ?? null,
      },
    ]),
  )
}

export const listTargetStudyPlans = async (userId = USER_ID): Promise<HydratedTargetStudyPlan[]> => {
  const [plans, progressMap] = await Promise.all([
    targetStudyPlanRepo.listPlans(userId),
    loadProgressMap(userId),
  ])
  const today = practiceDate()
  return plans.map((plan) => hydrateTargetStudyPlan(plan as ITargetStudyPlan, progressMap, today))
}

export const getActiveTargetStudyPlan = async (userId = USER_ID): Promise<HydratedTargetStudyPlan | null> => {
  const [plan, progressMap] = await Promise.all([
    targetStudyPlanRepo.findActive(userId),
    loadProgressMap(userId),
  ])
  if (!plan) return null
  return hydrateTargetStudyPlan(plan as ITargetStudyPlan, progressMap, practiceDate())
}

export const getTargetStudyPlan = async (planId: string, userId = USER_ID): Promise<HydratedTargetStudyPlan> => {
  const [plan, progressMap] = await Promise.all([
    targetStudyPlanRepo.findByPlanId(planId, userId),
    loadProgressMap(userId),
  ])
  if (!plan) throw new NotFoundError('Custom study plan not found')
  return hydrateTargetStudyPlan(plan as ITargetStudyPlan, progressMap, practiceDate())
}

export const createTargetStudyPlan = async (
  input: CreateTargetStudyPlanInput,
  userId = USER_ID,
): Promise<HydratedTargetStudyPlan> => {
  const today = practiceDate()
  let resolved: ReturnType<typeof resolveTargetDate>
  try {
    resolved = resolveTargetDate(today, input.targetDate, input.presetWeeks ?? null)
  } catch (err) {
    throw new BadRequestError(err instanceof Error ? err.message : 'Invalid target date')
  }

  const targetCompany = input.targetCompany ? input.targetCompany.trim().toLowerCase() : null
  const context = await loadPlanningContext(input.track, userId)
  if (context.candidates.length === 0) {
    throw new BadRequestError('No published problems are available to generate a study plan')
  }

  const schedule = generateDayByDaySchedule({
    startDate: today,
    targetDate: resolved.targetDate,
    hoursPerWeek: input.hoursPerWeek,
    track: input.track,
    targetCompany,
    candidates: context.candidates,
    solvedIds: context.solvedIds,
    retentionQueue: context.retentionQueue,
    weakTopicSeeds: context.weakTopicSeeds,
  })

  const title =
    input.title?.trim() || buildDefaultPlanTitle(resolved.totalDays, input.track, targetCompany)

  await targetStudyPlanRepo.archiveActivePlans(userId)

  const planId = `plan_${randomUUID().replace(/-/g, '').slice(0, 12)}`
  const created = await targetStudyPlanRepo.createPlan({
    userId,
    planId,
    title,
    status: 'active',
    config: {
      startDate: today,
      targetDate: resolved.targetDate,
      presetWeeks: resolved.presetWeeks,
      hoursPerWeek: input.hoursPerWeek,
      track: input.track,
      targetCompany,
    },
    schedule,
    rebalanceHistory: [],
    lastRebalancedAt: null,
  })

  return hydrateTargetStudyPlan(created.toObject() as ITargetStudyPlan, context.progressMap, today)
}

export const updateTargetStudyPlan = async (
  planId: string,
  input: UpdateTargetStudyPlanInput,
  userId = USER_ID,
): Promise<HydratedTargetStudyPlan> => {
  const doc = await targetStudyPlanRepo.findDocumentByPlanId(planId, userId)
  if (!doc) throw new NotFoundError('Custom study plan not found')

  const today = practiceDate()
  const nextTrack = input.track ?? doc.config.track
  const nextHoursPerWeek = input.hoursPerWeek ?? doc.config.hoursPerWeek
  const nextTargetCompany =
    input.targetCompany !== undefined
      ? input.targetCompany
        ? input.targetCompany.trim().toLowerCase()
        : null
      : doc.config.targetCompany

  let nextTargetDate = doc.config.targetDate
  let nextPresetWeeks = doc.config.presetWeeks

  if (input.targetDate !== undefined || input.presetWeeks !== undefined) {
    try {
      const resolved = resolveTargetDate(
        today,
        input.targetDate,
        input.presetWeeks !== undefined ? input.presetWeeks : null,
      )
      nextTargetDate = resolved.targetDate
      nextPresetWeeks = resolved.presetWeeks
    } catch (err) {
      throw new BadRequestError(err instanceof Error ? err.message : 'Invalid target date')
    }
  }

  const context = await loadPlanningContext(nextTrack, userId)
  const hydratedBefore = hydrateTargetStudyPlan(
    doc.toObject() as ITargetStudyPlan,
    context.progressMap,
    today,
  )

  doc.config.track = nextTrack
  doc.config.hoursPerWeek = nextHoursPerWeek
  doc.config.targetCompany = nextTargetCompany
  doc.config.targetDate = nextTargetDate
  doc.config.presetWeeks = nextPresetWeeks
  if (input.title) {
    doc.title = input.title.trim()
  }

  const updatedHydratedInput: HydratedTargetStudyPlan = {
    ...hydratedBefore,
    config: { ...doc.config },
  }

  const result = rebalanceSchedule({
    plan: updatedHydratedInput,
    today,
    candidates: context.candidates,
    solvedIds: context.solvedIds,
    retentionQueue: context.retentionQueue,
    weakTopicSeeds: context.weakTopicSeeds,
    requestedReason: 'config_updated',
  })

  doc.schedule = result.schedule
  doc.config.targetDate = result.targetDate
  doc.lastRebalancedAt = result.record.rebalancedAt
  doc.rebalanceHistory = [...doc.rebalanceHistory, result.record].slice(-20)
  await doc.save()

  return hydrateTargetStudyPlan(doc.toObject() as ITargetStudyPlan, context.progressMap, today)
}

export const rebalanceTargetStudyPlan = async (
  planId: string | 'active',
  input: RebalanceTargetStudyPlanInput = {},
  userId = USER_ID,
): Promise<HydratedTargetStudyPlan> => {
  const doc =
    planId === 'active'
      ? await targetStudyPlanRepo.findActiveDocument(userId)
      : await targetStudyPlanRepo.findDocumentByPlanId(planId, userId)

  if (!doc) throw new NotFoundError('Custom study plan not found')

  const today = practiceDate()
  const context = await loadPlanningContext(doc.config.track, userId)
  const hydratedBefore = hydrateTargetStudyPlan(
    doc.toObject() as ITargetStudyPlan,
    context.progressMap,
    today,
  )

  const result = rebalanceSchedule({
    plan: hydratedBefore,
    today,
    candidates: context.candidates,
    solvedIds: context.solvedIds,
    retentionQueue: context.retentionQueue,
    weakTopicSeeds: context.weakTopicSeeds,
    requestedReason: input.reason as RebalanceReason | undefined,
  })

  doc.schedule = result.schedule
  doc.config.targetDate = result.targetDate
  doc.lastRebalancedAt = result.record.rebalancedAt
  doc.rebalanceHistory = [...doc.rebalanceHistory, result.record].slice(-20)
  await doc.save()

  return hydrateTargetStudyPlan(doc.toObject() as ITargetStudyPlan, context.progressMap, today)
}

export const archiveTargetStudyPlan = async (
  planId: string,
  userId = USER_ID,
): Promise<{ planId: string; archived: boolean }> => {
  const updated = await targetStudyPlanRepo.archiveByPlanId(planId, userId)
  if (!updated) throw new NotFoundError('Custom study plan not found')
  return { planId: updated.planId, archived: true }
}
