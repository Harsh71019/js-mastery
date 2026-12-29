import { OverlayDialog } from '@/components/ui/OverlayDialog'
import React, { useState, useEffect, useId, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Code2, HelpCircle, RefreshCw, BarChart2, Tag, CalendarDays, LineChart, LayoutDashboard, Bookmark, ListChecks, Activity, BookOpen } from 'lucide-react'
import { useProblems } from '@/hooks/useProblems'

interface CommandItem {
  id: string
  label: string
  icon: React.ReactNode
  path: string
  subtitle?: string
}

interface CommandPaletteProps {
  readonly onClose: () => void
}

export const CommandPalette = ({ onClose }: CommandPaletteProps): React.JSX.Element | null => {
  const [search, setSearch] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [prevSearch, setPrevSearch] = useState(search)
  if (prevSearch !== search) {
    setPrevSearch(search)
    setSelectedIndex(0)
  }
  const navigate = useNavigate()

  const term = search.trim()
  const { problems, isLoading, error } = useProblems({
    search: term,
    difficulty: 'all',
    category: 'all',
    type: 'all',
  }, 1, term.length > 0)

  const staticActions: CommandItem[] = useMemo(() => [
    { id: 'dash', label: 'Dashboard', icon: <LayoutDashboard size={14} />, path: '/' },
    { id: 'daily', label: 'Daily Challenge', icon: <CalendarDays size={14} />, path: '/daily' },
    { id: 'prob', label: 'Browse Problems', icon: <Code2 size={14} />, path: '/problems' },
    { id: 'study-plans', label: 'Study Plans', icon: <ListChecks size={14} />, path: '/study-plans' },
    { id: 'lists', label: 'Study Lists & Bookmarks', icon: <Bookmark size={14} />, path: '/lists' },
    { id: 'quiz', label: 'Quiz Hub', icon: <HelpCircle size={14} />, path: '/quiz' },
    { id: 'rev', label: 'Review Queue', icon: <RefreshCw size={14} />, path: '/review' },
    { id: 'pat', label: 'Patterns', icon: <Tag size={14} />, path: '/patterns' },
    { id: 'insights', label: 'Engineering Insights', icon: <BookOpen size={14} />, path: '/insights' },
    { id: 'prog', label: 'Progress Metrics', icon: <BarChart2 size={14} />, path: '/progress' },
    { id: 'stats', label: 'System Analytics', icon: <LineChart size={14} />, path: '/stats' },
    { id: 'telemetry', label: 'Coding Lab Telemetry', icon: <Activity size={14} />, path: '/telemetry' },
  ], [])

  const results: CommandItem[] = useMemo(() => {
    const filteredStatic = staticActions.filter(a =>
      a.label.toLowerCase().includes(term.toLowerCase())
    )
    const problemResults = (problems ?? []).slice(0, 5).map(p => ({
      id: p.id,
      label: p.title,
      icon: <Code2 size={14} className="text-accent" />,
      path: `/problem/${p.id}`,
      subtitle: p.category.replace(/-/g, ' ').toUpperCase(),
    }))
    return [...filteredStatic, ...problemResults]
  }, [term, problems, staticActions])

  const activeIndex = results.length > 0 ? Math.min(selectedIndex, results.length - 1) : -1
  const activeResult = useRef<HTMLButtonElement>(null)
  const listboxId = useId()
  const activeOptionId =
    activeIndex >= 0 && results[activeIndex] ? `${listboxId}-opt-${results[activeIndex].id}` : undefined

  useEffect(() => {
    activeResult.current?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const handleAction = (path: string) => {
    navigate(path)
    onClose()
  }

  const handleSearchKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || results.length === 0) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      setSelectedIndex((activeIndex + direction + results.length) % results.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      handleAction(results[activeIndex].path)
    }
  }

  return (
    <OverlayDialog label="Search" onDismiss={onClose} dismissOnBackdrop className="flex items-start justify-center pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[12dvh] px-3 sm:px-4 bg-black/70 backdrop-blur-md">
      <div
        className="w-full max-w-xl glass-card rounded-3xl shadow-2xl overflow-hidden flex flex-col border-line-strong max-h-[85dvh] sm:max-h-[70dvh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center px-4 sm:px-5 py-3.5 sm:py-4 border-b border-line bg-surface-muted/40">
          <Search size={17} className="text-accent mr-3 shrink-0" />
          <input
            autoFocus
            role="combobox"
            aria-label="Search problems and pages"
            aria-expanded={results.length > 0}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            onKeyDown={handleSearchKey}
            className="min-w-0 flex-1 bg-transparent border-none outline-none text-foreground text-base sm:text-sm font-geist placeholder:text-foreground-muted/60"
            placeholder="Search problems and pages..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex items-center justify-center h-8 px-2.5 rounded-full bg-surface-muted/70 border border-line ml-2 text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors cursor-pointer"
          >
            <kbd className="text-[10px] font-bold font-geist uppercase">ESC</kbd>
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto overscroll-contain p-2">
          {results.length === 0 ? (
            <div id={listboxId} role="listbox" aria-label="Search results" className="py-12 text-center">
              <p role="status" className="text-xs text-foreground-muted">{isLoading ? 'Searching…' : error ? 'Search unavailable. Try another query.' : 'No matches found.'}</p>
            </div>
          ) : (
            <div id={listboxId} role="listbox" aria-label="Search results" className="flex flex-col gap-1">
              {results.map((item, idx) => {
                const isActive = idx === activeIndex
                return (
                  <button
                    key={item.id}
                    id={`${listboxId}-opt-${item.id}`}
                    role="option"
                    aria-selected={isActive}
                    type="button"
                    ref={isActive ? activeResult : undefined}
                    onClick={() => handleAction(item.path)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`
                      w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl transition-all duration-150 text-left cursor-pointer
                      ${isActive ? 'bg-surface-elevated/90 border border-line-strong shadow-sm' : 'border border-transparent hover:bg-surface-muted/50'}
                    `}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center transition-colors ${isActive ? 'bg-accent/15 text-accent shadow-glow-sm' : 'bg-surface-muted/70 text-foreground-muted'}`}>
                        {item.icon}
                      </div>
                      <div className="min-w-0 flex flex-col gap-0.5 [overflow-wrap:anywhere]">
                        <span className={`text-xs font-semibold font-geist tracking-tight transition-colors ${isActive ? 'text-foreground' : 'text-foreground-muted'}`}>
                          {item.label}
                        </span>
                        {item.subtitle && (
                          <span className="text-[10px] font-semibold text-foreground-muted/60 font-geist">{item.subtitle}</span>
                        )}
                      </div>
                    </div>
                    {isActive && (
                      <span className="hidden sm:inline text-[10px] font-bold text-accent font-geist uppercase tracking-wider bg-accent/10 px-2.5 py-0.5 rounded-full border border-accent/25">
                        Open
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="hidden sm:flex px-5 py-3 border-t border-line bg-surface-muted/30">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-foreground-muted font-geist uppercase border border-line bg-surface-elevated/70 rounded-full px-2 py-0.5">↑↓</span>
              <span className="text-[10px] font-semibold text-foreground-muted font-geist">Navigate</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-foreground-muted font-geist uppercase border border-line bg-surface-elevated/70 rounded-full px-2 py-0.5">Enter</span>
              <span className="text-[10px] font-semibold text-foreground-muted font-geist">Select</span>
            </div>
          </div>
        </div>
      </div>
    </OverlayDialog>
  )
}
