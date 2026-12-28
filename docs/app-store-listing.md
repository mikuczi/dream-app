# App Store listing: ready to paste

Everything App Store Connect asks for, for version 1.0. Written 23 December 2026 against the App Review Guidelines of that day.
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
• Ask for a reading. An AI (Claude, made by Anthropic) tells you what a dream might mean, seen through different schools of dream reading. You are asked before anything is sent.
• See it. An AI service, Higgsfield, draws a picture of each dream in the look you choose, if you said yes.
• Readings are ideas to think with. They are not medical or psychological advice.

YOURS FIRST
• Every dream is private until you share it yourself.
• Start without an account, or sign in with Apple to keep your journal on all your devices.
• Share a dream with a small circle you choose, or with everyone.
• Report or block anyone, right where you see them.
• Delete your account and everything in it from Settings.

FREE, AND PREMIUM
The journal is free, with as many dreams as you like, 3 AI readings and then one more each month, and patterns from the last 30 days.
Premium is an optional subscription, by the month or by the year. It adds AI readings for every dream and patterns from all your dreams. Payment is taken from your Apple Account. It renews by itself unless you cancel at least 24 hours before the period ends, in your Apple Account settings.

Terms of use: https://speakwithdreams.com/terms
Privacy policy: https://speakwithdreams.com/privacy
```

Add "or Google" after "sign in with Apple" once Google sign-in is switched on for the iPhone.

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
The dreams in them were written for the pictures. Nobody's real dream is shown.

## Subscriptions

One group, called **Premium**, with two subscriptions at the same level:

| | Product ID | Length | Price | Display name | Description |
|---|---|---|---|---|---|
| Year | `app.speakwithdreams.premium.year` | 1 year | €49.99 | Premium, a year | AI readings for every dream, all patterns |
| Month | `app.speakwithdreams.premium.month` | 1 month | €7.99 | Premium, a month | AI readings for every dream, all patterns |

- The review picture for both is `premium.png` in the same folder.
- Attach both subscriptions to version 1.0 before you send it in. The first ones are reviewed together with the app.
- App Store Server Notifications, version 2, both for production and sandbox: `https://YOUR-SERVER/apple/notifications`
- The server needs `APPLE_APP_ID`, the number App Store Connect shows under App Information.

## App Privacy answers

Tracking: **No**. Everything below is **linked to the person** and used for **App Functionality** only, except Product Interaction, which is for **Analytics**. It has to match the privacy file inside the app (`ios/App/App/PrivacyInfo.xcprivacy`).

| Apple's name | Why |
|---|---|
| Name | From sign-in, shown on the profile |
| Email Address | From sign-in |
| Phone Number | Only when WhatsApp is connected |
| User ID | The account |
| Photos or Videos | The profile picture, if one is chosen |
| Audio Data | Only with "More accurate transcripts" switched on. It isn't kept |
| Other User Content | Dreams, the pictures made from them, comments, and the words other members see with Dream twin |
| Purchase History | Which plan was bought |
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
Speak with Dreams is a dream journal. You don't need an account: tap "Start without an account" on the first screen.

To try everything:
1. Tap the microphone in the middle of the bar, allow the microphone, say a few sentences and stop. The dream is saved.
2. You > the + button adds several dreams at once.
3. Open a dream > Meanings > Explore meanings asks for an AI reading. The app first asks for permission to send dreams to Anthropic's Claude for readings and to Higgsfield for pictures. After a yes, "Picture this dream" at the top of the dream draws it.
4. You > Profile > Premium shows the two subscriptions and Restore purchases.
5. You > Profile > Settings has the terms, the privacy policy and Delete my account.

Shared dreams and comments: every one has a menu to report it or block the person. Posts are filtered before they appear, and we act on reports within 24 hours.

Bring a friend: when an invited person with a new account saves a first dream, both get 3 extra AI readings. It is never tied to downloads, ratings, reviews or purchases, and the readings can't be bought or passed on.

Dream twins (adults only) suggests one other member whose shared dreams have similar pictures. There is no chat.

Signing in: "Continue with Apple" works with any Apple Account, so no password is needed. Signing in opens sharing, circles and inviting.
```

Reviewers sometimes ask for a ready account anyway. If they do, make a separate Google account for them and put its email and password in the review form, never your own.
