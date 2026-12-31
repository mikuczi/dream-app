import { useCallback, useEffect, useState } from 'react'

/** `npm run demo`: invented data served by the dev server itself, and no Firebase. Never in a build. */
export const DEMO = import.meta.env.DEV && import.meta.env.MODE === 'demo'

const BACKEND = DEMO ? '' : (import.meta.env.VITE_BACKEND_URL ?? '').trim().replace(/\/+$/, '')
const BASE = `${BACKEND}/admin/api`

export class ApiError extends Error {
  status: number
  code: string
  body: Record<string, unknown> | null
  constructor(status: number, code: string, body: Record<string, unknown> | null = null) {
    super(code)
    this.status = status
    this.code = code
    this.body = body
  }
}

let tokenProvider: () => Promise<string> = async () => {
  throw new ApiError(401, 'sign_in_required')
}
/** Where ID tokens come from: the signed-in Firebase user, or a demo token. */
export function setTokenProvider(provider: () => Promise<string>) {
  tokenProvider = provider
}

let onLostAccess: (err: ApiError) => void = () => {}
/** Called when the backend says this session no longer has access (signed out, revoked, no claim). */
export function setLostAccessHandler(handler: (err: ApiError) => void) {
  onLostAccess = handler
}
const LOST_ACCESS = new Set(['sign_in_required', 'invalid_token', 'token_expired', 'session_revoked', 'account_disabled', 'not_staff'])

async function request<T>(path: string, method: 'GET' | 'POST', body?: unknown, signal?: AbortSignal): Promise<T> {
  const token = await tokenProvider()
  let res: Response
  try {
    res = await fetch(BASE + path, {
      method,
      signal,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err
    throw new ApiError(0, 'network')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const err = new ApiError(res.status, typeof data?.error === 'string' ? data.error : `http_${res.status}`, data)
    if (LOST_ACCESS.has(err.code) && path !== '/me') onLostAccess(err)
    throw err
  }
  return data as T
}

export const apiGet = <T>(path: string, signal?: AbortSignal) => request<T>(path, 'GET', undefined, signal)
export const apiPost = <T>(path: string, body: unknown = {}) => request<T>(path, 'POST', body)

const MESSAGES: Record<string, string> = {
  network: BACKEND
    ? `Can't reach the backend at ${BACKEND}. Check that it's running and that it allows this site (CORS).`
    : "Can't reach the backend. Set VITE_BACKEND_URL.",
  sign_in_required: 'Please sign in again.',
  invalid_token: 'Your session ran out. Please sign in again.',
  token_expired: 'Your session ran out. Please sign in again.',
  session_revoked: 'Your sessions were signed out. Please sign in again.',
  account_disabled: 'This account is disabled.',
  not_staff: "This account isn't an admin or a moderator.",
  admins_only: 'Only admins can do that.',
  firebase_not_configured: 'The backend has no Firebase credentials yet.',
  not_on_yourself: "You can't do that to your own account.",
  anonymous_account: "Anonymous accounts can't be staff: they have no sign-in.",
  confirmation_mismatch: "That didn't match, so nothing was deleted.",
  confirmation_required: 'Please confirm first.',
  empty_list: 'Invite-only needs at least one email. An empty list lets everyone in.',
  invalid_emails: "Some of those don't look like email addresses.",
  not_found: 'Not found. It may have just been deleted.',
  not_linked: "That number isn't linked to this account.",
  not_on_wall: "That post isn't on the wall.",
  image_not_connected: 'The server has no picture maker connected.',
  image_failed: "The pictures didn't come out. Nothing changed, so you can try again.",
  needs_index: 'Firestore needs an index for this. See the admin README.',
  bad_id: "That id doesn't look right.",
  bad_until: "That end date doesn't work. Pick one in the next ten years.",
  store_plan_running: "They pay for this plan themselves, so only they can end it, in the App Store or on the web.",
  bad_guide: 'Something in the instructions is empty or too long.',
  no_change: 'Nothing has changed, so there is nothing to publish.',
  changed_meanwhile: 'Somebody else published a new version in the meantime. Reload the page and look at it first.',
  empty_dream: 'Write or pick a dream first.',
  dream_too_long: 'That dream is too long to try. Keep it under 6,000 characters.',
  try_limit: "That's 40 tries today, the most in one day. Tomorrow there are 40 more.",
  readings_not_connected: "This server isn't connected to Claude, so there is nothing to try.",
  reading_busy: 'Claude is busy right now. Try again in a minute.',
  reading_config: "The server's key for Claude doesn't work.",
  reading_upstream: "Claude didn't answer. Try again in a moment.",
  reading_refusal: "Claude didn't want to read this dream. Try another one.",
  reading_bad_output: 'The answer came back incomplete. That can happen with a new instruction: try again, or change it back.',
  server_error: 'Something went wrong on the server. Try again.',
}

export function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'invalid_emails' && Array.isArray(err.body?.invalid)) {
      return `${MESSAGES.invalid_emails} ${(err.body.invalid as string[]).slice(0, 3).join(', ')}`
    }
    if (err.code === 'bad_guide' && typeof err.body?.field === 'string') return `The part “${err.body.field}” is empty or too long.`
    return MESSAGES[err.code] ?? `Something went wrong (${err.code}).`
  }
  return 'Something went wrong. Try again.'
}

/**
 * Loads a path and keeps the last result on screen while it reloads.
 * `path: null` waits.
 */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | undefined>(undefined)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(Boolean(path))
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (!path) return
    const ctrl = new AbortController()
    setLoading(true)
    apiGet<T>(path, ctrl.signal).then(
      result => { if (!ctrl.signal.aborted) { setData(result); setError(null); setLoading(false) } },
      err => { if (!ctrl.signal.aborted) { setError(err instanceof ApiError ? err : new ApiError(0, 'network')); setLoading(false) } },
    )
    return () => ctrl.abort()
  }, [path, nonce])

  const reload = useCallback(() => setNonce(n => n + 1), [])
  return { data, error, loading, reload, setData }
}
