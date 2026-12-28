// Which dream tags are people or creatures, and which are places. Used by My characters,
// My places and Dreams wrapped.

// Broad list — anything that sounds like a living being
export const BEING_KEYWORDS = [
  'mother', 'father', 'sister', 'brother', 'friend', 'stranger', 'man', 'woman',
  'child', 'baby', 'teacher', 'doctor', 'guide', 'family', 'people', 'person',
  'boy', 'girl', 'old', 'young', 'crowd', 'figure', 'shadow', 'voice',
  'dog', 'cat', 'bird', 'snake', 'wolf', 'horse', 'bear', 'lion', 'deer',
  'fish', 'spider', 'animal', 'creature', 'monster', 'ghost', 'spirit',
]

export const PLACE_KEYWORDS = [
  'house', 'home', 'room', 'door', 'hallway', 'corridor', 'building', 'apartment',
  'school', 'classroom', 'office', 'library', 'hospital', 'church', 'temple', 'market',
  'forest', 'garden', 'park', 'field', 'mountain', 'hill', 'cave', 'tunnel',
  'ocean', 'sea', 'river', 'lake', 'beach', 'shore', 'island', 'water',
  'city', 'town', 'village', 'street', 'road', 'bridge', 'alley', 'path',
  'airport', 'train', 'station', 'hotel', 'restaurant', 'store', 'shop',
  'castle', 'palace', 'tower', 'ruin', 'barn', 'basement', 'attic', 'rooftop',
  'space', 'sky', 'desert', 'jungle', 'valley', 'cliff', 'underground',
]

export function isBeing(tag: string): boolean {
  const lower = tag.toLowerCase()
  return BEING_KEYWORDS.some(k => lower.includes(k))
}

export function isPlace(tag: string): boolean {
  const lower = tag.toLowerCase()
  return PLACE_KEYWORDS.some(k => lower.includes(k))
}
