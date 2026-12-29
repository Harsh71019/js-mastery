import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface ErrorBoundaryProps {
  readonly children: ReactNode
  readonly fallback?: ReactNode
  readonly resetKey?: string
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  public override componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null })
    }
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught an unhandled rendering error:', error, errorInfo)
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, error: null })
  }

  private handleGoHome = (): void => {
    window.location.href = '/'
  }

  public override render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6 bg-surface bg-grid-pattern text-foreground">
          <div className="glass-card max-w-md w-full p-7 rounded-3xl border-line-strong shadow-2xl flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-accent-red/10 border border-accent-red/25 flex items-center justify-center text-accent-red mb-4">
              <AlertTriangle size={22} />
            </div>

            <h2 className="text-base font-bold font-display tracking-tight text-foreground mb-2">
              Something went wrong
            </h2>

            <p className="text-xs text-foreground-muted mb-6 leading-relaxed">
              An unexpected client error occurred while rendering this view. You can reload the component or return to the dashboard.
            </p>

            {this.state.error?.message && (
              <div className="w-full mb-6 p-3.5 rounded-2xl bg-surface-muted/80 border border-line text-left font-mono text-[11px] text-accent-red/90 break-words max-h-32 overflow-y-auto">
                {this.state.error.message}
              </div>
            )}

            <div className="flex items-center gap-3 w-full">
              <Button
                variant="secondary"
                size="md"
                onClick={this.handleReset}
                className="flex-1 text-xs font-geist"
              >
                <RefreshCw size={14} />
                <span>Try Again</span>
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={this.handleGoHome}
                className="flex-1 text-xs font-geist"
              >
                <Home size={14} />
                <span>Dashboard</span>
              </Button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
