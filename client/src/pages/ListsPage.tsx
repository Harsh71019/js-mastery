import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bookmark,
  FolderKanban,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { PageContainer } from '@/components/ui/PageContainer'
import { BlurText, CountUp } from '@/components/bits'
import { ProblemTable } from '@/components/problems/ProblemTable'
import { StudyListModal } from '@/components/lists/StudyListModal'
import { useProgress } from '@/hooks/useProgress'
import { useStudyListsStore } from '@/store/useStudyListsStore'
import {
  DEFAULT_BOOKMARKS_LIST_ID,
  getStudyListColorMeta,
  type StudyList,
  type StudyListDetail,
} from '@/types/studyList'
import type { ProblemSummary } from '@/types/problem'

const EMPTY_PROBLEMS: readonly ProblemSummary[] = []

export const ListsPage = (): React.JSX.Element => {
  const navigate = useNavigate()
  const { solvedProblems } = useProgress()

  const lists = useStudyListsStore((state) => state.lists)
  const isLoaded = useStudyListsStore((state) => state.isLoaded)
  const loadLists = useStudyListsStore((state) => state.loadLists)
  const createList = useStudyListsStore((state) => state.createList)
  const updateList = useStudyListsStore((state) => state.updateList)
  const deleteList = useStudyListsStore((state) => state.deleteList)
  const toggleProblemInList = useStudyListsStore((state) => state.toggleProblemInList)

  const [selectedId, setSelectedId] = useState<string>(DEFAULT_BOOKMARKS_LIST_ID)
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const [fetchResult, setFetchResult] = useState<{
    key: string
    problems?: readonly ProblemSummary[]
    error?: string
  } | null>(null)

  useEffect(() => {
    if (!isLoaded) {
      void loadLists()
    }
  }, [isLoaded, loadLists])

  const activeList: StudyList | undefined = useMemo(() => {
    return lists.find((l) => l.id === selectedId) ?? lists[0]
  }, [lists, selectedId])

  const activeListId = activeList?.id ?? DEFAULT_BOOKMARKS_LIST_ID
  const activeProblemIdsKey = activeList?.problemIds.join(',') ?? ''
  const requestKey = `${activeListId}:${activeProblemIdsKey}`

  useEffect(() => {
    if (!isLoaded || !activeList) return
    const controller = new AbortController()

    fetch(`/api/lists/${encodeURIComponent(activeListId)}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load list (${res.status})`)
        return res.json() as Promise<{ data: StudyListDetail }>
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setFetchResult({ key: requestKey, problems: data.problems })
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setFetchResult({
            key: requestKey,
            error:
              err instanceof Error ? err.message : 'Failed to load study list problems',
          })
        }
      })

    return () => controller.abort()
  }, [isLoaded, activeList, activeListId, requestKey])

  const currentResult = fetchResult?.key === requestKey ? fetchResult : null
  const problems = currentResult?.problems ?? EMPTY_PROBLEMS
  const isProblemsLoading = !isLoaded || (Boolean(activeList) && currentResult === null)
  const problemsError = currentResult?.error ?? null

  const getSolvedCount = (list: StudyList): number =>
    list.problemIds.filter((id) => Boolean(solvedProblems[id]?.solvedAt)).length

  const activeSolvedCount = activeList ? getSolvedCount(activeList) : 0
  const activeTotalCount = activeList?.problemIds.length ?? 0
  const activeProgressPct =
    activeTotalCount > 0 ? Math.round((activeSolvedCount / activeTotalCount) * 100) : 0

  const nextUnsolvedProblem = useMemo(() => {
    return problems.find((p) => !solvedProblems[p.id]?.solvedAt) ?? problems[0] ?? null
  }, [problems, solvedProblems])

  const totalUniqueSaved = useMemo(() => {
    const ids = new Set<string>()
    for (const list of lists) {
      for (const id of list.problemIds) ids.add(id)
    }
    return ids.size
  }, [lists])

  const handleDeleteConfirm = async (id: string) => {
    try {
      await deleteList(id)
      setConfirmDeleteId(null)
      if (activeListId === id) {
        setSelectedId(DEFAULT_BOOKMARKS_LIST_ID)
      }
    } catch {
      // Store already rolled back
    }
  }

  const handleRemoveFromActiveList = async (problemId: string) => {
    if (!activeList) return
    try {
      await toggleProblemInList(activeList.id, problemId)
    } catch {
      // Store already rolled back
    }
  }

  const activeColorMeta = activeList ? getStudyListColorMeta(activeList.color) : null

  return (
    <PageContainer className="flex flex-col gap-8 relative pb-20">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-4 px-1 relative z-10 flex-wrap">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            <BlurText text="Study Lists" />
          </h1>
          <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 text-[10px] font-bold text-foreground-muted uppercase font-geist tnum">
            <CountUp value={totalUniqueSaved} /> Saved
          </span>
        </div>
        <div className="hidden sm:block h-px bg-line flex-1 mx-4" />
        <button
          type="button"
          onClick={() => setModalMode('create')}
          className="active-press inline-flex min-h-11 sm:min-h-0 items-center gap-2 px-4 py-2 rounded-full bg-accent text-accent-foreground text-xs font-bold uppercase tracking-wider hover:bg-accent-strong transition-all cursor-pointer font-geist shadow-glow hover:shadow-glow-strong"
        >
          <Plus size={14} />
          <span>New List</span>
        </button>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10 items-start">
        {/* Left Sidebar: Study List Cards (horizontal pill strip on < lg) */}
        <div className="lg:col-span-4 flex overflow-x-auto gap-2 pb-2 lg:flex-col lg:overflow-visible lg:pb-0 lg:gap-2.5 no-scrollbar">
          {lists.map((list) => {
            const isSelected = list.id === activeListId
            const colorMeta = getStudyListColorMeta(list.color)
            const solved = getSolvedCount(list)
            const total = list.problemIds.length
            const pct = total > 0 ? Math.round((solved / total) * 100) : 0

            return (
              <button
                key={list.id}
                type="button"
                onClick={() => {
                  setSelectedId(list.id)
                  setConfirmDeleteId(null)
                }}
                className={`shrink-0 min-w-[200px] lg:min-w-0 lg:w-full text-left rounded-2xl lg:rounded-3xl p-3.5 lg:p-4 border transition-all duration-200 cursor-pointer flex flex-col gap-2 lg:gap-2.5 ${
                  isSelected
                    ? 'glass-card border-accent/45 shadow-glow'
                    : 'glass-card hover:border-line-strong'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${colorMeta.badgeClass}`}
                    >
                      {list.isDefault ? <Bookmark size={14} /> : <FolderKanban size={14} />}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-white truncate font-geist">
                        {list.name}
                      </span>
                      {list.description && (
                        <span className="text-[11px] text-text-tertiary truncate">
                          {list.description}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-bold font-geist text-text-secondary shrink-0 tabular-nums">
                    {solved}/{total}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: colorMeta.hex }}
                    />
                  </div>
                  <span className="text-[10px] font-bold font-geist text-text-tertiary tabular-nums w-8 text-right">
                    {pct}%
                  </span>
                </div>
              </button>
            )
          })}
        </div>

        {/* Right Panel: Selected List Detail */}
        <div className="lg:col-span-8 flex flex-col">
          {activeList && activeColorMeta && (
            <div className="glass-card rounded-t-3xl border-b-0 p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${activeColorMeta.badgeClass}`}
                  >
                    {activeList.isDefault ? <Bookmark size={17} /> : <FolderKanban size={17} />}
                  </span>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-foreground tracking-tight font-display">
                        {activeList.name}
                      </h2>
                      {activeList.isDefault && (
                        <span className="text-[9px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-accent-amber/10 text-accent-amber border border-accent-amber/25 font-geist">
                          Default
                        </span>
                      )}
                    </div>
                    {activeList.description && (
                      <p className="text-xs text-foreground-muted">{activeList.description}</p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {nextUnsolvedProblem && (
                    <button
                      type="button"
                      onClick={() => navigate(`/problem/${nextUnsolvedProblem.id}`)}
                      className="active-press inline-flex min-h-11 sm:min-h-0 items-center gap-1.5 px-4 sm:px-3.5 py-2 sm:py-1.5 rounded-full bg-accent-green/15 text-accent-green border border-accent-green/30 hover:bg-accent-green/25 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer font-geist"
                    >
                      <Play size={12} className="fill-current" />
                      <span>Practice Next</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setModalMode('edit')}
                    aria-label="Edit list"
                    title="Edit list"
                    className="grid min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 place-items-center rounded-full bg-surface-muted/70 border border-line text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors cursor-pointer active-press"
                  >
                    <Pencil size={13} />
                  </button>

                  {!activeList.isDefault &&
                    (confirmDeleteId === activeList.id ? (
                      <div className="flex items-center gap-1.5 bg-accent-red/10 border border-accent-red/30 rounded-full pl-3.5 pr-1 py-0.5 min-h-11 sm:min-h-0">
                        <button
                          type="button"
                          onClick={() => handleDeleteConfirm(activeList.id)}
                          className="min-h-11 sm:min-h-0 px-1 text-[10px] font-bold uppercase tracking-wider text-accent-red hover:underline cursor-pointer font-geist"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          aria-label="Cancel delete"
                          className="grid min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:h-7 sm:w-7 place-items-center rounded-full text-foreground-muted hover:text-foreground cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeList.id)}
                        aria-label="Delete list"
                        title="Delete list"
                        className="grid min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 place-items-center rounded-full bg-surface-muted/70 border border-line text-foreground-muted hover:text-accent-red hover:border-accent-red/35 transition-colors cursor-pointer active-press"
                      >
                        <Trash2 size={13} />
                      </button>
                    ))}
                </div>
              </div>

              {/* Progress bar */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${activeProgressPct}%`,
                      backgroundColor: activeColorMeta.hex,
                    }}
                  />
                </div>
                <span className="text-[11px] font-bold font-geist text-text-secondary tabular-nums whitespace-nowrap">
                  {activeSolvedCount} / {activeTotalCount} Solved ({activeProgressPct}%)
                </span>
              </div>
            </div>
          )}

          {!isProblemsLoading && !problemsError && problems.length === 0 ? (
            <div className="glass-card flex flex-col items-center justify-center py-20 rounded-b-3xl border-t-0 px-4 text-center gap-3">
              <Bookmark size={28} className="text-white/20" />
              <p className="text-foreground-muted font-bold uppercase tracking-widest text-xs font-geist">
                This list is empty
              </p>
              <p className="text-foreground-muted/70 text-xs max-w-sm">
                Click the bookmark icon on any problem in the directory or while solving to save it here.
              </p>
              <button
                type="button"
                onClick={() => navigate('/problems')}
                className="active-press mt-2 min-h-11 sm:min-h-0 px-5 sm:px-4 py-2 rounded-full bg-surface-muted/70 hover:bg-surface-elevated border border-line hover:border-line-strong text-xs font-bold uppercase tracking-wider text-foreground transition-colors cursor-pointer font-geist"
              >
                Browse Problems
              </button>
            </div>
          ) : (
            <ProblemTable
              problems={problems}
              solvedProblems={solvedProblems}
              isLoading={isProblemsLoading}
              error={problemsError}
              onRemoveFromList={activeList ? handleRemoveFromActiveList : undefined}
            />
          )}
        </div>
      </div>

      {modalMode === 'create' && (
        <StudyListModal
          onClose={() => setModalMode(null)}
          onSubmit={async (values) => {
            const created = await createList(values)
            setSelectedId(created.id)
          }}
        />
      )}

      {modalMode === 'edit' && activeList && (
        <StudyListModal
          initialList={activeList}
          onClose={() => setModalMode(null)}
          onSubmit={async (values) => {
            await updateList(activeList.id, values)
          }}
        />
      )}
    </PageContainer>
  )
}
