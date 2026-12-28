import React from 'react'

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  readonly options: readonly { value: string; label: string }[]
}

export const Select = ({ options, className = '', ...props }: SelectProps): React.JSX.Element => {
  return (
    <select
      className={`
        bg-surface-muted/70 border border-line text-foreground text-base sm:text-xs font-geist rounded-full
        px-3.5 py-2 hover:border-line-strong focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25
        transition-all duration-200 cursor-pointer appearance-none pr-9 bg-no-repeat bg-[right_0.75rem_center] backdrop-blur-sm
        ${className}
      `}
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='15' height='15' viewBox='0 0 24 24' fill='none' stroke='%23a1a8ba' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`,
      }}
      {...props}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value} className="bg-surface-elevated text-foreground">
          {option.label}
        </option>
      ))}
    </select>
  )
}
