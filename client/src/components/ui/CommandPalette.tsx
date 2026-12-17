import { OverlayDialog } from '@/components/ui/OverlayDialog'
import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Code2, HelpCircle, RefreshCw, BarChart2, Tag, CalendarDays, LineChart, LayoutDashboard, Bookmark, ListChecks } from 'lucide-react'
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
    { id: 'prog', label: 'Progress Metrics', icon: <BarChart2 size={14} />, path: '/progress' },
    { id: 'stats', label: 'System Analytics', icon: <LineChart size={14} />, path: '/stats' },
  ], [])

  const results: CommandItem[] = useMemo(() => {
    const filteredStatic = staticActions.filter(a => 
      a.label.toLowerCase().includes(term.toLowerCase())
    )
    const problemResults = (problems ?? []).slice(0, 5).map(p => ({
      id: p.id,
      label: p.title,
      icon: <Code2 size={14} className="text-accent-blue" />,
      path: `/problem/${p.id}`,
      subtitle: p.category.replace(/-/g, '_').toUpperCase()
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
        className="w-full max-w-xl glass-panel rounded-2xl shadow-[0_32px_70px_-15px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col border-white/[0.12] bg-[#0c0c0c] max-h-[85dvh] sm:max-h-[70dvh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/[0.08] bg-white/[0.02]">
          <Search size={18} className="text-accent-blue mr-3 shrink-0" />
          <input
            autoFocus
            aria-label="Search problems and pages"
            onKeyDown={handleSearchKey}
            className="min-w-0 flex-1 bg-transparent border-none outline-none text-white text-base sm:text-sm font-geist placeholder:text-text-tertiary"
            placeholder="Search problems and pages"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex items-center gap-1 min-h-11 min-w-11 justify-center rounded bg-white/5 border border-white/10 ml-2 text-text-tertiary hover:text-white cursor-pointer"
          >
            <kbd className="text-[10px] font-bold font-geist uppercase">ESC</kbd>
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto overscroll-contain p-2">
          {results.length === 0 ? (
             <div className="py-12 text-center">
                <p role="status" className="text-xs text-text-secondary">{isLoading ? 'Searching…' : error ? 'Search unavailable. Try another query.' : 'No matches found.'}</p>
             </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              {results.map((item, idx) => {
                const isActive = idx === activeIndex
                return (
                  <button
                    key={item.id}
                    ref={isActive ? activeResult : undefined}
                    onClick={() => handleAction(item.path)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`
                      w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 text-left cursor-pointer
                      ${isActive ? 'bg-white/[0.05] border border-white/10 shadow-inner' : 'border border-transparent'}
                    `}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center transition-colors ${isActive ? 'bg-accent-blue/10 text-accent-blue shadow-glow-sm' : 'bg-white/5 text-text-tertiary'}`}>
                        {item.icon}
                      </div>
                      <div className="min-w-0 flex flex-col gap-0.5 [overflow-wrap:anywhere]">
                        <span className={`text-[11px] font-bold font-geist tracking-tight transition-colors ${isActive ? 'text-text-primary' : 'text-text-secondary'}`}>
                           {item.label.toUpperCase()}
                        </span>
                        {item.subtitle && (
                           <span className="text-[9px] font-bold text-text-tertiary font-geist opacity-60">{item.subtitle}</span>
                        )}
                      </div>
                    </div>
                    {isActive && (
                      <span className="hidden sm:inline text-[9px] font-bold text-accent-blue font-geist uppercase tracking-widest bg-accent-blue/5 px-2 py-0.5 rounded border border-accent-blue/10">Execute</span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="hidden sm:flex px-5 py-3 border-t border-white/5 bg-white/[0.01]">
           <div className="flex min-w-0 items-center gap-3">
              <div className="flex items-center gap-1.5">
                 <span className="text-[9px] font-bold text-text-tertiary font-geist uppercase border border-white/10 rounded px-1 px-0.5">↑↓</span>
                 <span className="text-[9px] font-bold text-text-tertiary font-geist uppercase tracking-tighter">Navigate</span>
              </div>
              <div className="flex items-center gap-1.5">
                 <span className="text-[9px] font-bold text-text-tertiary font-geist uppercase border border-white/10 rounded px-1 py-0.5">Enter</span>
                 <span className="text-[9px] font-bold text-text-tertiary font-geist uppercase tracking-tighter">Select</span>
              </div>
           </div>
        </div>
      </div>
    </OverlayDialog>
  )
}
