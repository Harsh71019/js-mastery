import React, { useEffect, useRef, useState, Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import { Compass, ArrowLeft } from 'lucide-react'
import { Layout } from '@/components/layout/Layout'
import { useProgressStore } from '@/store/useProgressStore'
import { useStudyListsStore } from '@/store/useStudyListsStore'
import { CommandPalette } from '@/components/ui/CommandPalette'
import { OwnerAccess } from '@/components/OwnerAccess'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'

const Dashboard = lazy(() => import('@/pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const ProblemsPage = lazy(() => import('@/pages/ProblemsPage').then((m) => ({ default: m.ProblemsPage })))
const StudyPlansPage = lazy(() => import('@/pages/StudyPlansPage').then((m) => ({ default: m.StudyPlansPage })))
const CategoryPage = lazy(() => import('@/pages/CategoryPage').then((m) => ({ default: m.CategoryPage })))
const ProblemPage = lazy(() => import('@/pages/ProblemPage').then((m) => ({ default: m.ProblemPage })))
const ProgressPage = lazy(() => import('@/pages/ProgressPage').then((m) => ({ default: m.ProgressPage })))
const QuizPage = lazy(() => import('@/pages/QuizPage').then((m) => ({ default: m.QuizPage })))
const ReviewPage = lazy(() => import('@/pages/ReviewPage').then((m) => ({ default: m.ReviewPage })))
const PatternsPage = lazy(() => import('@/pages/PatternsPage').then((m) => ({ default: m.PatternsPage })))
const PatternPage = lazy(() => import('@/pages/PatternPage').then((m) => ({ default: m.PatternPage })))
const DailyChallengePage = lazy(() => import('@/pages/DailyChallengePage').then((m) => ({ default: m.DailyChallengePage })))
const StatsPage = lazy(() => import('@/pages/StatsPage').then((m) => ({ default: m.StatsPage })))
const TelemetryPage = lazy(() => import('@/pages/TelemetryPage').then((m) => ({ default: m.TelemetryPage })))
const InsightsPage = lazy(() => import('@/pages/InsightsPage').then((m) => ({ default: m.InsightsPage })))
const ListsPage = lazy(() => import('@/pages/ListsPage').then((m) => ({ default: m.ListsPage })))

const PageLoader = (): React.JSX.Element => (
  <div className="flex items-center justify-center min-h-[50vh] w-full">
    <div className="flex flex-col items-center gap-3">
      <div className="w-6 h-6 rounded-full border-2 border-accent-blue/20 border-t-accent-blue animate-spin" />
      <span className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary font-geist animate-pulse">
        Loading...
      </span>
    </div>
  </div>
)

const selectLoadProgress = (state: ReturnType<typeof useProgressStore.getState>) =>
  state.loadProgress

const selectLoadLists = (state: ReturnType<typeof useStudyListsStore.getState>) =>
  state.loadLists

const NotFoundPage = (): React.JSX.Element => (
  <div className="min-h-[65vh] flex items-center justify-center p-6">
    <div className="glass-card max-w-md w-full p-8 rounded-3xl border-line-strong shadow-2xl flex flex-col items-center text-center">
      <div className="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/25 flex items-center justify-center text-accent mb-5">
        <Compass size={22} aria-hidden="true" />
      </div>
      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent font-geist mb-2">
        404 · Route Not Found
      </span>
      <h1 className="text-xl font-bold font-display tracking-tight text-foreground mb-2">
        Page Not Found
      </h1>
      <p className="text-xs text-foreground-muted leading-relaxed mb-6">
        The route you requested does not exist or may have been moved.
      </p>
      <Link
        to="/"
        className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold font-geist bg-accent text-accent-foreground hover:opacity-90 transition-opacity active-press"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>Return to Dashboard</span>
      </Link>
    </div>
  </div>
)

const TrainerShell = (): React.JSX.Element => {
  const { pathname } = useLocation()
  const loadProgress = useProgressStore(selectLoadProgress)
  const loadLists = useStudyListsStore(selectLoadLists)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)
  const isCommandPaletteOpenRef = useRef(false)

  useEffect(() => {
    isCommandPaletteOpenRef.current = isCommandPaletteOpen
  }, [isCommandPaletteOpen])

  useEffect(() => {
    loadProgress()
    loadLists()
  }, [loadProgress, loadLists])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (!isCommandPaletteOpenRef.current && document.querySelector('dialog[open]')) {
          return
        }
        e.preventDefault()
        setIsCommandPaletteOpen((prev) => !prev)
      }
    }
    const handleCustomOpen = () => {
      if (!isCommandPaletteOpenRef.current && document.querySelector('dialog[open]')) {
        return
      }
      setIsCommandPaletteOpen(true)
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('open-command-palette', handleCustomOpen)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('open-command-palette', handleCustomOpen)
    }
  }, [])

  return (
    <ErrorBoundary resetKey={pathname}>
      {isCommandPaletteOpen && <CommandPalette onClose={() => setIsCommandPaletteOpen(false)} />}
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="daily" element={<DailyChallengePage />} />
            <Route path="problems" element={<ProblemsPage />} />
            <Route path="study-plans" element={<StudyPlansPage />} />
            <Route path="lists" element={<ListsPage />} />
            <Route path="category/:slug" element={<CategoryPage />} />
            <Route path="problem/:id" element={<ProblemPage />} />
            <Route path="quiz" element={<QuizPage />} />
            <Route path="review" element={<ReviewPage />} />
            <Route path="patterns" element={<PatternsPage />} />
            <Route path="patterns/:tag" element={<PatternPage />} />
            <Route path="insights" element={<InsightsPage />} />
            <Route path="insights/:id" element={<InsightsPage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="stats" element={<StatsPage />} />
            <Route path="telemetry" element={<TelemetryPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}

const Trainer = (): React.JSX.Element => (
  <BrowserRouter>
    <TrainerShell />
  </BrowserRouter>
)

export const App = (): React.JSX.Element => (
  <OwnerAccess><Trainer /></OwnerAccess>
)
