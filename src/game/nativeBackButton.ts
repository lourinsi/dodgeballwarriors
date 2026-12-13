import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { GameSession } from './session';

/** What Back does while an online room / lobby is open */
export interface OnlineBackHandler {
  leaveToMenu(): void;
  leaveToLobby(): void;
}

/**
 * Routes the Android hardware / gesture Back button through the game flow
 * instead of letting it exit the app mid-match:
 * - countdown / playing: toggle the Pause modal
 * - select / ended: back to the main menu (online: leave the room)
 * - lobby: back to the main menu
 * - menu: exit the app
 * No-op on the web.
 */
export function attachNativeBackButton(session: GameSession, online: OnlineBackHandler): () => void {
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
      case 'lobby':
        online.leaveToMenu();
        break;
      case 'select':
        if (session.isOnline()) online.leaveToLobby();
        else session.goToMenu();
        break;
      case 'ended':
        if (session.isOnline()) online.leaveToMenu();
        else session.goToMenu();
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
