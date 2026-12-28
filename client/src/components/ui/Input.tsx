import React from 'react'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  readonly icon?: React.ReactNode
}

export const Input = ({ icon, className = '', ...props }: InputProps): React.JSX.Element => {
  return (
    <div className="relative">
      {icon && (
        <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted">
          {icon}
        </div>
      )}
      <input
        className={`
          bg-surface-muted/70 border border-line text-foreground text-base sm:text-xs font-geist rounded-full
          ${icon ? 'pl-9 pr-4' : 'px-4'} py-2
          hover:border-line-strong focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25
          transition-all duration-200 placeholder:text-foreground-muted/60 backdrop-blur-sm
          ${className}
        `}
        {...props}
      />
    </div>
  )
}
