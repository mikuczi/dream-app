// The app's words in the person's language. The language is the one they speak to the app in
// (Settings › Language you speak, saved by lib/voice.ts), or the phone's own language until they pick one.
// English is the key: t('Save') shows "Zapisz" in Polish and "Save" in English, so a missing
// translation falls back to English instead of breaking. Polish words live in src/i18n/pl/*.ts.
//
//   t('Liked by {name}', { name })        → "Polubione przez Ola"
//   plural(n, '{n} dream', '{n} dreams')  → "1 sen", "3 sny", "5 snów" (Polish forms come from the dictionary,
//                                           written as "{n} sen|{n} sny|{n} snów")

import { PL, PL_PLURALS } from '../i18n/pl/index.ts'
import { feminine } from '../i18n/pl/feminine.ts'

export type UiLang = 'en' | 'pl'

const KEY_LANGUAGE = 'dj_voice_language'   // the same key lib/voice.ts saves the spoken language under

function detect(): UiLang {
  if (typeof window === 'undefined') return 'en'   // tests run in node, in English
  let id = ''
  try { id = localStorage.getItem(KEY_LANGUAGE) ?? '' } catch { /* private mode */ }
  if (!id && typeof navigator !== 'undefined') id = navigator.languages?.[0] ?? navigator.language ?? ''
  return id.toLowerCase().startsWith('pl') ? 'pl' : 'en'
}

let lang: UiLang = detect()
const listeners = new Set<() => void>()

export const uiLang = (): UiLang => lang
/** For dates and numbers: toLocaleDateString(locale(), …) */
export const locale = (): string => (lang === 'pl' ? 'pl-PL' : 'en-US')

/** Call when the spoken language changes; the whole app switches with it */
export function refreshUiLang(): void {
  const next = detect()
  if (next === lang) return
  lang = next
  if (typeof document !== 'undefined') document.documentElement.lang = lang
  listeners.forEach(f => f())
}
export function onUiLang(f: () => void): () => void { listeners.add(f); return () => { listeners.delete(f) } }
if (typeof document !== 'undefined') document.documentElement.lang = lang

// Whether Polish speaks to a woman ("opowiedziałaś") or a man ("opowiedziałeś"). App.tsx finds out (lib/polishForm.ts);
// kept on the phone so the first screen is right too. Nothing is drawn anew: the next words simply come in the new form.
const KEY_FORM = 'dj_pl_form'
let toWoman = false
try { toWoman = typeof window !== 'undefined' && localStorage.getItem(KEY_FORM) === 'f' } catch { /* private mode */ }
export function setPolishForm(form: 'f' | 'm' | null): void {
  toWoman = form === 'f'
  try { if (form) localStorage.setItem(KEY_FORM, form); else localStorage.removeItem(KEY_FORM) } catch { /* private mode */ }
}
const inForm = (said: string) => (toWoman ? feminine(said) : said)

type Vars = Record<string, string | number | undefined | null>
function fill(s: string, vars?: Vars): string {
  if (!vars) return s
  return s.replace(/\{(\w+)\}/g, (all, k) => (vars[k] === undefined || vars[k] === null ? all : String(vars[k])))
}

/** The English words, in the person's language */
export function t(en: string, vars?: Vars): string {
  const said = lang === 'pl' ? PL[en] : undefined
  return fill(said === undefined ? en : inForm(said), vars)
}

/** Polish has three plural forms: 1 sen, 2–4 sny (but 12–14 snów), 5+ snów */
export function plFormIndex(n: number): 0 | 1 | 2 {
  const a = Math.abs(n)
  if (a === 1) return 0
  const ten = a % 10, hundred = a % 100
  return ten >= 2 && ten <= 4 && !(hundred >= 12 && hundred <= 14) ? 1 : 2
}

/** One or many, with {n} filled in. The Polish entry for `many` holds "one|few|many". */
export function plural(n: number, one: string, many: string, vars?: Vars): string {
  const all = { n, ...vars }
  if (lang === 'pl') {
    const said = PL_PLURALS[many] ?? PL_PLURALS[one] ?? PL[many] ?? PL[one]
    if (said) {
      const forms = inForm(said).split('|')
      return fill(forms[Math.min(plFormIndex(n), forms.length - 1)], all)
    }
  }
  return fill(n === 1 ? one : many, all)
}
