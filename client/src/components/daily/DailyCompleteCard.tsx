import React from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Flame } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface DailyCompleteCardProps {
  readonly problemId: string
  readonly dailyStreak: number
}

export const DailyCompleteCard = ({ problemId, dailyStreak }: DailyCompleteCardProps): React.JSX.Element => {
  const navigate = useNavigate()

  return (
    <div className="rounded-xl border border-line bg-panel overflow-hidden">
      <div className="p-6 sm:p-8 flex flex-col items-center gap-4 sm:gap-5 text-center">
        <div className="grid h-12 w-12 place-items-center rounded-lg bg-accent-green/10 border border-accent-green/25 text-accent-green">
          <CheckCircle2 size={26} />
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-xl sm:text-2xl font-bold font-display text-foreground tracking-tight">
            Challenge Complete
          </h2>
          <p className="text-foreground-muted text-sm max-w-sm leading-relaxed">
            Today&apos;s daily challenge is done. Come back tomorrow to keep your streak going.
          </p>
        </div>

        {dailyStreak > 0 && (
          <div className="flex items-center gap-2 bg-accent-amber/10 border border-accent-amber/25 rounded-md px-3.5 py-1.5">
            <Flame size={15} className="text-accent-amber fill-accent-amber/30" />
            <span className="text-accent-amber text-xs font-semibold tnum">
              {dailyStreak} day streak maintained
            </span>
          </div>
        )}

        <div className="pt-1">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/problem/${problemId}`)}
            className="text-xs font-medium rounded-md"
          >
            Review Solution Code →
          </Button>
        </div>
      </div>
    </div>
  )
}
