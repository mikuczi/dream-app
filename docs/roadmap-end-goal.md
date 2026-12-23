# Speak with Dreams: end goal and status

Last updated: 18 Dec 2026. Branch: `ios-capacitor`. Nothing is committed yet.

## The end goal (Miki, 18 Dec)

1. Sign in with Google, which creates a new account.
2. Each dream is public or private.
3. A wall of friends' dreams.
4. A referral coupon worth one free month.
5. Record dreams from the past, not only last night.
6. Mostly voice: tell the dream, then answer short follow-up questions by voice. The transcript fills in the date and the other details, so nobody types into a calendar.
7. Tap "Analyze & share".
8. Instagram-style stories with an automatically generated image. You can open a story, read more about the dream, and comment.
9. Look: dark and minimal, inspired by Co-Star but without their font. The website and the app use the same story: "it's your dream", then scroll to capture it, with slow blurry reveals and Higgsfield images (waiting for Miki's inspiration).

## Where each piece stands

| # | Feature | Status |
|---|---|---|
| 1 | Google sign-in | **Works on the web.** It doesn't work inside the iOS app yet, because Google blocks sign-in in embedded web views. For now the iOS app keeps dreams on the phone without an account. **Next:** native Google sign-in plus Sign in with Apple (Apple requires both). This needs the iOS app added in the Firebase console (Miki). |
| 2 | Public / private per dream | **Done.** Three levels: only me, circle, public. Now also asked by voice. |
| 3 | Wall of friends' dreams | **Built:** the circle feed and public feed in the Social tab, stored in Firestore. It needs sign-in, so it's empty in the device-only mode. |
| 4 | Referral, one month free | **Not built.** On iOS this has to use Apple's offer codes, because subscriptions bought in the app go through Apple. On the web it can use a Stripe coupon. See decisions. |
| 5 | Past dreams | **Done today.** Answering "two days ago", "on Monday" or "December 3rd" sets the date. |
| 6 | Voice follow-up questions | **Done today.** After telling the dream, four questions: when, how it felt, lucid or not, who sees it. Each can be answered by voice or tapped. Typing is the fallback when the mic isn't available. |
| 7 | Analyze & share | **Built 18 Dec, not live yet.** The backend's `/analyze` sends the dream to Claude (Opus 5.5 by default, switchable with `ANALYSIS_MODEL`) and gets back five readings, a title, a mood, tags and one question to carry through the day. It is limited per day per plan: 3 free, 30 paid. After "Analyze & share" the reading runs in the background and lands on the dream. The old template texts are gone. **Live once** the backend is deployed and the app knows its address (`VITE_BACKEND_URL`). |
| 8 | Stories with a generated image, comments | Stories, likes and comments exist. **Fixed 18 Dec:** a "Just me" dream could end up in a public story, because stories were always posted as public. Stories now keep the dream's own visibility, private dreams can't become stories, and circle stories only show to that circle in the app. **Gap:** images are still picked at random from 11 stock photos. The WhatsApp pipeline has a slot for an image step (status "Painting your dream…"); it needs an image provider chosen (see decisions). |
| 9 | Co-Star-style redesign plus website | Waiting for Miki's inspiration. |
| 10 | **WhatsApp → journal** (the most important path) | **Rebuilt and tested 18 Dec** with stand-ins for Meta, Whisper, Claude and the database (19 checks). How it works now: **(1) Connecting:** in the app, WhatsApp → Connect gives a one-time code, and WhatsApp opens with "LINK code" typed in. Sending it proves the number is yours. The old way let anyone claim any phone number and is switched off. **(2) A voice note or a typed dream** shows up in the journal **straight away** as "Listening to your voice note…", then "Reading your dream…", then the finished dream. The app announces "A dream from WhatsApp is arriving" and "…is ready". **(3) Dreams sent before connecting** are kept and move into the journal once you connect. **(4) Safety:** webhooks must carry Meta's signature, a repeated delivery is handled only once, and the debug list of all dreams is locked. **Also fixed:** WhatsApp dreams used to be saved where the app never looked, and Whisper was forced to English. **The iOS app without a login** now gets its own anonymous account, so WhatsApp has an account to link to. |
| 11 | Reminders | **Only a switch exists.** Settings has a "Morning dream reminder" toggle that saves a flag on the phone, and onboarding asks for a reminder time but drops the answer. Nothing sends a reminder. **Plan:** in onboarding ask "Every morning / Every few days / Only when I want to" and the time; mirror it in Settings → Reminders. Schedule them **on the phone** with Capacitor Local Notifications: no server, works offline, no Apple push key. Server push (Firebase Cloud Messaging plus an Apple push key) comes later, for "your WhatsApp dream is ready" and friend activity. |
| 12 | Date of birth | The field exists on the profile and Settings shows it, but nothing asks for it. The reading endpoint already accepts it as context. **Plan:** one optional onboarding step ("Your birthday helps us read your dreams in context"), editable in Settings. Saved only in the profile, never shown publicly. |
| 13 | Dream Wrapped | There's a plain "Dreamer's Digest" list. **Plan:** a Wrapped-style story (tap through 6 to 8 cards): dream count, top symbols, most common mood, the most vivid dream, lucid streak, the hour you log most, and a closing "your dream sign". It's built from the dreams on the phone, so there's no extra AI cost. Make it shareable as an image to Instagram stories. Monthly, plus a yearly one in December. |
| 14 | Dream twin | **Built 23 Dec, not live yet, not tried with two real accounts.** Patterns → Dream twin. Opt-in, adults only, off again at any time. Compares up to five pictures ("water", "a forest") from dreams shared with the circle or everyone, never from private ones. Two pictures in common beat one. The comparing runs on the phone, no server job. Needs people who have turned it on. |
| 15 | "You're aligned with…" on opening | Nothing yet. **Plan:** a short daily card on opening, Co-Star-like but built from dreams: "Tonight you're aligned with the Moon (water, falling)" or "You're aligned with @name: you both dreamt of a house this week". Uses the twin matching plus the day's symbols; a short Claude line can write it. |
| 16 | Friends | Follow, circles and invitations exist. **Missing:** a way to find people. **Plan:** search by username, an invite link (which is also the referral "a month free"), and a "friends of friends" suggestion list. Needs sign-in (Apple/Google) because anonymous accounts can't see social data. |

**Database rules (18 Dec):** `firestore.rules` now keeps anonymous accounts to their own journal, and lets only a post's author create, edit or delete it (others can still like and comment). **Known gap:** any signed-in member can still read circle posts at database level, even though the app hides them. Fixing it means storing an audience list on each post and querying with it. Not deployed yet.

## iOS app: what was done today

- The app is wrapped with Capacitor 8; the bundle ID is `app.speakwithdreams`. It builds and runs in the iOS Simulator.
- It uses Apple's speech recognition on the device. Microphone and speech permission texts are written.
- The speech plugin used to crash when no microphone was available (the Simulator on this Mac, or a phone in a call). A small patch in `patches/` now makes it fail gracefully, and the app offers typing.
- The web-only "Add to Home Screen" hint is hidden in the native app.
- Tested in the Simulator from start to finish: start, onboarding, tell the dream, four questions, review, "Analyze & share", then the dream appears under the right day and in the story.
- **Not tested:** speaking into a real microphone. The Simulator here has no audio input, so the first check on a real iPhone (through TestFlight) is that voice fills in the answers.

## Order of work from here

1. **Make WhatsApp live (Miki plus a deploy):**
   - Meta: a WhatsApp Business number (business verification, shared with Stencil). Set the webhook to `https://<backend>/webhook` with your verify token and subscribe to `messages`.
   - Railway variables: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` (now required: without it webhooks are refused), `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, the three `FIREBASE_*`, `FRONTEND_URL`. Optional: `ANALYSIS_MODEL`, `FREE_ANALYSES_PER_DAY`, `PAID_ANALYSES_PER_DAY`, `ADMIN_TOKEN`.
   - Firebase console: turn on **Anonymous** sign-in, and deploy `firestore.rules`.
   - App: set `VITE_BACKEND_URL` and `VITE_WHATSAPP_NUMBER`, then rebuild.
   - Then one real voice note from your phone, end to end.
2. **Miki:** enroll in the Apple Developer Program and add the iOS app in Firebase (`docs/app-store-checklist.md`).
3. Reminders (on-phone notifications) and date of birth in onboarding plus Settings.
4. Sign in with Apple plus native Google sign-in, linked to the phone's anonymous account so the journal carries over. This turns on friends, stories and comments on iOS.
5. Friends: username search plus an invite link, which doubles as the referral.
6. Dream Wrapped.
7. In-App Purchase (RevenueCat) for the paid plans.
8. One image per dream (provider to choose), then the Co-Star redesign and the website.
9. Dream twin and the daily "aligned with" card (these need enough opted-in users to be meaningful).
10. TestFlight on a real iPhone, then App Store review.

## Done 18 Dec 2026: redesign, accounts and settings

- New look: dark grainy black, serif questions, mono labels, slow-moving colour auras, glass surfaces (`src/styles/system.css`, `src/components/Aura.tsx`, `src/components/Glyphs.tsx`).
- Navigation: a floating round tab bar (Journal, Patterns, Friends, You) plus a record button. The side drawer is gone.
- Patterns: a new animated dashboard that leads to every insight and archive screen. Those screens get a back button to Patterns.
- Onboarding: one question per screen, an eye slider for dream recall, goals, reminders, birthday (private), WhatsApp, and a closing poster.
- Reminders: real phone notifications (every morning, every few days, or off), skipped on days a dream was already recorded. They only arrive in the iPhone app.
- Settings per person: stored privately for each account (`users/{uid}/private/settings`) and editable in Settings: reminders, username, birthday, automatic readings, star sign on profile.
- Invite links: `/u/username` opens that person's profile after sign-in. Usernames are unique (`usernames` collection).

Not done yet: deploy the new database rules, account deletion inside the app (Apple requires it), universal links so `/u/` links open the iPhone app, and the admin dashboard (built in its own session).
