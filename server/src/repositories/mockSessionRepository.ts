import { MockSession, type IMockSession } from '../models/MockSession'
import { USER_ID } from '../constants'
import { withMaxTime } from '../utils/requestContext'

export const createSession = async (doc: IMockSession): Promise<IMockSession> => {
  const created = await MockSession.create(doc)
  const plain = created.toObject() as unknown as Record<string, unknown>
  delete plain._id
  delete plain.__v
  return plain as unknown as IMockSession
}

export const findById = (sessionId: string, userId = USER_ID) =>
  withMaxTime(MockSession.findOne({ userId, sessionId }, { _id: 0, __v: 0 })).lean<IMockSession | null>()

export const findAll = (userId = USER_ID, limit = 30) =>
  withMaxTime(
    MockSession.find({ userId }, { _id: 0, __v: 0 })
      .sort({ startedAt: -1 })
      .limit(limit),
  ).lean<IMockSession[]>()

export const findActive = (userId = USER_ID) =>
  withMaxTime(
    MockSession.findOne({ userId, status: 'active' }, { _id: 0, __v: 0 }).sort({ startedAt: -1 }),
  ).lean<IMockSession | null>()

export const saveSessionState = (
  sessionId: string,
  updates: Partial<Pick<IMockSession, 'status' | 'endedAt' | 'problems' | 'scorecard'>>,
  userId = USER_ID,
) =>
  withMaxTime(
    MockSession.findOneAndUpdate(
      { userId, sessionId },
      { $set: updates },
      { new: true, runValidators: true, projection: { _id: 0, __v: 0 } },
    ),
  ).lean<IMockSession | null>()
