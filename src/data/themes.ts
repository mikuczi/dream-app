// What can come back in a dream, and a short way to read it. Used by Patterns and the dream twin.
// These are readings to think with, not facts: every one of them ends in a question.

import { translatedFields } from '../lib/i18nFields.ts'

export interface Theme {
  id: string
  /** Starts a sentence: "Water came up in three of your last seven dreams." */
  label: string
  /** Inside a sentence: "You both dream of water and a forest." */
  the: string
  /** The headline when it was there once, and when it keeps coming back */
  once: string
  again: string
  means: string
  ask: string
  take: string
  leave: string
  /** File in /photos/night/<style> (nightPicture) */
  picture: 'water' | 'house' | 'papers' | 'flying' | 'forest' | 'grass' | 'horses' | 'mist' | 'bed' | 'city'
  /** Never part of what a dream twin can see */
  personal?: true
  /** Common scenery: only leads when nothing else came back as often */
  quiet?: true
  /** Words in English, German and Polish. "flood*" also finds "flooded"; the rest are whole words. */
  words: string[]
}

export const THEMES: Theme[] = [
  { id: 'gone', label: 'Someone who died', the: 'someone who died', once: 'Somebody came back.', again: 'They keep coming back.', picture: 'mist', personal: true,
    means: 'You don’t have to read this one. Write down what they said, or what it was like to stand next to them.', ask: 'What would you have said with five more minutes?', take: 'What they said', leave: 'Explaining it',
    words: ['passed away', 'who died', 'had died', 'has died', 'is dead', 'died years ago', 'late (?:grand\\p{L}*|mother|father|husband|wife)', 'verstorben*', 'gestorben ist', 'zmarł*', 'nie żyje', 'nie żyją'] },
  { id: 'water', label: 'Water', the: 'water', once: 'There was water.', again: 'Water keeps finding you.', picture: 'water',
    means: 'Read it as how much you are carrying. Look at what it did: held you, rose, or came in where it shouldn’t.', ask: 'What have you said yes to that is up to your ankles now?', take: 'One clear no', leave: 'Other people’s floods',
    words: ['water', 'flood*', 'ocean*', 'sea', 'river*', 'lake*', 'swim*', 'swam', 'waves', 'underwater', 'drown*', 'raining', 'wasser*', 'meer', 'fluss', 'schwimm*', 'geschwommen', 'überschwemm*', 'wellen', 'woda', 'wody', 'wodę', 'wodą', 'wodzie', 'morz*', 'rzeka', 'rzeki', 'rzekę', 'rzece', 'jezior*', 'pływa*', 'tonę', 'tonął*', 'tonęł*'] },
  { id: 'chased', label: 'Being chased', the: 'being chased', once: 'Something was after you.', again: 'Something is still after you.', picture: 'horses',
    means: 'Read the one behind you as a thing you keep putting off. It gets bigger while you don’t look at it.', ask: 'If you stopped and turned round, what would it say?', take: 'The call you’re avoiding', leave: 'The running',
    words: ['chase', 'chased', 'chasing', 'running away', 'ran away', 'running from', 'ran from', 'escaping', 'escaped', 'after me', 'following me', 'followed me', 'hiding from', 'fled', 'hunted', 'verfolg*', 'weggelaufen', 'gejagt', 'geflohen', 'goni*', 'ściga*', 'ucieka*', 'uciekł*'] },
  { id: 'teeth', label: 'Losing teeth', the: 'losing teeth', once: 'Your teeth came out.', again: 'It’s your teeth again.', picture: 'bed',
    means: 'Read it as words: something said that can’t be put back, or something you are biting down on. It can also just be your jaw. Is it tight?', ask: 'What are you not saying?', take: 'The sentence you swallowed', leave: 'The clenched jaw',
    words: ['teeth', 'tooth', 'zahn', 'zähne*', 'ząb', 'zęb*'] },
  { id: 'falling', label: 'Falling', the: 'falling', once: 'You were falling.', again: 'You keep falling.', picture: 'city',
    means: 'Read it as the place where you stopped holding on, or where something stopped holding you.', ask: 'Did you slip, or did you let go?', take: 'Something solid', leave: 'The grip',
    words: ['falling(?! out| asleep| in love)', 'fell(?! out| asleep| in love)', 'plummet*', 'stürzt*', 'gestürzt', 'abgestürzt', 'spada*', 'spadł*'] },
  { id: 'flying', label: 'Flying', the: 'flying', once: 'You got above it.', again: 'You keep getting above it.', picture: 'flying',
    means: 'Read it as distance. From up there the big thing looks small, and you can see where the roads go.', ask: 'What looked small that feels big in the day?', take: 'The view', leave: 'The weight',
    words: ['flying', 'i fly', 'could fly', 'flew', 'i floated', 'i was floating', 'we floated', 'we were floating', 'floating above', 'floated above', 'floated up', 'floating in the air', 'hover*', 'levitat*', 'fliege', 'fliegen', 'geflogen', 'schweb*', 'latał*', 'latam', 'latać', 'lecę', 'leciał*', 'unosiłam się', 'unosiłem się', 'unosiliśmy się', 'unosiłyśmy się'] },
  { id: 'lost', label: 'Being lost', the: 'being lost', once: 'You couldn’t find the way.', again: 'You keep losing the way.', picture: 'grass',
    means: 'Read it as being between two places. A map doesn’t help until you know where you’re going.', ask: 'Where were you trying to get to?', take: 'A direction', leave: 'The map',
    words: ['lost my way', 'lost the way', 'got lost', 'was lost', 'were lost', 'couldn[\'’]?t find', 'could not find', 'can[\'’]?t find', 'maze', 'labyrinth*', 'verlaufen', 'verirrt', 'zgubił*', 'zagubi*', 'nie mogł\\p{L}* znaleźć', 'labirynt*'] },
  { id: 'exam', label: 'An exam', the: 'an exam', once: 'You were being marked.', again: 'You are still being marked.', picture: 'papers',
    means: 'Read it as an old judge who never left the room. School ended, and part of you is still sitting there.', ask: 'Who is still marking you?', take: 'Your own marks', leave: 'The examiner',
    words: ['exam', 'exams', 'school', 'classroom*', 'teacher*', 'homework', 'prüfung*', 'schule', 'klausur*', 'lehrer*', 'abitur', 'egzamin*', 'szkoł*', 'szkole', 'nauczyciel*', 'matur(?:a|ę|ze|y)'] },
  { id: 'late', label: 'Being late', the: 'being late', once: 'You were late.', again: 'You are always late in there.', picture: 'papers',
    means: 'Read it as a clock that isn’t yours. Somebody set the time, and you have been running to it.', ask: 'What happens if you don’t make it?', take: 'Your own pace', leave: 'Somebody else’s clock',
    words: ['was late', 'were late', 'running late', 'late for', 'too late', 'missed (?:the|my) (?:bus|train|flight|plane)', 'zu spät', 'verspät*', 'verpasst', 'spóźni*'] },
  { id: 'naked', label: 'Being seen', the: 'being seen', once: 'Everybody could see.', again: 'You keep being seen.', picture: 'bed', personal: true,
    means: 'Read it as something you are tired of hiding, or something that isn’t hidden as well as you think.', ask: 'Did anybody in the crowd even look?', take: 'Being seen', leave: 'The crowd',
    words: ['naked', 'undressed', 'no clothes', 'without clothes', 'underwear', 'nackt*', 'nago', 'nagi', 'bez ubrania'] },
  { id: 'past', label: 'Someone from before', the: 'someone from before', once: 'Somebody from before was there.', again: 'They keep turning up.', picture: 'mist', personal: true,
    means: 'Read them as who you were when you knew them. It doesn’t have to mean you want them back.', ask: 'Do you miss them, or who you were?', take: 'Who you were then', leave: 'The message you won’t send',
    words: ['my ex', 'ex-*', 'old friend', 'old friends', 'used to date', '(?:someone|somebody|person|people|friend) i used to know', 'mein ex', 'meine ex', 'mój były', 'moja była', 'moim byłym', 'moją byłą'] },
  { id: 'ending', label: 'An ending', the: 'an ending', once: 'Something ended.', again: 'Something keeps ending.', picture: 'mist', personal: true,
    means: 'Read it as an ending, not as a warning. Dreams use the biggest picture they have for something being over.', ask: 'What is finished that you haven’t said out loud?', take: 'What comes after', leave: 'The alarm',
    words: ['died', 'dying', 'dead', 'death', 'funeral*', 'ghost*', 'cemeter*', 'tod', 'beerdigung*', 'friedhof*', 'pogrzeb*', 'cmentarz*', 'śmierć', 'śmierci'] },
  { id: 'fire', label: 'Fire', the: 'fire', once: 'Something was burning.', again: 'It’s still burning.', picture: 'papers',
    means: 'Read it as something that can’t go back to how it was. Look at whether you ran, watched, or warmed your hands.', ask: 'What would you carry out first?', take: 'The one thing', leave: 'The rest of it',
    words: ['fire', 'burning', 'burned', 'burnt', 'flames', 'feuer', 'brannte', 'brennen*', 'flammen', 'ogień', 'ognia', 'pożar*', 'płon*'] },
  { id: 'forest', label: 'A forest', the: 'a forest', once: 'You were in a forest.', again: 'You keep ending up in a forest.', picture: 'forest',
    means: 'Read it as the part without a path. In stories, people go in because the way round is longer.', ask: 'What did you go in there for?', take: 'Not knowing yet', leave: 'The shortcut',
    words: ['forest*', 'woods', 'jungle', 'wald', 'wälder*', 'las(?! vegas)', 'lasu', 'lesie', 'lasem', 'puszcz*'] },
  { id: 'animal', label: 'An animal', the: 'an animal', once: 'An animal was there.', again: 'The animals keep coming.', picture: 'horses',
    means: 'Read it as the part of you that doesn’t ask for permission. What it did says more than what it was.', ask: 'What could it do that you don’t let yourself do?', take: 'The instinct', leave: 'The good manners',
    words: ['animal*', 'dog', 'dogs', 'cat', 'cats', 'horse*', 'snake*', 'bird', 'birds', 'wolf', 'wolves', 'a bear', 'the bear', 'fox', 'lion*', 'tiger*', 'deer', 'spider*', 'hund', 'hunde', 'katze*', 'pferd*', 'schlange*', 'vogel', 'vögel', 'spinne*', 'tier', 'tiere', 'pies', 'psa', 'psem', 'psy', 'kot', 'kota', 'koty', 'koń', 'konia', 'konie', 'węż*', 'wąż', 'ptak*', 'wilk*', 'pająk*', 'zwierz*'] },
  { id: 'mirror', label: 'A mirror', the: 'a mirror', once: 'You met yourself.', again: 'You keep meeting yourself.', picture: 'bed',
    means: 'Read what was different about the one in the mirror. That may be the part you haven’t got used to.', ask: 'What was not the same?', take: 'The difference', leave: 'The old picture of you',
    words: ['mirror*', 'my reflection', 'spiegel*', 'lustr*'] },
  { id: 'child', label: 'Being small again', the: 'being small again', once: 'You were small again.', again: 'You keep getting small again.', picture: 'forest', personal: true,
    means: 'Read it as something that began back then and isn’t finished with you.', ask: 'What did you need that day that you could give now?', take: 'What you needed then', leave: 'Being the good one',
    words: ['childhood', 'as a child', 'as a kid', 'when i was (?:a kid|a child|little|small|young)', 'i was (?:a child|a kid|small|little) again', 'kindheit', 'als kind', 'dzieciń*', 'jako dziecko', 'był\\p{L}* dzieckiem'] },
  { id: 'house', label: 'A house', the: 'a house', once: 'You were in a house.', again: 'You keep going back to a house.', picture: 'house',
    means: 'Read the house as you. There are rooms you use every day, and one you walk past.', ask: 'Which room didn’t you go into?', take: 'The room you avoid', leave: 'The old address',
    words: ['house', 'houses', 'home', 'apartment', 'hallway*', 'corridor*', 'stairs', 'staircase', 'attic', 'basement', 'haus', 'hause', 'wohnung*', 'keller', 'treppe*', 'dom', 'domu', 'domem', 'domy', 'mieszkani*', 'schody', 'schodach', 'piwnic*', 'strych*', 'korytarz*'] },
  { id: 'stranger', label: 'A stranger', the: 'a stranger', once: 'Somebody you don’t know was there.', again: 'Strangers keep coming.', picture: 'grass',
    means: 'Read them as a part of you that you haven’t met yet. What they did is the introduction.', ask: 'What did they want?', take: 'The introduction', leave: 'The suspicion',
    words: ['stranger*', '(?:someone|somebody) i (?:didn[\'’]?t|did not) know', 'faceless', 'no face', 'see (?:their|his|her) face', 'fremder', 'fremde', 'unbekannt*', 'nieznajom*', 'obcy', 'nie miał\\p{L}* twarzy'] },
  { id: 'family', label: 'Your family', the: 'family', once: 'Your family was there.', again: 'Your family keeps showing up.', picture: 'house', personal: true, quiet: true,
    means: 'Read who they were in the dream, not who they are. How old they were can say which year you were in.', ask: 'What did they need from you?', take: 'One phone call', leave: 'The old roles',
    words: ['mother', 'mom', 'mum', 'father', 'dad', 'sister*', 'brother*', 'parents', 'grandm*', 'grandf*', 'grandparents', 'family', 'mutter', 'mama', 'vater', 'papa', 'schwester*', 'bruder*', 'eltern', 'oma', 'opa', 'familie', 'mamy', 'mamą', 'tata', 'taty', 'tatą', 'ojciec', 'ojca', 'ojcem', 'matk*', 'siostr*', 'brata', 'bratem', 'babci*', 'dziadek', 'dziadk*', 'rodzic*', 'rodzin*'] },
  { id: 'journey', label: 'Being on the way', the: 'being on the way', once: 'You were on the way somewhere.', again: 'You are still on the way.', picture: 'grass', quiet: true,
    means: 'Read who was driving. Where you were going matters less than whether you chose the road.', ask: 'Who was at the wheel?', take: 'The wheel', leave: 'The timetable',
    words: ['train', 'trains', 'bus', 'driving', '(?:the|a|my) car', 'airport*', 'plane', 'suitcase*', 'travel*', 'boat', 'zug', 'bahnhof*', 'flughafen', 'auto', 'reise', 'koffer*', 'pociąg*', 'autobus*', 'samoch*', 'lotnisk*', 'dworzec', 'dworc*', 'walizk*', 'podróż*'] },
  { id: 'sky', label: 'The night sky', the: 'the night sky', once: 'You looked up.', again: 'You keep looking up.', picture: 'city', quiet: true,
    means: 'Read it as scale. Next to that, whatever you went to bed with gets its real size back.', ask: 'What did you go to bed with?', take: 'The real size of it', leave: 'The small print',
    words: ['stars', 'moon', 'the sky', 'outer space', 'planet*', 'sterne', 'sternen', 'mond', 'himmel', 'gwiazd*', 'księżyc*', 'niebo', 'niebie'] },
  { id: 'dark', label: 'The dark', the: 'the dark', once: 'It was dark.', again: 'The lights are still off.', picture: 'water', quiet: true,
    means: 'Read it as not knowing yet, which isn’t the same as danger. Eyes get used to it.', ask: 'What could you hear?', take: 'Patience', leave: 'The worst guess',
    words: ['dark', 'darkness', 'pitch black', 'dunkel*', 'finster*', 'ciemn*'] },
]

/** Symbols picked by hand in "Add more", for dreams told in other words or another language */
translatedFields(THEMES, ['label', 'the', 'once', 'again', 'means', 'ask', 'take', 'leave'])

const BY_TAG: Record<string, string> = {
  Water: 'water', Ocean: 'water', House: 'house', Flying: 'flying', Falling: 'falling', 'Being chased': 'chased', Animals: 'animal', Family: 'family',
  Childhood: 'child', Mirror: 'mirror', Forest: 'forest', Stars: 'sky', Darkness: 'dark', Journey: 'journey', Death: 'ending', Fire: 'fire', School: 'exam',
}

// No lookbehind: older iPhones can't read it. The letter before the word is matched and skipped instead.
const FIND = new Map(THEMES.map(t => [t.id, new RegExp(
  `(^|[^\\p{L}])(?:${t.words.map(w => w.endsWith('*') ? `${w.slice(0, -1)}\\p{L}*` : `${w}(?!\\p{L})`).join('|')})`, 'iu')]))

export interface Found { theme: Theme; at: number; length: number }

/** What was in a dream, in the order it was told */
export function themesIn(said: string, tags: string[] = []): Found[] {
  const found = THEMES.flatMap(theme => {
    const m = FIND.get(theme.id)!.exec(said)
    return m ? [{ theme, at: m.index + m[1].length, length: m[0].length - m[1].length }] : []
  }).sort((a, b) => a.at - b.at)
  if (found.length) return found
  const ids = new Set(tags.map(t => BY_TAG[t]).filter(Boolean))
  return THEMES.filter(t => ids.has(t.id)).map(theme => ({ theme, at: -1, length: 0 }))
}
