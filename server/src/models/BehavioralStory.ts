import { Schema, model } from 'mongoose'
import { USER_ID } from '../constants'
import {
  BEHAVIORAL_THEMES,
  type BehavioralTheme,
  type RecallOutcome,
} from '../utils/behavioralRecall'
import { practiceDate } from '../utils/daily'

export interface IBehavioralStory {
  userId: string
  storyId: string
  title: string
  prompt: string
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
  lastRecallQuality: RecallOutcome | null
  createdAt?: Date
  updatedAt?: Date
}

const BehavioralStorySchema = new Schema<IBehavioralStory>(
  {
    userId: { type: String, required: true, default: USER_ID },
    storyId: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true },
    prompt: { type: String, default: '', trim: true },
    situation: { type: String, required: true, trim: true },
    task: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    result: { type: String, required: true, trim: true },
    metrics: { type: String, default: '', trim: true },
    themes: {
      type: [String],
      enum: BEHAVIORAL_THEMES,
      required: true,
      validate: {
        validator: (val: string[]) => Array.isArray(val) && val.length >= 1,
        message: 'At least one behavioral theme is required',
      },
    },
    companies: { type: [String], default: [] },
    reviewInterval: { type: Number, required: true, default: 1, min: 1 },
    lastPracticedAt: { type: String, default: null },
    nextReviewDue: { type: String, required: true, default: () => practiceDate() },
    practiceCount: { type: Number, required: true, default: 0, min: 0 },
    lastRecallQuality: {
      type: String,
      enum: ['again', 'good', 'easy', null],
      default: null,
    },
  },
  { timestamps: true, minimize: false },
)

BehavioralStorySchema.index({ userId: 1, nextReviewDue: 1 })
BehavioralStorySchema.index({ userId: 1, themes: 1 })

export const BehavioralStory = model<IBehavioralStory>(
  'BehavioralStory',
  BehavioralStorySchema,
)
