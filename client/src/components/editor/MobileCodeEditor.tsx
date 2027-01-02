import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { EditorState, StateEffect, StateField } from '@codemirror/state'
import {
  Decoration,
  type DecorationSet,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view'
import { javascript } from '@codemirror/lang-javascript'
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentLess,
  indentMore,
  indentWithTab,
  redo as cmRedo,
  undo as cmUndo,
} from '@codemirror/commands'
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from '@codemirror/autocomplete'
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language'
import { tags } from '@lezer/highlight'
import type { CodeEditorHandle } from '@/components/editor/CodeEditor'

export interface MobileCodeEditorProps {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly disableAutocomplete?: boolean
  readonly onPasteMetrics?: (pastedChars: number) => void
}

export interface MobileCodeEditorHandle extends CodeEditorHandle {
  readonly insertText: (text: string, cursorOffsetFromEnd?: number) => void
  readonly moveCursor: (delta: number) => void
  readonly undo: () => void
  readonly redo: () => void
  readonly indent: () => void
  readonly outdent: () => void
}

const WRAP_PAIRS = new Set(['{}', '()', '[]', "''", '""', '``'])

const setHighlightEffect = StateEffect.define<{ from: number; to: number } | null>()

const patternHighlightField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none
  },
  update(decorations, tr) {
    let next = decorations.map(tr.changes)
    for (const effect of tr.effects) {
      if (effect.is(setHighlightEffect)) {
        if (effect.value === null) {
          next = Decoration.none
        } else {
          const { from, to } = effect.value
          const line = tr.state.doc.lineAt(from)
          const marks = [
            Decoration.line({
              attributes: {
                style:
                  'background-color: rgba(59, 130, 246, 0.12); border-left: 2px solid #3b82f6;',
              },
            }).range(line.from),
          ]
          if (to > from) {
            marks.push(
              Decoration.mark({
                attributes: {
                  style:
                    'background-color: rgba(59, 130, 246, 0.25); color: #ffffff; border-radius: 2px;',
                },
              }).range(from, to),
            )
          }
          next = Decoration.set(marks, true)
        }
      }
    }
    return next
  },
  provide: (field) => EditorView.decorations.from(field),
})

const darkProTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: '#050505',
      color: '#f2f3f7',
      fontSize: '16px',
      fontFamily: "'Geist Mono', 'JetBrains Mono', ui-monospace, monospace",
    },
    '.cm-scroller': {
      overflow: 'auto',
      lineHeight: '1.6',
      fontFamily: "'Geist Mono', 'JetBrains Mono', ui-monospace, monospace",
      WebkitOverflowScrolling: 'touch',
    },
    '.cm-content': {
      padding: '12px 10px 24px 4px',
      caretColor: '#3b82f6',
      minHeight: '100%',
    },
    '.cm-line': {
      padding: '0 4px',
    },
    '.cm-gutters': {
      backgroundColor: '#050505',
      color: '#6b7280',
      borderRight: '1px solid rgba(255, 255, 255, 0.06)',
      minWidth: '2.25rem',
      userSelect: 'none',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 8px 0 6px',
      fontSize: '12px',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.035)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(255, 255, 255, 0.04)',
      color: '#a1a8ba',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#3b82f6',
      borderLeftWidth: '2px',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(59, 130, 246, 0.28)',
    },
    '&.cm-focused': {
      outline: 'none',
    },
    '.cm-matchingBracket, .cm-nonmatchingBracket': {
      backgroundColor: 'rgba(59, 130, 246, 0.22)',
      outline: '1px solid rgba(59, 130, 246, 0.5)',
      borderRadius: '2px',
    },
    '.cm-tooltip': {
      backgroundColor: '#111111',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      borderRadius: '8px',
      color: '#f2f3f7',
    },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: 'rgba(59, 130, 246, 0.25)',
      color: '#ffffff',
    },
  },
  { dark: true },
)

const darkProHighlightStyle = HighlightStyle.define([
  {
    tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.operatorKeyword],
    color: '#c084fc',
  },
  { tag: [tags.string, tags.special(tags.string)], color: '#2dd4a0' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: '#ffb347' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#6b7280', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#60a5fa' },
  { tag: [tags.typeName, tags.className], color: '#38bdf8' },
  { tag: [tags.operator, tags.punctuation, tags.bracket], color: '#a1a8ba' },
  { tag: [tags.variableName, tags.propertyName], color: '#f2f3f7' },
  { tag: [tags.definition(tags.variableName)], color: '#93c5fd' },
])

/**
 * Lightweight, dependency-free JS indentation formatter for mobile.
 * Preserves strings/comments while normalizing 2-space block indentation.
 */
const formatJsCode = (source: string): string => {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  let indentLevel = 0
  const formatted: string[] = []

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      formatted.push('')
      continue
    }

    // Count leading closing brackets/braces to dedent this line first
    let leadingClosers = 0
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i]
      if (ch === '}' || ch === ']' || ch === ')') {
        leadingClosers++
      } else {
        break
      }
    }

    const lineIndent = Math.max(0, indentLevel - leadingClosers)
    formatted.push(`${'  '.repeat(lineIndent)}${trimmed}`)

    // Scan net bracket delta ignoring strings and single-line comments
    let inSingle = false
    let inDouble = false
    let inTemplate = false
    let escaped = false
    let delta = 0

    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i]
      const next = trimmed[i + 1]

      if (escaped) {
        escaped = false
        continue
      }
      if (ch === '\\' && (inSingle || inDouble || inTemplate)) {
        escaped = true
        continue
      }
      if (!inSingle && !inDouble && !inTemplate && ch === '/' && next === '/') {
        break
      }
      if (!inDouble && !inTemplate && ch === "'") {
        inSingle = !inSingle
        continue
      }
      if (!inSingle && !inTemplate && ch === '"') {
        inDouble = !inDouble
        continue
      }
      if (!inSingle && !inDouble && ch === '`') {
        inTemplate = !inTemplate
        continue
      }
      if (inSingle || inDouble || inTemplate) continue

      if (ch === '{' || ch === '[' || ch === '(') {
        delta++
      } else if (ch === '}' || ch === ']' || ch === ')') {
        delta--
      }
    }

    indentLevel = Math.max(0, indentLevel + delta)
  }

  return formatted.join('\n')
}

export const MobileCodeEditor = forwardRef<MobileCodeEditorHandle, MobileCodeEditorProps>(
  ({ value, onChange, disableAutocomplete = false, onPasteMetrics }, ref): React.JSX.Element => {
    const containerRef = useRef<HTMLDivElement | null>(null)
    const viewRef = useRef<EditorView | null>(null)
    const onChangeRef = useRef(onChange)
    onChangeRef.current = onChange
    const onPasteMetricsRef = useRef(onPasteMetrics)
    onPasteMetricsRef.current = onPasteMetrics
    const initialValueRef = useRef(value)

    useEffect(() => {
      const container = containerRef.current
      if (!container) return

      const state = EditorState.create({
        doc: initialValueRef.current,
        extensions: [
          javascript(),
          history(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          ...(disableAutocomplete ? [] : [autocompletion({ activateOnTyping: true })]),
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          EditorView.lineWrapping,
          patternHighlightField,
          darkProTheme,
          syntaxHighlighting(darkProHighlightStyle),
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            ...(disableAutocomplete ? [] : completionKeymap),
            indentWithTab,
          ]),
          EditorView.contentAttributes.of({
            autocapitalize: 'off',
            autocorrect: 'off',
            autocomplete: 'off',
            spellcheck: 'false',
            enterkeyhint: 'enter',
            'aria-label': 'JavaScript mobile code editor',
          }),
          EditorView.domEventHandlers({
            paste: (event) => {
              const text = event.clipboardData?.getData('text/plain')
              if (text && text.length > 0 && onPasteMetricsRef.current) {
                onPasteMetricsRef.current(text.length)
              }
              return false
            },
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onChangeRef.current(update.state.doc.toString())
            }
          }),
        ],
      })

      const view = new EditorView({
        state,
        parent: container,
      })
      viewRef.current = view

      return () => {
        view.destroy()
        viewRef.current = null
      }
    }, [disableAutocomplete])

    // Sync external value changes (e.g., Reset, problem switch, load submission)
    useEffect(() => {
      const view = viewRef.current
      if (!view) return
      const currentDoc = view.state.doc.toString()
      if (currentDoc !== value) {
        view.dispatch({
          changes: { from: 0, to: currentDoc.length, insert: value },
        })
      }
    }, [value])

    useImperativeHandle(ref, () => ({
      highlightPattern: (pattern: string) => {
        const view = viewRef.current
        if (!view) return
        const docText = view.state.doc.toString()
        let matchIndex = -1
        let matchLength = 0
        try {
          const regex = new RegExp(pattern, 'i')
          const match = regex.exec(docText)
          if (match && match.index !== undefined) {
            matchIndex = match.index
            matchLength = match[0].length
          }
        } catch {
          const idx = docText.toLowerCase().indexOf(pattern.toLowerCase())
          if (idx >= 0) {
            matchIndex = idx
            matchLength = pattern.length
          }
        }

        if (matchIndex >= 0) {
          const from = matchIndex
          const to = matchIndex + matchLength
          view.dispatch({
            effects: [
              setHighlightEffect.of({ from, to }),
              EditorView.scrollIntoView(from, { y: 'center' }),
            ],
          })
        }
      },
      clearHighlights: () => {
        const view = viewRef.current
        if (!view) return
        view.dispatch({ effects: setHighlightEffect.of(null) })
      },
      format: () => {
        const view = viewRef.current
        if (!view) return
        const current = view.state.doc.toString()
        const formatted = formatJsCode(current)
        if (formatted !== current) {
          const cursorPos = Math.min(view.state.selection.main.head, formatted.length)
          view.dispatch({
            changes: { from: 0, to: current.length, insert: formatted },
            selection: { anchor: cursorPos },
          })
        }
      },
      focus: () => {
        viewRef.current?.focus()
      },
      insertText: (text: string, cursorOffsetFromEnd = 0) => {
        const view = viewRef.current
        if (!view) return
        const { from, to } = view.state.selection.main
        const hasSelection = to > from

        if (hasSelection && WRAP_PAIRS.has(text)) {
          const selected = view.state.sliceDoc(from, to)
          const wrapped = `${text[0]}${selected}${text[1]}`
          view.dispatch({
            changes: { from, to, insert: wrapped },
            selection: { anchor: from + 1, head: from + 1 + selected.length },
            scrollIntoView: true,
          })
          view.focus()
          return
        }

        const nextCursor = Math.max(from, from + text.length - cursorOffsetFromEnd)
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: nextCursor },
          scrollIntoView: true,
        })
        view.focus()
      },
      moveCursor: (delta: number) => {
        const view = viewRef.current
        if (!view) return
        const docLen = view.state.doc.length
        const nextPos = Math.max(0, Math.min(docLen, view.state.selection.main.head + delta))
        view.dispatch({
          selection: { anchor: nextPos },
          scrollIntoView: true,
        })
        view.focus()
      },
      undo: () => {
        const view = viewRef.current
        if (!view) return
        cmUndo(view)
        view.focus()
      },
      redo: () => {
        const view = viewRef.current
        if (!view) return
        cmRedo(view)
        view.focus()
      },
      indent: () => {
        const view = viewRef.current
        if (!view) return
        indentMore(view)
        view.focus()
      },
      outdent: () => {
        const view = viewRef.current
        if (!view) return
        indentLess(view)
        view.focus()
      },
    }))

    return (
      <div
        ref={containerRef}
        data-code-editor
        className="flex-1 min-h-0 w-full h-full overflow-hidden bg-[#050505]"
      />
    )
  },
)

MobileCodeEditor.displayName = 'MobileCodeEditor'

export default MobileCodeEditor
