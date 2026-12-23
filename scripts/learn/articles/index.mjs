// The blog. One file per topic, one object per article, built into pages by scripts/learn/build.mjs.
//
// slug, title, seo (browser tab, up to 60 characters), desc (up to 158), line (under the picture), at and alt (the picture is
// site/media/blog/<slug>.jpg, with a small one at <slug>-s.jpg), answer (the whole answer in about 50 words), body [heading, html, id?],
// faq?, more (sources: every fact in the text comes from one of these), read (three slugs), school (who reads a dream first from here),
// words? (extra search words), list? (names for a ranked list), talk? (the "send yours" form), end?, go?, button? (the last invitation).
import meaning from './meaning.mjs'
import fate from './fate.mjs'
import body from './body.mjs'
import people from './people.mjs'
import strange from './strange.mjs'
import guides from './guides.mjs'

export const TOPICS = [
  { id: 'strange', name: 'The strange ones', line: 'Snails, cheese and other things that made sense at 4 in the morning.' },
  { id: 'meaning', name: 'What it means', line: 'How people have read dreams, and how to read yours.' },
  { id: 'people', name: 'People in your dreams', line: 'Your ex, your partner, and people you can’t call any more.' },
  { id: 'body', name: 'Body and sleep', line: 'What you drink, take and run a fever on ends up in the dream.' },
  { id: 'fate', name: 'Fate and stars', line: 'Oracles, prophecies and zodiac signs, and what holds up.' },
  { id: 'guides', name: 'Books, apps and places', line: 'What’s worth your time, checked and dated.' },
]

export const ARTICLES = [
  ...strange.map(a => ({ topic: 'strange', ...a })),
  ...meaning.map(a => ({ topic: 'meaning', ...a })),
  ...people.map(a => ({ topic: 'people', ...a })),
  ...body.map(a => ({ topic: 'body', ...a })),
  ...fate.map(a => ({ topic: 'fate', ...a })),
  ...guides.map(a => ({ topic: 'guides', ...a })),
]
