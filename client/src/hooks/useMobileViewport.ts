import { useEffect, useState } from 'react'

export interface MobileViewportState {
  readonly isMobile: boolean
  readonly keyboardOpen: boolean
  readonly viewportHeight: number
  readonly viewportOffsetTop: number
}

const MOBILE_MEDIA_QUERY = '(max-width: 1023px)'
const KEYBOARD_THRESHOLD_PX = 120

const readViewportState = (): MobileViewportState => {
  if (typeof window === 'undefined') {
    return {
      isMobile: false,
      keyboardOpen: false,
      viewportHeight: 800,
      viewportOffsetTop: 0,
    }
  }

  const isMobile = window.matchMedia(MOBILE_MEDIA_QUERY).matches
  const vv = window.visualViewport
  const viewportHeight = vv ? Math.round(vv.height) : window.innerHeight
  const viewportOffsetTop = vv ? Math.round(vv.offsetTop) : 0
  const keyboardOpen = Boolean(
    isMobile && vv && window.innerHeight - vv.height > KEYBOARD_THRESHOLD_PX,
  )

  return {
    isMobile,
    keyboardOpen,
    viewportHeight,
    viewportOffsetTop,
  }
}

export const useMobileViewport = (): MobileViewportState => {
  const [state, setState] = useState<MobileViewportState>(readViewportState)

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY)
    const vv = window.visualViewport

    const update = () => {
      const next = readViewportState()
      setState((prev) => {
        if (
          prev.isMobile === next.isMobile &&
          prev.keyboardOpen === next.keyboardOpen &&
          prev.viewportHeight === next.viewportHeight &&
          prev.viewportOffsetTop === next.viewportOffsetTop
        ) {
          return prev
        }
        return next
      })
    }

    update()
    mediaQuery.addEventListener('change', update)
    window.addEventListener('resize', update)
    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', update)

    return () => {
      mediaQuery.removeEventListener('change', update)
      window.removeEventListener('resize', update)
      vv?.removeEventListener('resize', update)
      vv?.removeEventListener('scroll', update)
    }
  }, [])

  return state
}
