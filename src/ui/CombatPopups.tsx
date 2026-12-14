import { useImperativeHandle, useRef, type Ref } from 'react';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import type { ProjectedCombatEvent } from '../scene/BattleEntities';

const POPUP_POOL_SIZE = 12;
/** Self HP change popups (costs / regen / heals) sit this far below the head callouts */
const SELF_HP_ROW_PX = 34;

type PopupVariant =
  | 'damage'
  | 'hurt'
  | 'tick'
  | 'burn'
  | 'dodge'
  | 'block'
  | 'ko'
  | 'ink'
  | 'wind'
  | 'sonic'
  | 'heal'
  | 'digest'
  | 'deflect'
  | 'stun'
  | 'wall'
  | 'witchheal'
  | 'cost'
  | 'winion'
  | 'cramp';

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
        // The float keyframe overshoots to 1.28x, so clamp against the scaled width
        const halfW = (el.offsetWidth / 2) * 1.3;
        // Keep wide callouts (WALL SLAM!) fully on screen near the court walls
        const container = el.parentElement;
        if (container && left.endsWith('px')) {
          const px = parseFloat(left);
          const maxX = container.clientWidth - halfW - 6;
          el.style.left = `${Math.max(halfW + 6, Math.min(maxX, px)).toFixed(1)}px`;
        }
        el.classList.add('is-playing');
      };

      return {
        spawn(projected) {
          const { matchMode, localTeam } = session.input.getConfig();
          const matchStatus = session.simulation.getState().status;

          for (const { event, px, py } of projected) {
            switch (event.type) {
              case 'hit': {
                const localHurt = (matchMode === 'solo' || matchMode === 'online') && event.target === localTeam;
                const jitterX = (Math.random() - 0.5) * 26;
                show(
                  `-${Math.round(event.damage)}`,
                  event.damageType === 'lingering'
                    ? 'tick'
                    : event.damageType === 'burn'
                      ? 'burn'
                      : localHurt
                        ? 'hurt'
                        : 'damage',
                  `${(px + jitterX).toFixed(1)}px`,
                  `${py.toFixed(1)}px`,
                );
                break;
              }
              case 'dodge': {
                show('DODGED!', 'dodge', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'ink_stack': {
                show(`INK x${event.stacks}`, 'ink', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'solar_wind': {
                show('SOLAR WIND!', 'wind', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'wind_burn': {
                show('BURNED!', 'burn', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'speed_of_sound': {
                show('SONIC!', 'sonic', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'soul_eat': {
                show(
                  event.grew ? `+${event.hpGained} HP SIPHON (SIZE UP!)` : `+${event.hpGained} HP SIPHON`,
                  'heal',
                  `${px.toFixed(1)}px`,
                  `${py.toFixed(1)}px`,
                );
                show('DIGESTING...', 'digest', `${px.toFixed(1)}px`, `${(py + 30).toFixed(1)}px`);
                break;
              }
              case 'sunray_gulp_start': {
                show('☀ SUNRAY GULP!', 'heal', `${px.toFixed(1)}px`, `${(py - 18).toFixed(1)}px`);
                break;
              }
              case 'sunray_gulp_tick': {
                const jitterX = (Math.random() - 0.5) * 28;
                const label =
                  event.hpGained > 0
                    ? event.grew
                      ? `+${event.hpGained} HP GULP (SIZE UP!)`
                      : `+${event.hpGained} HP GULP`
                    : event.grew
                      ? `SOUL x${event.stacks} (SIZE UP!)`
                      : null;
                if (label) {
                  show(label, 'heal', `${(px + jitterX).toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`);
                }
                break;
              }
              case 'sunray_gulp_end': {
                show('DIGESTING...', 'digest', `${px.toFixed(1)}px`, `${(py + 30).toFixed(1)}px`);
                break;
              }
              // Self HP changes (ability costs, regen, heals): "-5 HP SONIC" / "+1 HP REGEN" on
              // their own row under the head, so a same-frame callout (SONIC!) never hides them
              case 'regen': {
                show(`+${event.amount} HP ${event.label}`, 'heal', `${px.toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`);
                break;
              }
              case 'witch_heal': {
                // Gentle drifting +1s: jitter sideways so back-to-back ticks don't stack
                const jitterX = (Math.random() - 0.5) * 30;
                show(`+${event.amount} HP ${event.label}`, 'witchheal', `${(px + jitterX).toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`);
                break;
              }
              case 'hp_cost': {
                show(`-${event.amount} HP ${event.label}`, 'cost', `${px.toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`);
                break;
              }
              case 'winion_death': {
                show(event.expired ? 'MR. EYEBALL FADES' : 'MR. EYEBALL BLOCK!', 'winion', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'shield_deflect': {
                show(event.kind === 'sunray' ? 'SUNRAY BLOCKED!' : 'DEFLECTED!', 'deflect', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'tentacle_deflect': {
                show(event.kind === 'sunray' ? 'SUNRAY PUSHED!' : 'FLICKED!', 'deflect', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'sos_cramp': {
                // The overhead caption carries the rotating gag lines; this is the big "boing"
                show('🦵💥 CRAMP!', 'cramp', `${px.toFixed(1)}px`, `${(py - 52).toFixed(1)}px`);
                break;
              }
              case 'interrupt': {
                show('INTERRUPTED!', 'wall', `${px.toFixed(1)}px`, `${(py - 52).toFixed(1)}px`);
                break;
              }
              case 'stun': {
                show('SLOWED!', 'stun', `${px.toFixed(1)}px`, `${(py - 26).toFixed(1)}px`);
                break;
              }
              case 'wall_slam': {
                show(`WALL SLAM! -${event.damage}`, 'wall', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'block': {
                show('BLOCKED!', 'block', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'boar_brawl': {
                show('BRAWL!', 'wall', `${px.toFixed(1)}px`, `${(py - 12).toFixed(1)}px`);
                break;
              }
              case 'hide_armor': {
                show(
                  event.remaining > 0 ? `🪨 -${Math.round(event.absorbed)} ARMOR` : `🪨 -${Math.round(event.absorbed)} ARMOR BROKEN`,
                  'block',
                  `${px.toFixed(1)}px`,
                  `${(py - 10).toFixed(1)}px`,
                );
                break;
              }
              case 'rage_shield': {
                show(
                  event.remaining > 0 ? `🛡 -${Math.round(event.absorbed)}` : `🛡 -${Math.round(event.absorbed)} SHIELD BROKEN`,
                  'block',
                  `${px.toFixed(1)}px`,
                  `${(py - 10).toFixed(1)}px`,
                );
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
