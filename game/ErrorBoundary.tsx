'use client'

import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * Catches render-time errors in the game tree so a crash surfaces as a readable
 * message overlay instead of a silent blank canvas.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('[game] render error:', error)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="absolute inset-0 grid place-items-center bg-[#8ec9f2] p-8 text-center">
          <div className="max-w-md rounded-xl bg-black/60 p-5 text-white">
            <div className="mb-2 text-lg font-semibold">The arena failed to load</div>
            <pre className="overflow-auto text-left text-xs text-rose-200">
              {this.state.error.message}
            </pre>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
