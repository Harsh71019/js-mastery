import { USER_ID } from '../constants'
import { TargetStudyPlan, type ITargetStudyPlan } from '../models/TargetStudyPlan'
import { withMaxTime } from '../utils/requestContext'

export const findActive = (userId = USER_ID) =>
  withMaxTime(TargetStudyPlan.findOne({ userId, status: 'active' }).sort({ updatedAt: -1 })).lean()

export const findActiveDocument = (userId = USER_ID) =>
  withMaxTime(TargetStudyPlan.findOne({ userId, status: 'active' }).sort({ updatedAt: -1 }))

export const findByPlanId = (planId: string, userId = USER_ID) =>
  withMaxTime(TargetStudyPlan.findOne({ planId, userId })).lean()

export const findDocumentByPlanId = (planId: string, userId = USER_ID) =>
  withMaxTime(TargetStudyPlan.findOne({ planId, userId }))

export const listPlans = (userId = USER_ID, limit = 20) =>
  withMaxTime(
    TargetStudyPlan.find({ userId, status: { $ne: 'archived' } })
      .sort({ status: 1, updatedAt: -1 })
      .limit(limit),
  ).lean()

export const archiveActivePlans = (userId = USER_ID) =>
  withMaxTime(TargetStudyPlan.updateMany({ userId, status: 'active' }, { $set: { status: 'archived' } }))

export const createPlan = (doc: Omit<ITargetStudyPlan, 'createdAt' | 'updatedAt'>) =>
  TargetStudyPlan.create(doc)

export const archiveByPlanId = (planId: string, userId = USER_ID) =>
  withMaxTime(
    TargetStudyPlan.findOneAndUpdate(
      { planId, userId },
      { $set: { status: 'archived' } },
      { new: true },
    ),
  ).lean()
