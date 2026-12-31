# Dream Journal – Claude Code Rules

This is a React 18 + TypeScript PWA — a dark-mode dream journaling app with voice recording, AI interpretation, social features, and badge system.
Deployment: Vercel, one project for two addresses: `speakwithdreams.com` (website) and `app.speakwithdreams.com` (app). `speakwithdreams.vercel.app` still serves both, the app under /app. Backend: Vercel, `speakwithdreams-api.vercel.app`.

---

## Project Structure

```
src/
  App.tsx                    — root, state management, navigation
  styles/
    global.css               — SINGLE SOURCE OF TRUTH for all design tokens + global styles
  components/                — reusable UI primitives
    BottomBar.tsx/css        — 5-tab bottom navigation
    VoiceRings.tsx           — the recording rings, moved by the voice
    DoorMark.tsx             — the logo: a lit or almost closed door
  screens/                   — one file + one CSS file per screen
  hooks/                     — useDreams, useFirebaseAuth, useSpeechRecognition
  lib/                       — firebase.ts, firestore.ts
  utils/                     — astro.ts, dreamConnections.ts, dreamConstellation.ts
  data/                      — badges.ts, symbols.ts, mockCommunity.ts
  types/
    dream.ts                 — all TypeScript interfaces
public/
  icons/                     — PWA icons
  photos/                    — image assets
  sw.js                      — service worker
```

---

## Design Tokens

**IMPORTANT: Never hardcode any color, size, spacing, shadow, radius, or typography value.**
All tokens are CSS custom properties defined in `src/styles/global.css`.

**Look, voice and words are in [`brand/BRAND.md`](brand/BRAND.md). Read it before you design or write anything people will see.** The short version:

### Colors

```css
--bg: #07090c                               /* night: the app background */
--bg-elevated: #11151b                      /* tiles, sheets, tab bar */
--bg-card: #141a22                          /* quiet buttons, cards */
--text-primary: #f3ece1                     /* main text */
--text-secondary: rgba(243, 236, 225, 0.66) /* second line, labels */
--text-tertiary: rgba(243, 236, 225, 0.42)  /* marks and switched-off things, not text people need */
--border: rgba(255, 255, 255, 0.08)
--border-strong: rgba(255, 255, 255, 0.16)
--lamp: #f1e3cc                             /* the one light: main button, lit nights */
--on-lamp: #14171c                          /* text on lamp */
```

This is a **dark-mode-only** app. No light mode. No arbitrary hex values.

### Typography

```css
--font-ui: 'Albert Sans', ...               /* everything */
--font-display: var(--font-ui)              /* the same face, kept for older styles */
```

- Screen headline: 46px, weight 300, line-height 1, letter-spacing -0.035em
- Section heading: 20px, weight 500, letter-spacing -0.01em
- Text: 17px, weight 400, line-height 1.5
- Labels: 14 to 15px in `--text-secondary`
- Sentence case. No italics, no uppercase labels, no serif.

### Spacing & Layout

```css
--screen-max: 430px
--radius-sm: 10px
--radius-md: 14px
--radius-lg: 20px                           /* tiles */
--radius-xl: 28px                           /* sheets */
--top                                       /* every screen starts below the clock */
--nav-clearance                             /* room for the floating tab bar */
```

---

## Navigation & State

There is **no React Router**. Navigation is `useState` only.

- `appState`: `'login' | 'onboarding' | 'app'`
- `activeView`: 17+ named views (journal, gallery, symbols, characters, places, collections, insights, ask, digest, dashboard, library, bookmarks, drafts, social, circle, constellation, me, search, settings, whatsapp)
- `overlay`: `'recording' | 'log' | 'settings' | 'whatsapp' | 'dreamdetail' | null`

**Tab bar** (BottomBar.tsx) — the main tabs with Record in the centre (see BottomBar.tsx for the current list)

---

## Screen Layout Patterns

### Tab screen (main views)
```jsx
<div className="screen">
  {/* no header — BottomBar handles nav */}
  <div className="tab-content">
    {/* scrollable content */}
  </div>
</div>
```

### Overlay screen (slides over current view)
```jsx
<div className="overlay-screen screen-enter">
  {/* full-screen content */}
</div>
```

### Bottom sheet (modal)
```jsx
<div className="app-checkin-overlay" onClick={onClose} />
<div className="app-checkin-sheet">
  {/* bottom sheet content */}
</div>
```

CSS key: sheets use `animation: slideUp 0.32s cubic-bezier(0.25, 0.46, 0.45, 0.94)` and `border-radius: 24px 24px 0 0`.

---

## Animations

Use these **only** — do not invent new keyframes:

| Name | Duration | Usage |
|------|----------|-------|
| `screenFadeIn` | 0.15s ease | Overlay screens appearing |
| `slideUp` | 0.32s cubic-bezier | Bottom sheets |
| `toggle` | 0.2s cubic-bezier(0.34,1.56,0.64,1) | Spring/toggle effects |
| `badgeToastIn` | 0.35s cubic-bezier(0.34,1.56,0.64,1) | Badge unlock toast |
| `pulseDot` | 1.4s ease-in-out infinite | Recording status dots |
| `notifPanelIn` | 0.18s ease | Notification dropdown |
| `saveToastIn` | 0.25s ease | Save confirmation toast |

**Transitions are fade-based only** — no horizontal slides (unlike fedi-web).

---

## Styling Approach

- **Plain CSS colocated with each component/screen** — `Screen.tsx` imports `Screen.css`
- **No CSS Modules, no Tailwind, no styled-components**
- BEM-ish naming: `.screen-name__element--modifier`
- Global utility classes in `global.css`: `.screen`, `.overlay-screen`, `.tab-content`, `.screen-enter`

---

## Component Library

All reusable components are in `src/components/`. Check before creating new ones.

| Component | File | Purpose |
|-----------|------|---------|
| `BottomBar` | `BottomBar.tsx` | 5-tab bottom navigation |
| `VoiceRings` | `VoiceRings.tsx` | Canvas rings that travel outward and bend with the voice, only while recording |
| `DreamMapSpace` | `DreamMapSpace.tsx` | The 3D dream map (WebGL2, no library). Where things stand: `lib/mapSpace.ts`, shaders: `lib/mapGl.ts`. `DreamMapCanvas` is the flat one for phones that can't |
| `DreamPictures` | `DreamPictures.tsx` | Several pictures of one dream: swipe, dots, arrows with a mouse |
| `PullToRefresh` | `PullToRefresh.tsx` | Pulling Home down shows the logo's water while new dreams load |
| `SpokenWords` | `SpokenWords.tsx` | Words popping in one by one while somebody talks |
| `EyeSlider` | `EyeSlider.tsx` | Drag the eye, from asleep to wide open (welcome screens) |
| `SunDial` | `SunDial.tsx` | Drag the sun to the time you wake up (welcome screens) |
| `Aura` | `Aura.tsx` | Drifting coloured light, only behind the welcome screens |
| `Tick` | `Tick.tsx` | Chosen or not: a ring that fills with light |
| `DoorMark` | `DoorMark.tsx` | The logo. `lit={false}` is the almost closed door for empty screens |

---

## Core Data Types

```typescript
// src/types/dream.ts
interface Dream {
  id: string
  createdAt: string                  // ISO date
  title: string
  transcript: string                 // voice-to-text output
  notes?: string
  artwork?: string                   // URL or CSS gradient
  mood: 'peaceful' | 'joyful' | 'anxious' | 'scary' | 'strange'
  lucid: boolean
  clarity: 1 | 2 | 3 | 4 | 5
  recurring: boolean
  tags: string[]
  sleepQuality: 1 | 2 | 3 | 4 | 5
  visibility?: 'private' | 'circle' | 'public'
  bookmarked?: boolean
}

interface User {
  id: string
  name: string
  email: string
  dob: string                        // ISO date
  zodiacSign: ZodiacSign
  photoURL?: string
  createdAt: string
}
```

---

## Persistent State (localStorage)

| Key | Content |
|-----|---------|
| `dj_user` | User object JSON |
| `dj_onboarded` | boolean |
| `dj_seen_badges` | badge ID array |
| `dj_checkin_date` | date string |
| `dj_notif_enabled` | boolean |
| `dj_notif_time` | time string |
| `dj_notif_last` | date string |
| `dream-journal-dreams` | Dream array (fallback) |
| `dj_wrapped_closed` | the year whose poster was put away into the profile |
| `dj_pl_form` | `f` or `m`: how Polish speaks to them |

---

## App Features Overview

### Voice Recording
- `RecordingScreen` + `VoiceRings` canvas (thin paper-coloured rings around a small lamp dot)
- Web Speech API via `useSpeechRecognition` hook
- Live transcript overlay, word counter, "Save Dream" button

### Dream Management
- `JournalScreen`: 7-day date strip, calendar toggle, dream cards with mood/clarity/privacy icons, filter chips (All/Lucid/Recurring)
- `DreamDetailScreen`: full text, visibility selector, bookmark, share, comments
- `LogScreen`: edit title, mood, clarity, tags after recording

### Analysis & Discovery
- `InsightsScreen`: mood trends, moon phase correlation
- `DreamConstellationScreen`: the dream map in 3D. Newest dreams in front, a thread of light through each theme, tap a theme to read it
- `AskDreamsScreen`: Q&A about your dream history
- `MySymbolsScreen`, `MyCharactersScreen`, `MyPlacesScreen`: recurring entities
- `DashboardScreen`: dream KPIs + stats

### Social
- `SocialScreen`: dream circle + Instagram-style stories
- `DreamCircleScreen`: manage circle members (close friends)
- `StoryViewer`: full-screen swipe story viewer

### Gamification
- `data/badges.ts`: 11 unlockable badge achievements
- Badge toast appears top-center (`var(--bg-elevated)` background) with spring animation
- Profile screen (`MeScreen`) shows badge grid + paywall CTA

### Paywall
- `PaywallScreen`: dual-tier (Premium + AI subscription)
- Same colours as the rest of the app: lamp, no purple

---

## Special UI Elements

**Toggle switch** (global.css):
- Track: `44px × 26px`, border-radius 13px
- Thumb: `20px × 20px`, transitions with spring easing `cubic-bezier(0.34,1.56,0.64,1)`

**Notification panel** (App.tsx):
- Bell icon top-right, z-index 110
- Lamp-coloured dot for unread: `var(--lamp)`
- Dropdown with "Clear all"

**Morning check-in modal**:
- Appears 6am–11am once per day
- "Did you dream last night?" + Yes/Not today
- 1.2s delay after app load

**Save toast**:
- Frosted glass: `backdrop-filter: blur(...)`, border
- "Dream saved & added to your story ✓"
- Appears above bottom bar

---

## Build

```bash
npm run dev      # http://localhost:5173/
npm run build    # TypeScript compile + Vite build (must stay clean)
npm run preview  # Preview production build
```

**Backend:** Firebase (Firestore + Auth) — env vars in `.env.local`
**No Figma integration** — this app is NOT connected to Figma (unlike fedi-web)

---

## Rules

1. **Dark mode only** — never add light mode styles or white/light backgrounds
2. **No hardcoded values** — always use `var(--token)` from `global.css`
3. **No new fonts** — only `Albert Sans`
4. **Colocated CSS** — every new component/screen gets its own `.css` file
5. **TypeScript** — this project uses `.tsx`/`.ts`, not `.jsx`/`.js`
6. **Fade transitions only** — no horizontal slide animations
7. **Check `src/components/` first** before creating a new component
8. **New screens go in SettingsScreen** — new educational/settings flows need a row in `SettingsScreen.tsx`
