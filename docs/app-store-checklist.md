# Speak with Dreams: from here to the App Store

Rewritten 23 December 2026, after the app was built, tested and checked against that day's App Review Guidelines.
Steps are in the order they have to happen. **(you)** means it needs your Apple ID, identity, money or a yes.
The texts, privacy answers and pictures to paste are in [app-store-listing.md](app-store-listing.md).

## 0. First: one version instead of two

Checked 28 December 2026. The live website comes from the branch `dream-finish` / `iphone-build`: dream pictures, symbol pages, the new server. The App Store work is in the folder `dream-journal` and isn't committed: Apple sign-in, payments, inviting, several dreams, reporting, the new database rules.
Neither has the other's part. They have to be merged before anything goes to TestFlight or online. A trial merge had conflicts in 12 files, mostly `App.tsx`, the login, the settings and the legal pages.

## 1. Can start today

1. **(you)** Apple Developer Program: paid on 28 December 2026 as an individual, still pending when last checked. Wait until developer.apple.com/account shows it as active. TestFlight needs it.
2. **(you)** In App Store Connect: accept the Paid Apps agreement, add the bank account and tax forms, and set your EU trader status. For the EU your address, phone and email are shown on the app's page, so use business ones if you can. Join the Small Business Program (15% instead of 30%).
3. **(you)** Decide the contact email, the name and postal address, and the country for the legal pages. Search for `FILL` in `scripts/learn/legal.mjs`, three values at the top and one country near the end.

## 2. Put the parts online, in this order

1. **Server.** It moved to `https://speakwithdreams-api.vercel.app`, but had no secret keys on 28 December, and it doesn't have the App Store, inviting and account deletion routes yet (they come with the merge). Add the keys from `backend/.env.example` and deploy it again after merging. AI readings, inviting rewards, Premium and complete account deletion need it.
2. **Its address** goes in `.env.ios` as `VITE_BACKEND_URL`. In this folder `build:web` in `package.json` still empties the address. The live version already doesn't, so keep that one when merging. Until then a friend who signs up on the website isn't counted.
3. **Database indexes.** They are harmless for the site that is live now, and the new one needs them:

   ```bash
   firebase login --reauth
   ```

   ```bash
   firebase deploy --only firestore:indexes --project dream-app-42fba
   ```

4. **Website, and right after it the database rules.** The old site can't work with the new rules, and sharing in circles doesn't work until both are there. Also check that `/privacy`, `/terms` and `/support` open, because Apple does.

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
2. **(you)** Project settings > Add app > iOS, bundle ID `app.speakwithdreams`. Copy the `CLIENT_ID` from the file it gives you.
3. In Xcode: target App > Build Settings > `GOOGLE_CLIENT_ID`, paste it. The Google button then appears by itself.
4. Check that the early-access list (`config/whitelist`) is empty or gone, or new people can't get in. Apple rejects apps with a closed door.

## 4. TestFlight

1. **(you)** App Store Connect: new app, bundle ID `app.speakwithdreams`. Add the two subscriptions exactly as in the listing file.
2. Put the app's Apple ID number in the server as `APPLE_APP_ID`, and set the notification address.
3. Fresh build of the web part:

   ```bash
   npm run build:ios
   ```

4. **(you)** Open `ios/App/App.xcodeproj` in Xcode, choose your new team under Signing & Capabilities, pick "Any iOS Device", then Product > Archive > Distribute App > TestFlight.
5. On a real iPhone, check what the simulator can't: sign in with Apple and with Google, tell a dream out loud, buy Premium (free in TestFlight), restore it, delete the account.

Raise the build number (`CURRENT_PROJECT_VERSION`) for every upload.

## 5. Review

1. Paste the listing, pictures, privacy answers, age rating and reviewer notes.
2. Attach both subscriptions to the version.
3. The server has to be on while they review.
4. Be ready to act on reports within 24 hours. The terms promise it, and Apple asks for it. The admin site shows them.

## What was checked

| Apple's rule | How the app meets it |
|---|---|
| 1.2 Shared content | Word filter before posting, report and block on every dream, comment and person, contact page |
| 2.1 Complete app | Works without an account. Anything that needs the server stays hidden while there is none. "Ask your dreams" (fixed answers) is hidden everywhere, and Drafts (never filled) on the iPhone, until they are finished |
| 2.5.14 Recording | Asks first, and shows clearly that it records |
| 3.1.1, 3.1.2 Payments | Only the App Store, price and length up front, restore, terms and privacy links |
| 3.2.2, 5.6.3 Referrals | Reward for a friend's first saved dream, never for downloads, ratings or purchases |
| 4.8 Sign-in | Sign in with Apple next to Google |
| 5.1.1 Privacy | Policy in the app, account deletion in the app, usable without an account |
| 5.1.2 AI | Names Anthropic and asks before the first dream is sent |

## Tests to run again after changes

```bash
node scripts/test-rules.mjs
```

```bash
node scripts/test-split.mjs
```

```bash
node scripts/test-twin.mjs
```

```bash
cd backend && node --test
```

The iPhone tests are in Xcode under AppUITests. They need a build that sells: `VITE_BACKEND_URL=http://127.0.0.1:8791 npm run build:ios`. Run the normal `npm run build:ios` afterwards.
`test-rules.mjs` is our own small stand-in for Firebase's rules engine, because the real one needs Java. Firebase checks the file again when you deploy it.
