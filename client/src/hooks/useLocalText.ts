import { useCallback, useState } from 'react'

// The owning component must remount when the storage key changes.
export const useLocalText = (key: string) => {
  const [value, setValue] = useState(() => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  })
  const [saveFailed, setSaveFailed] = useState(false)

  const save = useCallback((next: string | null) => {
    setValue(next)
    // Write in the input event so even an immediate refresh keeps the last edit.
    try {
      if (next === null) localStorage.removeItem(key)
      else localStorage.setItem(key, next)
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [key])

  return { value, save, saveFailed }
}
