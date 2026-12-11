import { useImperativeHandle, useRef, type Ref } from 'react';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import type { ProjectedCombatEvent } from '../scene/BattleEntities';

const POPUP_POOL_SIZE = 12;

type PopupVariant = 'damage' | 'hurt' | 'dodge' | 'ko';

export interface CombatPopupsHandle {
  spawn: (projected: readonly ProjectedCombatEvent[]) => void;
}

/**
 * Pooled, CSS-animated floating combat callouts ("-15", "DODGED!", "K.O.!").
 * Spawning mutates pre-rendered DOM nodes and restarts their keyframe
 * animation, so combat never triggers a React re-render.
 */
export function CombatPopups({
  session,
  ref,
}: {
  session: GameSession;
  ref?: Ref<CombatPopupsHandle>;
}) {
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cursorRef = useRef(0);

  useImperativeHandle(
    ref,
    () => {
      const show = (
        text: string,
        variant: PopupVariant,
        left: string,
        top: string,
      ) => {
        const idx = cursorRef.current % POPUP_POOL_SIZE;
        cursorRef.current += 1;
        const el = slotRefs.current[idx];
        if (!el) return;

        el.textContent = text;
        el.dataset.variant = variant;
        el.dataset.calm = gameSettings.getSnapshot().lessAnimation ? '1' : '0';
        el.style.left = left;
        el.style.top = top;

        // Restart the keyframe animation on a recycled node
        el.classList.remove('is-playing');
        void el.offsetWidth;
        el.classList.add('is-playing');
      };

      return {
        spawn(projected) {
          const { matchMode, localTeam } = session.input.getConfig();
          const matchStatus = session.simulation.getState().status;

          for (const { event, px, py } of projected) {
            switch (event.type) {
              case 'hit': {
                const localHurt = matchMode === 'solo' && event.target === localTeam;
                const jitterX = (Math.random() - 0.5) * 26;
                show(
                  `-${Math.round(event.damage)}`,
                  localHurt ? 'hurt' : 'damage',
                  `${(px + jitterX).toFixed(1)}px`,
                  `${py.toFixed(1)}px`,
                );
                break;
              }
              case 'dodge': {
                show('DODGED!', 'dodge', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'ko': {
                const label =
                  matchStatus === 'timeup'
                    ? event.winner === 'draw'
                      ? 'DRAW!'
                      : 'TIME!'
                    : 'K.O.!';
                // Big centered slam reads better than a world-anchored label
                show(label, 'ko', '50%', '32%');
                break;
              }
              default:
                break;
            }
          }
        },
      };
    },
    [session],
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[15] overflow-hidden"
    >
      {Array.from({ length: POPUP_POOL_SIZE }).map((_, idx) => (
        <div
          key={`combat-popup-${idx}`}
          ref={(el) => {
            slotRefs.current[idx] = el;
          }}
          className="combat-popup"
        />
      ))}
    </div>
  );
}
