# App Store listing: ready to paste

Everything App Store Connect asks for, for version 1.0, which is free and has nothing to buy (Miki, 28 December 2026).
Written 23 December 2026 against the App Review Guidelines of that day.
Bundle ID `app.speakwithdreams`, iPhone only, iOS 15 or later. The name under the icon is "Dreams".

## Words

**Name** (30 at most)

```
Speak with Dreams
```

**Subtitle** (30 at most)

```
Say your dream, keep it
```

**Promotional text** (170 at most, can change without a review)

```
You forget most dreams before breakfast. Tap once, say what you remember, and go back to sleep. It will be in your journal when you wake up.
```

**Keywords** (100 bytes at most, no spaces)

```
dream journal,diary,sleep,lucid,meaning,interpretation,voice,recurring,symbols,morning,notes,night
```

**Description**

```
You forget most dreams within minutes. Speak with Dreams is made for those minutes.

Tap the microphone and say what you remember, eyes half closed. Your words become text, with a title, and wait for you in your journal.

KEEP THEM
• Tell a dream out loud, or type it.
• Add several at once, or paste a page of old notes. It is split into dreams by date for you.
• Every night is a small door in your journal. The lit ones are nights you remembered.
• Search all of them, and take a copy whenever you like.

LOOK CLOSER
• See what comes back: people, places, water, stairs, that one school.
• Ask for a reading. An AI (Claude, made by Anthropic) tells you what a dream might mean, seen through different schools of dream reading. How it works is in the terms and the privacy policy.
• See it. An AI service, Higgsfield, draws a picture of each dream in the look you choose.
• Readings are ideas to think with. They are not medical or psychological advice.

YOURS FIRST
• Every dream is private until you share it yourself.
• Start without an account, or sign in with Apple or Google to keep your journal on all your devices.
• Share a dream with a small circle you choose, or with everyone.
• Report or block anyone, right where you see them.
• Delete your account and everything in it from Settings.

FREE
As many dreams as you like, 3 AI readings and then one more each month, and patterns from your last 30 days. Bring a friend, and you both get 10 more readings and 10 more pictures.
No ads.

Terms of use: https://speakwithdreams.com/terms
Privacy policy: https://speakwithdreams.com/privacy
```

Take "or Google" out again if signing in with Google fails on a real iPhone.

**What's new**: `The first version.`

## Links and basics

| Field | Value |
|---|---|
| Privacy Policy URL | https://speakwithdreams.com/privacy |
| Support URL | https://speakwithdreams.com/support |
| Marketing URL | https://speakwithdreams.com |
| Category | Lifestyle, second: Health & Fitness |
| Copyright | 2026 and your legal name |
| Price | Free |
| Export compliance | Already answered in the app (only standard HTTPS) |
| Licence agreement | Apple's standard one is fine, our terms are linked in the description |

## Pictures

In [app-store-screenshots](app-store-screenshots/), 1320 × 2868 (6.9 inch). Apple scales them for the smaller iPhones. Upload in the order of their numbers.
The dreams in them were written for the pictures. Nobody's real dream is shown. The pictures inside are the app's own, in the "Blue hour" look.
Taken again on 29 December 2026 for the free version; `premium.png` is older and only for later. How to take them again: `scripts/store-pictures.mjs`.

## App Privacy answers

Tracking: **No**. Everything below is **linked to the person** and used for **App Functionality** only, except Product Interaction, which is for **Analytics**. It has to match the privacy file inside the app (`ios/App/App/PrivacyInfo.xcprivacy`).
Not in this list, because the iPhone app doesn't have them: phone numbers (no WhatsApp), recordings (the iPhone writes the words down itself) and purchases. Add them back when that changes.

| Apple's name | Why |
|---|---|
| Name | From sign-in, shown on the profile |
| Email Address | From sign-in |
| User ID | The account |
| Photos or Videos | The profile picture, if one is chosen |
| Other User Content | Dreams, the pictures made from them, comments, and the words other members see with Dream twin |
| Product Interaction | The days the app was opened and which version, counted on our own server. Purpose: **Analytics** |
| Other Data Types | Birthday, if given |

## Age rating

Answer honestly, it decides the rating by itself. For this app:

- User-generated content: **yes** (shared dreams and comments). Reporting, blocking and removal: **yes**.
- Messaging or chat between people: **comments only**, no private messages, no random or anonymous chat.
- Medical or wellness information: **infrequent** (dream readings, marked as not advice).
- Horror or fear themes: **infrequent** (people write down nightmares).
- Violence, sexual content, drugs, gambling, contests, unrestricted web: **none**.
- Our own terms say 16 and over. If the result is lower, choose the higher rating **16+**.

## Notes for the reviewer

```
Speak with Dreams is a free dream journal. There is nothing to buy in it. You don't need an account: tap "Start without an account" on the first screen.

To try everything:
1. Tap the microphone in the middle of the bar, allow the microphone, say a few sentences and stop. The dream is saved.
2. You > the + button adds several dreams at once.
3. The dream opens as a conversation. The reader asks one question about the dream, you answer by voice or text, and the analysis follows. "Other possible interpretations" reads it through one school. Readings are written by Anthropic's Claude and pictures are made by Higgsfield, or OpenAI as a backup. People agree to this in the terms and the privacy policy, linked on the first screen. Settings > Readings names the services and switches automatic readings off.
4. You > Profile > Settings has the terms, the privacy policy and Delete my account.

Shared dreams and comments: every one has a menu to report it or block the person. Posts are filtered before they appear, and we act on reports within 24 hours.

Bring a friend: when an invited person with a new account saves a first dream, both get 10 extra AI readings and 10 extra pictures. It is never tied to downloads, ratings, reviews or purchases, and the readings can't be bought or passed on.

Dream twins (adults only) suggests one other member whose shared dreams have similar pictures. There is no chat.

Signing in: "Continue with Apple" works with any Apple Account, so no password is needed. Signing in opens sharing, circles and inviting.
```

Reviewers sometimes ask for a ready account anyway. If they do, make a separate Google account for them and put its email and password in the review form, never your own.

## Later: Premium

Not in version 1.0. For the version that sells it: one group, called **Premium**, with two subscriptions at the same level, €2.99 a month and €29.99 a year.

| | Product ID | Length | Price | Display name | Description |
|---|---|---|---|---|---|
| Year | `app.speakwithdreams.premium.year` | 1 year | €29.99 | Premium, a year | AI readings for every dream, all patterns |
| Month | `app.speakwithdreams.premium.month` | 1 month | €2.99 | Premium, a month | AI readings for every dream, all patterns |

- The review picture for both is `premium.png` in the same folder.
- Attach both subscriptions to that version before you send it in. The first ones are reviewed together with the app.
- App Store Server Notifications, version 2, both for production and sandbox: `https://speakwithdreams-api.vercel.app/apple/notifications`
- The server needs `APPLE_APP_ID`, the number App Store Connect shows under App Information.
- Privacy answers: add Purchase History, here and in `PrivacyInfo.xcprivacy`.
- `premium.png` still shows the old prices, so take it again.
