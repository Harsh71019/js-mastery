import React from 'react'
import { X, RotateCcw, ChevronDown } from 'lucide-react'
import { OverlayDialog } from '@/components/ui/OverlayDialog'
import { Button } from '@/components/ui/Button'
import {
  EDITOR_FONT_SIZES,
  EDITOR_TAB_SIZES,
  useEditorSettingsStore,
  type EditorFontSize,
  type EditorTabSize,
  type EditorKeyBindings,
} from '@/store/useEditorSettingsStore'

interface EditorSettingsModalProps {
  readonly isOpen: boolean
  readonly onClose: () => void
}

interface ToggleSwitchProps {
  readonly id: string
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
  readonly ariaLabel: string
}

const ToggleSwitch = ({
  id,
  checked,
  onChange,
  ariaLabel,
}: ToggleSwitchProps): React.JSX.Element => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#141416] ${
      checked
        ? 'border-accent/60 bg-accent shadow-glow-sm'
        : 'border-white/15 bg-white/10 hover:bg-white/15'
    }`}
  >
    <span
      aria-hidden="true"
      className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
        checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
      }`}
    />
  </button>
)

interface SelectFieldProps {
  readonly id: string
  readonly value: string
  readonly onChange: (value: string) => void
  readonly options: readonly { value: string; label: string }[]
  readonly ariaLabel: string
}

const SelectField = ({
  id,
  value,
  onChange,
  options,
  ariaLabel,
}: SelectFieldProps): React.JSX.Element => (
  <div className="relative shrink-0 w-36">
    <select
      id={id}
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
      className="w-full appearance-none rounded-lg border border-white/12 bg-white/[0.06] px-3 py-1.5 pr-8 text-xs font-medium text-text-primary transition-colors hover:border-white/25 hover:bg-white/[0.09] focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent cursor-pointer"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value} className="bg-[#18181b] text-text-primary">
          {opt.label}
        </option>
      ))}
    </select>
    <ChevronDown
      size={14}
      aria-hidden="true"
      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-tertiary"
    />
  </div>
)

export const EditorSettingsModal = ({
  isOpen,
  onClose,
}: EditorSettingsModalProps): React.JSX.Element | null => {
  const fontSize = useEditorSettingsStore((s) => s.fontSize)
  const tabSize = useEditorSettingsStore((s) => s.tabSize)
  const keyBindings = useEditorSettingsStore((s) => s.keyBindings)
  const relativeLineNumbers = useEditorSettingsStore((s) => s.relativeLineNumbers)
  const wordWrap = useEditorSettingsStore((s) => s.wordWrap)
  const intellisense = useEditorSettingsStore((s) => s.intellisense)
  const mentorFeatures = useEditorSettingsStore((s) => s.mentorFeatures)
  const celebrationAnimation = useEditorSettingsStore((s) => s.celebrationAnimation)

  const setFontSize = useEditorSettingsStore((s) => s.setFontSize)
  const setTabSize = useEditorSettingsStore((s) => s.setTabSize)
  const setKeyBindings = useEditorSettingsStore((s) => s.setKeyBindings)
  const setRelativeLineNumbers = useEditorSettingsStore((s) => s.setRelativeLineNumbers)
  const setWordWrap = useEditorSettingsStore((s) => s.setWordWrap)
  const setIntellisense = useEditorSettingsStore((s) => s.setIntellisense)
  const setMentorFeatures = useEditorSettingsStore((s) => s.setMentorFeatures)
  const setCelebrationAnimation = useEditorSettingsStore((s) => s.setCelebrationAnimation)
  const resetSettings = useEditorSettingsStore((s) => s.resetSettings)

  if (!isOpen) return null

  return (
    <OverlayDialog
      label="Editor Settings"
      onDismiss={onClose}
      dismissOnBackdrop
      className="flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-md max-h-[90dvh] rounded-2xl border border-white/10 bg-[#141416] shadow-2xl flex flex-col overflow-hidden font-geist">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-white/[0.08]">
          <h2 className="text-base font-bold text-text-primary tracking-tight">
            Editor Settings
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={resetSettings}
              title="Reset editor settings to defaults"
              className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-medium text-text-tertiary transition-colors hover:border-white/25 hover:text-text-primary cursor-pointer"
            >
              <RotateCcw size={11} aria-hidden="true" />
              Reset
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor settings"
              className="grid h-8 w-8 place-items-center rounded-lg text-text-tertiary transition-colors hover:bg-white/[0.07] hover:text-text-primary cursor-pointer"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Settings List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 scrollbar-thin">
          {/* Font Size */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <label htmlFor="editor-font-size" className="block text-sm font-semibold text-text-primary">
                Font Size
              </label>
              <p className="text-xs text-text-tertiary mt-0.5">
                Choose the font size of the editor.
              </p>
            </div>
            <SelectField
              id="editor-font-size"
              ariaLabel="Font Size"
              value={String(fontSize)}
              onChange={(val) => setFontSize(Number(val) as EditorFontSize)}
              options={EDITOR_FONT_SIZES.map((s) => ({ value: String(s), label: `${s}px` }))}
            />
          </div>

          {/* Tab Size */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <label htmlFor="editor-tab-size" className="block text-sm font-semibold text-text-primary">
                Tab Size
              </label>
              <p className="text-xs text-text-tertiary mt-0.5">
                Update the default tab size of the editor.
              </p>
            </div>
            <SelectField
              id="editor-tab-size"
              ariaLabel="Tab Size"
              value={String(tabSize)}
              onChange={(val) => setTabSize(Number(val) as EditorTabSize)}
              options={EDITOR_TAB_SIZES.map((s) => ({ value: String(s), label: `${s} Spaces` }))}
            />
          </div>

          {/* Editor Key Bindings */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <label htmlFor="editor-key-bindings" className="block text-sm font-semibold text-text-primary">
                Editor Key Bindings
              </label>
              <p className="text-xs text-text-tertiary mt-0.5">
                Switch to Vim key bindings.
              </p>
            </div>
            <SelectField
              id="editor-key-bindings"
              ariaLabel="Editor Key Bindings"
              value={keyBindings}
              onChange={(val) => setKeyBindings(val as EditorKeyBindings)}
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'vim', label: 'Vim' },
              ]}
            />
          </div>

          <div className="h-px bg-white/[0.06]" />

          {/* Relative Line Numbers */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <label htmlFor="editor-relative-lines" className="block text-sm font-semibold text-text-primary">
                Relative Line Numbers
              </label>
              <p className="text-xs text-text-tertiary mt-0.5">
                Show line numbers relative to the cursor (useful for Vim motions).
              </p>
            </div>
            <ToggleSwitch
              id="editor-relative-lines"
              checked={relativeLineNumbers}
              onChange={setRelativeLineNumbers}
              ariaLabel="Toggle Relative Line Numbers"
            />
          </div>

          {/* Word Wrap */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <label htmlFor="editor-word-wrap" className="block text-sm font-semibold text-text-primary">
                Word Wrap
              </label>
              <p className="text-xs text-text-tertiary mt-0.5">
                Wrap long lines to fit within the editor.
              </p>
            </div>
            <ToggleSwitch
              id="editor-word-wrap"
              checked={wordWrap}
              onChange={setWordWrap}
              ariaLabel="Toggle Word Wrap"
            />
          </div>

          {/* IntelliSense */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <label htmlFor="editor-intellisense" className="block text-sm font-semibold text-text-primary">
                IntelliSense
              </label>
              <p className="text-xs text-text-tertiary mt-0.5">
                Code completions and language-specific error highlighting.
              </p>
            </div>
            <ToggleSwitch
              id="editor-intellisense"
              checked={intellisense}
              onChange={setIntellisense}
              ariaLabel="Toggle IntelliSense"
            />
          </div>

          {/* Mentor & Hints */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <label htmlFor="editor-mentor-features" className="block text-sm font-semibold text-text-primary">
                JS Mentor &amp; Hints
              </label>
              <p className="text-xs text-text-tertiary mt-0.5">
                Show JS Mentor analysis and code skeleton hint buttons.
              </p>
            </div>
            <ToggleSwitch
              id="editor-mentor-features"
              checked={mentorFeatures}
              onChange={setMentorFeatures}
              ariaLabel="Toggle JS Mentor and Hints"
            />
          </div>

          {/* Celebration Animation */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <label htmlFor="editor-celebration" className="block text-sm font-semibold text-text-primary">
                Celebration Animation
              </label>
              <p className="text-xs text-text-tertiary mt-0.5">
                Show celebration animation on accepted submissions.
              </p>
            </div>
            <ToggleSwitch
              id="editor-celebration"
              checked={celebrationAnimation}
              onChange={setCelebrationAnimation}
              ariaLabel="Toggle Celebration Animation"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-center px-5 py-3.5 border-t border-white/[0.08] bg-white/[0.02]">
          <Button
            variant="secondary"
            size="sm"
            onClick={onClose}
            className="px-6 text-xs font-semibold"
          >
            Close
          </Button>
        </div>
      </div>
    </OverlayDialog>
  )
}
