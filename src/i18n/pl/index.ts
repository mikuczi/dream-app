import { PL_APP } from './app.ts'
import { PL_SOCIAL } from './social.ts'
import { PL_JOURNAL } from './journal.ts'
import { PL_ONBOARDING } from './onboarding.ts'
import { PL_SETTINGS } from './settings.ts'
import { PL_LIB } from './lib.ts'
import { PL_SCHOOLS } from './schools.ts'

const ALL = [PL_LIB, PL_APP, PL_SOCIAL, PL_JOURNAL, PL_ONBOARDING, PL_SETTINGS, PL_SCHOOLS]

// Where two screens wrote different Polish for the same English, this is the one shown
const CHOSEN: Record<string, string> = {
  'Sign in': 'Zaloguj się',
  'Invite': 'Zaproś',
  'Lucid': 'Świadome',
  'Back': 'Wróć',
  'Try again': 'Spróbuj jeszcze raz',
  'This week': 'W tym tygodniu',
}

/** Plain words: a value with "one|few|many" forms is only used by plural() */
export const PL: Record<string, string> = Object.assign({},
  ...ALL.map(d => Object.fromEntries(Object.entries(d).filter(([, v]) => !v.includes('|')))),
  CHOSEN)

/** Polish plural forms, "sen|sny|snów", for plural() */
export const PL_PLURALS: Record<string, string> = Object.assign({},
  ...ALL.map(d => Object.fromEntries(Object.entries(d).filter(([, v]) => v.includes('|')))))
