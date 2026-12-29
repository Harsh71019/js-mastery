import { OverlayDialog } from '@/components/ui/OverlayDialog'
import React, { useId } from 'react'
import { Button } from './Button'

interface ModalProps {
  readonly isOpen: boolean
  readonly title: string
  readonly message: string
  readonly confirmLabel?: string
  readonly cancelLabel?: string
  readonly onConfirm: () => void
  readonly onCancel: () => void
}

export const Modal = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ModalProps): React.JSX.Element | null => {
  const titleId = useId()
  const descId = useId()

  if (!isOpen) return null

  return (
    <OverlayDialog
      labelledBy={titleId}
      describedBy={descId}
      onDismiss={onCancel}
      dismissOnBackdrop
      className="flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
    >
      <div
        className="glass-card rounded-3xl p-6 sm:p-7 w-full max-w-md max-h-full overflow-y-auto shadow-2xl relative border-line-strong"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id={titleId} className="text-foreground text-base sm:text-lg font-bold font-display tracking-tight mb-2">{title}</h3>
        <p id={descId} className="text-foreground-muted text-xs sm:text-sm font-medium mb-6 leading-relaxed">{message}</p>
        <div className="flex flex-wrap gap-2.5 sm:gap-3 justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={onCancel}
            className="uppercase tracking-wider px-4"
          >
            {cancelLabel}
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={onConfirm}
            className="uppercase tracking-wider px-5"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </OverlayDialog>
  )
}
