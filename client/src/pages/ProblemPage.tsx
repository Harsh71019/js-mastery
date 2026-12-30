import React, { useEffect } from 'react'
import { useParams, Navigate, useSearchParams } from 'react-router-dom'
import { useProblem } from '@/hooks/useProblem'
import { isMcqProblem, isTrickProblem, isUiProblem } from '@/types/problem'
import { McqProblemView } from '@/components/problems/McqProblemView'
import { TrickQuestionView } from '@/components/problems/TrickQuestionView'
import { CodingProblemView } from '@/components/problems/CodingProblemView'
import { UiSandboxProblemView } from '@/components/problems/UiSandboxProblemView'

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
      <div className="flex h-[calc(100dvh-var(--app-header-height))] overflow-hidden">
        <div className="w-full lg:w-2/5 lg:border-r border-border-default p-4 sm:p-5 flex flex-col gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-6 bg-bg-tertiary rounded animate-pulse" />
          ))}
        </div>
        <div className="hidden lg:block flex-1 bg-bg-primary" />
      </div>
    )
  }

  if (error === 'not_found') return <Navigate to="/problems" replace />

  if (error || !problem) {
    return (
      <div role="alert" className="px-4 text-center flex items-center justify-center h-[calc(100dvh-var(--app-header-height))] text-text-tertiary text-sm">
        Failed to load problem — is the server running?
      </div>
    )
  }

  if (isUiProblem(problem)) {
    return <UiSandboxProblemView key={problem.id} problem={problem} nextId={nextId} prevId={prevId} />
  }
  if (isTrickProblem(problem)) {
    return <TrickQuestionView key={problem.id} problem={problem} nextId={nextId} prevId={prevId} />
  }
  if (isMcqProblem(problem)) {
    return <McqProblemView key={problem.id} problem={problem} nextId={nextId} prevId={prevId} />
  }
  return <CodingProblemView key={JSON.stringify([problem.id, params.get('mode')])} problem={problem} nextId={nextId} prevId={prevId} />
}
