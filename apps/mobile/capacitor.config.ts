import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.naysmith.app',
  appName: 'Naysmith',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
  },
};

export default config;
