import React from 'react'
import { GlideSelect } from '@/components/bits'

interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  readonly options: readonly { value: string; label: string }[]
  readonly size?: 'sm' | 'md' | 'lg'
}

export const Select = ({
  options,
  value,
  defaultValue,
  onChange,
  disabled,
  className = '',
  size = 'sm',
  'aria-label': ariaLabel,
}: SelectProps): React.JSX.Element => {
  const stringValue = value !== undefined ? String(value) : undefined
  const stringDefault = defaultValue !== undefined ? String(defaultValue) : undefined

  const handleSelectChange = (nextValue: string): void => {
    if (!onChange) return
    const syntheticEvent = {
      target: { value: nextValue },
      currentTarget: { value: nextValue },
    } as React.ChangeEvent<HTMLSelectElement>
    onChange(syntheticEvent)
  }

  return (
    <GlideSelect
      options={options.map((o) => ({ value: o.value, label: o.label }))}
      value={stringValue}
      defaultValue={stringDefault}
      onChange={handleSelectChange}
      disabled={disabled}
      ariaLabel={ariaLabel}
      size={size}
      radius={999}
      menuWidth={210}
      surfaceColor="var(--panel-base)"
      highlightColor="var(--color-surface-elevated)"
      accentColor="var(--color-accent)"
      textColor="var(--color-foreground)"
      className={className}
    />
  )
}
