import type { Difficulty } from './problem'

export type StudyPlanTrack = 'swe' | 'frontend' | 'fullstack'
export type TargetStudyPlanStatus = 'active' | 'completed' | 'archived'
export type QuotaItemSource = 'new' | 'retention' | 'weak_topic'
export type RebalanceReason = 'manual' | 'missed_days' | 'ahead_of_schedule' | 'config_updated'
export type PaceStatus = 'on_track' | 'behind' | 'ahead' | 'completed'

export interface TargetPlanItem {
  problemId: string
  title: string
  difficulty: Difficulty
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

export interface PaceAndRebalanceStatus {
  paceStatus: PaceStatus
  needsRebalance: boolean
  missedDaysCount: number
  missedItemsCount: number
  completedEarlyCount: number
  daysRemaining: number
  daysElapsed: number
  totalDays: number
}

export interface TargetStudyPlan {
  planId: string
  title: string
  status: TargetStudyPlanStatus
  config: TargetPlanConfig
  schedule: TargetPlanDay[]
  rebalanceHistory: RebalanceRecord[]
  lastRebalancedAt: string | null
  today: string
  todayQuota: TargetPlanDay | null
  progress: PlanProgressStats
  rebalanceStatus: PaceAndRebalanceStatus
}

export interface CreateTargetPlanRequest {
  title?: string
  targetDate?: string
  presetWeeks?: 4 | 8 | 12
  hoursPerWeek: number
  track: StudyPlanTrack
  targetCompany?: string | null
}

export interface UpdateTargetPlanRequest {
  title?: string
  targetDate?: string
  presetWeeks?: 4 | 8 | 12 | null
  hoursPerWeek?: number
  track?: StudyPlanTrack
  targetCompany?: string | null
}
