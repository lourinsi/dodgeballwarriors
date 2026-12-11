import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { GameSession } from './session';

/**
 * Routes the Android hardware / gesture Back button through the game flow
 * instead of letting it exit the app mid-match:
 * - countdown / playing: toggle the Pause modal
 * - select / ended: back to the main menu
 * - menu: exit the app
 * No-op on the web.
 */
export function attachNativeBackButton(session: GameSession): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  const handle = CapacitorApp.addListener('backButton', () => {
    const { phase } = session.getFlow();
    switch (phase) {
      case 'countdown':
      case 'playing':
        session.togglePause();
        break;
      case 'select':
      case 'ended':
        session.goToMenu();
        break;
      case 'menu':
        void CapacitorApp.exitApp();
        break;
    }
  });

  return () => {
    void handle.then((h) => h.remove());
  };
}
