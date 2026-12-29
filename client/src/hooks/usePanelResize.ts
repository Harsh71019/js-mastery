import { useState, useRef, useCallback, useEffect } from 'react'
import type React from 'react'

const PANEL_RATIO_KEY = 'js-trainer-panel-ratio'
const DEFAULT_LEFT_RATIO = 40

const getSavedRatio = (): number => {
  try {
    const saved = localStorage.getItem(PANEL_RATIO_KEY)
    const parsed = saved ? parseFloat(saved) : NaN
    return Number.isNaN(parsed) ? DEFAULT_LEFT_RATIO : Math.min(75, Math.max(25, parsed))
  } catch {
    return DEFAULT_LEFT_RATIO
  }
}

const saveRatio = (ratio: number): void => {
  try {
    localStorage.setItem(PANEL_RATIO_KEY, String(ratio))
  } catch {
    // Ignore storage errors (private browsing / quota exceeded)
  }
}

interface UsePanelResizeResult {
  readonly leftRatio: number
  readonly isDragging: boolean
  readonly containerRef: React.RefObject<HTMLDivElement | null>
  readonly handleMouseDown: (event?: React.MouseEvent) => void
  readonly handleMouseMove: (event: React.MouseEvent | MouseEvent) => void
  readonly handleMouseUp: () => void
}

export const usePanelResize = (): UsePanelResizeResult => {
  const [leftRatio, setLeftRatio] = useState(getSavedRatio)
  const [isDragging, setIsDragging] = useState(false)
  const isDraggingRef = useRef(false)
  const ratioRef = useRef(leftRatio)
  const containerRef = useRef<HTMLDivElement>(null)

  const handleMouseDown = useCallback((event?: React.MouseEvent): void => {
    event?.preventDefault()
    isDraggingRef.current = true
    setIsDragging(true)
  }, [])

  const handleMouseMove = useCallback((event: React.MouseEvent | MouseEvent): void => {
    if (!isDraggingRef.current || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = ((event.clientX - rect.left) / rect.width) * 100
    const clamped = Math.min(75, Math.max(25, ratio))
    ratioRef.current = clamped
    setLeftRatio(clamped)
  }, [])

  const handleMouseUp = useCallback((): void => {
    if (!isDraggingRef.current) return
    isDraggingRef.current = false
    setIsDragging(false)
    saveRatio(ratioRef.current)
  }, [])

  useEffect(() => {
    if (!isDragging) return
    const onMove = (event: MouseEvent): void => handleMouseMove(event)
    const onUp = (): void => handleMouseUp()
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [isDragging, handleMouseMove, handleMouseUp])

  return { leftRatio, isDragging, containerRef, handleMouseDown, handleMouseMove, handleMouseUp }
}
