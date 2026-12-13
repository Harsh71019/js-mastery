import React from 'react'

interface PageContainerProps {
  readonly children: React.ReactNode
  readonly className?: string
}

export const PageContainer = ({ children, className = '' }: PageContainerProps): React.JSX.Element => (
  <div className={`max-w-[1200px] overflow-x-clip mx-auto px-4 sm:px-6 py-4 sm:py-6 ${className}`}>
    {children}
  </div>
)
