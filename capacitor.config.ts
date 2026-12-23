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
  },
};

export default config;
