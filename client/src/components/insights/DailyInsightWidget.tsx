import React, { useState, useEffect } from 'react'
import { BookOpen, CheckCircle2, Flame } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Article } from '@/types/article'
import { GlareHover } from '@/components/bits'
import { Card } from '@/components/ui/Card'
import { useProgressStore } from '@/store/useProgressStore'

export const DailyInsightWidget: React.FC = () => {
  const navigate = useNavigate()
  const [daily, setDaily] = useState<{ article: Article; isRead: boolean } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const readingStreak = useProgressStore((state) => state.readingStreak)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/articles/daily', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch daily insight')
        return res.json() as Promise<{ data: { article: Article; isRead: boolean } }>
      })
      .then((json) => {
        if (!controller.signal.aborted) {
          setDaily(json.data)
          setIsLoading(false)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [])

  if (isLoading || !daily) return null

  return (
    <Card
      spotlightColor="#9b7bff"
      onClick={() => navigate(`/insights/${daily.article.id}`)}
      className="p-5 sm:p-6 group flex flex-col justify-between"
    >
      <div className="pointer-events-none absolute top-0 right-0 -mr-20 -mt-20 h-44 w-44 rounded-full bg-accent-purple/15 blur-[55px]" />
      <div className="flex items-center justify-between mb-4 relative z-10">
        <div className="flex items-center gap-2">
          <div className="grid h-6 w-6 place-items-center rounded-lg border border-accent-purple/25 bg-accent-purple/10 text-accent-purple">
            <BookOpen size={13} />
          </div>
          <span className="text-[10px] font-bold text-accent-purple uppercase tracking-[0.18em] font-geist">
            Daily Engineering Insight
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-purple/10 border border-accent-purple/25">
          <Flame size={12} className="text-accent-purple fill-accent-purple/30" />
          <span className="text-[10px] font-bold text-accent-purple font-geist tnum">
            {readingStreak}D STREAK
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 relative z-10">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[9px] font-bold uppercase tracking-wider font-geist px-2 py-0.5 rounded-full bg-accent-purple/10 text-accent-purple border border-accent-purple/25">
              {daily.article.company}
            </span>
            <span className="text-foreground-muted text-[10px] font-bold font-geist">
              {daily.article.estimatedReadingTime} min read
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight font-display truncate group-hover:text-accent-purple transition-colors">
            {daily.article.title}
          </h3>
        </div>

        <div className="shrink-0 flex items-center">
          {daily.isRead ? (
            <div className="flex items-center gap-1.5 text-accent-green bg-accent-green/10 px-3.5 py-1.5 rounded-full border border-accent-green/25 font-geist">
              <CheckCircle2 size={14} />
              <span className="text-[10px] font-bold uppercase tracking-wider">Read</span>
            </div>
          ) : (
            <GlareHover
              width="auto"
              height="auto"
              background="#9b7bff"
              borderRadius="999px"
              borderColor="rgba(255,255,255,0.18)"
              glareColor="#ffffff"
              glareOpacity={0.35}
              variant="streak"
              className="text-white text-[10px] font-bold uppercase tracking-widest px-4 py-2 shadow-[0_0_20px_-4px_rgba(155,123,255,0.55)] font-geist"
            >
              Read Insight →
            </GlareHover>
          )}
        </div>
      </div>
    </Card>
  )
}
