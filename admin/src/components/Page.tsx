import type { ReactNode } from 'react'
import { Ban, RefreshCw } from 'lucide-react'
import { errorText, type ApiError } from '../lib/api'

/** The top of a page: one headline, one sentence, and what you can do. */
export function PageHead({ title, children, onReload, loading = false, actions }: {
  title: string; children?: ReactNode; onReload?: () => void; loading?: boolean; actions?: ReactNode
}) {
  return (
    <header className="page-head">
      <div>
        <h1 className="h1">{title}</h1>
        {children && <p>{children}</p>}
      </div>
      <div className="page-head__actions">
        {actions}
        {onReload && <button type="button" className="btn" onClick={onReload} disabled={loading}><RefreshCw />Refresh</button>}
      </div>
    </header>
  )
}

export const LoadError = ({ error, onRetry }: { error: ApiError; onRetry: () => void }) => (
  <div className="notice notice--danger">
    <Ban /><span>{errorText(error)}</span>
    <button type="button" className="btn btn--sm" onClick={onRetry}>Try again</button>
  </div>
)

export function Figure({ label, value, small, children }: { label: string; value: ReactNode; small?: ReactNode; children?: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="value">{value}{small && <small>{small}</small>}</dd>
      {children && <p>{children}</p>}
    </div>
  )
}
