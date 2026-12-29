import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.arkagod.game',
  appName: 'GodBreaker',
  webDir: 'dist',
  android: {
    backgroundColor: '#091326',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#091326',
    },
  },
};

export default config;
