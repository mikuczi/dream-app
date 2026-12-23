// Connecting a WhatsApp number to this journal.
import { auth } from './firebase'

/** The dream line's WhatsApp number, digits only with country code (e.g. 4915112345678). */
export const WHATSAPP_NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER ?? '').replace(/\D/g, '')
const BACKEND = import.meta.env.VITE_BACKEND_URL ?? ''

export const whatsappReady = Boolean(WHATSAPP_NUMBER && BACKEND)

export function formatNumber(digits = WHATSAPP_NUMBER): string {
  return digits ? `+${digits.replace(/(\d{2})(\d{3})(\d{3})(\d+)/, '$1 $2 $3 $4')}` : ''
}

/** Opens WhatsApp on a chat with the dream line, optionally with a message typed in. */
export function whatsappUrl(text?: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

async function authed(path: string, method: 'GET' | 'POST') {
  const user = auth?.currentUser
  if (!user) throw new Error('no_account')
  const res = await fetch(`${BACKEND}${path}`, {
    method,
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'server_error')
  return res.json()
}

/** A one-time code. Sending "LINK <code>" from WhatsApp connects that number to this account. */
export async function getLinkCode(): Promise<{ code: string; expiresAt: number }> {
  return authed('/whatsapp/link-code', 'POST')
}

export async function isWhatsAppConnected(): Promise<boolean> {
  return (await authed('/whatsapp/status', 'GET')).connected === true
}
