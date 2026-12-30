import { PL_APP } from './app.ts'
import { PL_SOCIAL } from './social.ts'
import { PL_JOURNAL } from './journal.ts'
import { PL_ONBOARDING } from './onboarding.ts'
import { PL_SETTINGS } from './settings.ts'
import { PL_LIB } from './lib.ts'

/** Every Polish translation, keyed by the English words */
export const PL: Record<string, string> = { ...PL_LIB, ...PL_APP, ...PL_SOCIAL, ...PL_JOURNAL, ...PL_ONBOARDING, ...PL_SETTINGS }
