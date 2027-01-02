import crypto from 'node:crypto'
import { USER_ID } from '../constants'
import { AppError } from '../middleware/AppError'
import type { IBehavioralStory } from '../models/BehavioralStory'
import * as behavioralStoryRepo from '../repositories/behavioralStoryRepository'
import type {
  CreateBehavioralStoryInput,
  PracticeBehavioralStoryInput,
  UpdateBehavioralStoryInput,
} from '../types/schemas/behavioralStorySchemas'
import {
  BEHAVIORAL_THEMES,
  buildVaultSummary,
  computeBehavioralRecall,
  isStoryDue,
  resolveStoryPrompt,
  sortRecallQueue,
  type BehavioralTheme,
} from '../utils/behavioralRecall'
import { practiceDate } from '../utils/daily'

export interface SerializedBehavioralStory {
  storyId: string
  title: string
  prompt: string
  effectivePrompt: string
  situation: string
  task: string
  action: string
  result: string
  metrics: string
  themes: BehavioralTheme[]
  companies: string[]
  reviewInterval: number
  lastPracticedAt: string | null
  nextReviewDue: string
  practiceCount: number
  lastRecallQuality: 'again' | 'good' | 'easy' | null
  isDue: boolean
  createdAt?: string
  updatedAt?: string
}

const serializeStory = (
  story: IBehavioralStory,
  today: string,
): SerializedBehavioralStory => ({
  storyId: story.storyId,
  title: story.title,
  prompt: story.prompt ?? '',
  effectivePrompt: resolveStoryPrompt(story),
  situation: story.situation,
  task: story.task,
  action: story.action,
  result: story.result,
  metrics: story.metrics ?? '',
  themes: story.themes,
  companies: story.companies ?? [],
  reviewInterval: story.reviewInterval,
  lastPracticedAt: story.lastPracticedAt ?? null,
  nextReviewDue: story.nextReviewDue,
  practiceCount: story.practiceCount,
  lastRecallQuality: story.lastRecallQuality ?? null,
  isDue: isStoryDue(story.nextReviewDue, today),
  createdAt: story.createdAt ? new Date(story.createdAt).toISOString() : undefined,
  updatedAt: story.updatedAt ? new Date(story.updatedAt).toISOString() : undefined,
})

const parseThemeFilter = (raw?: string): BehavioralTheme | undefined => {
  if (!raw || raw === 'all') return undefined
  if ((BEHAVIORAL_THEMES as readonly string[]).includes(raw)) {
    return raw as BehavioralTheme
  }
  throw new AppError(400, `Invalid theme filter: ${raw}`)
}

export interface ListBehavioralStoriesParams {
  theme?: string
  company?: string
  search?: string
  dueOnly?: boolean
}

export const listBehavioralStories = async (params: ListBehavioralStoriesParams = {}, userId = USER_ID) => {
  const today = practiceDate()
  const theme = parseThemeFilter(params.theme)
  const company = params.company?.trim() || undefined

  const allUserStories = await behavioralStoryRepo.listStories({ userId })
  const summary = buildVaultSummary(allUserStories, today)

  let filtered = allUserStories
  if (theme) {
    filtered = filtered.filter((story) => story.themes.includes(theme))
  }
  if (company) {
    const lowerCompany = company.toLowerCase()
    filtered = filtered.filter((story) =>
      story.companies.some((c) => c.toLowerCase() === lowerCompany),
    )
  }
  if (params.dueOnly) {
    filtered = filtered.filter((story) => isStoryDue(story.nextReviewDue, today))
  }
  if (params.search?.trim()) {
    const q = params.search.trim().toLowerCase()
    filtered = filtered.filter(
      (story) =>
        story.title.toLowerCase().includes(q) ||
        story.prompt.toLowerCase().includes(q) ||
        story.situation.toLowerCase().includes(q) ||
        story.action.toLowerCase().includes(q) ||
        story.result.toLowerCase().includes(q) ||
        story.metrics.toLowerCase().includes(q) ||
        story.companies.some((c) => c.toLowerCase().includes(q)) ||
        story.themes.some((t) => t.toLowerCase().includes(q)),
    )
  }

  const ordered = sortRecallQueue(filtered, today)
  return {
    today,
    summary,
    stories: ordered.map((story) => serializeStory(story, today)),
  }
}

export const getRecallQueue = async (params: {
  theme?: string
  limit?: number
  includeUpcoming?: boolean
} = {}, userId = USER_ID) => {
  const today = practiceDate()
  const theme = parseThemeFilter(params.theme)
  const limit = Math.min(Math.max(params.limit ?? 10, 1), 50)

  const stories = await behavioralStoryRepo.listStories({ userId, theme })
  const sorted = sortRecallQueue(stories, today)
  const dueStories = sorted.filter((story) => isStoryDue(story.nextReviewDue, today))
  const pool =
    dueStories.length > 0 && !params.includeUpcoming ? dueStories : sorted

  return {
    today,
    dueCount: dueStories.length,
    totalStories: stories.length,
    queue: pool.slice(0, limit).map((story) => serializeStory(story, today)),
  }
}

export const getBehavioralStory = async (storyId: string, userId = USER_ID) => {
  const today = practiceDate()
  const story = await behavioralStoryRepo.findByStoryId(storyId, userId)
  if (!story) {
    throw new AppError(404, 'Behavioral story not found')
  }
  return serializeStory(story, today)
}

export const createBehavioralStory = async (input: CreateBehavioralStoryInput, userId = USER_ID) => {
  const today = practiceDate()
  const storyId = `story_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
  const created = await behavioralStoryRepo.createStory({
    userId,
    storyId,
    title: input.title,
    prompt: input.prompt,
    situation: input.situation,
    task: input.task,
    action: input.action,
    result: input.result,
    metrics: input.metrics,
    themes: input.themes,
    companies: input.companies,
    reviewInterval: 1,
    lastPracticedAt: null,
    nextReviewDue: today,
    practiceCount: 0,
    lastRecallQuality: null,
  })
  return serializeStory(created.toObject(), today)
}

export const updateBehavioralStory = async (
  storyId: string,
  input: UpdateBehavioralStoryInput,
  userId = USER_ID,
) => {
  const today = practiceDate()
  const updated = await behavioralStoryRepo.updateByStoryId(storyId, input, userId)
  if (!updated) {
    throw new AppError(404, 'Behavioral story not found')
  }
  return serializeStory(updated, today)
}

export const deleteBehavioralStory = async (storyId: string, userId = USER_ID) => {
  const deleted = await behavioralStoryRepo.deleteByStoryId(storyId, userId)
  if (!deleted) {
    throw new AppError(404, 'Behavioral story not found')
  }
  return { storyId, deleted: true }
}

export const recordBehavioralRecall = async (
  storyId: string,
  input: PracticeBehavioralStoryInput,
  userId = USER_ID,
) => {
  const today = practiceDate()
  const doc = await behavioralStoryRepo.findDocumentByStoryId(storyId, userId)
  if (!doc) {
    throw new AppError(404, 'Behavioral story not found')
  }

  const recall = computeBehavioralRecall(doc.reviewInterval, input.outcome, today)
  doc.reviewInterval = recall.reviewInterval
  doc.lastPracticedAt = recall.lastPracticedAt
  doc.nextReviewDue = recall.nextReviewDue
  doc.practiceCount = (doc.practiceCount ?? 0) + 1
  doc.lastRecallQuality = input.outcome

  await doc.save()

  return {
    story: serializeStory(doc.toObject(), today),
    recall,
  }
}
