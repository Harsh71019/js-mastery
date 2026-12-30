import React from 'react'

interface PageContainerProps {
  readonly children: React.ReactNode
  readonly className?: string
}

export const PageContainer = ({ children, className = '' }: PageContainerProps): React.JSX.Element => (
  <div className={`w-full overflow-x-clip px-3 sm:px-5 lg:px-6 py-3 sm:py-4 ${className}`}>
    {children}
  </div>
)
