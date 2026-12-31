import { useState, useRef, useCallback, useEffect } from 'react'
import type React from 'react'

const PANEL_RATIO_KEY = 'js-trainer-panel-ratio'
const DEFAULT_LEFT_RATIO = 42
const MIN_RATIO = 22
const MAX_RATIO = 75

const getSavedRatio = (): number => {
  try {
    const saved = localStorage.getItem(PANEL_RATIO_KEY)
    const parsed = saved ? parseFloat(saved) : NaN
    return isNaN(parsed) ? DEFAULT_LEFT_RATIO : Math.min(MAX_RATIO, Math.max(MIN_RATIO, parsed))
  } catch {
    return DEFAULT_LEFT_RATIO
  }
}

interface UsePanelResizeResult {
  readonly leftRatio: number
  readonly isDragging: boolean
  readonly containerRef: React.RefObject<HTMLDivElement | null>
  readonly handleMouseDown: (event: React.MouseEvent | React.PointerEvent) => void
  readonly handleMouseMove: (event: React.MouseEvent) => void
  readonly handleMouseUp: () => void
}

export const usePanelResize = (): UsePanelResizeResult => {
  const [leftRatio, setLeftRatio] = useState(getSavedRatio)
  const [isDragging, setIsDragging] = useState(false)
  const draggingRef = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const updateFromClientX = useCallback((clientX: number): void => {
    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = ((clientX - rect.left) / rect.width) * 100
    const clamped = Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio))
    setLeftRatio(clamped)
    try {
      localStorage.setItem(PANEL_RATIO_KEY, String(clamped))
    } catch {
      // ignore storage errors
    }
  }, [])

  const handleMouseDown = useCallback((event: React.MouseEvent | React.PointerEvent): void => {
    if (event.button !== 0) return
    event.preventDefault()
    draggingRef.current = true
    setIsDragging(true)
  }, [])

  const handleMouseMove = useCallback(
    (event: React.MouseEvent): void => {
      if (!draggingRef.current) return
      updateFromClientX(event.clientX)
    },
    [updateFromClientX],
  )

  const handleMouseUp = useCallback((): void => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setIsDragging(false)
  }, [])

  useEffect(() => {
    if (!isDragging) return
    const prevUserSelect = document.body.style.userSelect
    const prevCursor = document.body.style.cursor
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'

    const onMove = (event: PointerEvent): void => {
      if (!draggingRef.current) return
      updateFromClientX(event.clientX)
    }
    const onUp = (): void => {
      draggingRef.current = false
      setIsDragging(false)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      document.body.style.userSelect = prevUserSelect
      document.body.style.cursor = prevCursor
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [isDragging, updateFromClientX])

  return { leftRatio, isDragging, containerRef, handleMouseDown, handleMouseMove, handleMouseUp }
}
