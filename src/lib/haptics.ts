import { Capacitor } from '@capacitor/core'

type Feel = 'light' | 'medium' | 'selection' | 'success'

/** A small tap of the Taptic Engine on iPhone. Does nothing on the web. */
export function haptic(feel: Feel = 'light') {
  if (!Capacitor.isNativePlatform()) return
  import('@capacitor/haptics').then(({ Haptics, ImpactStyle, NotificationType }) => {
    if (feel === 'selection') return Haptics.selectionChanged()
    if (feel === 'success') return Haptics.notification({ type: NotificationType.Success })
    return Haptics.impact({ style: feel === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light })
  }).catch(() => { /* haptics are a nicety */ })
}
