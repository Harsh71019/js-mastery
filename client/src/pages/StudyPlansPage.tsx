import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, Circle } from 'lucide-react'
import { DifficultyBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { PageContainer } from '@/components/ui/PageContainer'
import { BlurText, ShinyText } from '@/components/bits'
import { useProgress } from '@/hooks/useProgress'
import { useProgressStore } from '@/store/useProgressStore'
import type { ProblemSummary } from '@/types/problem'

type Exercise = Pick<ProblemSummary, 'id' | 'title' | 'difficulty'>

interface Stage {
  id: string
  title: string
  description: string
  problems: Exercise[]
}

interface StudyPlan {
  id: string
  title: string
  description: string
  stages: Stage[]
}

type CatalogState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; plans: StudyPlan[] }

const problemPath = (id: string) => `/problem/${encodeURIComponent(id)}`

export const StudyPlansPage = () => {
  const [search] = useSearchParams()
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' })
  const [retry, setRetry] = useState(0)
  const { isSolved } = useProgress()
  const progressLoaded = useProgressStore((state) => state.isLoaded)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/problems/study-plans', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Study plans request failed')
        return response.json() as Promise<{ data: StudyPlan[] }>
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) setCatalog({ status: 'ready', plans: data })
      })
      .catch(() => {
        if (!controller.signal.aborted) setCatalog({ status: 'error' })
      })
    return () => controller.abort()
  }, [retry])

  const plans = catalog.status === 'ready' ? catalog.plans : []
  const selected = plans.find((plan) => plan.id === search.get('plan')) ?? plans[0]
  const exercises = selected?.stages.flatMap((stage) => stage.problems) ?? []
  const solvedCount = exercises.filter((problem) => isSolved(problem.id)).length
  const next = exercises.find((problem) => !isSolved(problem.id))

  return (
    <PageContainer className="flex flex-col gap-6 pb-12">
      <header className="flex flex-col gap-1.5">
        <ShinyText
          text="STRUCTURED TRACKS"
          className="font-geist text-[10px] font-bold uppercase tracking-[0.22em]"
        />
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          <BlurText text="Study Plans" />
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Follow an ordered set of exercises. Problems you’ve already solved count toward each plan.
        </p>
      </header>

      {(catalog.status === 'loading' || (catalog.status === 'ready' && !progressLoaded)) && (
        <p role="status" className="text-sm text-text-secondary">Loading study plans…</p>
      )}
      {catalog.status === 'error' && (
        <Card className="flex flex-wrap items-center gap-4 p-4 text-sm">
          <p role="alert" className="text-text-secondary">Couldn’t load the study plans.</p>
          <button type="button" className="min-h-11 rounded-full border border-line bg-surface-muted/70 px-4 py-2 text-xs font-semibold text-accent hover:border-line-strong transition-colors cursor-pointer" onClick={() => {
            setCatalog({ status: 'loading' })
            setRetry((request) => request + 1)
          }}>
            Try again
          </button>
        </Card>
      )}
      {catalog.status === 'ready' && progressLoaded && !selected && (
        <p className="text-sm text-text-secondary">No study plans are available.</p>
      )}
      {selected && progressLoaded && (
        <div className="grid gap-6 lg:grid-cols-[minmax(12rem,1fr)_minmax(0,3fr)]">
          <nav aria-label="Choose a study plan" className="flex overflow-x-auto gap-2 pb-2 lg:flex-col lg:overflow-visible lg:pb-0 no-scrollbar">
            {plans.map((plan) => {
              const problems = plan.stages.flatMap((stage) => stage.problems)
              const completed = problems.filter((problem) => isSolved(problem.id)).length
              const active = plan.id === selected.id
              return (
                <Link
                  key={plan.id}
                  to={`?plan=${plan.id}`}
                  preventScrollReset
                  aria-current={active ? 'page' : undefined}
                  className={`glass-card shrink-0 min-w-[190px] lg:min-w-0 rounded-2xl lg:rounded-3xl p-3.5 lg:p-4 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${active ? 'border-accent/50 shadow-glow' : 'hover:border-line-strong'}`}
                >
                  <span className="block text-sm font-semibold text-text-primary whitespace-nowrap lg:whitespace-normal">{plan.title}</span>
                  <span className="mt-1 block text-xs text-text-secondary">{completed} / {problems.length} solved</span>
                </Link>
              )
            })}
          </nav>

          <section aria-labelledby="study-plan-title" className="flex min-w-0 flex-col gap-5">
            <Card className="border-accent-blue/20 p-5 sm:p-6">
              <h2 id="study-plan-title" className="text-xl font-semibold text-text-primary">{selected.title}</h2>
              <p className="mt-1 text-sm text-text-secondary">{selected.description}</p>
              {exercises.length > 0 && (
                <>
                  <label htmlFor="study-plan-progress" className="mt-5 block text-sm text-text-secondary">
                    {solvedCount} of {exercises.length} exercises solved
                  </label>
                  <progress
                    id="study-plan-progress"
                    className="mt-2 block h-2 w-full overflow-hidden rounded-full bg-white/10 [&::-webkit-progress-bar]:bg-white/10 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-accent-blue [&::-moz-progress-bar]:bg-accent-blue"
                    value={solvedCount}
                    max={exercises.length}
                  />
                </>
              )}
              {next ? (
                <Link
                  to={problemPath(next.id)}
                  className="active-press mt-5 inline-flex min-h-11 max-w-full items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground border border-white/15 shadow-glow hover:bg-accent-strong hover:shadow-glow-strong transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span className="truncate">{solvedCount ? 'Continue' : 'Start'} · {next.title}</span>
                  <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
                </Link>
              ) : (
                <p className="mt-4 flex items-center gap-2 text-sm text-text-secondary">
                  {exercises.length > 0 ? <><Check size={18} className="text-accent-green" aria-hidden="true" /> Plan complete</>
                    : 'This plan has no published exercises yet.'}
                </p>
              )}
            </Card>

            <ol className="flex flex-col gap-4">
              {selected.stages.map((stage, stageIndex) => {
                const stageSolved = stage.problems.filter((problem) => isSolved(problem.id)).length
                const stageComplete = stage.problems.length > 0 && stageSolved === stage.problems.length
                return (
                <li key={stage.id}>
                  <Card className={stageComplete ? 'border-accent-green/30' : 'border-white/10'}>
                    <div className="border-b border-white/10 px-4 py-4 sm:px-5 flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-widest font-geist text-foreground-muted/70">
                            Stage {stageIndex + 1}
                          </span>
                          {stageComplete && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-accent-green/30 bg-accent-green/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-accent-green font-geist">
                              <Check size={10} /> Cleared
                            </span>
                          )}
                        </div>
                        <h3 className="mt-0.5 font-semibold text-text-primary">{stage.title}</h3>
                        <p className="mt-1 text-sm text-text-secondary">{stage.description}</p>
                      </div>
                      <span className="shrink-0 rounded-full border border-line bg-surface-muted/70 px-2.5 py-1 text-[10px] font-bold font-geist text-foreground-muted tnum">
                        <span className="text-foreground">{stageSolved}</span>/{stage.problems.length}
                      </span>
                    </div>
                    <ol className="divide-y divide-white/5">
                      {stage.problems.map((problem) => {
                        const solved = isSolved(problem.id)
                        return (
                          <li key={problem.id}>
                            <Link
                              to={problemPath(problem.id)}
                              className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm hover:bg-white/5 focus-visible:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-blue sm:px-5"
                            >
                              {solved
                                ? <Check size={16} className="shrink-0 text-accent-green" aria-hidden="true" />
                                : <Circle size={14} className="shrink-0 text-text-tertiary" aria-hidden="true" />}
                              <span className="sr-only">{solved ? 'Solved' : 'Unsolved'}</span>
                              <span className="min-w-0 flex-1 text-text-primary">{problem.title}</span>
                              <DifficultyBadge difficulty={problem.difficulty} />
                            </Link>
                          </li>
                        )
                      })}
                    </ol>
                  </Card>
                </li>
                )
              })}
            </ol>
          </section>
        </div>
      )}
    </PageContainer>
  )
}
