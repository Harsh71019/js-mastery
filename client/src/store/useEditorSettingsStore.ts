import { create } from 'zustand'

export type EditorFontSize = 12 | 13 | 14 | 15 | 16 | 18 | 20 | 22 | 24
export type EditorTabSize = 2 | 4
export type EditorKeyBindings = 'normal' | 'vim'

export const EDITOR_FONT_SIZES: readonly EditorFontSize[] = [12, 13, 14, 15, 16, 18, 20, 22, 24]
export const EDITOR_TAB_SIZES: readonly EditorTabSize[] = [2, 4]

export interface EditorSettings {
  readonly fontSize: EditorFontSize
  readonly tabSize: EditorTabSize
  readonly keyBindings: EditorKeyBindings
  readonly relativeLineNumbers: boolean
  readonly wordWrap: boolean
  readonly intellisense: boolean
  readonly mentorFeatures: boolean
  readonly celebrationAnimation: boolean
}

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  fontSize: 14,
  tabSize: 2,
  keyBindings: 'normal',
  relativeLineNumbers: false,
  wordWrap: true,
  intellisense: false,
  mentorFeatures: true,
  celebrationAnimation: true,
}

const STORAGE_KEY = 'js-mastery-editor-settings-v1'

function readStored(): EditorSettings {
  if (typeof window === 'undefined') return DEFAULT_EDITOR_SETTINGS
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_EDITOR_SETTINGS
    const parsed = JSON.parse(raw) as Partial<EditorSettings>

    const fontSize = EDITOR_FONT_SIZES.includes(parsed.fontSize as EditorFontSize)
      ? (parsed.fontSize as EditorFontSize)
      : DEFAULT_EDITOR_SETTINGS.fontSize

    const tabSize = EDITOR_TAB_SIZES.includes(parsed.tabSize as EditorTabSize)
      ? (parsed.tabSize as EditorTabSize)
      : DEFAULT_EDITOR_SETTINGS.tabSize

    const keyBindings: EditorKeyBindings =
      parsed.keyBindings === 'vim' || parsed.keyBindings === 'normal'
        ? parsed.keyBindings
        : DEFAULT_EDITOR_SETTINGS.keyBindings

    return {
      fontSize,
      tabSize,
      keyBindings,
      relativeLineNumbers:
        typeof parsed.relativeLineNumbers === 'boolean'
          ? parsed.relativeLineNumbers
          : DEFAULT_EDITOR_SETTINGS.relativeLineNumbers,
      wordWrap:
        typeof parsed.wordWrap === 'boolean'
          ? parsed.wordWrap
          : DEFAULT_EDITOR_SETTINGS.wordWrap,
      intellisense:
        typeof parsed.intellisense === 'boolean'
          ? parsed.intellisense
          : DEFAULT_EDITOR_SETTINGS.intellisense,
      mentorFeatures:
        typeof parsed.mentorFeatures === 'boolean'
          ? parsed.mentorFeatures
          : DEFAULT_EDITOR_SETTINGS.mentorFeatures,
      celebrationAnimation:
        typeof parsed.celebrationAnimation === 'boolean'
          ? parsed.celebrationAnimation
          : DEFAULT_EDITOR_SETTINGS.celebrationAnimation,
    }
  } catch {
    return DEFAULT_EDITOR_SETTINGS
  }
}

function writeStored(settings: EditorSettings): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Ignore storage errors in restricted environments
  }
}

interface EditorSettingsState extends EditorSettings {
  setFontSize: (fontSize: EditorFontSize) => void
  setTabSize: (tabSize: EditorTabSize) => void
  setKeyBindings: (keyBindings: EditorKeyBindings) => void
  setRelativeLineNumbers: (enabled: boolean) => void
  setWordWrap: (enabled: boolean) => void
  setIntellisense: (enabled: boolean) => void
  setMentorFeatures: (enabled: boolean) => void
  setCelebrationAnimation: (enabled: boolean) => void
  resetSettings: () => void
}

const initial = readStored()

function extractSettings(state: EditorSettingsState): EditorSettings {
  return {
    fontSize: state.fontSize,
    tabSize: state.tabSize,
    keyBindings: state.keyBindings,
    relativeLineNumbers: state.relativeLineNumbers,
    wordWrap: state.wordWrap,
    intellisense: state.intellisense,
    mentorFeatures: state.mentorFeatures,
    celebrationAnimation: state.celebrationAnimation,
  }
}

export const useEditorSettingsStore = create<EditorSettingsState>((set, get) => ({
  ...initial,

  setFontSize: (fontSize) => {
    set({ fontSize })
    writeStored({ ...extractSettings(get()), fontSize })
  },

  setTabSize: (tabSize) => {
    set({ tabSize })
    writeStored({ ...extractSettings(get()), tabSize })
  },

  setKeyBindings: (keyBindings) => {
    set({ keyBindings })
    writeStored({ ...extractSettings(get()), keyBindings })
  },

  setRelativeLineNumbers: (relativeLineNumbers) => {
    set({ relativeLineNumbers })
    writeStored({ ...extractSettings(get()), relativeLineNumbers })
  },

  setWordWrap: (wordWrap) => {
    set({ wordWrap })
    writeStored({ ...extractSettings(get()), wordWrap })
  },

  setIntellisense: (intellisense) => {
    set({ intellisense })
    writeStored({ ...extractSettings(get()), intellisense })
  },

  setMentorFeatures: (mentorFeatures) => {
    set({ mentorFeatures })
    writeStored({ ...extractSettings(get()), mentorFeatures })
  },

  setCelebrationAnimation: (celebrationAnimation) => {
    set({ celebrationAnimation })
    writeStored({ ...extractSettings(get()), celebrationAnimation })
  },

  resetSettings: () => {
    set({ ...DEFAULT_EDITOR_SETTINGS })
    writeStored(DEFAULT_EDITOR_SETTINGS)
  },
}))
