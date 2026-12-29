import React from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Flame } from 'lucide-react'
import { BorderGlow, GradientText } from '@/components/bits'
import { Button } from '@/components/ui/Button'

interface DailyCompleteCardProps {
  readonly problemId: string
  readonly dailyStreak: number
}

export const DailyCompleteCard = ({ problemId, dailyStreak }: DailyCompleteCardProps): React.JSX.Element => {
  const navigate = useNavigate()

  return (
    <BorderGlow glowColor="#2dd4a0" className="overflow-hidden">
      <div className="pointer-events-none absolute top-0 right-0 -mr-20 -mt-20 h-64 w-64 rounded-full bg-accent-green/15 blur-[60px]" />

      <div className="p-6 sm:p-10 flex flex-col items-center gap-5 sm:gap-6 text-center relative z-10">
        <div className="grid h-14 w-14 sm:h-16 sm:w-16 place-items-center rounded-2xl bg-accent-green/12 border border-accent-green/30 text-accent-green shadow-[0_0_24px_rgba(45,212,160,0.3)]">
          <CheckCircle2 size={32} className="sm:scale-110" />
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight">
            <GradientText colors={['#2dd4a0', '#4f8dff', '#2dd4a0']} animationSpeed={5}>
              Objective Verified
            </GradientText>
          </h2>
          <p className="text-foreground-muted text-xs sm:text-sm max-w-sm leading-relaxed">
            Today's daily synchronization is complete. Return tomorrow to maintain your sequence streak.
          </p>
        </div>

        {dailyStreak > 0 && (
          <div className="flex items-center gap-2 bg-accent-amber/10 border border-accent-amber/25 rounded-full px-4 sm:px-5 py-2 shadow-[0_0_15px_-3px_rgba(255,179,71,0.2)]">
            <Flame size={16} className="text-accent-amber fill-accent-amber/30 animate-pulse" />
            <span className="text-accent-amber text-xs sm:text-sm font-bold font-geist tracking-wide tnum">
              {dailyStreak} DAY STREAK MAINTAINED
            </span>
          </div>
        )}

        <div className="pt-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/problem/${problemId}`)}
            className="font-geist text-xs uppercase tracking-wider"
          >
            Review Solution Code →
          </Button>
        </div>
      </div>
    </BorderGlow>
  )
}
