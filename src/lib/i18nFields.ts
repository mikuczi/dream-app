// Fixed lists of words (themes, badges, styles…) keep their English in the file. These fields are read
// through t() each time, so theme.label is "Woda" in Polish without the list being written twice.
import { t } from './i18n.ts'

export function translatedFields<T extends object>(list: T[], fields: (keyof T)[]): T[] {
  for (const item of list) {
    for (const f of fields) {
      const en = item[f]
      if (typeof en !== 'string') continue
      Object.defineProperty(item, f, { get: () => t(en), enumerable: true, configurable: true })
    }
  }
  return list
}
