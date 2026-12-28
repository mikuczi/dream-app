/**
 * Reads the server's keys, and forgives how they were pasted.
 *
 * A value copied into a dashboard can carry a line break or quotes, and then a key that looks right
 * is refused. Import this before anything that reads process.env.
 *
 * FIREBASE_SERVICE_ACCOUNT can hold the whole file from Firebase Console → Project settings →
 * Service accounts → Generate new private key. It fills in the three separate Firebase values.
 */
import 'dotenv/config'

const KEYS = [
  'ANTHROPIC_API_KEY', 'ANALYSIS_MODEL', 'OPENAI_API_KEY', 'TRANSCRIBE_MODEL',
  'FIREBASE_SERVICE_ACCOUNT', 'FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY', 'BLOB_READ_WRITE_TOKEN',
  'HF_API_KEY_ID', 'HF_API_KEY_SECRET', 'HF_IMAGE_MODEL',
  'WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_APP_SECRET',
  'STRIPE_SECRET_KEY', 'STRIPE_PRICE_MONTH', 'STRIPE_PRICE_YEAR',
  'FRONTEND_URL', 'ADMIN_URL', 'ADMIN_TOKEN',
]

const clean = value => {
  const v = value.trim()
  const quoted = v.length > 1 && (v[0] === '"' || v[0] === "'") && v.at(-1) === v[0]
  return quoted ? v.slice(1, -1).trim() : v
}

export function readKeys(env) {
  for (const key of KEYS) {
    if (typeof env[key] !== 'string') continue
    const value = clean(env[key])
    if (value) env[key] = value
    else delete env[key] // left empty in the dashboard is the same as not set
  }

  if (env.FIREBASE_SERVICE_ACCOUNT) {
    try {
      const file = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT)
      env.FIREBASE_PROJECT_ID ||= file.project_id
      env.FIREBASE_CLIENT_EMAIL ||= file.client_email
      env.FIREBASE_PRIVATE_KEY ||= file.private_key
    } catch {
      // Never log the value: it is a secret.
      console.error('[env] FIREBASE_SERVICE_ACCOUNT is not the whole JSON file from Firebase')
    }
  }
  return env
}

readKeys(process.env)
