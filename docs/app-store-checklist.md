# Speak with Dreams: getting onto the App Store

Written 18 Dec 2026. Steps marked **(you)** need Miki's own Apple ID, identity or money, so Claude can't do them.

## 1. Decide how you enroll (before paying)

- **As an individual** costs $99 a year and needs no company. Your **legal name** is shown as the seller on the App Store.
- **As an organization** needs a registered company and a free D-U-N-S number from Dun & Bradstreet, which takes up to about 5 business days. The company name is shown as the seller. Verification can take days to weeks.
- **EU trader status (Digital Services Act):** selling subscriptions makes you a "trader". Your address, phone number and email are then **shown publicly** on the app's EU product page. Apps without verified trader status aren't available in the EU. Use a business address and phone if you have them.

## 2. Enroll (you)

1. Turn on two-factor authentication for the Apple ID you'll use.
2. Enroll through the Apple Developer app on the iPhone, which is the fastest identity check, or at developer.apple.com/programs/enroll.
3. Pay the $99 a year (local price shown at checkout).
4. In App Store Connect, set your **DSA trader status** and contact details.
5. **Agreements, Tax and Banking:** accept the Paid Apps agreement, add a bank account, and fill in the tax forms. Without this you can't sell subscriptions.
6. Join the **App Store Small Business Program**, which charges 15% commission instead of 30% under $1M a year.

## 3. Things the app needs before review (Claude can build these)

- **In-App Purchase for subscriptions.** Apple requires its own payments for digital subscriptions sold inside the app. The web app's Stripe checkout can't be used in the iOS app as it is. Use StoreKit, or RevenueCat on top of it, for the paid plan (€7.99 a month or €49.99 a year). Free needs no purchase.
- **Sign-in:** native Google sign-in plus **Sign in with Apple**, which Apple requires when you offer Google login. Until then, the iOS build keeps dreams on the device without an account.
- **Delete account inside the app**, required when people can create accounts.
- **Privacy policy URL** and **support URL**.
- **App Privacy "nutrition label"** in App Store Connect: voice recordings, dream text, and any analytics.
- **Age rating questionnaire.**
- **Export compliance:** the app only uses standard HTTPS, so set `ITSAppUsesNonExemptEncryption = NO`.
- **AI disclosure:** say plainly in the app that the interpretations are AI-generated and are reflection, not therapy or medical advice.
- **Content rules for sharing:** stories and circles are user-generated content, so Apple wants reporting, blocking and a way to remove bad posts.

## 4. Store listing

- App name, subtitle, keywords and description.
- Screenshots for the current required iPhone sizes, plus iPad if iPad is supported.
- App icon at 1024×1024.
- Optional app preview video.

## 5. Release

1. In App Store Connect, create the app record with bundle ID `app.speakwithdreams` (change it now if you want another; it's fixed after the first upload).
2. In Xcode, pick your team under Signing & Capabilities; automatic signing is fine.
3. Archive the app, upload it, and test it with **TestFlight**: yourself first, then friends.
4. Submit for review. The first review usually takes a day or two, and a rejection is normal.
