import { Schema, model } from 'mongoose'
import { USER_ID } from '../constants'

export const STUDY_LIST_COLORS = ['blue', 'green', 'amber', 'red', 'purple'] as const
export type StudyListColor = (typeof STUDY_LIST_COLORS)[number]

export const DEFAULT_BOOKMARKS_LIST_ID = 'bookmarks'

export interface IStudyList {
  userId: string
  id: string
  name: string
  description: string
  color: StudyListColor
  isDefault: boolean
  problemIds: string[]
  createdAt?: string
  updatedAt?: string
}

const StudyListSchema = new Schema(
  {
    userId: { type: String, required: true, default: USER_ID },
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, default: '', trim: true, maxlength: 240 },
    color: { type: String, enum: STUDY_LIST_COLORS, default: 'blue' },
    isDefault: { type: Boolean, default: false },
    problemIds: { type: [String], default: [] },
  },
  {
    timestamps: true,
  },
)

StudyListSchema.index({ userId: 1, id: 1 }, { unique: true })
StudyListSchema.index({ userId: 1, isDefault: -1, createdAt: 1 })

export const StudyList = model('StudyList', StudyListSchema)
