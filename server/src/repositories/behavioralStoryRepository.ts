import { USER_ID } from '../constants'
import { BehavioralStory, type IBehavioralStory } from '../models/BehavioralStory'
import type { BehavioralTheme } from '../utils/behavioralRecall'

export interface StoryListFilter {
  userId?: string
  theme?: BehavioralTheme
  company?: string
}

export const listStories = (filter: StoryListFilter = {}) => {
  const query: Record<string, unknown> = { userId: filter.userId ?? USER_ID }
  if (filter.theme) {
    query.themes = filter.theme
  }
  if (filter.company) {
    const escaped = filter.company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    query.companies = { $regex: new RegExp(`^${escaped}$`, 'i') }
  }
  return BehavioralStory.find(query).sort({ nextReviewDue: 1, updatedAt: -1 }).lean()
}

export const findByStoryId = (storyId: string, userId = USER_ID) =>
  BehavioralStory.findOne({ storyId, userId }).lean()

export const findDocumentByStoryId = (storyId: string, userId = USER_ID) =>
  BehavioralStory.findOne({ storyId, userId })

export const createStory = (doc: Omit<IBehavioralStory, 'createdAt' | 'updatedAt'>) =>
  BehavioralStory.create(doc)

export const updateByStoryId = (
  storyId: string,
  updates: Partial<IBehavioralStory>,
  userId = USER_ID,
) =>
  BehavioralStory.findOneAndUpdate(
    { storyId, userId },
    { $set: updates },
    { new: true, runValidators: true },
  ).lean()

export const deleteByStoryId = (storyId: string, userId = USER_ID) =>
  BehavioralStory.findOneAndDelete({ storyId, userId }).lean()
