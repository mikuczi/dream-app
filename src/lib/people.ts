// Finding people by name or username, like on Instagram. Pure helpers, tested in scripts/test-people.mjs.

export interface FoundPerson { uid: string; name: string; username: string; photoURL?: string }

/** Lowercase, no accents: how names are compared when people search */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[łŁ]/g, 'l').toLowerCase().trim()
}

/**
 * The beginnings of every word of a name and username ("ja", "jan", "ko", "kow"…), stored on the
 * profile as `findable` so people can be found as they type. Only words already shown on the profile.
 */
export function findableKeys(name: string, username: string): string[] {
  const n = fold(name)
  const words = [...n.split(/[^a-z0-9]+/), fold(username), n.replace(/[^a-z0-9]/g, '')]
  const keys = new Set<string>()
  for (const w of words) for (let i = 1; i <= Math.min(w.length, 20); i++) keys.add(w.slice(0, i))
  return [...keys].slice(0, 120)
}

/** The first typed word, as a findable key */
export function searchKey(text: string): string {
  return fold(text).replace(/^@/, '').split(/\s+/)[0].replace(/[^a-z0-9_]/g, '').slice(0, 20)
}

/** Keeps people matching every typed word (from the start of a word), best matches first */
export function rankPeople(people: FoundPerson[], text: string): FoundPerson[] {
  const q = fold(text).replace(/^@/, '')
  const words = q.split(/\s+/).map(w => w.replace(/[^a-z0-9_]/g, '')).filter(Boolean)
  const key = words[0] ?? ''
  const parts = (p: FoundPerson) => [fold(p.username), ...fold(p.name).split(/[^a-z0-9]+/), fold(p.name).replace(/[^a-z0-9]/g, '')]
  const score = (p: FoundPerson) => (fold(p.username).startsWith(key) ? 0 : 1) + (fold(p.name).startsWith(q) ? 0 : 1)
  return people
    .filter(p => words.length > 0 && words.every(w => parts(p).some(part => part.startsWith(w))))
    .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name))
}
