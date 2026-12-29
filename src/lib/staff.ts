// Staff roles, as the server sets them (backend/adminRoutes.js, Admin → People): custom claims on the
// account are the authority. The app only reads them, to show staff-only tools like "Replay onboarding".
import type { User as FirebaseUser } from 'firebase/auth'

/** Same rule as roleFromClaims in backend/adminRoutes.js */
export function isAdminClaims(claims: Record<string, unknown> | null | undefined): boolean {
  return claims?.admin === true || claims?.role === 'admin'
}

/** Whether the signed-in account is an admin. Never true without an account or offline. */
export async function isAdminAccount(user: FirebaseUser | null | undefined): Promise<boolean> {
  if (!user) return false
  try {
    const token = await user.getIdTokenResult()
    return isAdminClaims(token.claims)
  } catch {
    return false
  }
}
