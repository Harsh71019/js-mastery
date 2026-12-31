import React, { useEffect, useRef, useState } from 'react'
import { Palette, RotateCcw, Check } from 'lucide-react'
import {
  ACCENT_PRESET_OPTIONS,
  useAppearanceStore,
} from '@/store/useAppearanceStore'

interface AppearancePopoverProps {
  readonly placement?: 'bottom-right' | 'top-left'
  readonly compact?: boolean
}

export const AppearancePopover = ({
  placement = 'bottom-right',
  compact = false,
}: AppearancePopoverProps): React.JSX.Element => {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const accent = useAppearanceStore((s) => s.accent)
  const cardOpacity = useAppearanceStore((s) => s.cardOpacity)
  const setAccent = useAppearanceStore((s) => s.setAccent)
  const setCardOpacity = useAppearanceStore((s) => s.setCardOpacity)
  const resetAppearance = useAppearanceStore((s) => s.resetAppearance)

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (event: MouseEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Customize appearance"
        title="Appearance"
        className={`grid ${compact ? 'h-8 w-8' : 'h-10 w-10 lg:h-8 lg:w-8'} place-items-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          open
            ? 'border-accent/60 bg-accent/10 text-accent'
            : 'border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground'
        }`}
      >
        <Palette size={compact ? 14 : 15} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Appearance settings"
          className={`absolute z-50 w-68 max-w-[calc(100vw-1.5rem)] rounded-lg border border-line-strong bg-surface-elevated p-3.5 shadow-xl ${
            placement === 'top-left' ? 'left-0 bottom-10' : 'right-0 top-11 lg:top-10'
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-accent" />
              <span className="font-geist text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground">
                Appearance
              </span>
            </div>
            <button
              type="button"
              onClick={resetAppearance}
              title="Reset to defaults"
              className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-1 lg:px-2 lg:py-0.5 font-geist text-[10px] font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground cursor-pointer"
            >
              <RotateCcw size={10} aria-hidden="true" />
              Reset
            </button>
          </div>

          {/* Accent Picker */}
          <div className="mb-3.5">
            <span className="mb-2 block font-geist text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-muted">
              Accent
            </span>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-2.5 py-2">
              {ACCENT_PRESET_OPTIONS.map((option) => {
                const active = option.id === accent
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setAccent(option.id)}
                    aria-label={`${option.label} accent`}
                    aria-pressed={active}
                    title={option.label}
                    className={`grid h-8 w-8 lg:h-7 lg:w-7 place-items-center rounded-full border transition-opacity cursor-pointer ${
                      active
                        ? 'border-white ring-2 ring-white/25'
                        : 'border-white/15 opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: option.swatch }}
                  >
                    {active && <Check size={12} className="text-black" strokeWidth={3} />}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Panel Opacity Slider */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="card-opacity-slider"
                className="font-geist text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-muted"
              >
                Panel Opacity
              </label>
              <span className="font-geist text-[11px] font-semibold text-foreground tnum">
                {cardOpacity}%
              </span>
            </div>
            <input
              id="card-opacity-slider"
              type="range"
              min={40}
              max={100}
              step={2}
              value={cardOpacity}
              onChange={(e) => setCardOpacity(Number(e.target.value))}
              className="range-slider"
              style={
                {
                  '--control-value': cardOpacity,
                  '--attr-min': 40,
                  '--attr-max': 100,
                } as React.CSSProperties
              }
            />
          </div>
        </div>
      )}
    </div>
  )
}
