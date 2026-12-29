# Schools of dream reading, and what each needs to know about the dreamer

The fortune-teller onboarding (`src/components/OracleTalk.tsx`) asks one question per school. The answers make the
dreamer's portrait (`src/lib/dreamerProfile.ts`), which every reading (`backend/dreamer.js`, `<dreamer>` section)
and "Talk to your dream" (`backend/talk.js`) get. The five meaning styles stay as they are (`backend/lenses.js`);
the portrait only tells each lens who it is reading for.

| School | What it reads a dream by | What it needs from the dreamer | Question in onboarding | Used by |
|---|---|---|---|---|
| Artemidorus, *Oneirocritica* (2nd c.), and later dream books (Ibn Sirin, Duke of Zhou, folk dream dictionaries) | Fixed meanings of images, adjusted to the dreamer: the same dream means different things for a sailor, a king, a slave | Who the person is: work, family, situation | "Tell me about yourself." + the AI's own follow-up | Symbolic lens, all lenses |
| Freud (wish fulfilment, 1900) | Manifest content hides a latent wish; dream-work (condensation, displacement, symbolisation); the **day residue** sets it off | What happened lately, what is on their mind | "What's been on your mind most this month?" | Freudian lens |
| Jung (analytical psychology) | Archetypes; the dream **compensates** a one-sided waking attitude; recurring dreams repeat until heard; read against the dreamer's life now | Their conscious attitude and life situation; dreams that return | "Tell me about yourself", follow-up, "Is there a dream that keeps coming back?" | Jungian lens |
| Adler (individual psychology) | Dreams rehearse the person's "style of life"; birth order shapes that style | Place among siblings | "Firstborn, middle, youngest or only?" | All lenses, chat |
| Gestalt (Perls) | Every part of the dream is a part of the dreamer; work by speaking as each part | Nothing up front: it is a way of working | "Talk to your dream" (the dream answers in the first person) | Dream chat |
| Hall's cognitive theory and the **continuity hypothesis** (Hall, Domhoff, Schredl) | Dreams show the dreamer's conceptions of self, others and world; waking concerns continue into dreams | Current concerns, the people in their life | "On your mind", "about yourself" | Science and Story lenses |
| Activation-synthesis / AIM (Hobson, McCarley) | The brain makes a story from activity in REM sleep; meaning is made after | How well they remember dreams | Existing "Do you remember your dreams?" (eye slider) | Science lens |
| Threat simulation (Revonsuo) and social simulation | Dreams rehearse dangers and social situations; repeated danger dreams are practice | Typical and recurring dreams | "Which of these come to you at night?" (chased, falling, late, teeth…), recurring dream | Science lens |
| Typical dreams (Nielsen's Typical Dreams Questionnaire) | Some themes are near universal; which ones a person has is telling | Their typical themes | Same as above | All lenses |
| Emotion regulation / memory consolidation (Walker, Cartwright, Stickgold) | REM sleep processes feelings and files memories | Stress, what they're going through | "On your mind" | Science lens |
| Astrology | Sun sign traits; the Moon and Neptune for dreams; day or night chart ("sect") | Birthday, time of birth | "When were you born?", "Morning or night?" | Stars tab, all lenses ("as a Gemini…") |

## How it is used

- The reader says something back after each answer (`remarkAfter`): the sign's traditional traits tied to dreams
  ("Gemini: doubles, mirrors, a second door"), birth-order stereotypes, typical-dream meanings. After
  "tell me about yourself" the AI writes its own remark and follow-up (`POST /oracle`).
- A reading gets the sign (never the birthday from the portrait), day or night birth, birth order, their own words
  (capped), what is on their mind, the recurring dream and typical dreams. Readings are told to tie at least three
  lenses to it by name, with a fortune teller's confidence, without predicting anything.
- The chosen reader (one of the five styles) opens first under Meanings.
