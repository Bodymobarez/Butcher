import type { CapacitorConfig } from '@capacitor/cli';

/** Production site — native apps call API via VITE_API_BASE_URL (.env.mobile) */
const PRODUCTION_URL = 'https://butcher.adsolutions-eg.com';

const config: CapacitorConfig = {
  appId: 'ae.butcher.app',
  appName: 'Butcher Shop',
  webDir: 'dist/spa',
  server: {
    // Dev against local: uncomment and set your LAN IP
    // url: 'http://192.168.1.204:8080',
    // cleartext: true,
    androidScheme: 'https',
    // Allow navigation / OAuth / payment returns on the production host
    allowNavigation: [PRODUCTION_URL],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#1a1a1a',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#1a1a1a',
    },
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
  },
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
    scheme: 'butchershop',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
