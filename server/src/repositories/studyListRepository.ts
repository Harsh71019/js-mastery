import {
  DEFAULT_BOOKMARKS_LIST_ID,
  StudyList,
  type IStudyList,
  type StudyListColor,
} from '../models/StudyList'
import { USER_ID } from '../constants'
import { withMaxTime } from '../utils/requestContext'

const PROJECTION = { _id: 0, __v: 0 } as const

export const ensureDefaultBookmarks = (userId = USER_ID) =>
  withMaxTime(
    StudyList.findOneAndUpdate(
      { userId, id: DEFAULT_BOOKMARKS_LIST_ID },
      {
        $setOnInsert: {
          userId,
          id: DEFAULT_BOOKMARKS_LIST_ID,
          name: 'Bookmarks',
          description: 'Quick-saved problems to revisit later',
          color: 'amber' satisfies StudyListColor,
          isDefault: true,
          problemIds: [],
        },
      },
      { new: true, upsert: true, projection: PROJECTION },
    ),
  ).lean<IStudyList | null>()

export const findAll = (userId = USER_ID) =>
  withMaxTime(
    StudyList.find({ userId }, PROJECTION).sort({ isDefault: -1, createdAt: 1 }),
  ).lean<IStudyList[]>()

export const findById = (id: string, userId = USER_ID) =>
  withMaxTime(StudyList.findOne({ userId, id }, PROJECTION)).lean<IStudyList | null>()

export const countCustomLists = (userId = USER_ID) =>
  withMaxTime(StudyList.countDocuments({ userId, isDefault: false }))

export const createOne = async (
  doc: Omit<IStudyList, 'createdAt' | 'updatedAt'>,
): Promise<IStudyList> => {
  const created = await StudyList.create(doc)
  return {
    userId: created.userId,
    id: created.id,
    name: created.name,
    description: created.description,
    color: created.color as StudyListColor,
    isDefault: created.isDefault,
    problemIds: created.problemIds,
    createdAt: created.createdAt?.toISOString(),
    updatedAt: created.updatedAt?.toISOString(),
  }
}

export const updateOne = (
  id: string,
  updates: Partial<Pick<IStudyList, 'name' | 'description' | 'color'>>,
  userId = USER_ID,
) =>
  StudyList.findOneAndUpdate(
    { userId, id },
    { $set: updates },
    { new: true, runValidators: true, projection: PROJECTION },
  ).lean<IStudyList | null>()

export const deleteOne = (id: string, userId = USER_ID) =>
  StudyList.deleteOne({ userId, id, isDefault: false })

export const addProblem = (id: string, problemId: string, userId = USER_ID) =>
  StudyList.findOneAndUpdate(
    { userId, id },
    { $addToSet: { problemIds: problemId } },
    { new: true, projection: PROJECTION },
  ).lean<IStudyList | null>()

export const removeProblem = (id: string, problemId: string, userId = USER_ID) =>
  StudyList.findOneAndUpdate(
    { userId, id },
    { $pull: { problemIds: problemId } },
    { new: true, projection: PROJECTION },
  ).lean<IStudyList | null>()
