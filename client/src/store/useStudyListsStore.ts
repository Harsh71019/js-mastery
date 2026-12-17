import { create } from 'zustand'
import {
  DEFAULT_BOOKMARKS_LIST_ID,
  type StudyList,
  type StudyListColor,
} from '@/types/studyList'

interface CreateStudyListPayload {
  readonly name: string
  readonly description?: string
  readonly color?: StudyListColor
  readonly problemIds?: readonly string[]
}

interface UpdateStudyListPayload {
  readonly name?: string
  readonly description?: string
  readonly color?: StudyListColor
}

interface StudyListsState {
  lists: StudyList[]
  isLoaded: boolean
  isLoading: boolean
  error: string | null
}

interface StudyListsActions {
  loadLists: () => Promise<void>
  toggleBookmark: (problemId: string) => Promise<boolean>
  createList: (payload: CreateStudyListPayload) => Promise<StudyList>
  updateList: (id: string, payload: UpdateStudyListPayload) => Promise<StudyList>
  deleteList: (id: string) => Promise<void>
  toggleProblemInList: (listId: string, problemId: string) => Promise<boolean>
}

type StudyListsStore = StudyListsState & StudyListsActions

const extractError = async (response: Response, fallback: string): Promise<string> => {
  try {
    const body = (await response.json()) as { error?: string; message?: string }
    return body.error ?? body.message ?? fallback
  } catch {
    return fallback
  }
}

const upsertListInState = (lists: readonly StudyList[], updated: StudyList): StudyList[] => {
  const exists = lists.some((item) => item.id === updated.id)
  if (!exists) return [...lists, updated]
  return lists.map((item) => (item.id === updated.id ? updated : item))
}

export const useStudyListsStore = create<StudyListsStore>()((set, get) => ({
  lists: [],
  isLoaded: false,
  isLoading: false,
  error: null,

  loadLists: async () => {
    set({ isLoading: true, error: null })
    try {
      const response = await fetch('/api/lists')
      if (!response.ok) {
        throw new Error(await extractError(response, 'Failed to load study lists'))
      }
      const { data } = (await response.json()) as { data: StudyList[] }
      set({ lists: data, isLoaded: true, isLoading: false, error: null })
    } catch (err: unknown) {
      set({
        isLoading: false,
        isLoaded: true,
        error: err instanceof Error ? err.message : 'Failed to load study lists',
      })
    }
  },

  toggleBookmark: async (problemId: string) => {
    const prevLists = get().lists
    const bookmarks = prevLists.find((l) => l.id === DEFAULT_BOOKMARKS_LIST_ID)
    const currentlyBookmarked = Boolean(bookmarks?.problemIds.includes(problemId))

    if (bookmarks) {
      const nextIds = currentlyBookmarked
        ? bookmarks.problemIds.filter((id) => id !== problemId)
        : [...bookmarks.problemIds, problemId]
      set({
        lists: prevLists.map((l) =>
          l.id === DEFAULT_BOOKMARKS_LIST_ID ? { ...l, problemIds: nextIds } : l,
        ),
      })
    }

    try {
      const response = await fetch('/api/lists/bookmarks/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problemId }),
      })
      if (!response.ok) {
        throw new Error(await extractError(response, 'Failed to update bookmark'))
      }
      const { data } = (await response.json()) as {
        data: { bookmarked: boolean; list: StudyList }
      }
      set({ lists: upsertListInState(get().lists, data.list) })
      return data.bookmarked
    } catch (err) {
      set({ lists: prevLists })
      throw err
    }
  },

  createList: async (payload: CreateStudyListPayload) => {
    const response = await fetch('/api/lists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      throw new Error(await extractError(response, 'Failed to create study list'))
    }
    const { data } = (await response.json()) as { data: StudyList }
    set({ lists: [...get().lists, data] })
    return data
  },

  updateList: async (id: string, payload: UpdateStudyListPayload) => {
    const response = await fetch(`/api/lists/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      throw new Error(await extractError(response, 'Failed to update study list'))
    }
    const { data } = (await response.json()) as { data: StudyList }
    set({ lists: upsertListInState(get().lists, data) })
    return data
  },

  deleteList: async (id: string) => {
    const prevLists = get().lists
    set({ lists: prevLists.filter((l) => l.id !== id) })
    try {
      const response = await fetch(`/api/lists/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!response.ok) {
        throw new Error(await extractError(response, 'Failed to delete study list'))
      }
    } catch (err) {
      set({ lists: prevLists })
      throw err
    }
  },

  toggleProblemInList: async (listId: string, problemId: string) => {
    const prevLists = get().lists
    const target = prevLists.find((l) => l.id === listId)
    const exists = Boolean(target?.problemIds.includes(problemId))

    if (target) {
      const nextIds = exists
        ? target.problemIds.filter((id) => id !== problemId)
        : [...target.problemIds, problemId]
      set({
        lists: prevLists.map((l) => (l.id === listId ? { ...l, problemIds: nextIds } : l)),
      })
    }

    try {
      const response = exists
        ? await fetch(
            `/api/lists/${encodeURIComponent(listId)}/problems/${encodeURIComponent(problemId)}`,
            { method: 'DELETE' },
          )
        : await fetch(`/api/lists/${encodeURIComponent(listId)}/problems`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ problemId }),
          })

      if (!response.ok) {
        throw new Error(await extractError(response, 'Failed to update study list'))
      }
      const { data } = (await response.json()) as { data: StudyList }
      set({ lists: upsertListInState(get().lists, data) })
      return !exists
    } catch (err) {
      set({ lists: prevLists })
      throw err
    }
  },
}))
