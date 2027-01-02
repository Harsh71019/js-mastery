import { Visit } from '../models/Visit'
import { USER_ID } from '../constants'
import { withAggregateMaxTime, withMaxTime } from '../utils/requestContext'

export const createOne = (problemId: string, visitedAt: string, userId = USER_ID) =>
  Visit.create({ userId, problemId, visitedAt })

export const findVisitedProblemIds = (userId = USER_ID) =>
  withMaxTime(Visit.distinct('problemId', { userId }))

export const aggregateVisitCounts = (userId = USER_ID) =>
  withAggregateMaxTime(
    Visit.aggregate([
      { $match: { userId } },
      { $group: { _id: '$problemId', visitCount: { $sum: 1 } } },
      { $project: { _id: 0, problemId: '$_id', visitCount: 1 } },
    ]),
  )
