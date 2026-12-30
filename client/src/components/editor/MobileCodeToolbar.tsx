import React, { useState } from 'react'
import { ArrowLeft, ArrowRight, Play, Redo2, Undo2 } from 'lucide-react'
import type { MobileCodeEditorHandle } from '@/components/editor/MobileCodeEditor'

export interface MobileCodeToolbarProps {
  readonly editorRef: React.RefObject<MobileCodeEditorHandle | null>
  readonly onRun?: () => void
  readonly isRunning?: boolean
}

type ToolbarMode = 'sym' | 'snip'

interface SymbolKey {
  readonly label: string
  readonly insert: string
  readonly cursorOffsetFromEnd?: number
  readonly ariaLabel?: string
}

const PAIRED_KEYS: readonly SymbolKey[] = [
  { label: '{ }', insert: '{}', cursorOffsetFromEnd: 1, ariaLabel: 'Insert curly braces' },
  { label: '( )', insert: '()', cursorOffsetFromEnd: 1, ariaLabel: 'Insert parentheses' },
  { label: '[ ]', insert: '[]', cursorOffsetFromEnd: 1, ariaLabel: 'Insert square brackets' },
  { label: "' '", insert: "''", cursorOffsetFromEnd: 1, ariaLabel: 'Insert single quotes' },
  { label: '" "', insert: '""', cursorOffsetFromEnd: 1, ariaLabel: 'Insert double quotes' },
  { label: '` `', insert: '``', cursorOffsetFromEnd: 1, ariaLabel: 'Insert backticks' },
]

const OPERATOR_KEYS: readonly SymbolKey[] = [
  { label: '=>', insert: ' => ' },
  { label: '===', insert: ' === ' },
  { label: '!==', insert: ' !== ' },
  { label: ';', insert: ';' },
  { label: ':', insert: ':' },
  { label: '.', insert: '.' },
  { label: ',', insert: ', ' },
  { label: '=', insert: ' = ' },
  { label: '+', insert: '+' },
  { label: '-', insert: '-' },
  { label: '*', insert: '*' },
  { label: '/', insert: '/' },
  { label: '<', insert: '<' },
  { label: '>', insert: '>' },
  { label: '&&', insert: ' && ' },
  { label: '||', insert: ' || ' },
  { label: '!', insert: '!' },
  { label: '?', insert: '?' },
  { label: '++', insert: '++' },
  { label: '--', insert: '--' },
]

const SNIPPET_KEYS: readonly SymbolKey[] = [
  { label: 'for (i)', insert: 'for (let i = 0; i < ; i++) {\n  \n}', cursorOffsetFromEnd: 13 },
  { label: 'for..of', insert: 'for (const x of ) {\n  \n}', cursorOffsetFromEnd: 8 },
  { label: 'while', insert: 'while () {\n  \n}', cursorOffsetFromEnd: 8 },
  { label: 'if', insert: 'if () {\n  \n}', cursorOffsetFromEnd: 8 },
  { label: 'const', insert: 'const  = ', cursorOffsetFromEnd: 3 },
  { label: 'let', insert: 'let  = ', cursorOffsetFromEnd: 3 },
  { label: 'return', insert: 'return ' },
  { label: '.push()', insert: '.push()', cursorOffsetFromEnd: 1 },
  { label: '.length', insert: '.length' },
  { label: 'Map', insert: 'new Map()' },
  { label: 'Set', insert: 'new Set()' },
  { label: 'log', insert: 'console.log()', cursorOffsetFromEnd: 1 },
]

const keyBtnClass =
  'min-h-[40px] min-w-[38px] px-2.5 shrink-0 inline-flex items-center justify-center rounded-lg bg-bg-tertiary border border-white/10 text-foreground font-mono text-sm font-medium active:scale-95 active:bg-accent-blue/20 active:border-accent-blue/40 transition-transform select-none cursor-pointer'

const preventFocusLoss = (e: React.MouseEvent<HTMLButtonElement>) => {
  e.preventDefault()
}

export const MobileCodeToolbar: React.FC<MobileCodeToolbarProps> = ({
  editorRef,
  onRun,
  isRunning = false,
}) => {
  const [mode, setMode] = useState<ToolbarMode>('sym')

  return (
    <div
      role="toolbar"
      aria-label="Mobile coding keyboard accessory bar"
      className="flex items-center gap-1.5 px-2 py-1.5 bg-[#0a0a0a] border-t border-white/10 shrink-0 z-20"
    >
      {/* Mode Switcher Pill */}
      <div className="flex items-center rounded-lg bg-[#111111] border border-white/10 p-0.5 shrink-0">
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => setMode('sym')}
          aria-pressed={mode === 'sym'}
          className={`min-h-[36px] px-2 rounded-md text-[11px] font-geist font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            mode === 'sym'
              ? 'bg-accent-blue/20 text-accent-blue border border-accent-blue/35'
              : 'text-foreground-muted hover:text-foreground border border-transparent'
          }`}
        >
          Sym
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => setMode('snip')}
          aria-pressed={mode === 'snip'}
          className={`min-h-[36px] px-2 rounded-md text-[11px] font-geist font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            mode === 'snip'
              ? 'bg-accent-blue/20 text-accent-blue border border-accent-blue/35'
              : 'text-foreground-muted hover:text-foreground border border-transparent'
          }`}
        >
          Snip
        </button>
      </div>

      {/* Horizontally Scrollable Key Strip */}
      <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {mode === 'sym' ? (
          <>
            <button
              type="button"
              onMouseDown={preventFocusLoss}
              onClick={() => editorRef.current?.indent()}
              aria-label="Indent line"
              className={`${keyBtnClass} text-xs text-accent-blue`}
            >
              Tab
            </button>
            <button
              type="button"
              onMouseDown={preventFocusLoss}
              onClick={() => editorRef.current?.moveCursor(-1)}
              aria-label="Move cursor left"
              className={keyBtnClass}
            >
              <ArrowLeft size={15} />
            </button>
            <button
              type="button"
              onMouseDown={preventFocusLoss}
              onClick={() => editorRef.current?.moveCursor(1)}
              aria-label="Move cursor right"
              className={keyBtnClass}
            >
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              onMouseDown={preventFocusLoss}
              onClick={() => editorRef.current?.undo()}
              aria-label="Undo"
              className={keyBtnClass}
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              onMouseDown={preventFocusLoss}
              onClick={() => editorRef.current?.redo()}
              aria-label="Redo"
              className={keyBtnClass}
            >
              <Redo2 size={14} />
            </button>

            <div className="w-px h-5 bg-white/10 shrink-0 mx-0.5" />

            {PAIRED_KEYS.map((key) => (
              <button
                key={key.label}
                type="button"
                onMouseDown={preventFocusLoss}
                onClick={() =>
                  editorRef.current?.insertText(key.insert, key.cursorOffsetFromEnd ?? 0)
                }
                aria-label={key.ariaLabel ?? key.label}
                className={`${keyBtnClass} text-accent-amber`}
              >
                {key.label}
              </button>
            ))}

            <div className="w-px h-5 bg-white/10 shrink-0 mx-0.5" />

            {OPERATOR_KEYS.map((key) => (
              <button
                key={key.label}
                type="button"
                onMouseDown={preventFocusLoss}
                onClick={() =>
                  editorRef.current?.insertText(key.insert, key.cursorOffsetFromEnd ?? 0)
                }
                className={keyBtnClass}
              >
                {key.label}
              </button>
            ))}
          </>
        ) : (
          SNIPPET_KEYS.map((snip) => (
            <button
              key={snip.label}
              type="button"
              onMouseDown={preventFocusLoss}
              onClick={() =>
                editorRef.current?.insertText(snip.insert, snip.cursorOffsetFromEnd ?? 0)
              }
              className={`${keyBtnClass} px-3 text-xs text-accent-blue`}
            >
              {snip.label}
            </button>
          ))
        )}
      </div>

      {/* Optional Compact Run Button */}
      {onRun && (
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={onRun}
          disabled={isRunning}
          aria-label="Run code"
          className="min-h-[40px] px-3 shrink-0 inline-flex items-center justify-center gap-1 rounded-lg bg-accent-blue/20 border border-accent-blue/40 text-accent-blue font-geist text-xs font-bold uppercase tracking-wider active:scale-95 disabled:opacity-50 transition-transform cursor-pointer"
        >
          <Play size={13} />
          <span>Run</span>
        </button>
      )}
    </div>
  )
}
