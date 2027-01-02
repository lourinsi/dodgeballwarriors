import { useEffect, useRef } from 'react';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';

/**
 * Punchy 3 -> 2 -> 1 -> FIGHT! pop-in driven straight from the simulation's
 * 'countdown' events. One DOM node; each beat restarts its CSS animation,
 * so the countdown never re-renders React.
 */
export function CountdownCallout({ session }: { session: GameSession }) {
  const elRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribeEvents = session.subscribeEvents((events) => {
      const el = elRef.current;
      if (!el) return;
      for (const ev of events) {
        if (ev.type === 'countdown') {
          el.textContent = ev.count > 0 ? String(ev.count) : 'FIGHT!';
          el.dataset.beat = ev.count > 0 ? 'number' : 'fight';
        } else if (ev.type === 'deathmatch_start') {
          el.textContent = 'DEATHMATCH!';
          el.dataset.beat = 'deathmatch';
        } else {
          continue;
        }
        el.dataset.calm = gameSettings.getSnapshot().lessAnimation ? '1' : '0';
        el.classList.remove('is-playing');
        void el.offsetWidth;
        el.classList.add('is-playing');
      }
    });
    // Hide immediately if the player leaves mid-countdown (pause -> menu)
    const unsubscribeFlow = session.subscribeFlow(() => {
      const { phase } = session.getFlow();
      if (phase !== 'countdown' && phase !== 'playing') {
        elRef.current?.classList.remove('is-playing');
      }
    });
    return () => {
      unsubscribeEvents();
      unsubscribeFlow();
    };
  }, [session]);

  return (
    <div aria-live="polite" className="pointer-events-none absolute inset-0 z-[16] flex items-center justify-center">
      <div ref={elRef} className="countdown-callout" />
    </div>
  );
}
