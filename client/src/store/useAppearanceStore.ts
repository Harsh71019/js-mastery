import { create } from 'zustand'

export type AccentPresetId = 'ocean' | 'indigo' | 'violet' | 'emerald' | 'amber'

export interface AccentPresetOption {
  readonly id: AccentPresetId
  readonly label: string
  readonly swatch: string
}

export const ACCENT_PRESET_OPTIONS: readonly AccentPresetOption[] = [
  { id: 'ocean', label: 'Ocean', swatch: '#4f8dff' },
  { id: 'indigo', label: 'Indigo', swatch: '#818cf8' },
  { id: 'violet', label: 'Violet', swatch: '#c084fc' },
  { id: 'emerald', label: 'Emerald', swatch: '#2dd4a0' },
  { id: 'amber', label: 'Amber', swatch: '#fbbf24' },
]

const STORAGE_KEY = 'js-mastery-appearance-v1'
const DEFAULT_ACCENT: AccentPresetId = 'ocean'

interface StoredAppearance {
  accent?: AccentPresetId
}

function readStored(): Required<StoredAppearance> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return { accent: DEFAULT_ACCENT }
    }
    const parsed = JSON.parse(raw) as StoredAppearance
    const validAccent = ACCENT_PRESET_OPTIONS.some((o) => o.id === parsed.accent)
      ? (parsed.accent as AccentPresetId)
      : DEFAULT_ACCENT

    return { accent: validAccent }
  } catch {
    return { accent: DEFAULT_ACCENT }
  }
}

function writeStored(data: Required<StoredAppearance>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function applyAppearanceToDom(accent: AccentPresetId): void {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-accent', accent)
}

interface AppearanceState {
  accent: AccentPresetId
  setAccent: (accent: AccentPresetId) => void
  resetAppearance: () => void
  hydrate: () => void
}

const initial = typeof window !== 'undefined' ? readStored() : { accent: DEFAULT_ACCENT }

export const useAppearanceStore = create<AppearanceState>((set) => ({
  accent: initial.accent,

  setAccent: (accent) => {
    set({ accent })
    applyAppearanceToDom(accent)
    writeStored({ accent })
  },

  resetAppearance: () => {
    set({ accent: DEFAULT_ACCENT })
    applyAppearanceToDom(DEFAULT_ACCENT)
    writeStored({ accent: DEFAULT_ACCENT })
  },

  hydrate: () => {
    const stored = readStored()
    set(stored)
    applyAppearanceToDom(stored.accent)
  },
}))
