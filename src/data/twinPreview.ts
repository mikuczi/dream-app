// Invented people, only bundled when the app is built with VITE_TWIN_PREVIEW=1 (to look at the design).
import type { Findable } from '../lib/twin'

export const PEOPLE: Findable[] = [
  { uid: 'preview-1', name: 'Ada (example)', username: 'ada', pictures: ['water', 'house', 'flying'] },
  { uid: 'preview-2', name: 'Tomek (example)', username: 'tomek', pictures: ['forest', 'water', 'animal'] },
  { uid: 'preview-3', name: 'Ines (example)', username: 'ines', pictures: ['chased', 'house', 'late'] },
]
