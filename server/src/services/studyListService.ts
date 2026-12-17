import { randomUUID } from 'node:crypto'
import { USER_ID } from '../constants'
import { BadRequestError, NotFoundError } from '../middleware/AppError'
import { DEFAULT_BOOKMARKS_LIST_ID, type IStudyList } from '../models/StudyList'
import * as problemRepo from '../repositories/problemRepository'
import * as studyListRepo from '../repositories/studyListRepository'
import type {
  CreateStudyListInput,
  UpdateStudyListInput,
} from '../types/schemas/studyListSchemas'
import {
  dedupeProblemIds,
  MAX_CUSTOM_STUDY_LISTS,
  MAX_PROBLEMS_PER_LIST,
  orderProblemsByIds,
} from '../utils/studyList'

const ensureList = async (id: string, userId = USER_ID): Promise<IStudyList> => {
  if (id === DEFAULT_BOOKMARKS_LIST_ID) {
    const bookmarks = await studyListRepo.ensureDefaultBookmarks(userId)
    if (bookmarks) return bookmarks
  }
  const list = await studyListRepo.findById(id, userId)
  if (!list) {
    throw new NotFoundError('Study list not found')
  }
  return list
}

export const listStudyLists = async (userId = USER_ID): Promise<IStudyList[]> => {
  await studyListRepo.ensureDefaultBookmarks(userId)
  return studyListRepo.findAll(userId)
}

export const getStudyListWithProblems = async (id: string, userId = USER_ID) => {
  const list = await ensureList(id, userId)
  const rawProblems =
    list.problemIds.length > 0
      ? await problemRepo.findPublishedByIds(list.problemIds)
      : []

  const problems = orderProblemsByIds(
    rawProblems as Array<{ id: string; [key: string]: unknown }>,
    list.problemIds,
  )

  return { list, problems }
}

export const createStudyList = async (
  input: CreateStudyListInput,
  userId = USER_ID,
): Promise<IStudyList> => {
  const currentCount = await studyListRepo.countCustomLists(userId)
  if (currentCount >= MAX_CUSTOM_STUDY_LISTS) {
    throw new BadRequestError(`You can create at most ${MAX_CUSTOM_STUDY_LISTS} custom study lists`)
  }

  const requestedIds = dedupeProblemIds(input.problemIds ?? [])
  let validIds: string[] = []
  if (requestedIds.length > 0) {
    const existing = await problemRepo.findPublishedByIds(requestedIds)
    const existingSet = new Set(existing.map((p) => p.id as string))
    validIds = requestedIds.filter((id) => existingSet.has(id))
  }

  return studyListRepo.createOne({
    userId,
    id: `list-${randomUUID().slice(0, 8)}`,
    name: input.name,
    description: input.description ?? '',
    color: input.color ?? 'blue',
    isDefault: false,
    problemIds: validIds,
  })
}

export const updateStudyList = async (
  id: string,
  input: UpdateStudyListInput,
  userId = USER_ID,
): Promise<IStudyList> => {
  const existing = await ensureList(id, userId)

  const updates: Partial<Pick<IStudyList, 'name' | 'description' | 'color'>> = {}
  if (input.name !== undefined) updates.name = input.name
  if (input.description !== undefined) updates.description = input.description
  if (input.color !== undefined) updates.color = input.color

  const updated = await studyListRepo.updateOne(existing.id, updates, userId)
  if (!updated) {
    throw new NotFoundError('Study list not found')
  }
  return updated
}

export const deleteStudyList = async (
  id: string,
  userId = USER_ID,
): Promise<{ deleted: true; id: string }> => {
  const existing = await ensureList(id, userId)
  if (existing.isDefault) {
    throw new BadRequestError('Default Bookmarks list cannot be deleted')
  }
  const result = await studyListRepo.deleteOne(id, userId)
  if (result.deletedCount === 0) {
    throw new NotFoundError('Study list not found')
  }
  return { deleted: true, id }
}

export const addProblemToList = async (
  id: string,
  problemId: string,
  userId = USER_ID,
): Promise<IStudyList> => {
  const [list, problem] = await Promise.all([
    ensureList(id, userId),
    problemRepo.findByIdPublished(problemId),
  ])

  if (!problem) {
    throw new NotFoundError('Problem not found')
  }

  if (
    !list.problemIds.includes(problemId) &&
    list.problemIds.length >= MAX_PROBLEMS_PER_LIST
  ) {
    throw new BadRequestError(`A study list can contain at most ${MAX_PROBLEMS_PER_LIST} problems`)
  }

  const updated = await studyListRepo.addProblem(list.id, problemId, userId)
  if (!updated) {
    throw new NotFoundError('Study list not found')
  }
  return updated
}

export const removeProblemFromList = async (
  id: string,
  problemId: string,
  userId = USER_ID,
): Promise<IStudyList> => {
  const list = await ensureList(id, userId)
  const updated = await studyListRepo.removeProblem(list.id, problemId, userId)
  if (!updated) {
    throw new NotFoundError('Study list not found')
  }
  return updated
}

export const toggleBookmark = async (
  problemId: string,
  userId = USER_ID,
): Promise<{ bookmarked: boolean; list: IStudyList }> => {
  const [bookmarks, problem] = await Promise.all([
    ensureList(DEFAULT_BOOKMARKS_LIST_ID, userId),
    problemRepo.findByIdPublished(problemId),
  ])

  if (!problem) {
    throw new NotFoundError('Problem not found')
  }

  const alreadyBookmarked = bookmarks.problemIds.includes(problemId)
  if (alreadyBookmarked) {
    const updated = await studyListRepo.removeProblem(
      DEFAULT_BOOKMARKS_LIST_ID,
      problemId,
      userId,
    )
    if (!updated) throw new NotFoundError('Study list not found')
    return { bookmarked: false, list: updated }
  }

  if (bookmarks.problemIds.length >= MAX_PROBLEMS_PER_LIST) {
    throw new BadRequestError(`Bookmarks can contain at most ${MAX_PROBLEMS_PER_LIST} problems`)
  }

  const updated = await studyListRepo.addProblem(
    DEFAULT_BOOKMARKS_LIST_ID,
    problemId,
    userId,
  )
  if (!updated) throw new NotFoundError('Study list not found')
  return { bookmarked: true, list: updated }
}
