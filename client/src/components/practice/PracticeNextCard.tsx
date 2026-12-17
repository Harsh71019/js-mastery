import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { DifficultyBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { CATEGORIES } from '@/data/categories'
import type { Difficulty, ProblemSummary } from '@/types/problem'

type Recommendation = {
  problem: Pick<ProblemSummary, 'id' | 'title' | 'category' | 'difficulty' | 'estimatedMinutes'>
  reason: {
    kind: 'weak-topic'
    lookbackDays: number
    struggledCount: number
    unresolvedCount: number
    attemptedDifficulty: Difficulty
  } | {
    kind: 'fallback'
    targetDifficulty: Difficulty
    basis: 'recent-solve' | 'recent-struggle' | 'starter'
  }
}

type State =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; recommendation: Recommendation | null }

const explain = ({ problem, reason }: Recommendation, topic: string) => {
  if (reason.kind === 'fallback') {
    const nearest = problem.difficulty === reason.targetDifficulty
      ? ''
      : ` This is the closest available level to ${reason.targetDifficulty}.`
    if (reason.basis === 'recent-solve') {
      return `Your latest accepted submission was at ${reason.targetDifficulty}.${nearest}`
    }
    if (reason.basis === 'recent-struggle') {
      return `Here’s a fresh problem near the level you’ve been practicing.${nearest}`
    }
    return `Start with an unseen problem. Submit a solution to help personalize your next pick.${nearest}`
  }

  const misses = reason.struggledCount === 1 ? '1 problem' : `${reason.struggledCount} problems`
  const unresolved = reason.unresolvedCount
    ? ` (${reason.unresolvedCount} with an unsuccessful latest submission)`
    : ''
  const difficulty = problem.difficulty === reason.attemptedDifficulty
    ? `Try another ${problem.difficulty} problem in this topic.`
    : `Try a ${problem.difficulty} problem before returning to ${reason.attemptedDifficulty}.`
  return `You had unsuccessful submissions on ${misses} in ${topic} over the past ${reason.lookbackDays} days${unresolved}. ${difficulty}`
}

export const PracticeNextCard = () => {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [requestId, setRequestId] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/progress/practice-next', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Practice Next request failed')
        return response.json() as Promise<{ data: Recommendation | null }>
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) setState({ status: 'ready', recommendation: data })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' })
      })
    return () => controller.abort()
  }, [requestId])

  const recommendation = state.status === 'ready' ? state.recommendation : null
  const problem = recommendation?.problem
  const topic = CATEGORIES.find((category) => category.slug === problem?.category)?.title
    ?? problem?.category.replaceAll('-', ' ') ?? ''

  return (
    <section aria-labelledby="practice-next-heading" className="relative z-10">
      <Card className="border-accent-blue/20 p-4 sm:p-6">
        <h2 id="practice-next-heading" className="mb-3 text-xs font-bold uppercase tracking-widest text-accent-blue">
          Practice Next
        </h2>
        {state.status === 'loading' && (
          <p role="status" className="text-sm text-text-secondary">Finding your next problem…</p>
        )}
        {state.status === 'error' && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <p role="alert" className="text-text-secondary">Couldn’t load your recommendation.</p>
            <button type="button" className="cursor-pointer text-accent-blue underline" onClick={() => {
              setState({ status: 'loading' })
              setRequestId((current) => current + 1)
            }}>
              Try again
            </button>
          </div>
        )}
        {state.status === 'ready' && !problem && (
          <p className="text-sm text-text-secondary">
            You’ve seen every available coding problem. <Link to="/review" className="text-accent-blue underline">Review past problems</Link>
          </p>
        )}
        {problem && recommendation && (
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <DifficultyBadge difficulty={problem.difficulty} />
                <span className="text-xs text-text-secondary">{topic} · {problem.estimatedMinutes} min</span>
              </div>
              <h3 className="text-lg font-semibold text-text-primary">{problem.title}</h3>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-text-secondary">
                {explain(recommendation, topic)}
              </p>
            </div>
            <Link
              to={`/problem/${encodeURIComponent(problem.id)}`}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-blue"
            >
              Start practice <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        )}
      </Card>
    </section>
  )
}
