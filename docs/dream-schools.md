# Schools of dream reading: how it works

Twelve schools. Each one is a skill: a folder in `backend/schools/` with a `SKILL.md` that holds its method, its
limits, when it fits, what it has to ask first, how well it is tested, and its sources. `reading-a-dream` is the
method all of them share. The research behind them is in `docs/dream-research/` (six reports, a to f). The visual
version is `docs/dream-tunnel.html`.

| Id | Skill | Name in the app | Tested |
|---|---|---|---|
| `jungian` | `jungian` | Jungian | hardly |
| `freudian` | `freudian` | Freudian | partly |
| `symbolic` | `dream-books` | The old dream books | a tradition |
| `neuroscience` | `sleep-science` | Sleep science | well |
| `narrative` | `dream-as-story` | As a story | hardly |
| `gestalt` | `gestalt` | Every part is you | hardly |
| `adlerian` | `adlerian` | A rehearsal | hardly |
| `continuity` | `dream-and-day` | The dream and your days | well |
| `existential` | `dream-world` | The dream as a place | hardly |
| `group` | `if-it-were-mine` | If it were my dream | partly |
| `nightmare` | `new-ending` | Another ending | well |
| `stars` | `stars` | Your stars | a tradition |

**After every change to a `SKILL.md`:** `cd backend && npm run -s schools`. It writes `backend/schools/skills.js` and
`src/data/schoolSkills.ts`. A test fails when they are out of date.

## The way of one reading

First the dream chat: the reader opens in one or two sentences and asks one question (three is the limit), then gives the
plain analysis, without a school. The steps below start after that, under “Other possible interpretations”.

1. **Which school.** `rankSchools` in `src/lib/schools.ts` works on the phone: what is in the dream, what is known
   about the person, which schools have been right about them. Three are offered, each with its reason.
2. **What it has to ask.** Every school can ask one thing first (`askFirst`). A nightmare is always asked about. If it
   really happened, the app stops and offers no school for that dream (`leftAlone`).
3. **The reading.** `backend/interpret.js` sends the shared method, that one school, the portrait (`dreamer.js`),
   counts from earlier dreams (`series.js`), and for dream books only sourced meanings (`schools/lore.js`).
4. **Is this you?** Under a reading stand up to three sentences that can be wrong (`claims.js`). The person taps
   “That’s me”, “Not me” or “That’s anybody”. With nothing known about them, one guess is the most.
   `nightmare` and `group` claim nothing.
5. **What stays.** Yes goes into the portrait, no is never said again, anybody asks for more exact guesses. The share
   of yes decides how early a school is offered.

The questions of the dream chat are in `backend/schools/questions.js` (26). Those about the person aren't repeated for
half a year, what is on their mind for three weeks (`askedLately`).

## See it happen

`how.html` follows one dream through every step, with what Claude gets at each one. Only in the local build: Vite leaves
it out of what is published.

    MOCK_PORT=5261 node backend/scripts/how-server.mjs
    VITE_BACKEND_URL=http://localhost:5261 VITE_LOCAL_MOCK_API=1 npm run dev -- --port 5260 --strictPort

Then open http://localhost:5260/how.html. The three examples are made-up people with recorded answers
(`backend/scripts/how-examples.mjs` records them again). “Your own dream” is read live by Claude Code on this computer,
so no API key is needed. The app at http://localhost:5260/ answers the same way.

## What we may say about accuracy

- Never “spot on”. No study shows that a profile makes one reading provably right.
- Only 14 to 19% of dream text can be tied to waking life. Firm findings about one person take 75 to 100 dreams.
- A high rating proves little (Barnum effect). That is why “That’s anybody” is counted.

Checked on 29 December 2026 with four made-up people who had the same dream, two schools, Claude as the judge:
no sentence went against its own person (0 of 24), 68 of 72 went against one of the other three, and with the facts
taken out 8 of 8 were matched to the right person (chance 2). This shows that readings differ by person, not that they
are true. The real test needs people: pick your own reading out of three, about 73 of them.

## Where people are on the way

`src/lib/way.ts` works out the steps on the phone for “Your way so far”. `backend/adminFunnel.js` counts nine steps
for the dashboard: numbers and dates only, never a word somebody said.

## Credit

“How much you could do in the dream” (`Hold` in `src/types/dream.ts`) follows Structural Dream Analysis: Roesler
2025, https://pmc.ncbi.nlm.nih.gov/articles/PMC12517111/, CC BY 4.0. The six steps are simplified by us.
