# Speak with Dreams: from here to the App Store

Rewritten 28 December 2026 for the free version. The app was checked against the App Review Guidelines of 23 December 2026.
The texts, privacy answers and pictures to paste are in [app-store-listing.md](app-store-listing.md).

Version 1.0 is **free, with nothing to buy** (your decision, 28 December 2026). Premium comes in a later version.

## 1. Only you

1. **Legal pages.** Decide the contact email, your full name and postal address, and the country whose law applies. They go into `scripts/learn/legal.mjs` (search for `FILL`) and everyone can read them. Until then `/privacy`, `/terms` and `/support` show empty brackets.
2. **Sign in with Apple.** In the Firebase console, project `dream-app-42fba`, Authentication > Sign-in method: switch on **Apple** (it was off on 28 December) and check that **Anonymous** is on. Without Apple nobody can sign in with it on the iPhone; without Anonymous, people without an account get no readings. In the same place, under "OAuth code flow configuration", add the Team ID `X948C4H6L9` and a Sign in with Apple key from the developer site, so deleting an account also cuts its link with Apple, which Apple asks for.
3. **EU trader status** in App Store Connect, under Business. Traders' address, phone and email are shown on the app's page.
4. **Try the TestFlight build on a real iPhone:** sign in with Apple and with Google, tell a dream out loud (once with Bluetooth headphones on), ask for a reading and a picture, delete a test account.

Not needed for a free app: the Paid Apps agreement, bank account, tax forms, subscriptions and `APPLE_APP_ID`.

## 2. Online

1. Server, web app, database rules and indexes: live since 28 December 2026.
2. Sign-up has to stay open to everyone (dashboard > Access) while Apple reviews. Apple rejects apps with a closed door.
3. The legal pages have to be published with your details in them.
4. **Old email addresses.** Profiles of people who haven't opened the new version still hold theirs. This moves them away:

   ```bash
   cd backend && node scripts/hide-emails.js --write
   ```

5. Before `OPENAI_API_KEY` goes on the server: it also switches on OpenAI as the backup for pictures. The privacy page has to name OpenAI for pictures first.

## 3. The iPhone build

The iPhone project (`ios/`) isn't in git, because the repository is public. The newest one is in the folder `dream-journal-all` (branch `all-platforms`, the same code as the live web version of 31 December 2026); it exists only on this Mac.

1. The app is in App Store Connect: "Speak with Dreams", Apple ID `6853304200`. Build 1.0 (1), uploaded on 28 December, is too old for today's database rules. Build 1.0 (2), the free version, was uploaded on 29 December; its setup gets stuck on "Ask me at 7:30". Build 1.0 (3), uploaded on 30 December, fixes that and has everything the web had on 29 December. Build 1.0 (4), also uploaded on 30 December: likes count once per person, your reply to a story stays visible, and everything in the setup and a new dream can be typed. Build 1.0 (5), made on 31 December: the same as the live web, a recording is kept until its dream is saved, the app asks who is who before reading a dream with many people, Polish readings are better, and nothing sits under the clock or the island. Build 1.0 (6), also made on 31 December: titles from the whole dream, one question before the reading, the 3D dream map, picture carousel, and from here on small updates arrive without Apple ([iphone-updates.md](iphone-updates.md)). Build 1.0 (7), also made on 31 December: a dream has two tabs, Conversation and Patterns, and nobody is asked whether an AI may read their dreams. The one after it needs number 8.
2. Raise `CURRENT_PROJECT_VERSION` for every upload. Then:

   ```bash
   npm run build:ios
   ```

   ```bash
   npm run iphone:native
   ```

3. Make an archive in Xcode (Product > Archive, team `X948C4H6L9`) and send it with its own path:

   ```bash
   xcodebuild -exportArchive -archivePath "PATH TO THE ARCHIVE" -exportPath /tmp/dreams-upload -exportOptionsPlist docs/testflight-upload.plist -allowProvisioningUpdates
   ```

## 4. Review

1. Paste the listing, pictures, privacy answers, age rating and reviewer notes from [app-store-listing.md](app-store-listing.md).
2. The server has to be on while they review.
3. Be ready to act on reports within 24 hours. The terms promise it, and Apple asks for it. The dashboard shows them.

## Later: Premium

1. **(you)** In App Store Connect: the Paid Apps agreement, bank account and tax forms. Join the Small Business Program (15% instead of 30%).
2. Add the two subscriptions, exactly as in the listing file.
3. Put `6853304200` on the server as `APPLE_APP_ID`, and set the notification address.
4. Set `VITE_PAYMENTS_OPEN=true` in `.env.ios`, and update the terms ("Free and paid") and the privacy answers.
5. Buy it once in TestFlight (free there), restore it, cancel it.

## What was checked

| Apple's rule | How the app meets it |
|---|---|
| 1.2 Shared content | Word filter before posting, report and block on every dream, story, comment and person, contact page |
| 2.1 Complete app | Works without an account. Anything that needs the server stays hidden while there is none. "Ask your dreams" (fixed answers) is hidden everywhere, and Drafts (never filled) on the iPhone, until they are finished |
| 2.5.14 Recording | Asks first, and shows clearly that it records |
| 3.1.1, 3.1.2 Payments | Nothing to buy in 1.0, and nothing in the app speaks of a paid plan |
| 3.2.2, 5.6.3 Referrals | Reward for a friend's first saved dream, never for downloads, ratings or purchases |
| 4.8 Sign-in | Sign in with Apple next to Google |
| 5.1.1 Privacy | Policy in the app, account deletion in the app, usable without an account |
| 5.1.2 AI | **Risk.** Apple wants "explicit permission" before personal data goes to a third-party AI. The app names Anthropic, Higgsfield and OpenAI in the terms, the privacy policy and Settings, but doesn't ask (Miki, 31 December 2026: using the app is the yes). If Apple rejects it for this, set `ASKS_ABOUT_AI = ON_IPHONE` in `src/lib/aiPermission.ts` and the question is back |

## Tests to run again after changes

```bash
node scripts/test-rules.mjs
```

```bash
PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore --project demo-dreams "node scripts/test-stories.mjs"
```

```bash
node scripts/test-split.mjs
```

```bash
node scripts/test-twin.mjs
```

```bash
npm test
```

```bash
cd backend && npm test
```

The iPhone tests are in Xcode under AppUITests. The store pictures come from `testStorePictures` and `testStoreRecording` (see `scripts/store-pictures.mjs`); a sound file stands in for the microphone, because the simulator can't use Bluetooth headphones. **For tests, build with a made-up Firebase key**, `VITE_LOCAL_MOCK_API=1 VITE_FB_API_KEY=only-for-tests VITE_BACKEND_URL=http://127.0.0.1:18791 npm run build:ios`: starting without an account makes a real account in the live database. Do it in a copy of the folder, with `NSAppTransportSecurity > NSAllowsLocalNetworking` added to that copy's `Info.plist`, and run `node scripts/iphone-test-server.mjs` next to it: it plays our server and tells the tests what was sent to an AI. Run them on one simulator, or two on a Mac with nothing else to do. The buying tests (`StoreTests`) skip themselves while nothing is for sale; for them, build with `VITE_PAYMENTS_OPEN=true VITE_FB_API_KEY=only-for-tests VITE_BACKEND_URL=http://127.0.0.1:8791 npm run build:ios`, and run the normal `npm run build:ios` afterwards.
`test-rules.mjs` is our own small stand-in for Firebase's rules engine. `test-stories.mjs` asks Firebase's real engine who can see a story; `test-likes.mjs` does the same for likes and replies, with the app's own code. Both run only on this Mac, with made-up people, and need Java. Firebase checks the rules again when you deploy them.
