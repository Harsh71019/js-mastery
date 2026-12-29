import { useState, useRef, useCallback, useEffect } from 'react'
import type React from 'react'

const TERMINAL_HEIGHT_KEY = 'js-trainer-terminal-height'
const DEFAULT_HEIGHT = 220
const MIN_HEIGHT = 100
const MAX_HEIGHT = 600

const getSavedHeight = (): number => {
  try {
    const saved = localStorage.getItem(TERMINAL_HEIGHT_KEY)
    const parsed = saved ? parseInt(saved, 10) : NaN
    return Number.isNaN(parsed) ? DEFAULT_HEIGHT : Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, parsed))
  } catch {
    return DEFAULT_HEIGHT
  }
}

const saveHeight = (height: number): void => {
  try {
    localStorage.setItem(TERMINAL_HEIGHT_KEY, String(height))
  } catch {
    // Ignore storage errors (private browsing / quota exceeded)
  }
}

interface UseVerticalResizeResult {
  readonly height: number
  readonly isDragging: boolean
  readonly handleMouseDown: (event: React.MouseEvent) => void
  readonly handleMouseMove: (event: MouseEvent) => void
  readonly handleMouseUp: () => void
}

export const useVerticalResize = (): UseVerticalResizeResult => {
  const [height, setHeight] = useState(getSavedHeight)
  const [isDragging, setIsDragging] = useState(false)
  const draggingRef = useRef(false)
  const heightRef = useRef(height)
  const startYRef = useRef(0)
  const startHeightRef = useRef(height)

  const handleMouseDown = useCallback((event: React.MouseEvent): void => {
    event.preventDefault()
    draggingRef.current = true
    startYRef.current = event.clientY
    startHeightRef.current = heightRef.current
    setIsDragging(true)
  }, [])

  const handleMouseMove = useCallback((event: MouseEvent): void => {
    if (!draggingRef.current) return
    const deltaY = startYRef.current - event.clientY
    const maxViewportHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, window.innerHeight - 160))
    const clamped = Math.min(maxViewportHeight, Math.max(MIN_HEIGHT, startHeightRef.current + deltaY))
    heightRef.current = clamped
    setHeight(clamped)
  }, [])

  const handleMouseUp = useCallback((): void => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setIsDragging(false)
    saveHeight(heightRef.current)
  }, [])

  useEffect(() => {
    if (!isDragging) return
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging, handleMouseMove, handleMouseUp])

  return { height, isDragging, handleMouseDown, handleMouseMove, handleMouseUp }
}
