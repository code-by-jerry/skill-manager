import { AlertTriangle, RotateCw } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { Card } from './card'

interface ErrorBoundaryProps {
  children: ReactNode
  variant?: 'app' | 'route'
  onReset?: () => void
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught render failure:', error, info)
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' })
    this.props.onReset?.()
  }

  private handleReload = () => {
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    const isApp = (this.props.variant ?? 'app') === 'app'

    return (
      <div
        className={cn(
          'grid place-items-center px-4',
          isApp ? 'min-h-dvh bg-canvas py-10' : 'py-10 sm:py-16',
        )}
      >
        <Card className="w-full max-w-md p-7 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-danger-soft text-danger">
            <AlertTriangle className="size-5" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-[17px] font-semibold tracking-[-0.02em] text-ink">
            Something went wrong
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
            {isApp
              ? 'The workspace hit an unexpected problem. Your data is safe in the cloud.'
              : 'This screen hit an unexpected problem. Other sections of the app still work.'}
          </p>
          {this.state.message ? (
            <p className="mt-2 truncate rounded-lg bg-soft px-2.5 py-1.5 text-[11px] text-muted">
              {this.state.message}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-line px-4 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
            >
              <RotateCw className="size-3.5" strokeWidth={2} aria-hidden="true" />
              Reload
            </button>
          </div>
        </Card>
      </div>
    )
  }
}
