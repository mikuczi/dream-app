# Speed

What was slow on 28 December 2026, what changed, and how it was measured. Branch `speed`, on top of `main` eccd690.

## Before and after

| What people wait for | Before | After | How it was measured |
|---|---|---|---|
| First words of a reading | 16.8 s | 4.8 s | Pretend Claude and database |
| The whole reading | 16.8 s | 16.9 s | The same |
| Opening the app after an update | 1.7 s, 228 KB | 0.8 s, 48 KB | Slow phone, slow 4G, 3 runs |
| Opening the app again | 0.5 s | 0.4 s | The same |
| Opening the app for the first time | 1.7 s, 234 KB | 1.7 s, 229 KB | The same |
| Pictures loaded when a journal of 60 dreams opens | 60 | 28 | Counted at the server |
| One picture in the journal | 64 to 241 KB | 7 to 24 KB | The four style examples, new pictures only |
| The 13 biggest pictures in the app and on the website | 6.8 MB | 0.9 MB | File sizes |

**The reading times are a simulation.** The real app and the real server ran on a Mac. Claude was pretend (4 s of thinking, then steady writing), a database trip took 95 ms from Washington and 10 ms from Frankfurt, and the phone's trip took 217 ms and 65 ms. Only the 217 ms was measured on the live server; the rest are assumptions. How long Claude really thinks decides the real number.

"Slow phone, slow 4G" is a phone-size Chromium with the processor slowed 4 times, 1.6 Mbit/s and 150 ms of delay.

## What changed

- **A reading shows while Claude writes it.** Before, nobody saw a word until all five lenses were done. The app asks for `text/event-stream` and gets the words as they come (`backend/liveReading.js`, `src/lib/liveReading.ts`). Older apps don't ask, and get the whole reading at once as before.
- **The note for somebody in a crisis is written first,** so it is never below words that are already on the screen.
- **The server moves from Washington to Frankfurt** (`backend/vercel.json`). The database is in Berlin and the picture store in Frankfurt.
- **Fewer trips one after another.** Plan, use and extra readings are asked for at the same time.
- **A picture is kept twice:** 1320 wide for a whole screen, 480 wide for lists (`backend/keepImage.js`). Pictures made earlier stay as they are.
- **Pictures load when they come near the screen** (`src/components/LazyPicture.tsx`).
- **An update only downloads our own code.** React and Firebase are separate files, and phones keep files whose name changes with their content.
- **The server asks every second, not every 2.5, whether a picture is ready.**

## Not checked

- Real Claude. The order of its answer changed (the crisis note comes first), so read a few real readings before and after going live.
- The live server in Frankfurt. That needs a publish.

## Still slow, not changed

- The model needs most of the time. A faster setting costs more or may read less well, so it is a decision, not a fix.
- Signing in asks for three things one after another in `src/App.tsx`. Another branch is splitting that file.
- Old dream pictures are still big. A one-time script could make small copies.
