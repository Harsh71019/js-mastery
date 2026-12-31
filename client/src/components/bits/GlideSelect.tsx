'use client'

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

export interface GlideSelectOption {
  value: string
  label: ReactNode
  tag?: string
}

export interface GlideSelectProps {
  options?: (string | GlideSelectOption)[]
  value?: string
  defaultValue?: string
  onChange?: (value: string, option: GlideSelectOption) => void
  placeholder?: string
  showTags?: boolean
  accentColor?: string
  surfaceColor?: string
  highlightColor?: string
  textColor?: string
  size?: 'sm' | 'md' | 'lg'
  radius?: number
  menuWidth?: number
  placement?: 'top' | 'bottom'
  align?: 'left' | 'right'
  popDuration?: number
  glideDuration?: number
  rememberPosition?: boolean
  disabled?: boolean
  ariaLabel?: string
  className?: string
}

const SIZES: Record<string, { chip: number; row: number; font: number }> = {
  sm: { chip: 32, row: 28, font: 12 },
  md: { chip: 38, row: 34, font: 13 },
  lg: { chip: 44, row: 40, font: 14 },
}

const MENU_GAP = 4
const DEFAULT_OPTIONS: (string | GlideSelectOption)[] = ['One', 'Two', 'Three']

const norm = (o: string | GlideSelectOption): GlideSelectOption =>
  typeof o === 'string' ? { value: o, label: o } : o

const textOf = (it: GlideSelectOption): string =>
  typeof it.label === 'string' ? it.label : it.value

const typeaheadIndex = (items: GlideSelectOption[], from: number, ch: string): number => {
  const c = ch.toLowerCase()
  const n = items.length
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n
    if (textOf(items[i]).toLowerCase().startsWith(c)) return i
  }
  return from
}

const GlideSelect: React.FC<GlideSelectProps> = ({
  options = DEFAULT_OPTIONS,
  value,
  defaultValue,
  onChange,
  placeholder = 'Select…',
  showTags = true,
  accentColor = 'var(--color-accent)',
  surfaceColor = 'var(--color-panel)',
  highlightColor = 'var(--color-surface-elevated)',
  textColor = 'var(--color-foreground)',
  size = 'md',
  radius = 8,
  menuWidth = 176,
  placement = 'bottom',
  align = 'left',
  disabled = false,
  ariaLabel = 'Select',
  className = '',
}) => {
  const items = options.map(norm)
  const [inner, setInner] = useState(defaultValue ?? '')
  const current = value ?? inner
  const selected = items.findIndex((it) => it.value === current)
  const [openState, setOpenState] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: menuWidth,
  })
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const S = SIZES[size] ?? SIZES.md
  const controlRadius = Math.min(radius, 12)

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current
    const el = menuRef.current
    if (!trigger) return
    const r = trigger.getBoundingClientRect()
    const width = Math.max(menuWidth, Math.ceil(r.width))
    const measuredHeight = el
      ? Math.min(el.scrollHeight + 8, 288)
      : Math.min(items.length * S.row + 10, 288)
    const need = measuredHeight + MENU_GAP
    const nextSide: 'top' | 'bottom' =
      placement === 'bottom' && r.bottom + need > window.innerHeight && r.top - need >= 0
        ? 'top'
        : placement === 'top' && r.top - need < 0 && r.bottom + need <= window.innerHeight
          ? 'bottom'
          : placement

    const rawLeft = align === 'right' ? r.right - width : r.left
    const clampedLeft = Math.max(8, Math.min(rawLeft, window.innerWidth - width - 8))
    const top =
      nextSide === 'bottom' ? r.bottom + MENU_GAP : Math.max(8, r.top - MENU_GAP - measuredHeight)
    setMenuPos({ top, left: clampedLeft, width })
  }, [align, items.length, menuWidth, placement, S.row])

  useLayoutEffect(() => {
    if (!openState) return
    updateMenuPosition()
  }, [openState, updateMenuPosition])

  useEffect(() => {
    if (!openState) return undefined
    const onViewportChange = (e?: Event): void => {
      if (
        e?.target &&
        menuRef.current &&
        (e.target === menuRef.current || menuRef.current.contains(e.target as Node))
      ) {
        return
      }
      updateMenuPosition()
    }
    const onDown = (e: PointerEvent): void => {
      const target = e.target as Node
      const inRoot = rootRef.current?.contains(target) ?? false
      const inMenu = menuRef.current?.contains(target) ?? false
      if (!inRoot && !inMenu) {
        setOpenState(false)
        setActive(null)
      }
    }
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
    document.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange, true)
      document.removeEventListener('pointerdown', onDown, true)
    }
  }, [openState, updateMenuPosition])

  useEffect(() => {
    if (disabled && openState) {
      setOpenState(false)
      setActive(null)
    }
  }, [disabled, openState])

  const openMenu = (): void => {
    if (disabled || !items.length) return
    setActive(selected >= 0 ? selected : 0)
    setOpenState(true)
  }

  const closeMenu = (): void => {
    setOpenState(false)
    setActive(null)
  }

  const pick = (i: number): void => {
    const it = items[i]
    if (!it) {
      closeMenu()
      return
    }
    if (it.value !== current) {
      if (value === undefined) setInner(it.value)
      onChange?.(it.value, it)
    }
    closeMenu()
    triggerRef.current?.focus({ preventScroll: true })
  }

  const onTriggerKey = (e: React.KeyboardEvent<HTMLButtonElement>): void => {
    const k = e.key
    const n = items.length
    const cur = active ?? Math.max(0, selected)
    if (!openState) {
      if (k === 'Enter' || k === ' ' || k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault()
        openMenu()
      }
      return
    }
    const go = (i: number): void => {
      e.preventDefault()
      setActive(Math.min(n - 1, Math.max(0, i)))
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      go(active === null ? cur : cur + (k === 'ArrowDown' ? 1 : -1))
    } else if (k === 'Home' || k === 'End') {
      go(k === 'Home' ? 0 : n - 1)
    } else if (k === 'Enter' || k === ' ') {
      e.preventDefault()
      pick(cur)
    } else if (k === 'Escape' || k === 'Tab') {
      if (k === 'Escape') e.preventDefault()
      closeMenu()
    } else if (k.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      go(typeaheadIndex(items, cur, k))
    }
  }

  const cssVars = {
    '--gs-accent': accentColor,
    '--gs-surface': surfaceColor,
    '--gs-highlight': highlightColor,
    '--gs-text': textColor,
    '--gs-radius': `${controlRadius}px`,
    '--gs-chip': `${S.chip}px`,
    '--gs-row': `${S.row}px`,
    '--gs-font': `${S.font}px`,
    '--gs-menu-w': `${menuPos.width}px`,
  } as CSSProperties

  const menuPortal =
    openState && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            className="fixed z-[200] max-h-72 overflow-y-auto border border-line p-1 shadow-[0_4px_16px_rgba(0,0,0,0.45)] [width:var(--gs-menu-w)] [border-radius:var(--gs-radius)] [background:var(--gs-surface)]"
            style={{
              ...cssVars,
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
            }}
          >
            <div
              id={`${id}-list`}
              role="listbox"
              aria-label={ariaLabel}
              className="grid gap-0.5"
            >
              {items.map((it, i) => {
                const isSelected = i === selected
                const isHighlighted = i === active
                return (
                  <div
                    key={it.value}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(i)}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 select-none transition-colors duration-100 [height:var(--gs-row)] [font-size:var(--gs-font)] [color:var(--gs-text)]"
                    style={{
                      backgroundColor: isHighlighted || isSelected ? highlightColor : 'transparent',
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{it.label}</span>
                    {showTags && it.tag ? (
                      <span className="shrink-0 rounded border border-line bg-surface-muted px-1.5 py-0.5 leading-none text-foreground-muted [font-size:calc(var(--gs-font)_-_2px)]">
                        {it.tag}
                      </span>
                    ) : null}
                    <span
                      className={`inline-flex shrink-0 ${isSelected ? 'visible' : 'invisible'}`}
                      style={{ color: accentColor }}
                      aria-hidden="true"
                    >
                      <Check size={14} strokeWidth={2.25} />
                    </span>
                  </div>
                )
              })}
            </div>
          </div>,
          document.body,
        )
      : null

  return (
    <div
      ref={rootRef}
      className={`relative inline-block ${disabled ? 'opacity-50' : ''} ${className}`.trim()}
      data-size={size}
      data-disabled={disabled ? '' : undefined}
      style={cssVars}
    >
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={openState}
        aria-controls={`${id}-list`}
        aria-activedescendant={active !== null ? `${id}-${active}` : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        className="inline-flex min-w-[min(140px,var(--gs-menu-w))] cursor-pointer items-center justify-between gap-2 border border-line px-3 font-medium leading-none outline-none transition-colors duration-150 select-none hover:border-line-strong hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default [height:var(--gs-chip)] [border-radius:var(--gs-radius)] [background:var(--gs-surface)] [color:var(--gs-text)] [font-size:var(--gs-font)]"
        onClick={() => {
          if (openState) closeMenu()
          else openMenu()
        }}
        onKeyDown={onTriggerKey}
      >
        <span className={selected < 0 ? 'truncate text-foreground-muted' : 'truncate'}>
          {selected >= 0 ? items[selected].label : placeholder}
        </span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className={`shrink-0 text-foreground-muted transition-transform duration-150 ${
            openState ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      {menuPortal}
    </div>
  )
}

export default GlideSelect
