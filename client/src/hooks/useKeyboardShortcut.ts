import { useEffect } from 'react'

export const useKeyboardShortcut = (
  key: string,
  callback: () => void,
  options: { ctrl?: boolean; meta?: boolean; shift?: boolean } = { ctrl: true, meta: true },
): void => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.isComposing || event.repeat || event.altKey || event.shiftKey !== Boolean(options.shift)) return
      if (document.querySelector('dialog[open]')) return
      const target = event.target
      if (target instanceof HTMLElement &&
          target.closest('input, textarea, [contenteditable="true"]') &&
          !target.closest('[data-code-editor], .monaco-editor')) return
      const isModifier =
        (options.ctrl && event.ctrlKey) || (options.meta && event.metaKey)
      if (isModifier && event.key === key) {
        event.preventDefault()
        callback()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [key, callback, options.ctrl, options.meta, options.shift])
}
