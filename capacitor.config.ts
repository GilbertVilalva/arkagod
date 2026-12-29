import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.arkagod.game',
  appName: 'Arkagod',
  webDir: 'dist',
  android: {
    backgroundColor: '#0b0a14',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#0b0a14',
    },
  },
};

export default config;
