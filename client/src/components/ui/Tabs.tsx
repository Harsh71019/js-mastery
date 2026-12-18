import React from 'react'
import { RubberSegment } from '@/components/bits'

interface TabOption {
  readonly value: string
  readonly label: string
}

interface TabsProps {
  readonly options: readonly TabOption[]
  readonly activeValue: string
  readonly onChange: (value: string) => void
  readonly className?: string
}

export const Tabs = ({
  options,
  activeValue,
  onChange,
  className = '',
}: TabsProps): React.JSX.Element => (
  <RubberSegment
    options={options}
    value={activeValue}
    onChange={onChange}
    className={className}
  />
)
