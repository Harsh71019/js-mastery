import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface OverlayDialogProps {
  readonly label?: string
  readonly labelledBy?: string
  readonly describedBy?: string
  readonly className: string
  readonly children: ReactNode
  readonly onDismiss?: () => void
  readonly dismissOnBackdrop?: boolean
}

export const OverlayDialog = ({
  label,
  labelledBy,
  describedBy,
  className,
  children,
  onDismiss,
  dismissOnBackdrop,
}: OverlayDialogProps) => {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null

    if (!dialog.open) {
      dialog.showModal()
    }

    return () => {
      if (dialog.open) {
        dialog.close()
      }
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={`fixed inset-0 m-0 h-dvh w-full max-h-none max-w-none overflow-hidden text-inherit ${className}`}
      onCancel={(event) => {
        event.preventDefault()
        onDismiss?.()
      }}
      onClick={(event) => {
        if (dismissOnBackdrop && event.target === event.currentTarget) onDismiss?.()
      }}
    >
      {children}
    </dialog>
  )
}
