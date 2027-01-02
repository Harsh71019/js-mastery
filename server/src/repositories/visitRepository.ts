import { Visit } from '../models/Visit'
import { USER_ID } from '../constants'
import { withAggregateMaxTime, withMaxTime } from '../utils/requestContext'

export const createOne = (problemId: string, visitedAt: string) =>
  Visit.create({ userId: USER_ID, problemId, visitedAt })

export const findVisitedProblemIds = () =>
  withMaxTime(Visit.distinct('problemId', { userId: USER_ID }))

export const aggregateVisitCounts = () =>
  withAggregateMaxTime(
    Visit.aggregate([
      { $match: { userId: USER_ID } },
      { $group: { _id: '$problemId', visitCount: { $sum: 1 } } },
      { $project: { _id: 0, problemId: '$_id', visitCount: 1 } },
    ]),
  )
