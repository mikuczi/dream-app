import { Capacitor } from '@capacitor/core'

/** Where the legal pages are. The website links to its own; the iPhone app opens them in the browser. */
export const SITE = Capacitor.isNativePlatform()
  ? ((import.meta.env.VITE_PUBLIC_URL as string | undefined) || 'https://speakwithdreams.vercel.app').replace(/\/$/, '')
  : ''
