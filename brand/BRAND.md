# Speak with Dreams: brand guide for agents

Read this before you make anything people will see: a screen, a web page, a post, a film, a slide, an email or a caption.

It describes the brand as it is used on the live site, in the app and in the finished posts on 23 December 2026. Where an older note disagrees (Instrument Serif, Space Grotesk, purple, "reverie"), this file is right.

![Brand board](samples/1-brand-board.png)

## The short version

1. **The idea is a night walk.** A door opens, you go in, you come back and tell it.
2. **One warm light in a cold, dark picture.** Night `#07090c`, lamp `#f1e3cc`. Everything else stays quiet.
3. **One font: Albert Sans.** Headlines are light (300), large and tight. No serif, no italics, no capitals for effect.
4. **The door is the shape.** A tall rectangle, almost square corners. It is the logo, a night in the calendar, a bar in a voice note and the frame around a picture.
5. **Talk like a friend at 6 in the morning.** Short, spoken, one real detail. Never mystical, never salesy.
6. **Only say what is true.** The iPhone app isn't out, payments aren't open, and there are no reviews or user numbers to quote.

## Start here for your job

| You are making | Take values from | Look at first |
|---|---|---|
| An app screen | `src/styles/global.css`, `src/styles/system.css` | [App sample](samples/3-app-screen.png), [the real app and reels](examples/app-and-reels.jpg), `src/screens/PatternsScreen.tsx` |
| A web page or section | `site/site.css`, `site/learn.css` | [Web sample](samples/4-web-page.png), [the live site](examples/website.jpg) |
| A post, story or cover | `brand/tokens.css`, `brand/samples/kit.css` | [Post sample](samples/2-post.png), [finished posts](examples/posts.jpg) |
| A picture or film | [Pictures and film](#pictures-and-film) below | `site/media/`, `site/media/learn/`, `public/photos/night/` |
| Slides or a document | `brand/tokens.css` | [Sizes](#sizes) below |
| Words only | [Voice](#voice) below | `site/index.html`, `src/data/themes.ts` |

The samples are plain HTML next to each picture in `brand/samples/`. The size is in the title. Copy one, change the words and the picture, keep the rest. The `examples` are finished work, to look at and not to edit.

## Name and logo

The name is **Speak with Dreams**, written exactly like that. Only under the app icon on a phone it is **Dreams**, because the full name gets cut off there. "reverie" is an old working name that is still in some code notes. Never use it in public.

The logo is a lit door with its light falling on the floor.

| File | Use |
|---|---|
| `brand/logo/door.svg` | On night. The normal one. |
| `brand/logo/door-dark.svg` | On lamp colour |
| `brand/logo/door-ajar.svg` | Only for "nothing here yet" screens. The door is almost closed. |
| `brand/logo/app-icon.svg`, `app-icon-1024.png` | App icon and browser tab |
| `brand/logo/lockup-night.png`, `lockup-day.png` | Door and name together, transparent |

In the app, use the `DoorLogo` component for the brand logo and while something is being made (door over water; the door stands still and the water drifts in a slow 9 s loop, still with reduce motion or `animated={false}`). `DoorMark` stays for the small doors and `lit={false}` gives the ajar door.

- The name sits to the right of the door in Albert Sans 400, letter spacing -0.01em. The door is about 1.5 times as tall as the text size.
- Leave at least one door width empty on every side. Don't go below 22 px tall. Smaller than that, use the app icon.
- Lamp on night, or dark on lamp. No other colours, outline, glow, shadow or tilt.
- **App icons** all show this door: `public/icon.svg`, `favicon.ico` and the PNG icons for the web app, and `AppIcon` and `Splash` in `ios/App/App/Assets.xcassets` for iPhone. If you change one, change them all, and raise the number in `CACHE_IMAGES` in `public/sw.js`, or people who have visited before keep the old one. Keep the iPhone launch picture at 2048 px or smaller: at 2732 px the iPhone shows a black screen instead.
- On a picture, put it over the darkest part.

## Colour

| Name | Value | In the app | On the website | Use |
|---|---|---|---|---|
| Night | `#07090c` | `--bg` | `--bg` | The ground for almost everything |
| Raised | `#11151b` | `--bg-elevated` | – | Tiles, sheets, the tab bar |
| Card | `#141a22` | `--bg-card` | `--night` | Quiet buttons, voice notes, menus |
| Paper | `#f3ece1` | `--text-primary` | `--ink` | Text |
| Soft | `#f3ece1` at 66% / `#b9b4ac` | `--text-secondary` | `--soft` | Second line, labels |
| Lamp | `#f1e3cc` | `--lamp` | `--lamp` | The one light |
| On lamp | `#14171c` | `--on-lamp` | – | Text on lamp colour |
| Day soft | `#574f43` | – | `--soft` inside `.day` | Second line on lamp colour |

**How much of each.** About 80% night, 15% paper and soft, 5% lamp. One bright lamp-coloured button per view. In the app that is usually the record button, so buttons on a page with the tab bar are quiet.

**Lit or not lit comes before colour.** To show that something happened, light it. A night with a dream is lamp-coloured, a night without one is paper at 12%. Reach for a dream colour only when lit and unlit can't say it.

**Dream colours** are for small marks in charts and never for backgrounds or text: `--dream-teal #8097c4`, `--dream-violet #a99ab8`, `--dream-rose #d79a78`, `--dream-pink #b8616a`. Always put the word next to the colour.

**Morning.** The website ends in the lamp colour, as if the door had opened. Text turns `#14171c` and buttons turn dark. Use it once, at the end, for calm facts and the last invitation. The app has no morning: it is dark only. Pure white and pure black are never used as a ground.

**Readable text.** Paper on night is 17:1, soft is 7.6:1, dark on lamp is 14:1 and day soft on lamp is 6.4:1. `--text-tertiary` is only 3.6:1, so it is for marks and switched-off things, not for words people need.

## Type

Albert Sans for everything, from `public/fonts/` (the `latin-ext` file has the Polish letters). Don't load another font.

### Sizes

| Where | Headline | Second level | Text | Smallest |
|---|---|---|---|---|
| App, 390 wide | 46 / 300 / line 1 / -0.035em | 20 / 500 / -0.01em | 17 / 400 / line 1.5 | 14, tab labels 12 |
| Website | 46 to 124 / 300 / line 0.96 / -0.045em | 40 to 84 / 300 / line 1 / -0.04em | 18 / 400 / line 1.5 | 14 |
| Post, 1080 wide | 148 / 300 / line 0.94 / -0.05em | 84 / 350 / line 1.04 / -0.038em | 42 / 400 / line 1.34 | 33 |
| Slide, 1920 wide | 120 / 300 / line 1 / -0.04em | 64 / 300 / line 1.1 / -0.037em | 30 / 400 / line 1.4 | 24 |

- Sentence case everywhere. No capitals for effect, no italics, no underlined headings.
- Left aligned. Centre only when a microphone is in the middle of the view.
- Use weight 500 or 600 for buttons and small labels only. Never make a headline bold.
- Curly quotes and apostrophes: “ ” ’. Write times and lengths as numbers: 6:12, 0:27.

## Shapes

**The door.** 2 wide to 5 tall, corners 2 to 6 px. Use it for:

- a night: a row of doors is a month
- a picture: one dream behind one door, and the chosen one opens wider. Sample 2 goes one step further and puts a picture inside the large logo; that is a new idea from this kit, for posts and covers only
- a voice note: every bar is a narrow door
- a lesson, a step or a choice between a few things

**The welcome screens.** The one place with coloured light: soft, grainy and slow, from night to morning (`Aura`). Answers are things you drag: an eye that opens (`EyeSlider`), a sun you lift to the time you wake up (`SunDial`). Miki asked for this look back on 28 December 2026. The door there is always `DoorLogo` with its moving water, never a door that opens a crack.

**The rings.** Thin circles travelling out from a small lamp dot. They mean "I'm listening". Use them only while someone is talking or about to talk (`VoiceRings` in the app).

**Everything else**

- Buttons and tags are full pills. Primary: lamp with dark text, 48 px tall on the web, 52 in the app. Quiet: card colour with paper text.
- Tiles have 20 px corners, sheets 28 px at the top. Lists are rows with a thin line between them, not boxes.
- Icons are thin lines, 1.6 to 1.7 wide, round ends, no fill. No emoji.
- Inside the app everything is flat: no gradients, glass, glow or shadow on controls.
- Film grain lies over the whole picture at 5 to 7%. You should feel it more than see it.
- Leave empty space. One idea per view.

## Pictures and film

Every picture is one place from one dream, shot like a real film still.

**What makes it ours**

- One small warm light somewhere in the dark: a lamp, a window, a strip of sun.
- One thing is wrong, and the picture stays calm about it. A lamp is still on under water. A child is smaller than the flowers.
- People are far away or seen from behind, in plain white night clothes. The only close face is the sleeper, half in the dark.
- Muted, natural colour. Each place has its own: dusk blue for flying, green and dry gold for the horses, black and moss for being small, deep green with an orange lamp for the house.
- There is a quiet, dark area where words can sit.

**Never:** sparkles, particles, glowing magic, galaxies, moons with faces, purple haze, fantasy art, a 3D or game look, stock smiles, or any text inside the picture.

**Still picture prompt.** Fill in the brackets, keep the rest:

```text
A single film still from a dream: [one place, one thing that is slightly wrong].
[Where the one small warm light is.] Everything else is dark and cool.
Photorealism on 35mm film, 35mm lens, fine organic grain, gentle highlight roll-off, deep charcoal shadows that keep texture, muted natural colour, real light.
Near-black 70, cool grey [or the colour of the place] 25, soft warm white 5.
Quiet dark area at [lower left] for a line of text.
NOT a 3D render, NOT fantasy concept art. No text, no letters, no logos, no sparkles, no particles, no glowing magic effects, no lens flare.
```

**Film.** One unbroken shot, 4 to 20 seconds, one idea. The camera hardly moves, or it glides at one slow speed. Write each movement with its seconds. End the prompt with what must stay and what must never appear. The full prompts for the finished clips are in Clanky's brain on the page `projects/dream-app/prompts`.

**Words on a picture.** One picture, one line, lower left. Darken only the bottom: `linear-gradient(180deg, #07090c00 46%, #07090cd9 96%)`. Never cover a face or the small light.

**Say it was made with AI.** Turn on the "AI info" label when posting and write "Pictures made with AI" or "Example dream. Film and voice made with AI."

## Movement

Slow and soft, like someone still half asleep.

- Things fade in and settle: up 18 px over 0.8 s with `--ease-out`.
- Pictures open like a door, from a narrow strip in the middle outward, over 1.5 s.
- The chosen door grows wider over 0.6 to 0.9 s while the others make room.
- Touch answers fast: buttons shrink to 0.96 to 0.98 at once.
- Nothing bounces, spins, flashes or loops for attention.
- With "reduce motion" switched on, show the finished state and move nothing.

## Voice

You are talking to one person who has just woken up. Say it the way they would.

- **Short and spoken.** Headlines are 2 to 7 words. Second lines are one or two short sentences.
- **One real detail beats a big word.** "The lamp was still on", not "a mysterious atmosphere".
- **You, not users.** Say "I" only when the app is listening: "I'm listening."
- **Buttons say what happens:** Start your dream journal, Save dream, Open the app.
- **Calm about problems.** Say what happened, what it means and what to do: "The payment page didn't open. Nothing was charged. Try again in a moment."
- **No exclamation marks and no emoji.**

| Write | Don't write |
|---|---|
| Last night you were somewhere. | Unlock the secrets of your subconscious |
| Just send a voice note. | AI-powered dream capture |
| Water keeps finding you. | We detected a recurring symbol: WATER |
| No dreams here. | Oops! Nothing to see yet |
| Every dream starts private. | We take your privacy seriously |
| So, where were you last night? | Start your journey today! |

**Words to leave out:** unlock, journey, subconscious, universe, magical, mystical, manifest, tapestry, insights, AI-powered, seamless.

**Reading a dream.** Offer, never decide: "One way to read this", "Read it as". Use details from that dream. End with a question they can carry through the day. Never diagnose, give medical advice or predict the future. If someone mentions self-harm, abuse or a crisis, drop the style and gently point them to a person they trust or a local support line.

**Lines already in use**

- Last night you were somewhere.
- Don't open your eyes. Just say it.
- I wasn't riding one. I was one of them.
- One button. No typing.
- It's leaving already. Say it out loud.
- So, where were you last night?

## What you may say

Checked on 23 December 2026. Look at the source again before you quote one.

| Topic | True today | Source |
|---|---|---|
| Where it works | "In your browser today. iPhone soon." No App Store badge. | `site/index.html` |
| Free | Telling and keeping dreams, as many as you like. 3 AI readings, then 1 a month. Patterns from the last 30 days. | `src/lib/plan.ts` |
| Paid | €7.99 a month or €49.99 a year. The first 100 people will pay €29.99 for their first year. **Not open yet**, so never write "buy" or "subscribe now". | `src/lib/plan.ts` |
| Privacy | Every dream starts private. The website saves the words, not the recording. | `site/index.html` |
| WhatsApp | "Soon." It isn't live. | `site/index.html` |
| Languages | You can speak English, German or Polish. | `site/index.html` |

Never invent reviews, user numbers, awards, press or partners. Example dreams are labelled as examples.

## Sizes and safe areas for posts

| Format | Size | Keep clear |
|---|---|---|
| Post, carousel | 1080 × 1350 | 84 on every side |
| Reel, story | 1080 × 1920 | right 150, bottom 400 |
| Link preview | 1200 × 630 | 64 on every side |

In a carousel, each slide ends in half a door that shows the next picture, so the swipe walks through it.

## Right and wrong

![The same post done right and wrong](samples/5-right-and-wrong.png)

## Old things still in the code

These don't follow the brand. Don't copy them. Changing them needs Miki's OK.

- **Admin page icon:** the browser tab icon in `admin/index.html` is still a purple moon.
- **Star map:** `DreamConstellationScreen` has its own bright colours and glows.
- **Patterns tab:** its icon is two sparkles.
- **App description:** `index.html` and `public/manifest.json` say "explore your subconscious".

## Before you hand it over

- [ ] Is there one light, one idea and one bright button?
- [ ] Is every word in Albert Sans, with a light headline in sentence case?
- [ ] Would you say the headline out loud to a friend?
- [ ] Is every claim in "What you may say"?
- [ ] Are pictures free of sparkles, text and faces, and marked as made with AI?
- [ ] Is all text readable, at the smallest size or above, and clear of the safe areas?
- [ ] Did you look at the finished picture at real size?

## Still open

Miki has not written down that the night walk is the final brand. It is what the live site, the app and all three finished posts use, so follow it until Miki says otherwise.

When the brand changes, change the code first, then this file and `brand/tokens.css`.
