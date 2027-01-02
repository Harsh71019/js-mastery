import { OverlayDialog } from '@/components/ui/OverlayDialog'
import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Code2, HelpCircle, RefreshCw, BarChart2, Tag, CalendarDays, LineChart, LayoutDashboard, Bookmark, ListChecks, Activity, BookOpen, MessageSquareQuote, Layers, AlertCircle, ShieldCheck, Terminal, X } from 'lucide-react'
import { useProblems } from '@/hooks/useProblems'
import { BUILD_TRACKS } from '@/utils/buildCatalog'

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
    { id: 'build-hub', label: 'Build Hub', icon: <Layers size={14} />, path: '/build', subtitle: '8 RUNTIME TRACKS' },
    ...BUILD_TRACKS.map((track) => ({
      id: `build-${track.runtime}`,
      label: `Build: ${track.label}`,
      icon: <Terminal size={14} />,
      path: `/build/${track.runtime}`,
      subtitle: track.defaultAvailable ? 'BUILD TRACK' : 'UNAVAILABLE ON HOST',
    })),
    { id: 'prob', label: 'Browse Problems', icon: <Code2 size={14} />, path: '/problems' },
    { id: 'behavioral', label: 'Behavioral Story Vault', icon: <MessageSquareQuote size={14} />, path: '/behavioral' },
    { id: 'study-plans', label: 'Study Plans', icon: <ListChecks size={14} />, path: '/study-plans' },
    { id: 'lists', label: 'Study Lists & Bookmarks', icon: <Bookmark size={14} />, path: '/lists' },
    { id: 'quiz', label: 'Quiz', icon: <HelpCircle size={14} />, path: '/quiz' },
    { id: 'rev', label: 'Review: Due Today', icon: <RefreshCw size={14} />, path: '/review/due-today', subtitle: 'REVIEW HUB' },
    { id: 'rev-mistakes', label: 'Review: My Mistakes', icon: <AlertCircle size={14} />, path: '/review/mistakes', subtitle: 'REVIEW HUB' },
    { id: 'rev-assess', label: 'Review: Independent Assessments', icon: <ShieldCheck size={14} />, path: '/review/assessments', subtitle: 'REVIEW HUB' },
    { id: 'pat', label: 'Patterns', icon: <Tag size={14} />, path: '/patterns' },
    { id: 'insights', label: 'Insights', icon: <BookOpen size={14} />, path: '/insights' },
    { id: 'prog', label: 'Progress', icon: <BarChart2 size={14} />, path: '/progress' },
    { id: 'stats', label: 'Stats', icon: <LineChart size={14} />, path: '/stats' },
    { id: 'telemetry', label: 'Coding Stats', icon: <Activity size={14} />, path: '/telemetry' },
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

  const activeIndex = Math.min(selectedIndex, results.length - 1)
  const activeResult = useRef<HTMLButtonElement>(null)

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
        className="w-full max-w-xl glass-card rounded-3xl shadow-2xl overflow-hidden flex flex-col border-line-strong max-h-[80dvh] sm:max-h-[70dvh] pb-[env(safe-area-inset-bottom)]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center px-4 sm:px-5 py-3.5 sm:py-4 border-b border-line bg-surface-muted/40">
          <Search size={17} className="text-accent mr-3 shrink-0" />
          <input
            autoFocus
            aria-label="Search problems and pages"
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
            className="inline-flex items-center justify-center min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:h-8 sm:px-2.5 rounded-full bg-surface-muted/70 border border-line ml-2 text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors cursor-pointer"
          >
            <X size={16} className="sm:hidden" aria-hidden="true" />
            <kbd className="hidden sm:inline text-[10px] font-bold font-geist uppercase">ESC</kbd>
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto overscroll-contain p-2">
          {results.length === 0 ? (
            <div className="py-12 text-center">
              <p role="status" className="text-xs text-foreground-muted">{isLoading ? 'Searching…' : error ? 'Search unavailable. Try another query.' : 'No matches found.'}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {results.map((item, idx) => {
                const isActive = idx === activeIndex
                return (
                  <button
                    key={item.id}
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
