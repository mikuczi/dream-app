# Speak with Dreams: from here to the App Store

Rewritten 23 December 2026, after the app was built, tested and checked against that day's App Review Guidelines.
Steps are in the order they have to happen. **(you)** means it needs your Apple ID, identity, money or a yes.
The texts, privacy answers and pictures to paste are in [app-store-listing.md](app-store-listing.md).

## 0. One version, merged on 28 December 2026

The live website and the App Store work are now one version, in the folder `dream-journal-merged`, branch `app-store-merged`. It is what goes to TestFlight and online. Nothing from it is live yet.
It has everything from the live folder `dream-journal-domain` as it was on 28 December at 20:14, also the new look of the wall, profiles and tab bar, which wasn't online yet then. If somebody changed that folder since, bring those changes in before publishing, or they disappear from the site.
Stories shared with a circle are also shown to the author's followers, for 24 hours (your decision, 28 December). The database rules, the app texts and the privacy page all say the same.
The iPhone project (`ios/`) isn't in git, so it exists only on this Mac.

## 1. Can start today

1. Apple Developer Program: **done**, approved on 28 December 2026 as an individual, with automatic renewal on. The team is `X948C4H6L9`, and `app.speakwithdreams` is already registered to it on this Mac.
2. **(you)** In App Store Connect: accept the Paid Apps agreement, add the bank account and tax forms, and set your EU trader status. For the EU your address, phone and email are shown on the app's page, so use business ones if you can. Join the Small Business Program (15% instead of 30%).
3. **(you)** Decide the contact email, the name and postal address, and the country for the legal pages. Search for `FILL` in `scripts/learn/legal.mjs`, three values at the top and one country near the end.

## 2. Put the parts online, in this order

1. **Server.** `https://speakwithdreams-api.vercel.app` has its keys: on 28 December it answered yes to readings, pictures and database. It doesn't have the App Store, inviting and account deletion parts yet, they come with this version. After deploying, `/health` has to say `"database":true`.
2. **Its address** is already in `.env.ios` and in the website's settings on Vercel.
3. **Database indexes.** They are harmless for the site that is live now, and the new one needs them:

   ```bash
   firebase login --reauth
   ```

   ```bash
   firebase deploy --only firestore:indexes --project dream-app-42fba
   ```

4. **Website together with the server, and right after them the database rules.** The old site can't work with the new rules, and sharing in circles doesn't work until both are there. Also check that `/privacy`, `/terms` and `/support` open, because Apple does.

   ```bash
   firebase deploy --only firestore:rules --project dream-app-42fba
   ```

5. **Old email addresses.** Every member could read them in the profiles. This moves them away:

   ```bash
   cd backend && node scripts/hide-emails.js --write
   ```

## 3. Sign-in on the iPhone

In the Firebase console, project `dream-app-42fba`:

1. **(you)** Authentication > Sign-in method: switch on **Apple** and **Anonymous**. Without Apple nobody can sign in on the iPhone. Without Anonymous, people without an account get no readings.
2. The Google client ID for the iPhone is already in the Xcode project (`GOOGLE_CLIENT_ID`), added on 28 December. Try signing in with Google on a real iPhone, the simulator tests don't cover it.
3. **(you)** Check in Project settings that the iOS app `app.speakwithdreams` is listed there.
4. Check that the early-access list (`config/whitelist`) is empty or gone, or new people can't get in. Apple rejects apps with a closed door.

## 4. TestFlight

1. **(you)** App Store Connect: new app, bundle ID `app.speakwithdreams`. Add the two subscriptions exactly as in the listing file.
2. Put the app's Apple ID number in the server as `APPLE_APP_ID`, and set the notification address.
3. Fresh build of the web part:

   ```bash
   npm run build:ios
   ```

4. Upload. Version 1.0 (1) was built, signed and checked on 28 December 2026. It is in Xcode under Window > Organizer, and it was made from commit 3ce507c. The first upload was refused only because the app didn't exist in App Store Connect yet (step 1). Once it does:

   ```bash
   xcodebuild -exportArchive -archivePath ~/"Library/Developer/Xcode/Archives/2026-12-28/Speak with Dreams 1.0 (1).xcarchive" -exportPath /tmp/dreams-upload -exportOptionsPlist docs/testflight-upload.plist -allowProvisioningUpdates
   ```

   For a newer version, first make a new archive in Xcode: Product > Archive.
5. On a real iPhone, check what the simulator can't: sign in with Apple and with Google, tell a dream out loud (once with Bluetooth headphones on), buy Premium (free in TestFlight), restore it, delete the account.

Raise the build number (`CURRENT_PROJECT_VERSION`) for every upload.

## 5. Review

1. Take the pictures again first: the ones in `docs/app-store-screenshots` show the app from before the merge. Run the test `testStorePictures` on an iPhone 16 Pro Max. Then paste the listing, pictures, privacy answers, age rating and reviewer notes.
2. Attach both subscriptions to the version.
3. The server has to be on while they review.
4. Be ready to act on reports within 24 hours. The terms promise it, and Apple asks for it. The admin site shows them.

## What was checked

| Apple's rule | How the app meets it |
|---|---|
| 1.2 Shared content | Word filter before posting, report and block on every dream, story, comment and person, contact page |
| 2.1 Complete app | Works without an account. Anything that needs the server stays hidden while there is none. "Ask your dreams" (fixed answers) is hidden everywhere, and Drafts (never filled) on the iPhone, until they are finished |
| 2.5.14 Recording | Asks first, and shows clearly that it records |
| 3.1.1, 3.1.2 Payments | Only the App Store, price and length up front, restore, terms and privacy links |
| 3.2.2, 5.6.3 Referrals | Reward for a friend's first saved dream, never for downloads, ratings or purchases |
| 4.8 Sign-in | Sign in with Apple next to Google |
| 5.1.1 Privacy | Policy in the app, account deletion in the app, usable without an account |
| 5.1.2 AI | Names Anthropic (readings) and Higgsfield (pictures) and asks once, before the first dream is sent |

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

The iPhone tests are in Xcode under AppUITests. `testStorePictures` needs a microphone the simulator can use: it fails while Bluetooth headphones are the Mac's sound input. Run them on one simulator, or two on a Mac with nothing else to do. They need a build that sells: `VITE_BACKEND_URL=http://127.0.0.1:8791 npm run build:ios`. Run the normal `npm run build:ios` afterwards.
`test-rules.mjs` is our own small stand-in for Firebase's rules engine. `test-stories.mjs` asks Firebase's real engine who can see a story; it runs only on this Mac, with made-up people, and needs Java. Firebase checks the rules again when you deploy them.
