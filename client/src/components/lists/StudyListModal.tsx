import React, { useState } from 'react'
import { X } from 'lucide-react'
import { OverlayDialog } from '@/components/ui/OverlayDialog'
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
      className="flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#0c0c0c] border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] bg-white/[0.02]">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white font-geist">
            {isEditing ? 'Edit Study List' : 'New Study List'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-text-tertiary hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="study-list-name"
              className="text-[10px] font-bold uppercase tracking-widest text-text-secondary font-geist"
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
              className="w-full bg-white/[0.04] border border-white/10 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-text-tertiary focus:outline-none focus:border-accent-blue focus:ring-1 focus:ring-accent-blue/40 font-geist"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="study-list-desc"
              className="text-[10px] font-bold uppercase tracking-widest text-text-secondary font-geist"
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
              className="w-full bg-white/[0.04] border border-white/10 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-text-tertiary focus:outline-none focus:border-accent-blue focus:ring-1 focus:ring-accent-blue/40 resize-none font-geist"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-text-secondary font-geist">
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
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-all cursor-pointer ${
                      selected
                        ? 'border-white scale-105 bg-white/10'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/30'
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

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider text-text-secondary hover:text-white hover:bg-white/5 transition-colors cursor-pointer font-geist"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="px-4 py-2 rounded-lg bg-accent-blue text-white text-xs font-bold uppercase tracking-wider hover:bg-accent-blue/90 disabled:opacity-40 transition-colors cursor-pointer font-geist"
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create List'}
            </button>
          </div>
        </form>
      </div>
    </OverlayDialog>
  )
}
