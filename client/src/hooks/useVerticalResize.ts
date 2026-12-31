import { useState, useRef, useCallback, useEffect } from 'react'
import type React from 'react'

const TERMINAL_HEIGHT_KEY = 'js-trainer-terminal-height'
const DEFAULT_HEIGHT = 280
const MIN_HEIGHT = 120
const MAX_HEIGHT = 640

const getSavedHeight = (): number => {
  try {
    const saved = localStorage.getItem(TERMINAL_HEIGHT_KEY)
    const parsed = saved ? parseInt(saved, 10) : NaN
    return isNaN(parsed) ? DEFAULT_HEIGHT : Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, parsed))
  } catch {
    return DEFAULT_HEIGHT
  }
}

interface UseVerticalResizeResult {
  readonly height: number
  readonly isDragging: boolean
  readonly containerRef: React.RefObject<HTMLDivElement | null>
  readonly handleMouseDown: (event: React.MouseEvent | React.PointerEvent) => void
  readonly handleMouseMove: (event: MouseEvent) => void
  readonly handleMouseUp: () => void
  readonly resetHeight: () => void
  readonly nudgeHeight: (delta: number) => void
}

const persistHeight = (value: number): void => {
  try {
    localStorage.setItem(TERMINAL_HEIGHT_KEY, String(value))
  } catch {
    // ignore storage errors
  }
}

export const useVerticalResize = (): UseVerticalResizeResult => {
  const [height, setHeight] = useState(getSavedHeight)
  const [isPressed, setIsPressed] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const draggingRef = useRef(false)
  const startYRef = useRef(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const updateFromClientY = useCallback((clientY: number): void => {
    const container = containerRef.current
    const maxAllowed = container
      ? Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, Math.round(container.getBoundingClientRect().height * 0.72)))
      : MAX_HEIGHT
    const bottomEdge = container ? container.getBoundingClientRect().bottom : window.innerHeight
    const newHeight = bottomEdge - clientY
    const clamped = Math.min(maxAllowed, Math.max(MIN_HEIGHT, Math.round(newHeight)))
    setHeight(clamped)
    persistHeight(clamped)
  }, [])

  const resetHeight = useCallback((): void => {
    setHeight(DEFAULT_HEIGHT)
    persistHeight(DEFAULT_HEIGHT)
  }, [])

  const nudgeHeight = useCallback((delta: number): void => {
    setHeight((prev) => {
      const clamped = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.round(prev + delta)))
      persistHeight(clamped)
      return clamped
    })
  }, [])

  const handleMouseDown = useCallback((event: React.MouseEvent | React.PointerEvent): void => {
    if (event.button !== 0) return
    event.preventDefault()
    startYRef.current = event.clientY
    draggingRef.current = true
    setIsPressed(true)
  }, [])

  const handleMouseMove = useCallback(
    (event: MouseEvent): void => {
      if (!draggingRef.current) return
      if (Math.abs(event.clientY - startYRef.current) >= 3) {
        setIsDragging(true)
        updateFromClientY(event.clientY)
      }
    },
    [updateFromClientY],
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
    document.body.style.cursor = 'row-resize'

    const onMove = (event: PointerEvent): void => {
      if (!draggingRef.current) return
      if (Math.abs(event.clientY - startYRef.current) >= 3) {
        setIsDragging(true)
        updateFromClientY(event.clientY)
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
  }, [isPressed, updateFromClientY])

  return {
    height,
    isDragging,
    containerRef,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    resetHeight,
    nudgeHeight,
  }
}
