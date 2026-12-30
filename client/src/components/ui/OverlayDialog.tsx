import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface OverlayDialogProps {
  readonly label: string
  readonly className: string
  readonly children: ReactNode
  readonly onDismiss?: () => void
  readonly dismissOnBackdrop?: boolean
}

export const OverlayDialog = ({
  label,
  className,
  children,
  onDismiss,
  dismissOnBackdrop,
}: OverlayDialogProps) => {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={`fixed inset-0 m-0 h-dvh w-full max-h-none max-w-none overflow-hidden overscroll-contain pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] text-inherit ${className}`}
      onCancel={event => {
        event.preventDefault()
        onDismiss?.()
      }}
      onClick={event => {
        if (dismissOnBackdrop && event.target === event.currentTarget) onDismiss?.()
      }}
    >
      {children}
    </dialog>
  )
}
