/**
 * The questions that make a dream easier to read, and what each answer opens up.
 *
 * Claude picks one at a time in the dream chat (talk.js), by what this dream needs and what isn't known yet, and says
 * it in its own words and in the dreamer's language. The id comes back with the question, so the same person isn't
 * asked the same thing about themselves twice, and the dashboard can count which questions get an answer.
 *
 *   ask     how it sounds, said out loud
 *   when    the dreams it is for
 *   opens   what the answer is good for
 *   once    about the person, not this dream: kept in the portrait and not asked again for a while (askedLately in src/lib/schools.ts:
 *           what is on their mind goes stale in three weeks, the rest in half a year)
 *   for     the schools that need it most
 */
export const QUESTIONS = [
  { id: 'one_picture', ask: 'If you could keep one picture from it, which one?', when: 'a long or tangled dream, or many things in it', opens: 'where the weight of the dream sits; then ask what that picture would be if it were a feeling', for: ['jungian', 'freudian', 'gestalt'] },
  { id: 'feeling', ask: 'How did it feel, right at the strongest moment?', when: 'the feeling was never named, or it doesn’t match what happened', opens: 'only they know: other people read the same dream as much darker. The feeling is the part that carries over from the day; it decides between two readings of the same picture', for: ['adlerian', 'neuroscience', 'continuity'] },
  { id: 'waking', ask: 'What were you left with when you woke up?', when: 'the dream stops before an ending', opens: 'what the dream pushes them toward or away from in the day', for: ['adlerian', 'nightmare'] },
  { id: 'person', ask: 'Who is that to you these days?', when: 'a person with a name or a role is in it', opens: 'whether the dream is about that person or about something they stand for in the dreamer', for: ['freudian', 'jungian', 'continuity'] },
  { id: 'unlike', ask: 'How were they different from how they really are?', when: 'somebody they know behaves strangely', opens: 'the difference is usually what the dream is about', for: ['continuity', 'adlerian'] },
  { id: 'three_words', ask: 'Give me three words for what they’re like.', when: 'a person or an animal acts strangely', opens: 'the quality the dream borrowed them for', for: ['jungian', 'gestalt'] },
  { id: 'yesterday', ask: 'Did something that mattered to you in the last week slip in there?', when: 'always useful, best early', opens: 'what set the dream off. Things that mattered come back the next night, and again about a week later', for: ['freudian', 'neuroscience', 'continuity'] },
  { id: 'coming', ask: 'Is something coming up that you’ve been thinking about?', when: 'being late, exams, travel, being unprepared, crowds, or the night before something', opens: 'about one dream in four holds something that is still to come', for: ['continuity', 'adlerian'] },
  { id: 'reminds', ask: 'What’s the first thing it makes you think of? Don’t tidy it.', when: 'one object or detail is odd or very clear', opens: 'their own meaning of the picture, which beats any dream book', for: ['freudian', 'jungian', 'symbolic'] },
  { id: 'like_awake', ask: 'Where in your life does it feel just like that?', when: 'the feeling or the situation is strong and clear', opens: 'the bridge from the dream to the day', for: ['existential', 'continuity', 'adlerian'] },
  { id: 'place', ask: 'Do you know that place, or was it only like a place you know?', when: 'a house, school, town or room matters', opens: 'which time of their life the dream is set in', for: ['continuity', 'existential', 'jungian'] },
  { id: 'before', ask: 'Has a dream like this come before? What was going on then?', when: 'it sounds like a dream many people have, or they say “again”', opens: 'whether it is a pattern, and what wakes it up', for: ['jungian', 'continuity', 'nightmare'] },
  { id: 'this_time', ask: 'What was different this time?', when: 'they say the dream has come before', opens: 'what moved: the change says more than what stays the same', for: ['jungian', 'narrative', 'nightmare'] },
  { id: 'seeing_them', ask: 'How was it to be with them?', when: 'somebody who died is in it. Ask this before anything else, and take the answer as it is', opens: 'whether it was a visit they are glad of or one that hurts; a glad one needs no reading', for: ['continuity', 'jungian'] },
  { id: 'next', ask: 'If it had gone on for one more minute, what would you have done?', when: 'the dream is cut off or they were stuck', opens: 'the move they have and didn’t use', for: ['adlerian', 'gestalt', 'nightmare', 'narrative'] },
  { id: 'other_side', ask: 'What did the other one want, do you think?', when: 'somebody or something chases, watches, blocks or follows', opens: 'the side of the story they didn’t take', for: ['gestalt', 'jungian'] },
  { id: 'missing', ask: 'Who should have been there and wasn’t?', when: 'a family, a wedding, a funeral, a home', opens: 'what the dream left out', for: ['freudian', 'narrative'] },
  { id: 'opposite', ask: 'How are you with that when you’re awake?', when: 'they do something in the dream they would never do', opens: 'whether the dream balances something one-sided', for: ['jungian'] },
  { id: 'body', ask: 'How was your night? Hot, ill, a late one, woken by something?', when: 'heat, water, teeth, paralysis, needing a toilet, or a very wild dream', opens: 'the plain reasons a body has for a dream', for: ['neuroscience'] },
  { id: 'real', ask: 'Did something like this really happen to you?', when: 'violence, an accident or a loss that sounds remembered. Ask gently, and never push', opens: 'whether to read it at all: a dream that replays something real needs care, not a reading', for: ['nightmare'] },
  { id: 'film', ask: 'What did you do last before you fell asleep?', when: 'it looks like a film, a game, a book or the news', opens: 'which pictures were only borrowed, before you look for a meaning in them', for: ['neuroscience', 'continuity'] },
  { id: 'on_mind', ask: 'What takes up most of your head these days?', when: 'nothing they told you lately says what is going on in their life', opens: 'the strongest link there is between a dream and a life', once: true, for: ['continuity', 'adlerian', 'existential'] },
  { id: 'people', ask: 'Who are the people you see most?', when: 'early on, when nobody in their life is known yet', opens: 'who the people in later dreams are', once: true, for: ['continuity', 'adlerian'] },
  { id: 'days', ask: 'What do your days look like right now?', when: 'nothing is known about their work or home', opens: 'which pictures are ordinary for them, and which are strange', once: true, for: ['symbolic', 'continuity'] },
  { id: 'change', ask: 'Has anything big changed lately, or is it about to?', when: 'moving, endings, babies, journeys, houses, or a dream that is unlike the others', opens: 'the event most dreams of the next weeks will lean on', once: true, for: ['continuity', 'neuroscience', 'adlerian'] },
  { id: 'belief', ask: 'What do you think dreams are? A message, your own mind, or just noise?', when: 'they ask what it means, or doubt it', opens: 'which school they will listen to, and how to say it', once: true, for: ['symbolic', 'neuroscience', 'group'] },
]
export const QUESTION_IDS = QUESTIONS.map(q => q.id)

/** What a fact about somebody is about: kept with the fact, so the reader knows what it still doesn't know */
export const FACT_KINDS = ['people', 'days', 'change', 'worry', 'wish', 'place', 'past', 'sleep', 'belief', 'other']

/** For the chat's instructions */
export const QUESTION_LIST = QUESTIONS.map(q => `- ${q.id}: “${q.ask}” For: ${q.when}. Opens: ${q.opens}.${q.once ? ' About them: never when it is among the questions already asked.' : ''}`).join('\n')

export const QUESTION_RULE = `Which question to ask. A good question is the one whose answer would change your reading most. Before you ask, think of the two most likely readings of this dream and ask what would tell them apart. In this order:
1. What you need and can't see in the dream: who somebody is to them, how it felt, what happened the day before.
2. What only they can know: what a picture reminds them of, where in their life it feels like that.
3. Something about them, when nothing is known about their life and the dream itself is clear.
Ask open questions and put nothing in their mouth: not “was it scary?” but “how did it feel?”. Ask about a moment or a piece of the dream, never “what does it mean to you?”: that question gets a theory back. Never ask for something they already said, or for more details of the dream than they remember: people fill gaps with things that weren't there. Every question can be left open, and then you go on without it. How many you may ask is in <questions>: usually this one is the only one, so spend it on what matters most.
These work well. Use one as it is, or make a better one for this dream, in your own words and their language:
${QUESTION_LIST}`
