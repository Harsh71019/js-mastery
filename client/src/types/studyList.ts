import type { ProblemSummary } from './problem'

export type StudyListColor = 'blue' | 'green' | 'amber' | 'red' | 'purple'

export const DEFAULT_BOOKMARKS_LIST_ID = 'bookmarks'

export interface StudyList {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly color: StudyListColor
  readonly isDefault: boolean
  readonly problemIds: readonly string[]
  readonly createdAt?: string
  readonly updatedAt?: string
}

export interface StudyListDetail {
  readonly list: StudyList
  readonly problems: readonly ProblemSummary[]
}

export interface StudyListColorMeta {
  readonly value: StudyListColor
  readonly label: string
  readonly hex: string
  readonly dotClass: string
  readonly badgeClass: string
}

export const STUDY_LIST_COLORS: readonly StudyListColorMeta[] = [
  {
    value: 'blue',
    label: 'Blue',
    hex: '#3b82f6',
    dotClass: 'bg-accent-blue',
    badgeClass: 'text-accent-blue bg-accent-blue/10 border-accent-blue/30',
  },
  {
    value: 'green',
    label: 'Green',
    hex: '#22c55e',
    dotClass: 'bg-accent-green',
    badgeClass: 'text-accent-green bg-accent-green/10 border-accent-green/30',
  },
  {
    value: 'amber',
    label: 'Amber',
    hex: '#f59e0b',
    dotClass: 'bg-accent-amber',
    badgeClass: 'text-accent-amber bg-accent-amber/10 border-accent-amber/30',
  },
  {
    value: 'red',
    label: 'Red',
    hex: '#ef4444',
    dotClass: 'bg-accent-red',
    badgeClass: 'text-accent-red bg-accent-red/10 border-accent-red/30',
  },
  {
    value: 'purple',
    label: 'Purple',
    hex: '#a855f7',
    dotClass: 'bg-accent-purple',
    badgeClass: 'text-accent-purple bg-accent-purple/10 border-accent-purple/30',
  },
]

export const getStudyListColorMeta = (color: StudyListColor): StudyListColorMeta =>
  STUDY_LIST_COLORS.find((item) => item.value === color) ?? STUDY_LIST_COLORS[0]
