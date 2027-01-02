import React, {
  useRef,
  useEffect,
  useState,
  Suspense,
  lazy,
  useImperativeHandle,
  forwardRef,
} from 'react'
import type { OnMount, Monaco } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'
import { useEditorSettingsStore } from '@/store/useEditorSettingsStore'

const Editor = lazy(() => import('@monaco-editor/react'))

interface CodeEditorProps {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly language?: 'javascript' | 'html' | 'css'
  readonly disableAiCompletion?: boolean
  readonly disableAutocomplete?: boolean
  readonly onPasteMetrics?: (pastedChars: number) => void
}

export interface CodeEditorHandle {
  readonly highlightPattern: (pattern: string) => void
  readonly clearHighlights: () => void
  readonly format: () => void
  readonly focus: () => void
}

const EditorSkeleton = (): React.JSX.Element => (
  <div className="w-full h-full bg-bg-primary flex items-center justify-center">
    <span className="text-text-tertiary text-xs font-geist uppercase tracking-widest animate-pulse">
      Loading editor…
    </span>
  </div>
)

function applyJsDiagnostics(monaco: Monaco, intellisense: boolean): void {
  const tsLanguages = monaco.languages.typescript as
    | {
        javascriptDefaults?: {
          setDiagnosticsOptions: (options: {
            noSemanticValidation: boolean
            noSyntaxValidation: boolean
          }) => void
        }
      }
    | undefined
  tsLanguages?.javascriptDefaults?.setDiagnosticsOptions({
    noSemanticValidation: !intellisense,
    noSyntaxValidation: !intellisense,
  })
}

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(
  (
    {
      value,
      onChange,
      language = 'javascript',
      disableAiCompletion = false,
      disableAutocomplete = false,
      onPasteMetrics,
    },
    ref,
  ): React.JSX.Element => {
    const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
    const monacoRef = useRef<Monaco | null>(null)
    const decorationsRef = useRef<string[]>([])
    const vimStatusRef = useRef<HTMLDivElement | null>(null)
    const onPasteMetricsRef = useRef(onPasteMetrics)
    onPasteMetricsRef.current = onPasteMetrics
    const disableAiCompletionRef = useRef(disableAiCompletion)
    disableAiCompletionRef.current = disableAiCompletion
    const [editorMounted, setEditorMounted] = useState(false)

    const [isSmallScreen, setIsSmallScreen] = useState(() =>
      typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false,
    )
    const [isTouchDevice, setIsTouchDevice] = useState(() =>
      typeof window !== 'undefined'
        ? window.matchMedia('(hover: none) and (pointer: coarse)').matches
        : false,
    )

    const fontSize = useEditorSettingsStore((s) => s.fontSize)
    const tabSize = useEditorSettingsStore((s) => s.tabSize)
    const keyBindings = useEditorSettingsStore((s) => s.keyBindings)
    const relativeLineNumbers = useEditorSettingsStore((s) => s.relativeLineNumbers)
    const wordWrap = useEditorSettingsStore((s) => s.wordWrap)
    const intellisense = useEditorSettingsStore((s) => s.intellisense)

    useEffect(() => {
      const smallMq = window.matchMedia('(max-width: 767px)')
      const touchMq = window.matchMedia('(hover: none) and (pointer: coarse)')
      const handleChange = () => {
        setIsSmallScreen(smallMq.matches)
        setIsTouchDevice(touchMq.matches)
      }
      handleChange()
      smallMq.addEventListener('change', handleChange)
      touchMq.addEventListener('change', handleChange)
      return () => {
        smallMq.removeEventListener('change', handleChange)
        touchMq.removeEventListener('change', handleChange)
      }
    }, [])

    useImperativeHandle(ref, () => ({
      highlightPattern: (pattern: string) => {
        if (!editorRef.current) return
        const model = editorRef.current.getModel()
        if (!model) return

        const matches = model.findMatches(pattern, false, true, false, null, true)

        if (matches.length > 0) {
          const range = matches[0].range
          decorationsRef.current = editorRef.current.deltaDecorations(decorationsRef.current, [
            {
              range,
              options: {
                isWholeLine: true,
                className: 'bg-accent-blue/10 border-l-2 border-accent-blue',
                inlineClassName:
                  'text-white font-bold bg-accent-blue/20 rounded-sm px-1 shadow-glow-sm',
              },
            },
          ])
          editorRef.current.revealRangeInCenterIfOutsideViewport(range, 1 /* Smooth */)
        }
      },
      clearHighlights: () => {
        if (editorRef.current) {
          decorationsRef.current = editorRef.current.deltaDecorations(decorationsRef.current, [])
        }
      },
      format: () => {
        if (editorRef.current) {
          void editorRef.current.getAction('editor.action.formatDocument')?.run()
        }
      },
      focus: () => {
        editorRef.current?.focus()
      },
    }))

    // Sync JS language diagnostics whenever IntelliSense or mode autocomplete gate changes
    useEffect(() => {
      if (!editorMounted || !monacoRef.current) return
      applyJsDiagnostics(monacoRef.current, intellisense && !disableAutocomplete)
    }, [editorMounted, intellisense, disableAutocomplete])

    // Sync tabSize on the active text model whenever tabSize changes
    useEffect(() => {
      if (!editorMounted || !editorRef.current) return
      editorRef.current.getModel()?.updateOptions({ tabSize, insertSpaces: true })
    }, [editorMounted, tabSize])

    // Lazily attach / dispose Vim keybindings
    useEffect(() => {
      if (!editorMounted || keyBindings !== 'vim' || !editorRef.current) return
      let cancelled = false
      let vimMode: { dispose: () => void } | null = null
      const statusNode = vimStatusRef.current

      void import('monaco-vim').then(({ initVimMode }) => {
        if (cancelled || !editorRef.current) return
        vimMode = initVimMode(editorRef.current, statusNode)
      })

      return () => {
        cancelled = true
        vimMode?.dispose()
        if (statusNode) {
          statusNode.textContent = ''
        }
      }
    }, [editorMounted, keyBindings])

    const handleMount: OnMount = (editorInstance, monaco) => {
      editorRef.current = editorInstance
      monacoRef.current = monaco

      monaco.editor.defineTheme('app-dark-pro', {
        base: 'vs-dark',
        inherit: true,
        rules: [],
        colors: {
          'editor.background': '#050505',
          'editor.lineHighlightBackground': '#ffffff05',
          'editorCursor.foreground': '#3b82f6',
          'editor.selectionBackground': '#3b82f633',
          'editor.inactiveSelectionBackground': '#3b82f611',
        },
      })
      monaco.editor.setTheme('app-dark-pro')

      applyJsDiagnostics(monaco, useEditorSettingsStore.getState().intellisense)
      editorInstance.getModel()?.updateOptions({
        tabSize: useEditorSettingsStore.getState().tabSize,
        insertSpaces: true,
      })

      editorInstance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        void editorInstance.getAction('editor.action.formatDocument')?.run()
      })

      // Block AI inline completion shortcuts when disabled by the active practice mode
      editorInstance.addCommand(monaco.KeyMod.Alt | monaco.KeyCode.Backslash, () => {
        if (disableAiCompletionRef.current) return
        void editorInstance.getAction('editor.action.inlineSuggest.trigger')?.run()
      })

      // Record strictly numeric paste length — never store or transmit clipboard text.
      editorInstance.onDidPaste((e) => {
        const model = editorInstance.getModel()
        if (!model || !onPasteMetricsRef.current) return
        const pastedLength = model.getValueInRange(e.range).length
        if (pastedLength > 0) {
          onPasteMetricsRef.current(pastedLength)
        }
      })

      setEditorMounted(true)
    }

    const effectiveAutocomplete = intellisense && !disableAutocomplete
    const effectiveInlineSuggest = effectiveAutocomplete && !disableAiCompletion

    return (
      <div className="flex flex-col w-full h-full min-h-0">
        <div className="flex-1 min-h-0">
          <Suspense fallback={<EditorSkeleton />}>
            <Editor
              language={language}
              value={value}
              theme="vs-dark"
              onChange={(newValue) => onChange(newValue ?? '')}
              onMount={handleMount}
              options={{
                minimap: { enabled: false },
                fontSize,
                tabSize,
                insertSpaces: true,
                fontFamily: 'Geist Mono, JetBrains Mono, monospace',
                lineNumbers: relativeLineNumbers ? 'relative' : 'on',
                lineNumbersMinChars: isSmallScreen ? 2 : 3,
                wordWrap: wordWrap ? 'on' : 'off',
                wrappingIndent: 'indent',
                scrollBeyondLastLine: false,
                scrollbar: {
                  vertical: 'auto',
                  horizontal: 'auto',
                  verticalScrollbarSize: 4,
                  horizontalScrollbarSize: 4,
                },
                padding: { top: 16, bottom: 16 },
                renderLineHighlight: 'all',
                smoothScrolling: true,
                cursorBlinking: 'smooth',
                cursorSmoothCaretAnimation: 'on',
                quickSuggestions: effectiveAutocomplete
                  ? { other: true, comments: false, strings: false }
                  : false,
                suggestOnTriggerCharacters: effectiveAutocomplete,
                parameterHints: { enabled: effectiveAutocomplete },
                hover: { enabled: effectiveAutocomplete && !isTouchDevice },
                wordBasedSuggestions: effectiveAutocomplete ? 'matchingDocuments' : 'off',
                inlineSuggest: { enabled: effectiveInlineSuggest },
                suggest: { showWords: effectiveAutocomplete, showSnippets: effectiveAutocomplete },
                fontLigatures: true,
              }}
            />
          </Suspense>
        </div>
        {keyBindings === 'vim' && (
          <div
            ref={vimStatusRef}
            aria-live="polite"
            className="h-6 px-3 flex items-center bg-[#0a0a0c] border-t border-white/[0.08] font-mono text-[11px] text-accent-blue shrink-0"
          />
        )}
      </div>
    )
  },
)

CodeEditor.displayName = 'CodeEditor'
