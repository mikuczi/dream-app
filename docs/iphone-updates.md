# iPhone updates without the App Store

Small updates reach the iPhone app by themselves, a minute after you publish them. Bigger ones still go through Apple.
Our own server, our own key, no monthly fee. From build 1.0 (7) on (`FIRST_BUILD` in `scripts/iphone-update.mjs`); older builds only change through TestFlight.

## What may go this way

| Over the air | Through Apple (TestFlight, App Store) |
|---|---|
| Fixes, words, translations, colours, layout, small changes to screens that exist | A new feature or anything that changes what the app is for |
| | Premium, prices, anything to do with paying |
| | A plugin, a permission, the icon, anything in `ios/` |
| | A change to what the app told Apple about privacy or AI |

Apple allows downloaded code that doesn't change the app's main purpose and doesn't go around the App Store
(Developer Program License Agreement 3.3.1(B), App Review Guidelines 2.5.2). When in doubt: through Apple.

## Publish an update

```bash
npm run iphone:update             # build, test, sign. Nobody gets it yet
npm run iphone:update -- publish  # the same, and everybody gets it
```

Save `updates/history.json` in git afterwards. The script refuses when a test fails, when code isn't in git, when the
accounts or the server address are missing, and when the phone's side changed since the last build from Apple.

## Take one back

```bash
npm run iphone:update -- withdraw
```

Phones that have it go back the next time the app opens.

## What the phone does

1. The app opens, waits a moment and asks `https://speakwithdreams-updates.vercel.app/latest.json`. At most every 15 minutes. Nothing about the person or the phone is sent.
2. A newer version is loaded in the background. The phone checks our signature and refuses anything else.
3. It starts the next time the app opens, or when somebody comes back after ten minutes or more and nothing is open or half written.
4. If the new version doesn't start within ten seconds, the phone goes back to the version inside the app and never tries that one again. We get an error report.

Dreams, settings and the login stay where they are: only the app's screens change. Settings shows which version runs, at the very bottom.

## A new build for Apple

After raising `CURRENT_PROJECT_VERSION` and `npm run build:ios`:

```bash
npm run iphone:native
```

It remembers what the phone's side of that build looks like (`updates/native.json`), so an update never reaches a build it doesn't fit.

## The key

`~/.config/speakwithdreams/iphone-updates-key.pem`, only on Miki's Mac, never in this repository. Whoever has it can
change the app on every phone. If it is lost, make a new pair and send a new build to Apple; until people install that
one, their app gets no updates. The public half is `updates/public-key.pem`.

## Checked in the simulator on 31 December 2026

An update arrives and starts at the next opening; it starts after being away without closing the app; a version that
breaks at the start is rolled back and blocked; a wrong signature is refused; a withdrawn version goes away; the
journal and settings stay; the request carries no device id (`patches/@capawesome+capacitor-live-update+8.10.0.patch`).
