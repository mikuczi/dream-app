// The eight readings in the person's language, for the app only. data/schools.ts stays English because the
// website and the Academy pages are bundled from it (scripts/learn/build.mjs).
import { PICTURES, SCHOOLS, picturesIn, readings as readingsEn, type DreamPicture, type School } from './schools.ts'
import { t, uiLang } from '../lib/i18n.ts'

type Asked = Pick<DreamPicture, 'the' | 'they' | 'as' | 'mine' | 'lab' | 'old'>

const STRONGEST: Asked = {
  the: 'the picture you remember best', as: 'I am the strangest thing in this dream. I',
  mine: 'I’d start with the picture I can still see most clearly and ask why that one stayed.',
}

const ASK: Record<string, (p: Asked) => string> = {
  artemidorus: p => t('Before {the}: who are you right now? Your work, your health, your home. {old}', {
    the: t(p.the), old: p.old ? t(p.old) : t('The same picture means one thing in a full life and another in an empty one. Which is yours this month?'),
  }),
  'islamic-tradition': p => t('Was it good news, your own day still talking, or a bad dream to leave alone? If you already had {the} on your mind yesterday, that is an answer. If it felt like good news, who wishes you well enough to hear it?', { the: t(p.the) }),
  freud: p => t('Forget the story. Take {the} and say the first thing that comes to mind, then the next, without tidying. Where do you end up? What did you almost not say?', { the: t(p.the) }),
  jung: p => p.they
    ? t('Stay with {the} and don’t swap them for something else. What are they like, exactly? Where have you met them before, in a story or a film? What do they bring that your days leave out?', { the: t(p.the) })
    : t('Stay with {the} and don’t swap it for something else. What is it like, exactly? Where have you met it before, in a story or a film? What does it bring that your days leave out?', { the: t(p.the) }),
  counting: p => t('Don’t explain {the}. Write down who was there, where it was, and who was kind to whom. One dream says little. Ten or twenty, side by side, start to look like your life.', { the: t(p.the) }),
  gestalt: p => t('Tell it again, out loud, from the other side: “{as}…” Finish the sentence without thinking. What does it want? What does it know that you don’t?', { as: t(p.as) }),
  'sleep-lab': p => p.lab ? t(p.lab) : t('Your brain was awake enough to build a story out of what it had. What was real last night: heat, a noise, something you ate, something you read? How much of {the} could come from that?', { the: t(p.the) }),
  'dream-group': p => t('Tell it to somebody you trust. They may only answer like this: “If it were my dream, {mine}” You decide what fits.', { mine: t(p.mine) }),
}

/** A school with its name and question in the person's language */
export const schoolIn = (s: School): School => uiLang() === 'en' ? s
  : { ...s, name: t(s.name), short: t(s.short), when: t(s.when), question: t(s.question) }

/** Eight readings of one dream, in the person's language (the same choice of pictures as data/schools.ts) */
export function readings(said: string, chosen: DreamPicture[] = picturesIn(said)): { school: School; text: string }[] {
  if (uiLang() === 'en') return readingsEn(said, chosen)
  return SCHOOLS.map((school, i) => {
    const p = chosen.length ? chosen[i % chosen.length] : STRONGEST
    return { school: schoolIn(school), text: (ASK[school.id] ?? school.ask)(p) }
  })
}

/** A picture's button label, in the person's language */
export const pictureLabel = (p: DreamPicture) => t(p.label)

export { PICTURES, SCHOOLS, picturesIn }
