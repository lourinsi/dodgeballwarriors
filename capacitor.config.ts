import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dodgeballwarriors.game',
  appName: 'Dodge Ball Warriors',
  webDir: 'dist',
  // Matches the game's dark backdrop so there is no white flash on startup
  backgroundColor: '#0b1020',
  android: {
    backgroundColor: '#0b1020',
  },
};

export default config;
