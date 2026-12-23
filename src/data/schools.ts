// Eight ways people have read dreams, and the question each one asks.
// Shared by the app (a dream's Meanings), the free reading on the website and the Academy pages.

export interface DreamPicture {
  id: string
  /** On the buttons */
  label: string
  /** How somebody would say it */
  said: string
  /** In the middle of a sentence */
  the: string
  /** A person, or more than one thing: "them", not "it" */
  they?: true
  /** Speaking as it, for the Gestalt reading */
  as: string
  /** "If it were my dream…" */
  mine: string
  /** What sleep research can add, where there is something solid */
  lab?: string
  /** What the ancient books say, where we have a source */
  old?: string
  words: RegExp
}

export const PICTURES: DreamPicture[] = [
  { id: 'falling', label: 'Falling', said: 'I was falling', the: 'the fall', as: 'I am the fall. I', mine: 'the fall would be the thing I stopped holding on to last week, and I’d ask whether I let go or it slipped.', lab: 'About three in four students in a large Canadian study had dreamt of falling, so you are in a big group.', words: /\b(fall(ing|s)?|fell)\b(?! out| asleep)|\bplummet/i },
  { id: 'chased', label: 'Being chased', said: 'Somebody was chasing me', the: 'the one who chased you', they: true, as: 'I am the one behind you. I', mine: 'I’d stop running for a second and ask what it wants to hand me.', lab: 'Being chased is the most common dream in several studies. One theory says dreams rehearse danger, so your brain may have been practising.', words: /\bchas(e|ed|ing)\b|\brunning away\b|\bran away\b|\bescap(e|ed|ing)\b|\bfollow(ed|ing) me\b|\bafter me\b|\bpursu/i },
  { id: 'teeth', label: 'Teeth', said: 'My teeth were falling out', the: 'the teeth', they: true, as: 'We are your teeth. We', mine: 'the teeth would be something I said, or didn’t say, that I can’t put back.', lab: 'In one study, teeth dreams went with tension in the teeth, gums or jaw on waking, and not with distress. How does your jaw feel?', old: 'Artemidorus read the mouth as a house and the teeth as the people living in it. Who at home is on your mind?', words: /\bteeth\b|\btooth\b/i },
  { id: 'flying', label: 'Flying', said: 'I was flying', the: 'the flying', as: 'I am the air that holds you. I', mine: 'I’d ask what looked small from up there that feels big in the day.', words: /\bfly(ing)?\b|\bflew\b|\bfloat(ing|ed)?\b|\bhover/i },
  { id: 'water', label: 'Water', said: 'There was water everywhere', the: 'the water', as: 'I am the water. I', mine: 'the water would be everything I said yes to this month, and I’d check how deep it is.', words: /\bwater\b|\bocean\b|\bsea\b|\bflood|\briver\b|\bswim|\bswam\b|\bwave(s)?\b|\bunderwater\b|\bdrown/i },
  { id: 'house', label: 'A house', said: 'I was in a house I used to know', the: 'the house', as: 'I am the house. I', mine: 'I’d want to know which room I didn’t go into.', words: /\bhouse\b|\bhome\b|\broom(s)?\b|\bapartment\b|\bflat\b|\bdoor(s)?\b|\bstairs\b/i },
  { id: 'exam', label: 'An exam, or being late', said: 'I was late for an exam', the: 'the exam', as: 'I am the exam. I', mine: 'I’d ask who is still marking me, and whether I ever agreed to it.', lab: 'Two in three students in a large Canadian study had dreamt of school, teachers or studying. People keep dreaming it long after they leave.', words: /\bexam\b|\btest\b|\bschool\b|\blate\b|\bclassroom\b|\bteacher\b/i },
  { id: 'gone', label: 'Someone who died', said: 'Someone who died was there', the: 'the person who came back', they: true, as: 'I came back tonight because', mine: 'I’d write down exactly what they said, or how it felt to stand next to them, before I tried to explain it.', lab: 'Six in ten Americans say they have dreamt of a family member who died. It is an ordinary thing for a mind to do.', words: /\bdied\b|\bdead\b|\bpassed away\b|\bfuneral\b|\bghost\b/i },
  { id: 'naked', label: 'Naked in public', said: 'I was naked and everybody could see', the: 'being seen like that', as: 'I am the crowd. I', mine: 'I’d ask who in that crowd I was really worried about, and whether they even looked.', words: /\bnaked\b|\bundressed\b|\bno clothes\b|\bunderwear\b/i },
  { id: 'animal', label: 'An animal', said: 'There was an animal', the: 'the animal', as: 'I am the animal. I', mine: 'I’d ask what it could do in the dream that I don’t let myself do.', words: /\banimal(s)?\b|\bdog(s)?\b|\bcat(s)?\b|\bhorse(s)?\b|\bsnake(s)?\b|\bbird(s)?\b|\bwol(f|ves)\b|\bbear\b|\bfish\b|\bspider(s)?\b/i },
  { id: 'lost', label: 'Being lost', said: 'I was lost and couldn’t find my way', the: 'the place you couldn’t find', as: 'I am the place you are looking for. I', mine: 'I’d ask where I was trying to get to, before I worry about the map.', words: /\blost\b|\bcouldn['’]t find\b|\bmaze\b/i },
  { id: 'past', label: 'Someone from the past', said: 'Someone I used to know was there', the: 'the person from back then', they: true, as: 'I am the one you used to know. I', mine: 'I’d ask who I was when I knew them, and if I miss them or that.', lab: 'Six in ten Americans say they have dreamt of a former relationship. It doesn’t have to mean you want it back.', words: /\bex\b|\bex-|\b(some(one|body)|person|people|friend|man|woman|boy|girl) (I )?used to know\b|\bold friend\b|\bused to date\b/i },
]

/** When nothing on the list was in the dream, or it wasn't in English */
const STRONGEST: Omit<DreamPicture, 'id' | 'label' | 'said' | 'words'> = {
  the: 'the picture you remember best', as: 'I am the strangest thing in this dream. I',
  mine: 'I’d start with the picture I can still see most clearly and ask why that one stayed.',
}

export interface School {
  id: string
  name: string
  /** For the narrow doors */
  short: string
  when: string
  /** The one question this school asks */
  question: string
  /** The same question, asked of this dream */
  ask: (p: Pick<DreamPicture, 'the' | 'they' | 'as' | 'mine' | 'lab' | 'old'>) => string
}

export const SCHOOLS: School[] = [
  { id: 'artemidorus', name: 'The ancient way', short: 'Ancient', when: '2nd century', question: 'Who is dreaming?',
    ask: p => `Before ${p.the}: who are you right now? Your work, your health, your home. ${p.old ?? 'The same picture means one thing in a full life and another in an empty one. Which is yours this month?'}` },
  { id: 'islamic-tradition', name: 'The Islamic tradition', short: 'Islamic', when: '8th century on', question: 'Where did this dream come from?',
    ask: p => `Was it good news, your own day still talking, or a bad dream to leave alone? If you already had ${p.the} on your mind yesterday, that is an answer. If it felt like good news, who wishes you well enough to hear it?` },
  { id: 'freud', name: 'Freud', short: 'Freud', when: '1900', question: 'What does it remind you of?',
    ask: p => `Forget the story. Take ${p.the} and say the first thing that comes to mind, then the next, without tidying. Where do you end up? What did you almost not say?` },
  { id: 'jung', name: 'Jung', short: 'Jung', when: '1910s on', question: 'What is missing from your day?',
    ask: p => p.they
      ? `Stay with ${p.the} and don’t swap them for something else. What are they like, exactly? Where have you met them before, in a story or a film? What do they bring that your days leave out?`
      : `Stay with ${p.the} and don’t swap it for something else. What is it like, exactly? Where have you met it before, in a story or a film? What does it bring that your days leave out?` },
  { id: 'counting', name: 'The counters', short: 'Counting', when: '1966', question: 'What keeps coming back?',
    ask: p => `Don’t explain ${p.the}. Write down who was there, where it was, and who was kind to whom. One dream says little. Ten or twenty, side by side, start to look like your life.` },
  { id: 'gestalt', name: 'Gestalt', short: 'Gestalt', when: '1969', question: 'What if every part is you?',
    ask: p => `Tell it again, out loud, from the other side: “${p.as}…” Finish the sentence without thinking. What does it want? What does it know that you don’t?` },
  { id: 'sleep-lab', name: 'The sleep lab', short: 'Sleep lab', when: '1977 on', question: 'What was your brain doing?',
    ask: p => p.lab ?? `Your brain was awake enough to build a story out of what it had. What was real last night: heat, a noise, something you ate, something you read? How much of ${p.the} could come from that?` },
  { id: 'dream-group', name: 'The dream group', short: 'Group', when: '1970s on', question: 'What if it were my dream?',
    ask: p => `Tell it to somebody you trust. They may only answer like this: “If it were my dream, ${p.mine}” You decide what fits.` },
]

/** What was in the dream, in the order it was said */
export function picturesIn(said: string): DreamPicture[] {
  return PICTURES.map(p => ({ p, at: said.search(p.words) })).filter(x => x.at >= 0).sort((a, b) => a.at - b.at).map(x => x.p)
}

/** Eight readings of one dream. Different schools get different pictures when there are several. */
export function readings(said: string, chosen: DreamPicture[] = picturesIn(said)): { school: School; text: string }[] {
  return SCHOOLS.map((school, i) => ({ school, text: school.ask(chosen.length ? chosen[i % chosen.length] : STRONGEST) }))
}
