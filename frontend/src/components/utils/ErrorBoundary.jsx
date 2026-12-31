import React from 'react'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Unexpected UI error' }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-chiya-cream flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border-2 border-chiya-ink rounded-3xl p-8 text-center shadow-pop space-y-4">
            <div className="text-4xl">🍵</div>
            <h1 className="text-2xl font-display font-black text-chiya-ink">Oops, the kettle spilled!</h1>
            <p className="text-sm text-chiya-ink/70">
              Something went wrong while loading this screen. Reloading usually fixes it right away.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs font-mono bg-chiya-cream px-3 py-2 rounded-xl text-red-600 break-words">
                {this.state.errorMessage}
              </p>
            )}
            <div className="flex gap-3 justify-center pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn-primary py-2.5 px-5 text-sm"
              >
                Reload Chiya Ghar
              </button>
              <a href="/" className="btn-outline py-2.5 px-5 text-sm">
                Go Home
              </a>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default ErrorBoundary
