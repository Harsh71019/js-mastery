import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { DifficultyBadge } from '@/components/ui/Badge'
import { BorderGlow, Magnet, StarBorder } from '@/components/bits'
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

const explain = ({ problem, reason }: Recommendation, topic: string): string => {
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

export const PracticeNextCard = (): React.JSX.Element => {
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
      <BorderGlow glowColor="var(--color-accent)" className="p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-lg border border-accent/25 bg-accent/10 text-accent">
            <Sparkles size={13} aria-hidden="true" />
          </span>
          <h2
            id="practice-next-heading"
            className="font-geist text-[11px] font-bold uppercase tracking-[0.18em] text-accent"
          >
            Practice Next
          </h2>
        </div>

        {state.status === 'loading' && (
          <p role="status" className="text-sm text-foreground-muted">
            Finding your next problem…
          </p>
        )}
        {state.status === 'error' && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <p role="alert" className="text-foreground-muted">
              Couldn’t load your recommendation.
            </p>
            <button
              type="button"
              className="cursor-pointer text-accent underline underline-offset-4"
              onClick={() => {
                setState({ status: 'loading' })
                setRequestId((current) => current + 1)
              }}
            >
              Try again
            </button>
          </div>
        )}
        {state.status === 'ready' && !problem && (
          <p className="text-sm text-foreground-muted">
            You’ve seen every available coding problem.{' '}
            <Link to="/review" className="text-accent underline underline-offset-4">
              Review past problems
            </Link>
          </p>
        )}
        {problem && recommendation && (
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <DifficultyBadge difficulty={problem.difficulty} />
                <span className="font-geist text-xs text-foreground-muted">
                  {topic} · {problem.estimatedMinutes} min
                </span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-foreground">
                {problem.title}
              </h3>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted">
                {explain(recommendation, topic)}
              </p>
            </div>
            <Magnet padding={24} magnetStrength={6} wrapperClassName="shrink-0">
              <StarBorder
                as={Link}
                to={`/problem/${encodeURIComponent(problem.id)}`}
                radius={999}
                color="var(--color-accent)"
                trailColor="#9b7bff"
                backgroundColor="var(--color-surface-elevated)"
                textColor="var(--color-foreground)"
                hover="lap"
                clickPulse
                className="active-press min-h-11 shrink-0 px-5 py-2.5 text-sm font-semibold shadow-glow hover:shadow-glow-strong"
              >
                Start practice <ArrowRight size={16} aria-hidden="true" />
              </StarBorder>
            </Magnet>
          </div>
        )}
      </BorderGlow>
    </section>
  )
}
