// "Opowiedziałaś" or "opowiedziałeś": Polish says "you did" differently to a woman and to a man.
// The form comes from what they chose in Settings, or from how they speak about themselves ("byłam", "poszedłem").
// Never from a name or a photo. As long as nothing tells, the reader writes around it (backend/polish.js).
export type PolishForm = 'f' | 'm'

// Words that only look like "I did": wołam, działam (now, by anybody) and nouns like stołem, tyłem, ciałem
const NOT_SHE = /^(|za|przy|od|z|po|wy|na|do)wołam$|^(|po|za|od|współ)działam$|^(z|po)dołam$|^(|z|za|po|przy|wy|od)łam$|^(|s|o|prze)kłam$/iu
const NOT_HE = /^(sto|ko|ty|py|py|ogó|szczegó|zespo|anio|kościo|tytu|artyku|krzes|has|świat|szk|cia|myd|źród|kawa|wa|dzia|materia|zapa|upa|kana|orygina|fina|podzia|udzia|rozdzia|przedzia|oddzia|węz|os|czo|dzie|pud|mas|gard|skrzyd|prześcierad|wios|wies|zie|popio|dia|b|staw|warszta|diab|kot|żywio|o|po|ba|kryszta|gene|mu|pawi)łem$/iu

const all = (text: string, words: RegExp) => text.match(words) ?? []

/** How often they speak about themselves as a woman and as a man in these words */
export function countForms(text: string): { f: number; m: number } {
  const f = all(text, /(?<!\p{L})\p{L}*ł(am|abym)(?!\p{L})/giu).filter(w => !NOT_SHE.test(w)).length
    + all(text, /(?<!\p{L})[Jj]estem (?:już |taka |bardzo |całkiem |zupełnie )?(?:sama|\p{Ll}+(?:ona|ana|ęta|wna|dna|tna|lna|jna|sza|owa)|kobietą|dziewczyną|mamą|matką|żoną|córką|siostrą|\p{Ll}+(?:czką|elką|orką|istką))(?!\p{L})/gu).length
  const m = all(text, /(?<!\p{L})\p{L}*ł(em|bym)(?!\p{L})/giu).filter(w => !NOT_HE.test(w)).length
    + all(text, /(?<!\p{L})[Jj]estem (?:już |taki |bardzo |całkiem |zupełnie )?(?:sam|\p{Ll}+(?:ony|any|ęty|wny|dny|tny|lny|jny|szy|owy)|mężczyzną|facetem|chłopakiem|tatą|ojcem|mężem|synem|bratem)(?!\p{L})/gu).length
  return { f, m }
}

/** The form all their own words speak for, or null when they don't say or it isn't clear */
export function formIn(texts: (string | undefined)[]): PolishForm | null {
  let f = 0, m = 0
  for (const t of texts) if (t) { const c = countForms(t); f += c.f; m += c.m }
  if (f >= 1 && f >= 3 * m) return 'f'
  if (m >= 1 && m >= 3 * f) return 'm'
  return null
}
