import { readFileSync } from 'node:fs';
import type { CapacitorConfig } from '@capacitor/cli';
import { KeyboardResize } from '@capacitor/keyboard';

const config: CapacitorConfig = {
  appId: 'app.speakwithdreams',
  appName: 'Speak with Dreams',
  webDir: 'dist',
  // The night colour behind the app, so nothing flashes white while it opens
  backgroundColor: '#07090c',
  plugins: {
    // The keyboard shrinks the app instead of sliding the page up, so top bars stay put
    Keyboard: { resize: KeyboardResize.Native, resizeOnFullScreen: true },
    // Updates without the App Store (docs/iphone-updates.md): only with our signature, and if one
    // doesn't start within 10 seconds the phone goes back to the version inside the app
    LiveUpdate: {
      publicKey: readFileSync('updates/public-key.pem', 'utf8').trim(),
      readyTimeout: 10000,
      autoBlockRolledBackBundles: true,
      autoDeleteBundles: true,
    },
  },
};

export default config;
