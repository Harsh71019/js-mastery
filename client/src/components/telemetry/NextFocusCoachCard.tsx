import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, ArrowRight, AlertTriangle, Compass } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { SectionHeader } from '@/components/ui/SectionHeader'
import type { CoachRecommendation } from '@/hooks/useTelemetryDashboard'

interface NextFocusCoachCardProps {
  readonly recommendations: readonly CoachRecommendation[]
}

const severityStyle = (severity: CoachRecommendation['severity']) => {
  if (severity === 'high') {
    return {
      border: 'border-accent-red/30 bg-accent-red/[0.04]',
      badge: 'text-accent-red bg-accent-red/15 border-accent-red/30',
      label: 'Priority',
    }
  }
  if (severity === 'medium') {
    return {
      border: 'border-accent-amber/30 bg-accent-amber/[0.04]',
      badge: 'text-accent-amber bg-accent-amber/15 border-accent-amber/30',
      label: 'Tune-Up',
    }
  }
  return {
    border: 'border-accent-blue/30 bg-accent-blue/[0.04]',
    badge: 'text-accent-blue bg-accent-blue/15 border-accent-blue/30',
    label: 'Opportunity',
  }
}

export const NextFocusCoachCard = ({
  recommendations,
}: NextFocusCoachCardProps): React.JSX.Element | null => {
  const navigate = useNavigate()

  if (recommendations.length === 0) return null

  return (
    <section className="flex flex-col gap-3 relative z-10">
      <SectionHeader
        icon={<Compass size={16} />}
        title="Next Focus Coach"
        accent="purple"
        meta="Auto-generated from your telemetry"
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {recommendations.map((rec) => {
          const tone = severityStyle(rec.severity)
          return (
            <Card key={rec.id} className={`p-4 flex flex-col justify-between gap-3 border ${tone.border}`}>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider font-geist ${tone.badge}`}
                  >
                    {rec.severity === 'high' ? <AlertTriangle size={10} /> : <Sparkles size={10} />}
                    {tone.label}
                  </span>
                </div>
                <h3 className="text-xs font-bold text-text-primary leading-snug">{rec.title}</h3>
                <p className="text-[11px] text-text-secondary leading-relaxed">{rec.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate(rec.actionPath)}
                className="self-start inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-text-primary transition-colors cursor-pointer font-geist"
              >
                <span>{rec.actionLabel}</span>
                <ArrowRight size={11} />
              </button>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
