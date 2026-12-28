import { Component, type ReactNode } from 'react'
import { reportError } from '../lib/errorReport'

/** If a screen breaks, it is reported and the app offers to start again instead of going blank. */
export class Crash extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidCatch(error: unknown) { reportError(error, 'react') }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="screen" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', padding: 24, textAlign: 'center' }}>
        <div style={{ display: 'grid', gap: 16, maxWidth: 320 }}>
          <p style={{ margin: 0, color: 'var(--text-primary)' }}>Something went wrong on this screen.</p>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>We have been told. Your dreams are safe.</p>
          <button type="button" className="btn-primary" onClick={() => location.reload()}>Start again</button>
        </div>
      </div>
    )
  }
}
