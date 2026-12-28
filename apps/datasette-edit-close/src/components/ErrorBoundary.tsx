import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

type Props = {
  children: ReactNode
  onReset?: () => void
}

type State = {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <h2 className="text-lg font-semibold text-destructive">Сбой интерфейса</h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            {this.state.error.message ||
              'Произошла непредвиденная ошибка. Рабочая база не изменена на диске браузера.'}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              this.setState({ error: null })
              this.props.onReset?.()
            }}
          >
            Вернуться к рабочему экрану
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}