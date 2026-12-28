import React, { useState, useRef, useEffect } from 'react'
import { Bookmark, Check, ChevronDown, ListPlus, Plus } from 'lucide-react'
import { useStudyListsStore } from '@/store/useStudyListsStore'
import {
  DEFAULT_BOOKMARKS_LIST_ID,
  getStudyListColorMeta,
} from '@/types/studyList'

interface BookmarkListButtonProps {
  readonly problemId: string
  readonly showListMenu?: boolean
  readonly compact?: boolean
}

export const BookmarkListButton = ({
  problemId,
  showListMenu = false,
  compact = false,
}: BookmarkListButtonProps): React.JSX.Element => {
  const lists = useStudyListsStore((state) => state.lists)
  const toggleBookmark = useStudyListsStore((state) => state.toggleBookmark)
  const toggleProblemInList = useStudyListsStore((state) => state.toggleProblemInList)
  const createList = useStudyListsStore((state) => state.createList)

  const [isOpen, setIsOpen] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [newListName, setNewListName] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [menuError, setMenuError] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const bookmarksList = lists.find((l) => l.id === DEFAULT_BOOKMARKS_LIST_ID)
  const isBookmarked = Boolean(bookmarksList?.problemIds.includes(problemId))
  const savedListsCount = lists.filter((l) => l.problemIds.includes(problemId)).length

  useEffect(() => {
    if (!isOpen) return
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        setIsAdding(false)
        setMenuError(null)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        setIsAdding(false)
        setMenuError(null)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isOpen])

  const handleBookmarkClick = async (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (isBusy) return
    setIsBusy(true)
    try {
      await toggleBookmark(problemId)
    } catch {
      // Store already rolled back optimistic state
    } finally {
      setIsBusy(false)
    }
  }

  const handleToggleList = async (event: React.MouseEvent, listId: string) => {
    event.preventDefault()
    event.stopPropagation()
    setMenuError(null)
    try {
      await toggleProblemInList(listId, problemId)
    } catch (err: unknown) {
      setMenuError(err instanceof Error ? err.message : 'Could not update list')
    }
  }

  const handleQuickCreate = async (event: React.FormEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const trimmed = newListName.trim()
    if (!trimmed || isBusy) return
    setIsBusy(true)
    setMenuError(null)
    try {
      await createList({
        name: trimmed,
        color: 'blue',
        problemIds: [problemId],
      })
      setNewListName('')
      setIsAdding(false)
    } catch (err: unknown) {
      setMenuError(err instanceof Error ? err.message : 'Could not create list')
    } finally {
      setIsBusy(false)
    }
  }

  if (!showListMenu) {
    return (
      <button
        type="button"
        onClick={handleBookmarkClick}
        aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark problem'}
        aria-pressed={isBookmarked}
        title={isBookmarked ? 'Bookmarked (click to remove)' : 'Bookmark problem'}
        className={`inline-flex items-center justify-center rounded-full transition-all cursor-pointer active-press ${
          compact ? 'p-1.5' : 'p-2'
        } ${
          isBookmarked
            ? 'text-accent-amber bg-accent-amber/12 hover:bg-accent-amber/20'
            : 'text-foreground-muted/50 hover:text-accent-amber hover:bg-surface-elevated'
        }`}
      >
        <Bookmark
          size={compact ? 14 : 15}
          className={isBookmarked ? 'fill-accent-amber' : ''}
        />
      </button>
    )
  }

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center bg-surface-muted/70 rounded-full border border-line p-0.5">
        <button
          type="button"
          onClick={handleBookmarkClick}
          aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark problem'}
          aria-pressed={isBookmarked}
          title={isBookmarked ? 'Bookmarked' : 'Bookmark problem'}
          className={`flex items-center gap-1.5 h-8 lg:h-7 px-2.5 rounded-full transition-colors cursor-pointer ${
            isBookmarked
              ? 'text-accent-amber'
              : 'text-foreground-muted hover:text-accent-amber'
          }`}
        >
          <Bookmark size={13} className={isBookmarked ? 'fill-accent-amber' : ''} />
          {!compact && (
            <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-wider font-geist">
              {savedListsCount > 0 ? `Saved (${savedListsCount})` : 'Save'}
            </span>
          )}
        </button>
        <div className="w-px h-3 bg-line mx-0.5" />
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            setIsOpen((prev) => !prev)
          }}
          aria-label="Manage study lists for this problem"
          aria-expanded={isOpen}
          title="Add to study list"
          className="grid h-8 w-7 lg:h-7 lg:w-7 place-items-center rounded-full text-foreground-muted hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer"
        >
          <ChevronDown
            size={12}
            className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {isOpen && (
        <div className="glass-card animate-popover-in absolute right-0 top-full mt-2 w-64 rounded-2xl border-line-strong shadow-2xl z-50 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-line flex items-center justify-between bg-surface-muted/50">
            <div className="flex items-center gap-1.5">
              <ListPlus size={13} className="text-accent" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
                Study Lists
              </span>
            </div>
            <span className="text-[10px] font-bold text-foreground-muted/70 font-geist">
              {savedListsCount} selected
            </span>
          </div>

          <div className="max-h-56 overflow-y-auto p-1.5 flex flex-col gap-0.5">
            {lists.map((list) => {
              const checked = list.problemIds.includes(problemId)
              const colorMeta = getStudyListColorMeta(list.color)
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={(e) => handleToggleList(e, list.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                    checked
                      ? 'bg-surface-elevated text-foreground'
                      : 'text-foreground-muted hover:bg-surface-muted/70 hover:text-foreground'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${colorMeta.dotClass}`} />
                    <span className="text-xs font-medium truncate font-geist">{list.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-foreground-muted/70 font-geist">
                      {list.problemIds.length}
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                        checked
                          ? 'bg-accent border-accent text-accent-foreground'
                          : 'border-line-strong bg-transparent'
                      }`}
                    >
                      {checked && <Check size={10} strokeWidth={3} />}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {menuError && (
            <p className="px-3 py-1.5 text-[11px] text-accent-red border-t border-line">
              {menuError}
            </p>
          )}

          <div className="p-2 border-t border-line bg-surface-muted/30">
            {isAdding ? (
              <form onSubmit={handleQuickCreate} className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  maxLength={60}
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="New list name..."
                  className="flex-1 min-w-0 bg-surface-muted/80 border border-line-strong rounded-full px-3 py-1.5 text-xs text-foreground placeholder:text-foreground-muted/60 focus:outline-none focus:border-accent font-geist"
                />
                <button
                  type="submit"
                  disabled={!newListName.trim() || isBusy}
                  className="px-3 py-1.5 rounded-full bg-accent text-accent-foreground text-[10px] font-bold uppercase tracking-wider font-geist disabled:opacity-40 cursor-pointer"
                >
                  Add
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setIsAdding(true)
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider text-accent hover:bg-accent/10 transition-colors cursor-pointer font-geist"
              >
                <Plus size={13} />
                <span>New Study List</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
