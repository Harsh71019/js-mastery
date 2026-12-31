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
  readonly resetRatio: () => void
  readonly nudgeRatio: (delta: number) => void
}

const persistRatio = (value: number): void => {
  try {
    localStorage.setItem(PANEL_RATIO_KEY, String(value))
  } catch {
    // ignore storage errors
  }
}

export const usePanelResize = (): UsePanelResizeResult => {
  const [leftRatio, setLeftRatio] = useState(getSavedRatio)
  const [isPressed, setIsPressed] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const draggingRef = useRef(false)
  const startXRef = useRef(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const updateFromClientX = useCallback((clientX: number): void => {
    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = ((clientX - rect.left) / rect.width) * 100
    const clamped = Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio))
    setLeftRatio(clamped)
    persistRatio(clamped)
  }, [])

  const resetRatio = useCallback((): void => {
    setLeftRatio(DEFAULT_LEFT_RATIO)
    persistRatio(DEFAULT_LEFT_RATIO)
  }, [])

  const nudgeRatio = useCallback((delta: number): void => {
    setLeftRatio((prev) => {
      const clamped = Math.min(MAX_RATIO, Math.max(MIN_RATIO, prev + delta))
      persistRatio(clamped)
      return clamped
    })
  }, [])

  const handleMouseDown = useCallback((event: React.MouseEvent | React.PointerEvent): void => {
    if (event.button !== 0) return
    event.preventDefault()
    startXRef.current = event.clientX
    draggingRef.current = true
    setIsPressed(true)
  }, [])

  const handleMouseMove = useCallback(
    (event: React.MouseEvent): void => {
      if (!draggingRef.current) return
      if (Math.abs(event.clientX - startXRef.current) >= 3) {
        setIsDragging(true)
        updateFromClientX(event.clientX)
      }
    },
    [updateFromClientX],
  )

  const handleMouseUp = useCallback((): void => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setIsPressed(false)
    setIsDragging(false)
  }, [])

  useEffect(() => {
    if (!isPressed) return
    const prevUserSelect = document.body.style.userSelect
    const prevCursor = document.body.style.cursor
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'

    const onMove = (event: PointerEvent): void => {
      if (!draggingRef.current) return
      if (Math.abs(event.clientX - startXRef.current) >= 3) {
        setIsDragging(true)
        updateFromClientX(event.clientX)
      }
    }
    const onUp = (): void => {
      draggingRef.current = false
      setIsPressed(false)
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
  }, [isPressed, updateFromClientX])

  return {
    leftRatio,
    isDragging,
    containerRef,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    resetRatio,
    nudgeRatio,
  }
}
