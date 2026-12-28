# Speak with Dreams · Admin

A staff-only site for running Speak with Dreams: people and their plans, subscriptions, analytics,
how dreams are read and what the AI costs, who can sign up, moderation of the wall, and a log of
every change made here. It has the look of the app: `brand/BRAND.md` is the source.

It has its own Vite + React app in this folder and its own API in the backend
(`backend/adminRoutes.js`, under `/admin/api`). The API reads and writes through the Firebase
Admin SDK, so it needs no changes to the Firestore rules. The text of private dreams never
leaves the backend: the site shows how many dreams someone has, never what they say. Wall posts
show what their authors chose to share.

## Try it without Firebase

```bash
cd admin
npm install
npm run demo
```

This opens http://localhost:5174 with invented people and dreams. The real admin API runs
inside the dev server against in-memory stand-ins for Firestore and Auth
(`backend/admin/demo.js`). Nothing touches Firebase, and changes last until the server restarts.
Enter as an admin, as a moderator, or try a member account to see the refusal.

## Where the numbers come from

- **Subscriptions** (`backend/plans.js`): plans given by hand are in `plan_grants`, App Store plans in
  `apple_subscriptions`. `stripe_subscriptions` is read too, but nothing writes it until paying on the
  web is built. A plan with an end date ends when somebody looks: the person opens the app or asks for
  a reading, or staff open the dashboard. Income is at list prices, before Apple's part and tax.
- **Giving a plan** (`admin/src/components/PlanPicker.tsx`): what is lit is what the person has, and one tap saves,
  on People and on Subscriptions. The next time they open the app they see once what they can do now and until
  when (`src/screens/GiftScreen.tsx`). The app asks `GET /plan` and says `POST /plan/greeted` when it was shown
  (`backend/planRoute.js`); that is `greetedAt` in `plan_grants`. A new end date for the same plan is no new welcome.
- **Analytics** (`backend/adminStats.js`): who opened the app comes from `POST /seen`
  (`backend/activity.js`, `src/lib/seen.ts`): the day, web or iPhone, and the version. It starts with
  the first app version that sends it. The privacy policy has to say so before that version is out.
- **Dream readings** (`backend/readingGuide.js`): the instructions Claude gets are in `reading_guide`,
  with every older version. A new version is used everywhere within a minute.
- **AI costs** (`backend/costs.js`, prices in `backend/aiPrices.js`): readings are measured from the
  tokens Claude reports. Pictures and recordings are counted and multiplied by an estimate. Trying a
  draft in the dashboard costs real money, up to 40 tries a day.

## Settings

The admin site, in `admin/.env.local` locally or the host's environment variables:

| Variable | What it is |
| --- | --- |
| `VITE_FB_API_KEY`, `VITE_FB_AUTH_DOMAIN`, `VITE_FB_PROJECT_ID`, `VITE_FB_APP_ID` | The same Firebase web config as the app. Locally they come from the app's own `.env.local` one folder up, so there's usually nothing to set. |
| `VITE_BACKEND_URL` | The backend that serves `/admin/api`, such as `http://localhost:3000` or the Railway address. |

The backend needs one new variable:

| Variable | What it is |
| --- | --- |
| `ADMIN_URL` | The admin site's address, such as `https://admin.example.com`, allowed by CORS. It only matters when `FRONTEND_URL` is set; without that, the backend allows every origin. |

In the Firebase console, add the admin site's domain under Authentication → Settings →
Authorized domains, or Google sign-in will refuse it. `localhost` is there already.

## Make yourself admin

Roles are Firebase custom claims (`admin: true`, or `role: 'admin' | 'moderator'`), mirrored to
`users/{uid}.role`. Give the first one with the script, using the service account the backend
already uses (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, read from
`backend/.env` or the environment):

1. Sign in to the app once with that Google account, so the account exists.
2. Run:

   ```bash
   cd backend
   node scripts/make-admin.js you@example.com
   ```

   Add `--moderator` for a moderator (the wall only) or `--remove` to take a role away.
3. Sign in at the admin site. If it already says "not an admin", press Check again.

After that, give and take roles from People. Admins can't change their own role there, so
nobody locks themselves out by accident. Moderators see only the wall.

## Run it against your project

```bash
cd admin
npm install
npm run dev
```

This opens http://localhost:5174. The backend must be running with the admin routes added (next
section), and `VITE_BACKEND_URL` must point at it. `npm run build` type-checks and builds to
`dist/`. `vercel.json` is set up for hosting the site as its own Vercel project, with
`admin` as the root directory.

## What to add to `backend/server.js`

```js
// with the other imports
import { registerAdminRoutes } from './adminRoutes.js'

// in ALLOWED_ORIGINS, next to FRONTEND_URL
  process.env.ADMIN_URL,
  'http://localhost:5174',

// after app.use(express.json(...)), before app.listen(...)
registerAdminRoutes(app, { db, adminAuth, FieldValue, plans, guide, costs, tryReading })
```

`server.js` already does this. `plans`, `guide`, `costs` and `tryReading` are explained in `adminRoutes.js`.

`db`, `adminAuth` and `FieldValue` are the ones `server.js` already imports. The admin API only
uses GET and POST, which the existing CORS headers already allow.

## Recommended Firestore indexes

A few numbers come from collection-group queries: dreams this week (Overview), and, when an
account is deleted, that person's comments on other people's posts and their circle
memberships. Without these indexes the site still works: those numbers show as needing an index,
and the delete report says what it couldn't reach. To get them, put this in
`firestore.indexes.json` and deploy the indexes. A field override replaces that field's
automatic indexes, so the default ones are listed again.

```json
"fieldOverrides": [
  { "collectionGroup": "dreams", "fieldPath": "createdAt", "indexes": [
    { "order": "ASCENDING", "queryScope": "COLLECTION" },
    { "order": "DESCENDING", "queryScope": "COLLECTION" },
    { "order": "ASCENDING", "queryScope": "COLLECTION_GROUP" }
  ] },
  { "collectionGroup": "comments", "fieldPath": "userId", "indexes": [
    { "order": "ASCENDING", "queryScope": "COLLECTION" },
    { "order": "DESCENDING", "queryScope": "COLLECTION" },
    { "order": "ASCENDING", "queryScope": "COLLECTION_GROUP" }
  ] },
  { "collectionGroup": "circles", "fieldPath": "memberIds", "indexes": [
    { "order": "ASCENDING", "queryScope": "COLLECTION" },
    { "order": "DESCENDING", "queryScope": "COLLECTION" },
    { "arrayConfig": "CONTAINS", "queryScope": "COLLECTION" },
    { "arrayConfig": "CONTAINS", "queryScope": "COLLECTION_GROUP" }
  ] }
]
```

## Tests

```bash
cd backend
node --test test/admin.test.js test/stats.test.js
```

The tests run the API against the stand-ins in `backend/admin/fakes.js`. They cover who gets in
(401 and 403 for everyone else, moderators limited to the wall), each endpoint, that deleting an
account removes everything it should, and that the text of private dreams never appears in a
response.

## Notes

- Everything done here goes to the `admin_log` collection: who, what, to whom, and when. The
  Firestore rules have no match for it, so app users can't read it.
- Taking a role away works at once, because the API checks the account on every request, not
  only the token.
- Signing someone out or disabling them ends their app sessions within the hour. The admin API
  itself refuses them at once.
- An account without a login (the iOS app's anonymous accounts) can't sign back in. If it is
  signed out everywhere or disabled, its dreams stay in Firestore but nobody can reach them from
  the app. The site warns before doing this.
- Uses Node 22 or newer. `firebase` stays on 12.x, because 13 needs Node 24.
