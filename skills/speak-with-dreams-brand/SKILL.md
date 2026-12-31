---
name: speak-with-dreams-brand
description: The look, voice, logo, colours, pictures and allowed claims of Speak with Dreams, the dream journal you keep by talking. Use before making or checking anything people will see for it - a screen, web page, post, reel, carousel, slide, email, caption, ad or App Store text - and when somebody asks "is this on brand", "zrób to w naszym stylu" or wants the logo, a colour or a picture prompt. Not for reading dreams (dream-freud, dream-jung, dream-cultures, dream-story).
---

# Speak with Dreams: make it ours

One lit door in the dark. You go in, you come back and tell it. Everything below serves that one picture.

## Where things are

| You need | Look here |
|---|---|
| The full guide | `brand/BRAND.md` in the app's repository. Take the newest branch: older copies have old prices |
| The brand to look at, with copy buttons | `localhost:4600/brand/index.html` on the computer where the app is made. If it doesn't open: `node ~/Desktop/PERSONAL/dream-brands/preview/server.mjs` |
| Colours and sizes as code | `brand/tokens.css`; in the app `src/styles/global.css` |
| Logo files | `brand/logo/` |
| Ready samples to copy (post, app screen, web page) | `brand/samples/`, plain HTML |
| Finished posts, reels and clips | `localhost:4600` |

If a file and this page disagree, the file on the newest branch wins, except for the two corrections under "Newer than the guide".

## The six rules

1. **Night, paper, lamp.** Night `#07090c`, paper text `#f3ece1`, one lamp `#f1e3cc` with dark text `#14171c` on it. About 80, 15 and 5 percent. One bright button in a view, never two. Dark only.
2. **Albert Sans for everything.** Headlines light (300), large, tight (`-0.035em`), sentence case. No serif, italics, capitals for effect or bold headlines.
3. **The door is the shape.** 2 wide to 5 tall, almost square corners. It is the logo, a night in the calendar, a bar in a voice note.
4. **The logo's door never moves.** Only the water under it drifts. One door width of empty space on every side, 22 px at the smallest; below that, the app icon. Lamp on night or dark on lamp, nothing else. The name on the right is always "Speak with Dreams"; "Dreams" stands alone only under the icon on a phone.
5. **Talk like a friend at 6 in the morning.** Short, spoken, one real detail. Headlines of 2 to 7 words. No emoji, no exclamation marks.
6. **Say only what is true.** No made-up reviews, numbers, awards or partners. An example dream is called an example.

Never: purple, glow, sparkles, stars, moons with faces, mist and magic, bouncing, spinning, sliding screens.

## Words

| Write | Don't write |
|---|---|
| Last night you were somewhere. | Unlock the secrets of your subconscious |
| Just send a voice note. | AI-powered dream capture |
| Water keeps finding you. | We detected a recurring symbol: WATER |

Leave out: unlock, journey, subconscious, universe, magical, mystical, manifest, insights, AI-powered, seamless. In Polish write it as it is said, with "ty", and avoid forms that guess the reader's gender: „Co ci się śniło?”, not „Co śniłeś/-aś?”. No „podróż w głąb siebie”, no „odkryj magię snów”.

About a dream: offer, never decide ("One way to read this"). No diagnosis, no prediction. If somebody writes about harming themselves, drop the style and point gently to a person they trust or a local support line.

## Newer than the guide

**Dream pictures are abstract.** The guide's film-still prompt is only for older films and the website. A picture of a dream is never a photograph, never realistic, never 3D. There are four looks, and the person's own choice decides:

- **Blue hour:** soft pastel grain on deep ultramarine night, one or two large shapes in chalk white, vermilion or soft pink, sometimes a low band of vermilion like the last light of dusk.
- **Ember:** worn painted poster on cream or marigold, one huge dark shape with oxblood edges, a second one fading from teal to peach.
- **Paper cut:** two flat colours, near-black and warm cream, cut with a knife. No grey, no shading.
- **Grain:** white grain on empty black, like sprayed ink, breaking into dots at the edges. Used until somebody chooses.

The exact words are in `backend/pictureStyles.js`. People have no face, plain clothes and a natural posture, and in Ember they are light, never black figures. No words in the picture. To make one, use the skill `dream-picture`. New test pictures need the owner's yes before they are published.

**Check facts at the source** before you quote a price, a free amount, a language or where the app works: `src/lib/plan.ts`, `site/index.html`, the live site. They change more often than the guide.

## Posts and reels

Post 1080 × 1350, 84 free on every side. Reel or story 1080 × 1920, right 150 and bottom 400 free, because the buttons sit there. One picture, one line, lower left, only the bottom darkened. Carousel slides end in half a door that shows the next picture. Turn on the platform's AI label and say so in the text: "Pictures made with AI". The address is speakwithdreams.com.

## Before you hand it over

Look at the finished thing at real size and answer each one:

- One light, one idea, one bright button?
- Would you say the headline out loud to a friend at 6 in the morning?
- Every claim checked today, at its source?
- Every colour, size and radius from the tokens, nothing typed in by hand?
- Pictures abstract, in one look, without text or faces, marked as made with AI?
- Readable, and clear of the safe areas?
