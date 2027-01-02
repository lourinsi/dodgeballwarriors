import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { closeNewestPopover } from './backStack';
import type { GameSession } from './session';

/** What Back does while an online room / lobby is open */
export interface OnlineBackHandler {
  leaveToMenu(): void;
  leaveToLobby(): void;
  /** Stops a search / waiting room, staying in the lobby */
  cancel(): void;
  getView(): { readonly status: string; readonly opponentLeft: string | null };
}

/**
 * Routes the Android hardware / gesture Back button through the game flow
 * instead of letting it exit the app mid-match:
 * - an open popover (settings, taunts, arena list...): close it, nothing else
 * - the rival is gone: back to the lobby
 * - countdown / playing: toggle the Pause modal
 * - select / ended: back to the main menu (online: leave the room)
 * - lobby: stop a running search first, then back to the main menu
 * - menu: exit the app
 * No-op on the web.
 */
export function attachNativeBackButton(session: GameSession, online: OnlineBackHandler): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  const handle = CapacitorApp.addListener('backButton', () => {
    if (closeNewestPopover()) return;
    if (session.isOnline() && online.getView().opponentLeft !== null) {
      online.leaveToLobby();
      return;
    }
    const { phase } = session.getFlow();
    switch (phase) {
      case 'countdown':
      case 'playing':
        session.togglePause();
        break;
      case 'lobby':
        if (online.getView().status !== 'idle') online.cancel();
        else online.leaveToMenu();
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
