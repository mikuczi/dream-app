import { Component, type ReactNode } from 'react'
import { reportError } from '../lib/errorReport'

/** A page that breaks is reported and says so, instead of leaving a blank screen. */
export class Crash extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidCatch(error: unknown) { reportError(error, 'react') }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="notice notice--danger" style={{ margin: 24 }}>
        <span>This page broke. It has been reported in Errors.</span>
        <button type="button" className="btn btn--sm" onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }
}
