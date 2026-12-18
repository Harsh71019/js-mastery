import React from 'react'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  readonly size?: 'sm' | 'md' | 'lg'
  readonly isLoading?: boolean
}

export const Button = ({
  children,
  variant = 'secondary',
  size = 'md',
  isLoading = false,
  className = '',
  disabled,
  ...props
}: ButtonProps): React.JSX.Element => {
  const baseStyles =
    'inline-flex items-center justify-center font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent active-press select-none'

  const variants = {
    primary:
      'bg-accent text-accent-foreground hover:bg-accent-strong border border-white/15 shadow-glow hover:shadow-glow-strong',
    secondary:
      'bg-surface-muted/70 text-foreground hover:bg-surface-elevated border border-line hover:border-line-strong shadow-sm backdrop-blur-sm',
    ghost:
      'bg-transparent text-foreground-muted hover:text-foreground hover:bg-surface-muted/60 border border-transparent',
    danger:
      'bg-accent-red/12 text-accent-red hover:bg-accent-red hover:text-white border border-accent-red/25 shadow-[0_0_14px_-4px_rgba(251,95,120,0.4)]',
  }

  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs rounded-full gap-1.5 font-geist',
    md: 'px-4 py-2 text-sm rounded-full gap-2',
    lg: 'px-6 py-2.5 text-sm rounded-full gap-2.5',
  }

  return (
    <button
      type="button"
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          {children}
        </span>
      ) : (
        children
      )}
    </button>
  )
}
