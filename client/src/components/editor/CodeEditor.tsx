import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  Suspense,
  lazy,
  useImperativeHandle,
  forwardRef,
} from 'react'
import type { BeforeMount, OnMount } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'
import { RefreshCw, AlertTriangle } from 'lucide-react'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'

const Editor = lazy(() => import('@monaco-editor/react'))

const MONACO_MOUNT_TIMEOUT_MS = 10_000

interface CodeEditorProps {
  readonly value: string
  readonly onChange: (value: string) => void
}

export interface CodeEditorHandle {
  readonly highlightPattern: (pattern: string) => void
  readonly clearHighlights: () => void
  readonly format: () => void
  readonly focus: () => void
}

const EditorSkeleton = (): React.JSX.Element => (
  <div className="w-full h-full bg-surface flex items-center justify-center">
    <span className="text-text-tertiary text-xs font-geist uppercase tracking-widest animate-pulse motion-reduce:animate-none">
      Initializing Buffer…
    </span>
  </div>
)

interface FallbackEditorProps {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly onRetry: () => void
  readonly reason: 'timeout' | 'error'
  readonly textareaRef: React.RefObject<HTMLTextAreaElement | null>
}

const FallbackTextareaEditor = ({
  value,
  onChange,
  onRetry,
  reason,
  textareaRef,
}: FallbackEditorProps): React.JSX.Element => (
  <div className="w-full h-full flex flex-col bg-surface text-foreground">
    <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-line bg-surface-muted/70 shrink-0">
      <div className="flex items-center gap-2 text-[11px] font-geist text-foreground-muted">
        <AlertTriangle size={13} className="text-accent-amber shrink-0" aria-hidden="true" />
        <span>
          {reason === 'timeout'
            ? 'Monaco editor took too long to load. Using lightweight fallback editor.'
            : 'Monaco editor encountered an error. Using lightweight fallback editor.'}
        </span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface-elevated px-3 py-1 text-[11px] font-semibold font-geist text-foreground hover:border-accent/50 hover:text-accent transition-colors cursor-pointer shrink-0"
      >
        <RefreshCw size={11} aria-hidden="true" />
        <span>Retry Monaco</span>
      </button>
    </div>
    <textarea
      ref={textareaRef}
      aria-label="Code editor"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      className="flex-1 w-full resize-none bg-surface p-4 font-mono text-sm leading-relaxed text-foreground focus:outline-none"
    />
  </div>
)

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(
  ({ value, onChange }, ref): React.JSX.Element => {
    const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
    const textareaRef = useRef<HTMLTextAreaElement | null>(null)
    const decorationsRef = useRef<string[]>([])
    const [monacoMounted, setMonacoMounted] = useState(false)
    const [timedOut, setTimedOut] = useState(false)
    const [retryKey, setRetryKey] = useState(0)

    useEffect(() => {
      if (monacoMounted || timedOut) return
      const timer = window.setTimeout(() => {
        setTimedOut(true)
      }, MONACO_MOUNT_TIMEOUT_MS)
      return () => {
        window.clearTimeout(timer)
      }
    }, [monacoMounted, timedOut, retryKey])

    const handleRetry = useCallback((): void => {
      editorRef.current = null
      setMonacoMounted(false)
      setTimedOut(false)
      setRetryKey((k) => k + 1)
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
                inlineClassName: 'text-white font-bold bg-accent-blue/20 rounded-sm px-1 shadow-glow-sm',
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
        if (editorRef.current) {
          editorRef.current.focus()
        } else {
          textareaRef.current?.focus()
        }
      },
    }))

    const handleBeforeMount: BeforeMount = useCallback((monaco) => {
      monaco.editor.defineTheme('app-dark-pro', {
        base: 'vs-dark',
        inherit: true,
        rules: [],
        colors: {
          'editor.background': '#06070b',
          'editor.lineHighlightBackground': '#ffffff06',
          'editorCursor.foreground': '#4f8dff',
          'editor.selectionBackground': '#4f8dff33',
          'editor.inactiveSelectionBackground': '#4f8dff14',
        },
      })
    }, [])

    const handleMount: OnMount = useCallback((editorInstance, monaco) => {
      editorRef.current = editorInstance
      setMonacoMounted(true)
      setTimedOut(false)

      editorInstance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        void editorInstance.getAction('editor.action.formatDocument')?.run()
      })
    }, [])

    if (timedOut) {
      return (
        <FallbackTextareaEditor
          value={value}
          onChange={onChange}
          onRetry={handleRetry}
          reason="timeout"
          textareaRef={textareaRef}
        />
      )
    }

    return (
      <ErrorBoundary
        resetKey={String(retryKey)}
        fallback={
          <FallbackTextareaEditor
            value={value}
            onChange={onChange}
            onRetry={handleRetry}
            reason="error"
            textareaRef={textareaRef}
          />
        }
      >
        <div className="w-full h-full bg-surface">
          <Suspense fallback={<EditorSkeleton />}>
            <Editor
              key={retryKey}
              language="javascript"
              value={value}
              theme="app-dark-pro"
              beforeMount={handleBeforeMount}
              onChange={(newValue) => onChange(newValue ?? '')}
              onMount={handleMount}
              loading={<EditorSkeleton />}
              options={{
                automaticLayout: true,
                minimap: { enabled: false },
                fontSize: typeof window !== 'undefined' && window.innerWidth < 768 ? 13 : 14,
                fontFamily: 'Geist Mono, JetBrains Mono, monospace',
                lineNumbers: 'on',
                lineNumbersMinChars: 3,
                wordWrap: 'on',
                wrappingIndent: 'indent',
                scrollBeyondLastLine: false,
                scrollbar: { vertical: 'auto', horizontal: 'auto', verticalScrollbarSize: 4, horizontalScrollbarSize: 4 },
                padding: { top: 16, bottom: 16 },
                renderLineHighlight: 'all',
                smoothScrolling: true,
                cursorBlinking: 'smooth',
                cursorSmoothCaretAnimation: 'on',
                quickSuggestions: false,
                suggestOnTriggerCharacters: false,
                parameterHints: { enabled: false },
                hover: { enabled: true },
                wordBasedSuggestions: 'off',
                inlineSuggest: { enabled: false },
                suggest: { showWords: false },
                fontLigatures: true,
              }}
            />
          </Suspense>
        </div>
      </ErrorBoundary>
    )
  }
)

CodeEditor.displayName = 'CodeEditor'
