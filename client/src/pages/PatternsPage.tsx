import React from 'react'
import { RefreshCw } from 'lucide-react'
import { usePatterns } from '@/hooks/usePatterns'
import { PatternCard } from '@/components/patterns/PatternCard'
import { PageContainer } from '@/components/ui/PageContainer'
import { Button } from '@/components/ui/Button'
import { AnimatedListItem, BlurText, ShinyText } from '@/components/bits'

export const PatternsPage = (): React.JSX.Element => {
  const { patterns, isLoading, error } = usePatterns()

  if (isLoading) {
    return (
      <PageContainer className="flex flex-col gap-10 relative">
        <div className="flex items-center justify-between px-1 opacity-20">
          <div className="h-4 w-48 border border-dashed border-line-strong rounded-full animate-pulse" />
          <div className="h-4 w-32 border border-dashed border-line-strong rounded-full animate-pulse" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="glass-card h-48 rounded-2xl animate-pulse" />
          ))}
        </div>
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] relative">
        <div role="alert" className="glass-card border-accent-red/25 rounded-3xl px-10 py-8 text-center flex flex-col items-center gap-4 max-w-sm">
          <p className="text-accent-red font-bold font-geist uppercase tracking-widest text-xs">
            Pattern Library Error
          </p>
          <p className="text-foreground-muted text-xs leading-relaxed">
            {error}
          </p>
          <Button type="button" variant="secondary" size="sm" onClick={() => window.location.reload()}>
            <RefreshCw size={13} />
            <span>Retry</span>
          </Button>
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="flex flex-col gap-8 relative pb-20">
      <div className="flex flex-col gap-1 px-1 relative z-10">
        <div className="flex items-center justify-between gap-4">
          <ShinyText
            text="PATTERN ARCHITECTURE LIBRARY"
            className="font-geist text-[10px] font-bold uppercase tracking-[0.24em]"
          />
          <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 text-[10px] font-bold text-foreground-muted uppercase font-geist whitespace-nowrap">
            Status: Logic_Indexed
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          <BlurText text="Patterns" />
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 relative z-10">
        {patterns.map((pattern, index) => (
          <AnimatedListItem key={pattern.tag} index={index}>
            <PatternCard pattern={pattern} />
          </AnimatedListItem>
        ))}
      </div>
    </PageContainer>
  )
}
