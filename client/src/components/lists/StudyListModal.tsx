import React, { useState } from 'react'
import { X } from 'lucide-react'
import { OverlayDialog } from '@/components/ui/OverlayDialog'
import { Button } from '@/components/ui/Button'
import {
  STUDY_LIST_COLORS,
  type StudyList,
  type StudyListColor,
} from '@/types/studyList'

interface StudyListModalProps {
  readonly initialList?: StudyList | null
  readonly onClose: () => void
  readonly onSubmit: (values: {
    name: string
    description: string
    color: StudyListColor
  }) => Promise<void>
}

export const StudyListModal = ({
  initialList,
  onClose,
  onSubmit,
}: StudyListModalProps): React.JSX.Element => {
  const [name, setName] = useState(initialList?.name ?? '')
  const [description, setDescription] = useState(initialList?.description ?? '')
  const [color, setColor] = useState<StudyListColor>(initialList?.color ?? 'blue')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isEditing = Boolean(initialList)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('List name is required')
      return
    }
    setIsSubmitting(true)
    setError(null)
    try {
      await onSubmit({
        name: trimmedName,
        description: description.trim(),
        color,
      })
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setIsSubmitting(false)
    }
  }

  return (
    <OverlayDialog
      label={isEditing ? 'Edit study list' : 'Create study list'}
      onDismiss={onClose}
      dismissOnBackdrop
      className="flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
    >
      <div
        className="glass-card w-full max-w-md rounded-3xl border-line-strong shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-surface-muted/40">
          <h2 className="text-sm font-bold tracking-tight text-foreground font-display">
            {isEditing ? 'Edit Study List' : 'New Study List'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="study-list-name"
              className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist"
            >
              List Name
            </label>
            <input
              id="study-list-name"
              type="text"
              autoFocus
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Interview Warmup, Weak Spots..."
              className="w-full bg-surface-muted/70 border border-line rounded-full px-4 py-2.5 text-sm text-foreground placeholder:text-foreground-muted/60 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 font-geist transition-all"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="study-list-desc"
              className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist"
            >
              Description (Optional)
            </label>
            <textarea
              id="study-list-desc"
              rows={2}
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What are you focusing on with this list?"
              className="w-full bg-surface-muted/70 border border-line rounded-2xl px-4 py-2.5 text-sm text-foreground placeholder:text-foreground-muted/60 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 resize-none font-geist transition-all"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
              Accent Color
            </span>
            <div className="flex items-center gap-2.5">
              {STUDY_LIST_COLORS.map((option) => {
                const selected = color === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setColor(option.value)}
                    aria-label={option.label}
                    aria-pressed={selected}
                    className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                      selected
                        ? 'border-white scale-110 bg-surface-elevated shadow-sm'
                        : 'border-line bg-surface-muted/60 hover:border-line-strong'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${option.dotClass}`} />
                  </button>
                )
              })}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-accent-red font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-line">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting} disabled={!name.trim()}>
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create List'}
            </Button>
          </div>
        </form>
      </div>
    </OverlayDialog>
  )
}
