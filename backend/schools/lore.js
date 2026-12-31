/**
 * What the old dream books really say, for the pictures people dream most. Every entry was checked against a source
 * (docs/dream-research/c-traditions.md); the reader may only name a book when the line is here. Claude gets only the
 * lines for pictures that are in the dream, so a made-up quotation has no room.
 *
 *   words   how the picture shows up in a dream told in English, German or Polish (whole words, * for endings)
 *   says    [source, what it says]: short, in plain words, without predictions of death or illness
 */
const GREEK = 'Artemidorus, Greece, 2nd century'
const EGYPT = 'An Egyptian dream book, over 3,000 years old'
const ASSYRIA = 'An Assyrian dream book on clay tablets'
const TALMUD = 'The Talmud'
const CHINA = 'A popular old Chinese list'
const PURANA = 'The Agni Purana, India'
const JAGADDEVA = 'Jagaddeva, India, 12th century'
const POLAND = 'Polish folk belief'
const ENGLAND = 'An English list, 14th century'
const NONE = 'The old lists we checked'

export const LORE = [
  { picture: 'teeth', words: ['tooth', 'teeth', 'Zahn', 'Zähn*', 'ząb', 'zęb*'], says: [
    [GREEK, 'The mouth is a house and the teeth are the people in it. They can also be what somebody owns, and for a person in debt, losing them means paying it off.'],
    [JAGADDEVA, 'Teeth are money, not family.'],
    [CHINA, 'Teeth are the parents. New ones growing back are children and grandchildren doing well.'],
  ] },
  { picture: 'snake', words: ['snake*', 'serpent*', 'Schlange*', 'wąż', 'węż*', 'żmij*'], says: [
    [GREEK, 'A great snake is a king, time or wealth, and good if it comes gently. A small one is an enemy; look at how it behaves.'],
    [EGYPT, 'A snake is food on the table. Killing it ends an argument.'],
    [TALMUD, 'Your living is ready for you.'],
    [CHINA, 'A snake bite brings great wealth.'],
  ] },
  { picture: 'flying', words: ['fly', 'flying', 'flew', 'flies', 'geflogen', 'fliegen', 'fliege', 'flog', 'latał*', 'latam', 'lecę', 'leciał*', 'fruwa*'], says: [
    [GREEK, 'Low and upright is good, high without wings is fear, and landing when you want to means things go easily. Wanting to fly and failing is the worst.'],
    [ASSYRIA, 'Somebody who flies again and again loses what they own. Taking off once, the poor lose their poverty.'],
    [CHINA, 'Flying up to heaven is wealth and honour.'],
  ] },
  { picture: 'falling', words: ['falling', 'I fall', 'I fell', 'we fell', 'fell down', 'fell off', 'fell from', 'fell into', 'fall down', 'fall off', 'fall from', 'fall into', 'gefallen', 'fiel', 'falle', 'stürz*', 'gestürzt', 'spadam', 'spadł*', 'spadał*', 'upadł*'], says: [
    [EGYPT, 'Falling from a wall is good: an argument is over.'],
    [CHINA, 'Falling while climbing a mountain is losing one’s position.'],
    [ASSYRIA, 'Falling into a river, with the water in your mouth, means becoming important.'],
  ] },
  { picture: 'water, a river', words: ['water', 'river*', 'lake', 'flood*', 'Wasser', 'Fluss', 'Fluß', 'im See', 'am See', 'den See', 'der See', 'ein See', 'einem See', 'Flut*', 'Überschwemmung*', 'woda', 'wody', 'wodę', 'wodą', 'wodzie', 'wód', 'rzek*', 'jezior*', 'powód*', 'powodz*'], says: [
    [GREEK, 'A clear, calm river is good, a muddy one is a threat, and being stuck in it means trouble.'],
    [TALMUD, 'A river is peace.'],
    [EGYPT, 'Jumping into the river washes off whatever is wrong.'],
    [CHINA, 'Great clear water is great luck.'],
  ] },
  { picture: 'the sea, a boat', words: ['sea', 'ocean', 'boat*', 'ship*', 'sail*', 'Meer', 'Ozean', 'im Boot', 'das Boot', 'ein Boot', 'einem Boot', 'Boote*', 'Schiff*', 'morz*', 'ocean*', 'łód*', 'łodzi*', 'statek', 'statk*', 'żagl*'], says: [
    [GREEK, 'Sailing well is good, a storm is upset, and not being able to set out is delay.'],
    [JAGADDEVA, 'Crossing a sea or a river is good fortune.'],
  ] },
  { picture: 'a well', words: ['a well', 'the well', 'Brunnen', 'studni*'], says: [
    [TALMUD, 'A well is peace, learning or life.'],
    [EGYPT, 'Looking down into a deep one means being locked in.'],
  ] },
  { picture: 'fire', words: ['fire', 'fires', 'burning', 'burned', 'burnt', 'flames', 'Feuer', 'brennt', 'brannte', 'brennen*', 'Flammen', 'ogień', 'ogni*', 'pożar*', 'płon*', 'płomie*'], says: [
    [GREEK, 'A small clean fire on the hearth is prosperity, a big wild one is harm.'],
    [CHINA, 'Your house on fire means the household prospers.'],
    [PURANA, 'A house on fire is a good sign.'],
  ] },
  { picture: 'your own death', words: ['I died', 'I was dead', 'I was dying', 'my own death', 'my own funeral', 'my funeral', 'ich starb', 'ich bin gestorben', 'ich war tot', 'mein Tod', 'meine Beerdigung', 'umarłem', 'umarłam', 'umierałem', 'umierałam', 'mój pogrzeb'], says: [
    [GREEK, 'For somebody unmarried it is a wedding, for somebody weighed down it is relief.'],
    [EGYPT, 'Seeing yourself dead is a long life.'],
    [ENGLAND, 'Thinking yourself dead is a new house, and comfort.'],
  ] },
  { picture: 'crying', words: ['cry', 'crying', 'cried', 'weep*', 'wept', 'tears', 'weine*', 'geweint', 'Tränen', 'płacz*', 'płaka*', 'łzy', 'łez'], says: [
    [GREEK, 'Mourning in a dream is joy to come.'],
    [PURANA, 'Weeping is a good sign, and laughing and dancing is a bad one.'],
  ] },
  { picture: 'being naked', words: ['naked', 'undressed', 'no clothes', 'without clothes', 'nackt*', 'nago', 'nagi', 'naga', 'rozebran*'], says: [
    [GREEK, 'It is a loss, except for the poor and people in debt: they lose what weighs on them.'],
    [TALMUD, 'It depends on where you are: in one country free of sin, in another without good deeds.'],
    [CHINA, 'Great luck.'],
  ] },
  { picture: 'money, gold', words: ['money', 'coin', 'coins', 'cash', 'gold', 'golden', 'silver', 'treasure*', 'Geld*', 'Münze*', 'Gold', 'Silber*', 'Schatz', 'pieniąd*', 'pieniędz*', 'monet*', 'złot*', 'srebr*', 'skarb*'], says: [
    [GREEK, 'Silver is talk about contracts, gold is about heavier things, and a treasure is worry.'],
    [EGYPT, 'Silver and gold are a large meal from the palace.'],
    [CHINA, 'Picking up money is great luck.'],
  ] },
  { picture: 'a small child', words: ['baby', 'babies', 'toddler*', 'my child', 'my son', 'my daughter', 'Baby*', 'Säugling*', 'Kleinkind*', 'mein Kind', 'mein Sohn', 'meine Tochter', 'niemowl*', 'dzidzi*', 'moje dziecko', 'mój syn', 'moja córka'], says: [
    [GREEK, 'Your own small children in a dream are worry and care.'],
    [ASSYRIA, 'Carrying a small child is a time with little money.'],
  ] },
  { picture: 'a cat', words: ['cat', 'cats', 'kitten*', 'Katze*', 'Kater', 'kot', 'kocie', 'kotem', 'koty', 'kota', 'kotk*', 'kociak*'], says: [
    [EGYPT, 'A large cat is a large harvest.'],
  ] },
  { picture: 'a dog', words: ['dog', 'dogs', 'puppy', 'puppies', 'Hund', 'Hunde', 'Hunden', 'Hundes', 'Hündin*', 'Welpe*', 'pies', 'psa', 'psy', 'psem', 'psów', 'szczeni*'], says: [
    [EGYPT, 'Being bitten by a dog means somebody has put a spell on you.'],
    [CHINA, 'A dog barking at its owner is money lost.'],
  ] },
  { picture: 'a horse', words: ['horse*', 'Pferd*', 'koń', 'koni*'], says: [
    [PURANA, 'A horse is a good sign.'],
    [ENGLAND, 'A white horse is joy.'],
  ] },
  { picture: 'an elephant', words: ['elephant*', 'Elefant*', 'słoń', 'słoni*'], says: [
    [TALMUD, 'With a saddle on, it means wonders.'],
    [PURANA, 'A good sign.'],
  ] },
  { picture: 'a bird', words: ['bird', 'birds', 'Vogel', 'Vögel*', 'ptak*', 'ptasz*'], says: [
    [TALMUD, 'A bird is peace.'],
  ] },
  { picture: 'a fish', words: ['fish', 'fishes', 'Fisch*', 'ryba', 'ryb', 'ryby', 'rybę', 'rybami'], says: [
    [ASSYRIA, 'A fish caught in the river is what your heart wants.'],
  ] },
  { picture: 'eggs', words: ['egg', 'eggs', 'Ei', 'Eier*', 'jajk*', 'jajek', 'jaj', 'jaja'], says: [
    [TALMUD, 'Broken ones mean that what you asked for is granted.'],
    [POLAND, 'Eggs are gossip.'],
  ] },
  { picture: 'a ring', words: ['a ring', 'the ring', 'my ring', 'his ring', 'her ring', 'wedding ring*', 'einen Ring', 'der Ring', 'den Ring', 'mein Ring', 'Ehering*', 'pierścion*', 'obrączk*'], says: [
    [POLAND, 'For somebody single, a ring is a wedding. For somebody married it was read as a parting, which is a sign that the reading depends on the person.'],
  ] },
  { picture: 'a mirror', words: ['mirror*', 'Spiegel*', 'lustr*', 'luster*'], says: [
    [EGYPT, 'A man who looks into a mirror gets another wife.'],
  ] },
  { picture: 'a window', words: ['window*', 'Fenster*', 'okno', 'okna', 'oknie', 'oknem', 'okien*'], says: [
    [EGYPT, 'Looking out of one means a god has heard you.'],
  ] },
  { picture: 'a roof', words: ['roof', 'roofs', 'rooftop*', 'Dach', 'Dächer*', 'dach', 'dachu', 'dachem', 'dachy'], says: [
    [TALMUD, 'Climbing up to it is rising in position.'],
  ] },
  { picture: 'a mountain', words: ['mountain*', 'hill', 'hills', 'Berg', 'Berge*', 'Hügel*', 'górze', 'góra', 'górę', 'góry', 'wzgórz*'], says: [
    [PURANA, 'Climbing a hill is a good sign.'],
    [CHINA, 'Falling from one is losing your position.'],
  ] },
  { picture: 'building a house', words: ['building a house', 'built a house', 'ein Haus gebaut', 'baute ein Haus', 'budował* dom', 'buduję dom', 'zbudował* dom'], says: [
    [EGYPT, 'Building a house brings arguments.'],
  ] },
  { picture: 'being chased', words: ['chased', 'chasing', 'chase', 'followed me', 'following me', 'verfolgt*', 'gejagt', 'goni', 'gonił*', 'ściga*'], says: [
    [NONE, 'None of them has a page for being chased. Artemidorus only mentions it along with flying, as great fear.'],
  ] },
  { picture: 'being late or lost', words: ['late for', 'too late', 'was late', 'lost my way', 'got lost', 'was lost', 'zu spät', 'verlaufen', 'verirrt', 'spóźni*', 'zgubiłem się', 'zgubiłam się', 'zabłądzi*'], says: [
    [NONE, 'None of them has being late or lost in it. It seems to be a picture of our own time.'],
  ] },
]

const NOT_A_FALL = /\b(?:fell|fall|falling|fallen) (?:asleep|in love|apart|silent|behind)\b/gi
const pattern = word => word.split('*').map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\p{L}]*')
const matchers = new Map()
const matcher = entry => {
  if (!matchers.has(entry)) matchers.set(entry, new RegExp(`(?<![\\p{L}])(?:${entry.words.map(pattern).join('|')})(?![\\p{L}])`, 'iu'))
  return matchers.get(entry)
}

/** The pictures of this dream the list knows, the first ones told first */
export const loreFor = (transcript, most = 6) => LORE
  .map(entry => ({ entry, at: transcript.replace(NOT_A_FALL, '').search(matcher(entry)) })).filter(x => x.at >= 0)
  .sort((a, b) => a.at - b.at).slice(0, most).map(x => x.entry)

/** For the user message; empty when nothing in the dream is on the list */
export function loreBlock(transcript) {
  const found = loreFor(transcript)
  if (!found.length) return ''
  return `<lore>\nWhat the books really say, checked. Name a book only from here.\n${found.map(e => `${e.picture}:\n${e.says.map(([source, meaning]) => `- ${source}: ${meaning}`).join('\n')}`).join('\n')}\n</lore>`
}
