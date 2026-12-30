import React, { useState, useMemo, useCallback } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Flame,
  Trophy,
  Info,
  BookOpen,
  RotateCcw,
  Search,
  Sparkles,
  Edit3,
  Layers,
} from 'lucide-react'
import { useArticles } from '@/hooks/useArticles'
import { ArticleCard } from '@/components/insights/ArticleCard'
import { ArticleReaderModal } from '@/components/insights/ArticleReaderModal'
import { RadioPlaybookCard } from '@/components/insights/RadioPlaybookCard'
import { RadioPlaybookModal } from '@/components/insights/RadioPlaybookModal'
import { RADIO_PLAYBOOKS, RADIO_STAGE_META } from '@/data/radioPlaybooks'
import { useProgressStore } from '@/store/useProgressStore'
import { PageContainer } from '@/components/ui/PageContainer'
import { Select } from '@/components/ui/Select'
import { BlurText, RubberSegment, ShinyText } from '@/components/bits'
import type { Article, ArticleDomain } from '@/types/article'
import type { RadioPlaybook } from '@/types/systemDesign'

const RADIO_CHECKLIST_STORAGE_KEY = 'yeetcode-radio-checklist-v1'

const loadRadioChecklist = (): string[] => {
  try {
    const raw = window.localStorage.getItem(RADIO_CHECKLIST_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

const DOMAIN_OPTIONS: Array<{ value: ArticleDomain | ''; label: string }> = [
  { value: '', label: 'All Domains' },
  { value: 'javascript-v8', label: '⚡ JS & V8 Internals' },
  { value: 'distributed-systems', label: '🌐 Distributed Systems' },
  { value: 'frontend-performance', label: '🚀 Frontend & Web Perf' },
  { value: 'architecture-design', label: '🏗️ System Architecture' },
  { value: 'databases-caching', label: '💾 Databases & Caching' },
  { value: 'reliability-security', label: '🛡️ Reliability & Security' },
]

export const InsightsPage: React.FC = () => {
  const { id: urlArticleId } = useParams<{ id?: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const initialTrack = searchParams.get('track') === 'system-design' ? 'system-design' : 'articles'
  const [activeTrack, setActiveTrack] = useState<'articles' | 'system-design'>(initialTrack)
  const [activePlaybook, setActivePlaybook] = useState<RadioPlaybook | null>(null)
  const [radioCheckedIds, setRadioCheckedIds] = useState<string[]>(() => loadRadioChecklist())
  const [radioSearch, setRadioSearch] = useState('')

  const handleTrackChange = (next: string): void => {
    const mode = next === 'system-design' ? 'system-design' : 'articles'
    setActiveTrack(mode)
    const updated = new URLSearchParams(searchParams)
    if (mode === 'system-design') updated.set('track', 'system-design')
    else updated.delete('track')
    setSearchParams(updated, { replace: true })
  }

  const handleToggleRadioCheck = useCallback((itemId: string): void => {
    setRadioCheckedIds((prev) => {
      const next = prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId]
      try {
        window.localStorage.setItem(RADIO_CHECKLIST_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore storage quota errors
      }
      return next
    })
  }, [])

  const filteredPlaybooks = useMemo(() => {
    const q = radioSearch.trim().toLowerCase()
    if (!q) return RADIO_PLAYBOOKS
    return RADIO_PLAYBOOKS.filter(
      (pb) =>
        pb.title.toLowerCase().includes(q) ||
        pb.subtitle.toLowerCase().includes(q) ||
        pb.summary.toLowerCase().includes(q) ||
        pb.tags.some((t) => t.toLowerCase().includes(q)),
    )
  }, [radioSearch])

  const [filters, setFilters] = useState<{
    company: string
    region: string
    difficulty: string
    domain: ArticleDomain | ''
  }>({
    company: '',
    region: '',
    difficulty: '',
    domain: '',
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<'all' | 'saved' | 'unread'>('all')

  // Selected article for reader modal
  const [selectedArticleObject, setSelectedArticleObject] = useState<Article | null>(null)
  const activeArticleId = selectedArticleObject?.id ?? urlArticleId

  const { articles, isLoading, error } = useArticles(filters)
  const readingStreak = useProgressStore(state => state.readingStreak)
  const longestReadingStreak = useProgressStore(state => state.longestReadingStreak)
  const readArticles = useProgressStore(state => state.readArticles || [])
  const bookmarkedArticles = useProgressStore(state => state.bookmarkedArticles || [])
  const articleNotes = useProgressStore(state => state.articleNotes || {})
  const articleQuizScores = useProgressStore(state => state.articleQuizScores || {})

  const readArticlesCount = readArticles.length
  const bookmarkedCount = bookmarkedArticles.length
  const notesCount = Object.keys(articleNotes).filter(k => (articleNotes[k] || '').trim().length > 0).length
  const quizzesPassedCount = Object.keys(articleQuizScores).length

  const dynamicCompanies = useMemo(() => {
    const set = new Set<string>()
    articles.forEach(a => {
      if (a.company) set.add(a.company)
    })
    return Array.from(set).sort()
  }, [articles])

  const regions = ['Global', 'India']
  const difficulties = ['Intro', 'Intermediate', 'Advanced']

  const companyOptions = [
    { value: '', label: 'All Companies' },
    ...dynamicCompanies.map(c => ({ value: c, label: c }))
  ]

  const regionOptions = [
    { value: '', label: 'All Regions' },
    ...regions.map(r => ({ value: r, label: r }))
  ]

  const difficultyOptions = [
    { value: '', label: 'All Difficulties' },
    ...difficulties.map(d => ({ value: d, label: d }))
  ]

  const filteredArticles = useMemo(() => {
    return articles.filter(article => {
      if (viewMode === 'saved' && !bookmarkedArticles.includes(article.id)) {
        return false
      }
      if (viewMode === 'unread' && readArticles.includes(article.id)) {
        return false
      }
      if (filters.domain && article.domain !== filters.domain) {
        return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const matchTitle = article.title.toLowerCase().includes(q)
        const matchCompany = article.company.toLowerCase().includes(q)
        const matchSummary = article.summary.toLowerCase().includes(q)
        const matchTag = article.tags.some(t => t.toLowerCase().includes(q))
        if (!matchTitle && !matchCompany && !matchSummary && !matchTag) {
          return false
        }
      }
      return true
    })
  }, [articles, viewMode, bookmarkedArticles, readArticles, searchQuery, filters.domain])

  const handleOpenReader = (art: Article) => {
    setSelectedArticleObject(art)
  }

  const handleCloseReader = () => {
    setSelectedArticleObject(null)
    if (urlArticleId) {
      navigate('/insights', { replace: true })
    }
  }

  const isFiltered = Boolean(
    filters.company || filters.region || filters.difficulty || filters.domain || searchQuery || viewMode !== 'all'
  )

  return (
    <PageContainer className="flex flex-col gap-10 relative pb-24">
      {/* Reader Modal */}
      {activeArticleId && (
        <ArticleReaderModal
          key={activeArticleId}
          articleId={activeArticleId}
          initialArticle={selectedArticleObject}
          onClose={handleCloseReader}
        />
      )}

      {/* RADIO System Design Playbook Modal */}
      {activePlaybook && (
        <RadioPlaybookModal
          playbook={activePlaybook}
          checkedIds={radioCheckedIds}
          onToggleCheck={handleToggleRadioCheck}
          onClose={() => setActivePlaybook(null)}
        />
      )}

      {/* Header Telemetry */}
      <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between relative z-10">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <ShinyText
              text="KNOWLEDGE REPOSITORY & INTERACTIVE READER"
              className="font-geist text-[10px] font-bold uppercase tracking-[0.24em]"
            />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            <BlurText text="Engineering Insights & System Architecture" />
          </h1>
          <p className="text-text-tertiary text-sm max-w-xl leading-relaxed font-medium">
            Curated architectural postmortems, performance breakdowns, JavaScript internals, and system design patterns from world-class engineering teams. Read in-depth, inspect production code, take notes, and verify retention with knowledge quizzes.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 items-center gap-2.5 sm:gap-3 w-full xl:w-auto shrink-0">
          <div className="glass-card rounded-2xl p-3 px-3.5 sm:px-4 flex items-center gap-2.5 sm:gap-3 shadow-sm">
            <div className="w-8 h-8 rounded-full bg-accent-purple/10 flex items-center justify-center text-accent-purple shrink-0">
              <Flame size={17} className="fill-accent-purple/30 animate-pulse" />
            </div>
            <div>
              <div className="text-[9px] text-foreground-muted uppercase font-bold tracking-widest font-geist">Streak</div>
              <div className="text-base sm:text-lg font-bold font-geist text-foreground">{readingStreak}D</div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-3 px-3.5 sm:px-4 flex items-center gap-2.5 sm:gap-3 shadow-sm">
            <div className="w-8 h-8 rounded-full bg-accent-amber/10 flex items-center justify-center text-accent-amber shrink-0">
              <Trophy size={17} />
            </div>
            <div>
              <div className="text-[9px] text-foreground-muted uppercase font-bold tracking-widest font-geist">Read</div>
              <div className="text-base sm:text-lg font-bold font-geist text-foreground">{readArticlesCount}</div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-3 px-3.5 sm:px-4 flex items-center gap-2.5 sm:gap-3 shadow-sm">
            <div className="w-8 h-8 rounded-full bg-accent-green/10 flex items-center justify-center text-accent-green shrink-0">
              <Sparkles size={17} />
            </div>
            <div>
              <div className="text-[9px] text-foreground-muted uppercase font-bold tracking-widest font-geist">Mastered</div>
              <div className="text-base sm:text-lg font-bold font-geist text-foreground">{quizzesPassedCount}</div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-3 px-3.5 sm:px-4 flex items-center gap-2.5 sm:gap-3 shadow-sm">
            <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent shrink-0">
              <Edit3 size={17} />
            </div>
            <div>
              <div className="text-[9px] text-foreground-muted uppercase font-bold tracking-widest font-geist">Notes</div>
              <div className="text-base sm:text-lg font-bold font-geist text-foreground">{notesCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Track Mode Switcher: Engineering Articles vs Frontend System Design (RADIO) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 -mt-3 relative z-10">
        <RubberSegment
          options={[
            { value: 'articles', label: `Engineering Articles (${articles.length})` },
            { value: 'system-design', label: `Frontend System Design · RADIO (${RADIO_PLAYBOOKS.length})` },
          ]}
          value={activeTrack}
          onChange={handleTrackChange}
          ariaLabel="Switch Insights track"
          size="md"
        />
        {activeTrack === 'system-design' && (
          <div className="relative flex-1 sm:max-w-xs">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <input
              type="text"
              value={radioSearch}
              onChange={(e) => setRadioSearch(e.target.value)}
              placeholder="Search RADIO playbooks..."
              className="w-full pl-9 pr-4 py-2 text-xs font-geist rounded-full bg-surface-muted/70 border border-line text-foreground placeholder:text-foreground-muted/60 hover:border-line-strong focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-all"
            />
          </div>
        )}
      </div>

      {activeTrack === 'system-design' ? (
        <div className="flex flex-col gap-6 relative z-10">
          {/* RADIO Framework Overview Banner */}
          <div className="glass-card rounded-3xl p-5 sm:p-6 border border-accent-purple/25 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-accent-purple text-xs font-geist font-bold uppercase tracking-wider">
                <Layers size={15} />
                <span>The RADIO Framework for FAANG Frontend System Design</span>
              </div>
              <span className="text-[11px] font-geist text-foreground-muted">
                Click any playbook to step through R → A → D → I → O &amp; interactive tradeoff drills
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {RADIO_STAGE_META.map((stage) => (
                <div
                  key={stage.key}
                  className="rounded-2xl border border-line bg-surface-muted/60 p-3 flex flex-col gap-1"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center font-geist text-xs font-bold text-[#040814]"
                      style={{ backgroundColor: stage.color }}
                    >
                      {stage.key}
                    </span>
                    <span className="text-xs font-bold text-foreground">{stage.label}</span>
                  </div>
                  <span className="text-[10px] text-foreground-muted leading-snug">{stage.subtitle}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Playbook Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredPlaybooks.map((playbook) => (
              <RadioPlaybookCard
                key={playbook.id}
                playbook={playbook}
                checkedIds={radioCheckedIds}
                onOpen={setActivePlaybook}
              />
            ))}
          </div>
        </div>
      ) : (
        <>
      {/* Domain Navigation Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mt-2 relative z-10">
        {DOMAIN_OPTIONS.map(opt => {
          const isSelected = filters.domain === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilters(prev => ({ ...prev, domain: opt.value }))}
              className={`active-press min-h-11 sm:min-h-0 px-4 py-2 sm:py-1.5 rounded-full text-xs font-geist font-medium transition-all whitespace-nowrap cursor-pointer ${
                isSelected
                  ? 'bg-accent-purple/20 text-foreground font-bold border border-accent-purple/45 shadow-sm'
                  : 'bg-surface-muted/60 text-foreground-muted hover:text-foreground border border-line hover:border-line-strong'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>

      {/* View Tabs & Search Bar */}
      <div className="flex flex-col gap-3 relative z-10">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <RubberSegment
            options={[
              { value: 'all', label: `All (${articles.length})` },
              { value: 'saved', label: `Saved (${bookmarkedCount})` },
              { value: 'unread', label: 'Unread' },
            ]}
            value={viewMode}
            onChange={(val) => setViewMode(val as 'all' | 'saved' | 'unread')}
            ariaLabel="Filter articles by reading state"
            size="sm"
          />

          <div className="relative flex-1 sm:max-w-xs">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search articles, architecture, topics..."
              className="w-full pl-9 pr-4 py-2 min-h-11 sm:min-h-0 text-base sm:text-sm font-geist rounded-full bg-surface-muted/70 border border-line text-foreground placeholder:text-foreground-muted/60 hover:border-line-strong focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-all"
            />
          </div>
        </div>

        {/* Filter Section */}
        <div className="glass-card rounded-3xl p-4 sm:p-5 flex flex-wrap gap-3 sm:gap-4 items-end">
          <div className="flex flex-col gap-1.5 flex-1 min-w-[130px] sm:flex-initial">
            <label className="text-[9px] text-foreground-muted uppercase font-bold tracking-widest font-geist ml-2">Company</label>
            <Select
              value={filters.company}
              onChange={e => setFilters(prev => ({ ...prev, company: e.target.value }))}
              options={companyOptions}
              className="text-xs font-geist w-full sm:w-40"
            />
          </div>

          <div className="flex flex-col gap-1.5 flex-1 min-w-[130px] sm:flex-initial">
            <label className="text-[9px] text-foreground-muted uppercase font-bold tracking-widest font-geist ml-2">Region</label>
            <Select
              value={filters.region}
              onChange={e => setFilters(prev => ({ ...prev, region: e.target.value }))}
              options={regionOptions}
              className="text-xs font-geist w-full sm:w-36"
            />
          </div>

          <div className="flex flex-col gap-1.5 flex-1 min-w-[130px] sm:flex-initial">
            <label className="text-[9px] text-foreground-muted uppercase font-bold tracking-widest font-geist ml-2">Difficulty</label>
            <Select
              value={filters.difficulty}
              onChange={e => setFilters(prev => ({ ...prev, difficulty: e.target.value }))}
              options={difficultyOptions}
              className="text-xs font-geist w-full sm:w-40"
            />
          </div>

          {isFiltered && (
            <button
              type="button"
              onClick={() => {
                setFilters({ company: '', region: '', difficulty: '', domain: '' })
                setSearchQuery('')
                setViewMode('all')
              }}
              className="active-press sm:mt-5 inline-flex items-center justify-center gap-1.5 min-h-11 sm:min-h-0 px-3.5 py-2 rounded-full text-xs font-geist text-foreground-muted hover:text-foreground hover:bg-surface-elevated border border-line hover:border-line-strong transition-colors cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          )}

          <div className="ml-auto sm:mt-5 rounded-full border border-line bg-surface-muted/60 px-3 py-1 text-[11px] font-bold font-geist text-foreground-muted tnum">
            <span className="text-foreground">{filteredArticles.length}</span> / {articles.length} Showing
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="relative z-10">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-60 glass-card rounded-3xl border border-dashed border-line animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="bg-accent-red/5 border border-accent-red/25 rounded-3xl p-10 text-center backdrop-blur-md">
            <Info className="text-accent-red mx-auto mb-3" size={28} />
            <p className="text-accent-red font-bold font-geist text-sm mb-1">{error}</p>
            <p className="text-foreground-muted text-xs">Failed to load articles from the knowledge repository.</p>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="glass-card rounded-3xl p-16 text-center flex flex-col items-center gap-3">
            <BookOpen size={32} className="text-text-tertiary opacity-40" />
            <p className="text-text-secondary font-bold font-geist uppercase text-xs tracking-wider">
              {viewMode === 'saved' ? 'No Bookmarked Articles' : 'No matching articles'}
            </p>
            <p className="text-text-tertiary text-xs">
              {viewMode === 'saved'
                ? 'Click the bookmark icon on any article card to save it here for later reading.'
                : 'Try selecting different filter options or adjusting your search'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredArticles.map(article => (
              <ArticleCard
                key={article.id}
                article={article}
                onOpenReader={handleOpenReader}
              />
            ))}
          </div>
        )}
      </div>
        </>
      )}

      {longestReadingStreak > 0 && (
        <footer className="text-center pt-8 border-t border-white/5 relative z-10">
          <p className="text-xs text-text-tertiary font-geist">
            Personal Record Reading Streak: <span className="text-accent-purple font-bold">{longestReadingStreak} consecutive days</span>
          </p>
        </footer>
      )}
    </PageContainer>
  )
}
