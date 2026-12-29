import React, { useEffect, useRef, useState } from 'react'
import { Palette, RotateCcw, Check } from 'lucide-react'
import {
  ACCENT_PRESET_OPTIONS,
  AURORA_PRESET_OPTIONS,
  useAppearanceStore,
} from '@/store/useAppearanceStore'

export const AppearancePopover = (): React.JSX.Element => {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const auroraPreset = useAppearanceStore((s) => s.auroraPreset)
  const accent = useAppearanceStore((s) => s.accent)
  const cardOpacity = useAppearanceStore((s) => s.cardOpacity)
  const setAuroraPreset = useAppearanceStore((s) => s.setAuroraPreset)
  const setAccent = useAppearanceStore((s) => s.setAccent)
  const setCardOpacity = useAppearanceStore((s) => s.setCardOpacity)
  const resetAppearance = useAppearanceStore((s) => s.resetAppearance)

  useEffect(() => {
    if (!open) return
    popoverRef.current?.focus()

    const handleClickOutside = (event: MouseEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  const handleContainerBlur = (event: React.FocusEvent<HTMLDivElement>): void => {
    if (!open) return
    const nextFocus = event.relatedTarget as Node | null
    if (nextFocus && containerRef.current && !containerRef.current.contains(nextFocus)) {
      setOpen(false)
    }
  }

  return (
    <div ref={containerRef} onBlur={handleContainerBlur} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Customize appearance"
        title="Appearance (Aurora, Accent, Glass)"
        className={`grid h-9 w-9 place-items-center rounded-full border transition-all duration-200 cursor-pointer active-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          open
            ? 'border-accent/60 bg-accent/15 text-accent shadow-glow-sm'
            : 'border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground'
        }`}
      >
        <Palette size={15} aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={popoverRef}
          tabIndex={-1}
          role="dialog"
          aria-label="Appearance settings"
          className="glass-card animate-popover-in absolute right-0 top-11 z-50 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl p-4 shadow-2xl focus:outline-none"
        >
          <div className="mb-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-accent shadow-glow-sm" />
              <span className="font-geist text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
                Appearance
              </span>
            </div>
            <button
              type="button"
              onClick={resetAppearance}
              title="Reset to defaults"
              className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 font-geist text-[10px] font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground cursor-pointer"
            >
              <RotateCcw size={10} aria-hidden="true" />
              Reset
            </button>
          </div>

          {/* Aurora Sky Picker */}
          <div className="mb-4">
            <span className="mb-2 block font-geist text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-muted">
              Aurora Sky
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {AURORA_PRESET_OPTIONS.map((option) => {
                const active = option.id === auroraPreset
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setAuroraPreset(option.id)}
                    aria-pressed={active}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-accent/60 bg-surface-elevated/90 text-foreground shadow-glow-sm'
                        : 'border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/20"
                      style={{
                        background: `linear-gradient(135deg, ${option.stops[0]}, ${option.stops[1]}, ${option.stops[2]})`,
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-[11px] font-medium">{option.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Accent Picker */}
          <div className="mb-4">
            <span className="mb-2 block font-geist text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-muted">
              Accent
            </span>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/40 px-2.5 py-2">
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
                    className={`grid h-7 w-7 place-items-center rounded-full border transition-transform cursor-pointer ${
                      active
                        ? 'scale-110 border-white shadow-sm'
                        : 'border-white/15 opacity-80 hover:scale-105 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: option.swatch }}
                  >
                    {active && <Check size={12} className="text-black" strokeWidth={3} />}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Card Opacity Slider */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="card-opacity-slider"
                className="font-geist text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-muted"
              >
                Glass Opacity
              </label>
              <span className="font-geist text-[11px] font-bold text-foreground tnum">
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
