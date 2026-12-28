import React, { useState } from 'react'

interface SkeletonHintProps {
  readonly hint: string
  readonly onReveal?: () => void
}

export const SkeletonHint = ({ hint, onReveal }: SkeletonHintProps): React.JSX.Element => {
  const [isRevealed, setIsRevealed] = useState(false)

  const handleToggle = () => {
    setIsRevealed((prev) => {
      if (!prev) onReveal?.()
      return !prev
    })
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleToggle}
        className="text-accent-blue text-xs hover:underline cursor-pointer"
      >
        {isRevealed ? 'Hide hint' : "I don't know where to start"}
      </button>

      <div
        className="overflow-hidden transition-all duration-300"
        style={{ maxHeight: isRevealed ? '400px' : '0px', opacity: isRevealed ? 1 : 0 }}
      >
        <pre className="mt-3 bg-bg-tertiary border border-border-default rounded p-4 text-text-secondary text-xs font-jetbrains leading-relaxed overflow-x-auto whitespace-pre-wrap">
          {hint}
        </pre>
      </div>
    </div>
  )
}
