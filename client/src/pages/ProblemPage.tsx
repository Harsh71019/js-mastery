import React, { useEffect } from 'react'
import { useParams, Navigate, useSearchParams } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { useProblem } from '@/hooks/useProblem'
import { isMcqProblem, isTrickProblem } from '@/types/problem'
import { McqProblemView } from '@/components/problems/McqProblemView'
import { TrickQuestionView } from '@/components/problems/TrickQuestionView'
import { CodingProblemView } from '@/components/problems/CodingProblemView'
import { Button } from '@/components/ui/Button'

const logVisit = (problemId: string): void => {
  fetch(`/api/visits/${problemId}`, { method: 'POST' }).catch(() => undefined)
}

export const ProblemPage = (): React.JSX.Element => {
  const [params] = useSearchParams()
  const { id } = useParams<{ id: string }>()
  const { problem, nextId, prevId, isLoading, error } = useProblem(id ?? '')

  useEffect(() => {
    if (problem?.id) logVisit(problem.id)
  }, [problem?.id])

  if (isLoading) {
    return (
      <div className="flex h-[calc(100dvh-var(--app-header-height))] overflow-hidden bg-surface">
        <div className="w-full lg:w-2/5 border-r border-line p-5 flex flex-col gap-4 bg-surface-muted/40">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card h-8 rounded-2xl border border-line animate-pulse" />
          ))}
        </div>
        <div className="hidden lg:flex flex-1 p-5 flex-col gap-4 bg-surface">
          <div className="glass-card flex-1 rounded-3xl border border-line animate-pulse" />
          <div className="glass-card h-44 rounded-3xl border border-line animate-pulse" />
        </div>
      </div>
    )
  }

  if (error === 'not_found') return <Navigate to="/problems" replace />

  if (error || !problem) {
    return (
      <div role="alert" className="px-4 flex items-center justify-center h-[calc(100dvh-var(--app-header-height))] bg-surface">
        <div className="glass-card rounded-3xl border border-accent-red/25 px-8 py-7 text-center flex flex-col items-center gap-4 max-w-sm">
          <p className="text-accent-red font-bold font-geist uppercase tracking-widest text-xs">
            Failed to Load Problem
          </p>
          <p className="text-foreground-muted text-xs leading-relaxed">
            Could not fetch this problem from the server. Check your connection and try again.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => window.location.reload()}
          >
            <RefreshCw size={13} />
            <span>Retry</span>
          </Button>
        </div>
      </div>
    )
  }

  if (isTrickProblem(problem)) {
    return <TrickQuestionView key={problem.id} problem={problem} nextId={nextId} prevId={prevId} />
  }
  if (isMcqProblem(problem)) {
    return <McqProblemView key={problem.id} problem={problem} nextId={nextId} prevId={prevId} />
  }
  return <CodingProblemView key={JSON.stringify([problem.id, params.get('mode')])} problem={problem} nextId={nextId} prevId={prevId} />
}
