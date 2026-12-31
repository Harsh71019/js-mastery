import { USER_ID } from '../constants'
import { TargetStudyPlan, type ITargetStudyPlan } from '../models/TargetStudyPlan'

export const findActive = (userId = USER_ID) =>
  TargetStudyPlan.findOne({ userId, status: 'active' }).sort({ updatedAt: -1 }).lean()

export const findActiveDocument = (userId = USER_ID) =>
  TargetStudyPlan.findOne({ userId, status: 'active' }).sort({ updatedAt: -1 })

export const findByPlanId = (planId: string, userId = USER_ID) =>
  TargetStudyPlan.findOne({ planId, userId }).lean()

export const findDocumentByPlanId = (planId: string, userId = USER_ID) =>
  TargetStudyPlan.findOne({ planId, userId })

export const listPlans = (userId = USER_ID, limit = 20) =>
  TargetStudyPlan.find({ userId, status: { $ne: 'archived' } })
    .sort({ status: 1, updatedAt: -1 })
    .limit(limit)
    .lean()

export const archiveActivePlans = (userId = USER_ID) =>
  TargetStudyPlan.updateMany({ userId, status: 'active' }, { $set: { status: 'archived' } })

export const createPlan = (doc: Omit<ITargetStudyPlan, 'createdAt' | 'updatedAt'>) =>
  TargetStudyPlan.create(doc)

export const archiveByPlanId = (planId: string, userId = USER_ID) =>
  TargetStudyPlan.findOneAndUpdate(
    { planId, userId },
    { $set: { status: 'archived' } },
    { new: true },
  ).lean()
