import { TrackerDevice } from '../models/TrackerDevice'
import { withMaxTime } from '../utils/requestContext'

export const findActiveSession = (sessionDigest: string, now: Date = new Date()) =>
  withMaxTime(
    TrackerDevice.findOne({ session: sessionDigest, expires: { $gt: now } }, { _id: 1 }),
  ).lean()

export const pairByInvite = (
  inviteDigest: string,
  sessionDigest: string,
  expiresAt: Date,
  now: Date = new Date(),
) =>
  withMaxTime(
    TrackerDevice.updateOne(
      { invite: inviteDigest, expires: { $gt: now } },
      { $unset: { invite: '' }, $set: { session: sessionDigest, expires: expiresAt } },
    ),
  )
