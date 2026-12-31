import { Schema, model } from 'mongoose'
import { USER_ID } from '../constants'

export type StudyPlanTrack = 'swe' | 'frontend' | 'fullstack'
export type TargetStudyPlanStatus = 'active' | 'completed' | 'archived'
export type QuotaItemSource = 'new' | 'retention' | 'weak_topic'
export type RebalanceReason = 'manual' | 'missed_days' | 'ahead_of_schedule' | 'config_updated'

export interface TargetPlanItem {
  problemId: string
  title: string
  difficulty: string
  category: string
  patternTag: string
  type: string
  estimatedMinutes: number
  companies: string[]
  source: QuotaItemSource
  reason: string
  completed: boolean
  completedAt: string | null
}

export interface TargetPlanDay {
  dayIndex: number
  date: string
  targetMinutes: number
  estimatedMinutes: number
  items: TargetPlanItem[]
}

export interface TargetPlanConfig {
  startDate: string
  targetDate: string
  presetWeeks: 4 | 8 | 12 | null
  hoursPerWeek: number
  track: StudyPlanTrack
  targetCompany: string | null
}

export interface RebalanceRecord {
  rebalancedAt: string
  reason: RebalanceReason
  missedItemsCarried: number
  completedEarlyCount: number
  remainingDays: number
}

export interface ITargetStudyPlan {
  userId: string
  planId: string
  title: string
  status: TargetStudyPlanStatus
  config: TargetPlanConfig
  schedule: TargetPlanDay[]
  rebalanceHistory: RebalanceRecord[]
  lastRebalancedAt: string | null
  createdAt?: Date
  updatedAt?: Date
}

const TargetPlanItemSchema = new Schema<TargetPlanItem>(
  {
    problemId: { type: String, required: true },
    title: { type: String, required: true },
    difficulty: { type: String, required: true },
    category: { type: String, required: true },
    patternTag: { type: String, default: '' },
    type: { type: String, default: 'coding' },
    estimatedMinutes: { type: Number, default: 20 },
    companies: { type: [String], default: [] },
    source: {
      type: String,
      enum: ['new', 'retention', 'weak_topic'],
      required: true,
    },
    reason: { type: String, default: '' },
    completed: { type: Boolean, default: false },
    completedAt: { type: String, default: null },
  },
  { _id: false },
)

const TargetPlanDaySchema = new Schema<TargetPlanDay>(
  {
    dayIndex: { type: Number, required: true },
    date: { type: String, required: true },
    targetMinutes: { type: Number, required: true },
    estimatedMinutes: { type: Number, required: true },
    items: { type: [TargetPlanItemSchema], default: [] },
  },
  { _id: false },
)

const RebalanceRecordSchema = new Schema<RebalanceRecord>(
  {
    rebalancedAt: { type: String, required: true },
    reason: {
      type: String,
      enum: ['manual', 'missed_days', 'ahead_of_schedule', 'config_updated'],
      required: true,
    },
    missedItemsCarried: { type: Number, default: 0 },
    completedEarlyCount: { type: Number, default: 0 },
    remainingDays: { type: Number, default: 0 },
  },
  { _id: false },
)

const TargetStudyPlanSchema = new Schema<ITargetStudyPlan>(
  {
    userId: { type: String, required: true, default: USER_ID },
    planId: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    status: {
      type: String,
      enum: ['active', 'completed', 'archived'],
      default: 'active',
    },
    config: {
      startDate: { type: String, required: true },
      targetDate: { type: String, required: true },
      presetWeeks: { type: Number, enum: [4, 8, 12, null], default: null },
      hoursPerWeek: { type: Number, required: true },
      track: {
        type: String,
        enum: ['swe', 'frontend', 'fullstack'],
        required: true,
      },
      targetCompany: { type: String, default: null },
    },
    schedule: { type: [TargetPlanDaySchema], default: [] },
    rebalanceHistory: { type: [RebalanceRecordSchema], default: [] },
    lastRebalancedAt: { type: String, default: null },
  },
  { timestamps: true, minimize: false },
)

TargetStudyPlanSchema.index({ userId: 1, status: 1, updatedAt: -1 })

export const TargetStudyPlan = model<ITargetStudyPlan>('TargetStudyPlan', TargetStudyPlanSchema)
