import { create } from 'zustand'

export type AuroraPresetId = 'default' | 'emerald' | 'sunset' | 'cyberpunk' | 'crimson' | 'ocean'
export type AccentPresetId = 'ocean' | 'indigo' | 'violet' | 'emerald' | 'amber'

export type AuroraStops = readonly [string, string, string]

export interface AuroraPresetOption {
  readonly id: AuroraPresetId
  readonly label: string
  readonly stops: AuroraStops
}

export interface AccentPresetOption {
  readonly id: AccentPresetId
  readonly label: string
  readonly swatch: string
}

export const AURORA_PRESET_OPTIONS: readonly AuroraPresetOption[] = [
  { id: 'default', label: 'Northern lights', stops: ['#2b4cff', '#13d1a0', '#7b4dff'] },
  { id: 'emerald', label: 'Emerald borealis', stops: ['#059669', '#13d1a0', '#0ea5e9'] },
  { id: 'sunset', label: 'Solar flare', stops: ['#f97316', '#ec4899', '#8b5cf6'] },
  { id: 'cyberpunk', label: 'Neon synth', stops: ['#06b6d4', '#d946ef', '#6366f1'] },
  { id: 'crimson', label: 'Ember sky', stops: ['#e11d48', '#f59e0b', '#7c3aed'] },
  { id: 'ocean', label: 'Deep ocean', stops: ['#1d4ed8', '#06b6d4', '#2dd4bf'] },
]

export const ACCENT_PRESET_OPTIONS: readonly AccentPresetOption[] = [
  { id: 'ocean', label: 'Ocean', swatch: '#4f8dff' },
  { id: 'indigo', label: 'Indigo', swatch: '#818cf8' },
  { id: 'violet', label: 'Violet', swatch: '#c084fc' },
  { id: 'emerald', label: 'Emerald', swatch: '#2dd4a0' },
  { id: 'amber', label: 'Amber', swatch: '#fbbf24' },
]

const STORAGE_KEY = 'js-mastery-appearance-v1'
const DEFAULT_AURORA: AuroraPresetId = 'default'
const DEFAULT_ACCENT: AccentPresetId = 'ocean'
const DEFAULT_CARD_OPACITY = 82

interface StoredAppearance {
  auroraPreset?: AuroraPresetId
  accent?: AccentPresetId
  cardOpacity?: number
}

function readStored(): Required<StoredAppearance> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return {
        auroraPreset: DEFAULT_AURORA,
        accent: DEFAULT_ACCENT,
        cardOpacity: DEFAULT_CARD_OPACITY,
      }
    }
    const parsed = JSON.parse(raw) as StoredAppearance
    const validAurora = AURORA_PRESET_OPTIONS.some((o) => o.id === parsed.auroraPreset)
      ? (parsed.auroraPreset as AuroraPresetId)
      : DEFAULT_AURORA
    const validAccent = ACCENT_PRESET_OPTIONS.some((o) => o.id === parsed.accent)
      ? (parsed.accent as AccentPresetId)
      : DEFAULT_ACCENT
    const validOpacity =
      typeof parsed.cardOpacity === 'number' &&
      Number.isFinite(parsed.cardOpacity) &&
      parsed.cardOpacity >= 40 &&
      parsed.cardOpacity <= 100
        ? Math.round(parsed.cardOpacity)
        : DEFAULT_CARD_OPACITY

    return {
      auroraPreset: validAurora,
      accent: validAccent,
      cardOpacity: validOpacity,
    }
  } catch {
    return {
      auroraPreset: DEFAULT_AURORA,
      accent: DEFAULT_ACCENT,
      cardOpacity: DEFAULT_CARD_OPACITY,
    }
  }
}

function writeStored(data: Required<StoredAppearance>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function applyAppearanceToDom(accent: AccentPresetId, cardOpacity: number): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.setAttribute('data-accent', accent)
  root.setAttribute('data-card-opacity', String(cardOpacity))
  root.style.setProperty('--card-opacity', `${cardOpacity}%`)
}

export function getAuroraStops(presetId: AuroraPresetId): AuroraStops {
  return (
    AURORA_PRESET_OPTIONS.find((option) => option.id === presetId)?.stops ??
    AURORA_PRESET_OPTIONS[0].stops
  )
}

interface AppearanceState {
  auroraPreset: AuroraPresetId
  accent: AccentPresetId
  cardOpacity: number
  setAuroraPreset: (preset: AuroraPresetId) => void
  setAccent: (accent: AccentPresetId) => void
  setCardOpacity: (opacity: number) => void
  resetAppearance: () => void
  hydrate: () => void
}

const initial = typeof window !== 'undefined' ? readStored() : {
  auroraPreset: DEFAULT_AURORA,
  accent: DEFAULT_ACCENT,
  cardOpacity: DEFAULT_CARD_OPACITY,
}

export const useAppearanceStore = create<AppearanceState>((set, get) => ({
  auroraPreset: initial.auroraPreset,
  accent: initial.accent,
  cardOpacity: initial.cardOpacity,

  setAuroraPreset: (auroraPreset) => {
    set({ auroraPreset })
    const { accent, cardOpacity } = get()
    writeStored({ auroraPreset, accent, cardOpacity })
  },

  setAccent: (accent) => {
    set({ accent })
    const { auroraPreset, cardOpacity } = get()
    applyAppearanceToDom(accent, cardOpacity)
    writeStored({ auroraPreset, accent, cardOpacity })
  },

  setCardOpacity: (rawOpacity) => {
    const cardOpacity = Math.min(100, Math.max(40, Math.round(rawOpacity)))
    set({ cardOpacity })
    const { auroraPreset, accent } = get()
    applyAppearanceToDom(accent, cardOpacity)
    writeStored({ auroraPreset, accent, cardOpacity })
  },

  resetAppearance: () => {
    set({
      auroraPreset: DEFAULT_AURORA,
      accent: DEFAULT_ACCENT,
      cardOpacity: DEFAULT_CARD_OPACITY,
    })
    applyAppearanceToDom(DEFAULT_ACCENT, DEFAULT_CARD_OPACITY)
    writeStored({
      auroraPreset: DEFAULT_AURORA,
      accent: DEFAULT_ACCENT,
      cardOpacity: DEFAULT_CARD_OPACITY,
    })
  },

  hydrate: () => {
    const stored = readStored()
    set(stored)
    applyAppearanceToDom(stored.accent, stored.cardOpacity)
  },
}))
