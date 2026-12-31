// Privacy policy, terms of use and help: the words, built into /privacy, /terms and /support by build.mjs.
// Services named here are the ones the code really uses (checked 28 Dec 2026). Change the list when that changes.
// FILL marks what only the owner can give: who runs the service and where to write. Search for FILL before launch.
export const FILL = s => `<mark class="fill" title="To fill in before launch">${s}</mark>`
// The support address, from SUPPORT_EMAIL at build time (Vercel env). Without one the yellow gap stays,
// so the pages never name a mailbox that doesn't exist. The emails use the same variable as their reply-to.
const SUPPORT_EMAIL = (process.env.SUPPORT_EMAIL || '').trim()
export const CONTACT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(SUPPORT_EMAIL)
  ? `<a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>`
  : FILL('[contact email]')
export const OPERATOR = FILL('[your full name or company, and postal address]')
export const UPDATED = '31 December 2026'

export const PRIVACY = [
  ['Who we are', `<p>Speak with Dreams is a dream journal on the web at speakwithdreams.com and as an iPhone app. It is run by ${OPERATOR}, who is responsible for your data (the “controller” under the GDPR). Write to ${CONTACT} about anything on this page.</p>`],
  ['The short version', `<ul>
<li>Your dreams are private until you share one yourself.</li>
<li>We don’t sell your data and we don’t show ads.</li>
<li>Some of it goes to the services that run the app. They are all named below.</li>
<li>You can delete your account and everything in it from Settings, at any time.</li>
</ul>`],
  ['What we keep', `<dl>
<div><dt>Your account</dt><dd>When you sign in with Google: your name, email address, profile picture link and a Google account id. A picture you choose yourself stays on your device, and is shown to people you follow. When you sign in with Apple: an Apple account id, your name if you let Apple pass it on, and your email address or the private one Apple makes for you. In the iPhone app you can start without signing in; then the journal is tied to an anonymous id for that phone.</dd></div>
<div><dt>Your profile</dt><dd>The username you pick, and the birthday if you add one (it’s used for readings and only shown as a star sign if you turn that on).</dd></div>
<div><dt>Your portrait</dt><dd>What you tell the app about yourself when you start: your own words, the time of day you were born, your place among brothers and sisters, what’s on your mind and the dreams that come back. Short facts you tell the reader when you talk about a dream are added, and what you answer under a reading (“That’s me”, “Not me”, “That’s anybody”), so the next one fits better. You can skip it. It’s kept in your private settings, where only you can see it, and you can change it in Settings.</dd></div>
<div><dt>Your dreams</dt><dd>What you say or type, the title, mood, tags and other notes you add, and the readings and patterns made from them.</dd></div>
<div><dt>What you share</dt><dd>Dreams you post to your circle or to everyone. If you put one in your story, the people who follow you can see it too, for 24 hours, also when it’s for your circle. Any member can follow you; blocking someone ends it. Also your comments, likes, who you follow and who is in your circle. People who already know your email address can use it to invite you to theirs; nobody can look it up.</dd></div>
<div><dt>Dream twin</dt><dd>Only if you ask for one, and only from 18: other members can see your name, profile picture and up to five words for what keeps coming back in the dreams you shared, like “water”. Private dreams are never used. You can switch it off in Settings.</dd></div>
<div><dt>Invitations</dt><dd>If a friend’s link brought you here, that they invited you, and whether you saved a first dream. They see that you did, not the dream.</dd></div>
<div><dt>Reports and blocks</dt><dd>If you report a post or a person: what you reported, why, and that it was you, so we can look into it. The person isn’t told who did. The list of people you blocked is only for you.</dd></div>
<div><dt>Settings</dt><dd>Reminder times, voice language and switches like automatic readings. A notification token if you allow notifications.</dd></div>
<div><dt>WhatsApp</dt><dd>If you connect WhatsApp: your phone number and the voice notes you send, which become dreams.</dd></div>
<div><dt>Plan and payments</dt><dd>Which plan you have. There is nothing to buy yet. Once there is: in the iPhone app Apple takes the payment and tells us which plan was bought, a purchase number, when it runs out and if it was refunded. On the web, Stripe handles the card. We never see or keep your card number.</dd></div>
<div><dt>Using the app</dt><dd>The days you opened it, whether on the web or the iPhone, and which version. Also how many readings, pictures and transcripts you asked for each day. We count this ourselves, on our own server and in our own database, with no outside analytics company: which screens of the app and pages of this website you open and for how long, where your visit came from (the site that sent you or the campaign tag in the link, never the full address), and steps like signing in, saving a dream, getting a picture, seeing the plans and paying. It is tied to a random number for your browser or phone, and to your account once you sign in. Never your name, email or anything from your dreams. If your browser asks not to be tracked (Do Not Track or Global Privacy Control), we count none of this. We also count how often you tapped each answer under a reading, as numbers, to see which ways of reading a dream are any good. Never the sentence you answered. All of it is deleted with your account.</dd></div>
<div><dt>On your device</dt><dd>A copy of your journal and your settings in the browser’s or phone’s storage, so the app works offline. A dream you are telling is kept there too until it is in your journal. We use no advertising or tracking cookies.</dd></div>
</dl>`],
  ['Your voice', `<p>In the iPhone app, Apple’s speech service turns speech into words, and the recording never reaches us. On the web, your browser’s own speech service (Apple or Google, depending on your browser) may show the words while you talk, and the recording goes to our server and to OpenAI to be written down. A WhatsApp voice note is written down the same way. We keep the words, not the recording. Until the dream is written down, its words, and on some devices the recording, wait on your own phone or computer, so a crash or a lost connection doesn’t lose them. They go when the dream is saved or thrown away, and after 30 days at the latest.</p>`],
  ['Readings', `<p>A reading sends the dream’s words, its date and mood, whether you knew you were dreaming, and your birthday and portrait if you gave them, to Claude, an AI made by Anthropic. If you told dreams before, it also gets the dates, titles, symbols and moods of the last few and a count of what keeps coming back, not their words. It writes back what the dream might mean. When you make your portrait, Claude also gets the first thing you say about yourself, and your star sign if we know it, to ask you one question back. When you talk to a dream, it gets your messages with the dream, its readings, that same short list of earlier dreams and your portrait, with your star sign but not your birthday. That conversation is kept with the dream, and only you can see it, even if you share the dream. Your name and email aren’t sent. Readings are part of the service you agree to in the terms, so the app doesn’t ask again, on the web or on the iPhone. You can switch automatic readings off in Settings. Anthropic does not use these requests to train its models.</p>`],
  ['Pictures', `<p>The dream’s title and words are sent to Higgsfield, which draws a picture from them with AI. Usually Claude first imagines an abstract form for the dream, and then Higgsfield gets only that description. If Higgsfield can’t, OpenAI draws it instead. Your name and email aren’t sent. We keep the picture with its dream as a file in Vercel Blob, at a long, random web address. That address has no login: anyone who has the exact link can open the picture. We don’t list these links anywhere or put them on our public website. Delete the dream or your account and we delete the picture too; Higgsfield’s own copy disappears after about a week.</p>`],
  ['Who else handles your data', `<p>Only these services, and only to run the app:</p><dl>
<div><dt>Google Firebase</dt><dd>Sign-in, the database that holds your journal, and notifications. Google LLC.</dd></div>
<div><dt>Vercel</dt><dd>Hosts the website, the web app, our small server for readings, transcripts and WhatsApp, and the pictures made from dreams (Vercel Blob). Vercel Inc.</dd></div>
<div><dt>Anthropic</dt><dd>Writes the dream readings (Claude). Anthropic PBC.</dd></div>
<div><dt>Higgsfield</dt><dd>Makes the pictures from dreams.</dd></div>
<div><dt>OpenAI</dt><dd>Turns voice recordings from the web app and WhatsApp into text, and draws a picture when Higgsfield can’t. OpenAI, L.L.C.</dd></div>
<div><dt>Meta (WhatsApp)</dt><dd>Carries the voice notes you send us on WhatsApp. Meta Platforms Ireland Ltd.</dd></div>
<div><dt>Stripe</dt><dd>Takes card payments for the paid plan, once paying opens. Stripe Payments Europe Ltd.</dd></div>
<div><dt>Apple</dt><dd>Sign in with Apple, the iPhone app itself, and payments made in it. Apple Distribution International Ltd.</dd></div>
</dl><p>Some of them are in the United States. Data sent there is covered by the EU–US Data Privacy Framework or the European Commission’s standard contractual clauses.</p>`],
  ['Why we may use it', `<p>To give you the journal you asked for (our contract with you), to keep the service safe and working and to see whether people come back to it (our legitimate interest), and, for emails like the course announcement, because you turned it on (your consent, which you can switch off in Settings).</p>`],
  ['How long we keep it', `<p>As long as you have an account. When you delete it, your data is removed straight away from the live database; copies in backups disappear within 30 days. Payment records are kept as long as tax law requires.</p>`],
  ['Deleting your account', `<p>In the app: Settings, then <b>Delete my account</b>. It removes your dreams, readings, posts and their comments, your circle, your profile and your login, on every device. If you can’t get into the app, write to ${CONTACT} from the email you sign in with and we’ll do it for you.</p>`, 'delete'],
  ['Your rights', `<p>You can ask to see, correct, download or delete your data, and to object to or limit how we use it. Write to ${CONTACT}; we answer within a month. You may also complain to your data protection authority.</p>`],
  ['Children', `<p>Speak with Dreams is for people aged 16 and over. If you think a younger child has an account, tell us and we’ll delete it.</p>`],
  ['Changes', `<p>If this policy changes in a way that matters, we’ll say so in the app before it applies. Last updated ${UPDATED}.</p>`],
]

export const TERMS = [
  ['The agreement', `<p>These terms are between you and ${OPERATOR} (“we”), who runs Speak with Dreams. By using the website or the app you agree to them. If you don’t, please don’t use it. Questions: ${CONTACT}.</p>`],
  ['Your account', `<p>You need to be 16 or older. Keep the Google or Apple account you sign in with safe; what happens in your journal is done in your name. One person, one account.</p>`],
  ['AI and your dreams', `<p>Speak with Dreams uses AI to work: by using it you agree that your recordings and dreams are processed by AI, to write your voice down (OpenAI), to read, title and find patterns in your dreams and to talk with you about them (Anthropic’s Claude) and to make their pictures (Higgsfield). The app doesn’t ask you again, on the web or on the iPhone. You can switch off in Settings that every new dream is read and pictured by itself. The <a href="/privacy">privacy policy</a> says exactly what is sent.</p>`],
  ['Free and paid', `<p>The journal is free, with as many dreams as you like and a few AI readings. The paid plan adds readings for every dream and patterns from all your dreams. It costs €2.99 a month or €29.99 a year. The iPhone app is free and doesn’t sell the paid plan yet. Prices include VAT where it applies. We’ll show the price before you pay, and tell you at least 30 days before a price change applies to you.</p>`],
  ['Inviting friends', `<p>If you bring a friend, you both get 10 extra AI readings and 10 extra pictures once your friend, on a new account, has saved a first dream. It counts for up to 10 friends. They have no cash value and can’t be passed on. We take them back if accounts were made up to get them, and we may change or end this offer for invitations sent after that.</p>`],
  ['Subscription and cancelling', `<p>The paid plan renews by itself at the end of each month or year until you cancel. You can cancel at any time; you keep the paid plan until the end of the period you paid for, and you won’t be charged again. On the web you cancel from your account; if you subscribed in the iPhone app, you cancel in your Apple Account settings, at least 24 hours before it renews, and Apple’s terms apply to that payment. Deleting your account here doesn’t cancel a plan bought from Apple.</p>`],
  ['Refunds', `<p>If you live in the EU or UK, you can withdraw from a new subscription within 14 days of buying it and get your money back; write to ${CONTACT}. After that, payments aren’t refunded for the part of a period already started, unless the law says otherwise or the service didn’t work. Refunds for purchases in the iPhone app are handled by Apple, at <a href="https://reportaproblem.apple.com">reportaproblem.apple.com</a>.</p>`],
  ['Readings are not advice', `<p>Readings, patterns and answers in the app are written by AI (Anthropic’s Claude) from old and new schools of dream reading. They are ideas to think with, for reflection and fun. They are not medical, psychological or any other professional advice, they can be wrong, and they don’t diagnose anything. If dreams, sleep or your mood trouble you, talk to a doctor or someone you trust. In an emergency, call your local emergency number.</p>`],
  ['What you write', `<p>Your dreams stay yours. You give us only the permission we need to store them, show them to you, and show the ones you share to the people you shared them with. When you share a dream you are responsible for what’s in it.</p>`],
  ['Fair use', `<p>Please don’t:</p><ul>
<li>post anything illegal, hateful, threatening or sexual involving minors, or anything that harasses someone;</li>
<li>share other people’s private information or dreams without their permission;</li>
<li>pretend to be someone else, spam, or try to break, overload or copy the service;</li>
<li>use the readings to collect data or to train other AI systems.</li>
</ul><p>There is no tolerance for abuse here. Every shared dream and comment has a menu to report it or to block the person. We look at reports within 24 hours, take down what breaks these rules and close the accounts of people who keep doing it. You can also write to ${CONTACT}.</p>`],
  ['Ending it', `<p>You can delete your account from Settings at any time; see the <a href="/privacy#delete">privacy policy</a> for what that removes. We may end the service or an account with notice, or straight away for serious misuse. If we close the paid service, we refund the unused part of your subscription.</p>`],
  ['Our responsibility', `<p>We work to keep the app running and your journal safe, but we can’t promise it will always be available or free of errors. Keep your own copy of dreams that matter to you. Nothing here limits rights you have by law as a consumer, or our liability where the law doesn’t allow it to be limited.</p>`],
  ['Law and changes', `<p>These terms follow the law of ${FILL('[country]')}, and you can always use the courts and consumer protection of the country you live in. If we change these terms in a way that matters, we’ll tell you in the app before it applies. Last updated ${UPDATED}.</p>`],
]

export const SUPPORT = [
  ['Write to us', `<p>Something not working, a question about your plan, or a dream that wouldn’t save: write to ${CONTACT}. A person reads every message, usually within two working days.</p>`],
  ['Quick answers', `<dl>
<div><dt>How do I delete my account?</dt><dd>Settings, then <b>Delete my account</b>. Everything goes, on every device. <a href="/privacy#delete">What is removed</a>.</dd></div>
<div><dt>How do I cancel the paid plan?</dt><dd>See <a href="/terms">the terms</a>: on the web from your account, in the iPhone app from Settings, then <b>Change or cancel</b>. You keep it until the end of the period you paid for.</dd></div>
<div><dt>Who can see my dreams?</dt><dd>Only you, until you share one with your circle or everyone. A dream in your story can also be seen by your followers, for 24 hours.</dd></div>
<div><dt>Someone posts things that don’t belong here.</dt><dd>Tap the three dots by the dream or the person, then Report or Block. We look at every report within 24 hours.</dd></div>
<div><dt>I bought Premium but the app doesn’t show it.</dt><dd>In the iPhone app: Settings, then <b>Restore purchases</b>, on the same Apple Account you paid with.</dd></div>
<div><dt>The microphone doesn’t hear me.</dt><dd>Allow the microphone for this site in your browser, or for Dreams in iPhone Settings, and try again. You can always type instead.</dd></div>
</dl>`],
]
