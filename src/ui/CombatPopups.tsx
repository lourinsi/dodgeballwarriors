import { useImperativeHandle, useRef, type Ref } from 'react';
import { SIMULATION_STEP_SEC } from '../engine/constants';
import { localPlayersTeamOf } from '../engine/teams';
import type { Team } from '../engine/types';
import { SUNRAY_DURATION_SEC } from '../engine/warriors/constants/sun_skills';
import { getWarriorDefinition } from '../engine/warriors/registry';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import type { ProjectedCombatEvent } from '../scene/BattleEntities';

const POPUP_POOL_SIZE = 12;
/** One Sunray cast's ticks, and a margin: a cast's REQUIEM SUNRAY! callout comes once in them */
const REQUIEM_SUNRAY_CALLOUT_TICKS = Math.ceil((SUNRAY_DURATION_SEC + 1) / SIMULATION_STEP_SEC);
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
  | 'down'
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
  | 'cramp'
  | 'bone'
  | 'revive'
  | 'requiemsunray'
  | 'heaven'
  | 'cremated';

export interface CombatPopupsHandle {
  spawn: (projected: readonly ProjectedCombatEvent[]) => void;
}

/** Crisp broken-shield icon (Unicode has no broken-shield emoji) */
const BROKEN_SHIELD_SVG =
  '<svg viewBox="0 0 24 24" width="22" height="22" style="display:inline-block;vertical-align:-4px;margin-left:3px;filter:drop-shadow(0 2px 2px rgba(0,0,0,0.85))" aria-hidden="true">' +
  '<path d="M11 2L4 5v6c0 5.1 3 9.7 7 11l1-4.5-2-3 2-3.5-1.5-3L11 2z" fill="#93c5fd" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"/>' +
  '<path d="M13 2l7 3v6c0 5.1-3 9.7-7 11l1-4.5-2-3 2-3.5-1.5-3L13 2z" fill="#60a5fa" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round" transform="translate(1.4,0.8) rotate(8 16 12)"/>' +
  '<path d="M12 2l-1.5 5 2 3.5-2 3.5 1.5 5" fill="none" stroke="#fde047" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
  '</svg>';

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
  /**
   * Sunray casts (Sun's slot and its cast) whose tip has popped a Requiem Skeleton, and the sim tick it first
   * did: the callout comes once a cast (a new match, its ticks starting over, calls it out afresh)
   */
  const requiemSunrayCasts = useRef(new Map<string, number>());

  useImperativeHandle(
    ref,
    () => {
      const show = (
        text: string,
        variant: PopupVariant,
        left: string,
        top: string,
        brokenShield = false,
      ) => {
        const idx = cursorRef.current % POPUP_POOL_SIZE;
        cursorRef.current += 1;
        const el = slotRefs.current[idx];
        if (!el) return;

        el.textContent = text;
        if (brokenShield) {
          el.insertAdjacentHTML('beforeend', BROKEN_SHIELD_SVG);
        }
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
          const { matchMode, localTeam, slotControllers } = session.input.getConfig();
          const live = session.simulation.getState();
          const matchStatus = live.status;
          // Whose damage numbers read as "you got hurt": the local player's team (2v2: the team every
          // local player is on, if they share one)
          const hurtTeam: Team | null =
            live.fighters.length > 2
              ? localPlayersTeamOf(slotControllers.slice(0, live.fighters.length))
              : matchMode === 'solo' || matchMode === 'online'
                ? localTeam
                : null;

          for (const { event, px, py } of projected) {
            switch (event.type) {
              case 'hit': {
                const localHurt = hurtTeam !== null && event.target === hurtTeam;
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
                show(event.by === 'quick_step' ? '🌩️ QUICK STEP!' : '💨 DODGE!', 'dodge', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'ink_stack': {
                show(`🖋️ x${event.stacks}`, 'ink', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'solar_wind': {
                show('🌬️ WIND!', 'wind', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'wind_burn': {
                show('🔥 BURN!', 'burn', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'speed_of_sound': {
                show('⚡ SONIC!', 'sonic', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'soul_eat': {
                show(
                  event.grew ? `+${event.hpGained} HP ⬆️` : `+${event.hpGained} HP`,
                  'heal',
                  `${px.toFixed(1)}px`,
                  `${py.toFixed(1)}px`,
                );
                show('😋 DIGEST', 'digest', `${px.toFixed(1)}px`, `${(py + 30).toFixed(1)}px`);
                break;
              }
              case 'sunray_gulp_start': {
                show('☀️ GULP!', 'heal', `${px.toFixed(1)}px`, `${(py - 18).toFixed(1)}px`);
                break;
              }
              case 'sunray_gulp_tick': {
                const jitterX = (Math.random() - 0.5) * 28;
                const label =
                  event.hpGained > 0
                    ? event.grew
                      ? `+${event.hpGained} HP ⬆️`
                      : `+${event.hpGained} HP`
                    : event.grew
                      ? `😈 x${event.stacks} ⬆️`
                      : null;
                if (label) {
                  show(label, 'heal', `${(px + jitterX).toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`);
                }
                break;
              }
              case 'sunray_gulp_end': {
                show('😋 DIGEST', 'digest', `${px.toFixed(1)}px`, `${(py + 30).toFixed(1)}px`);
                break;
              }
              // Self HP changes (ability costs, regen, heals) on their own row under the head,
              // so a same-frame callout (SONIC!) never hides them
              case 'regen': {
                show(`+${event.amount} HP`, 'heal', `${px.toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`);
                break;
              }
              case 'witch_heal': {
                // Gentle drifting +1s: jitter sideways so back-to-back ticks don't stack
                const jitterX = (Math.random() - 0.5) * 30;
                show(`🩸 +${event.amount} HP`, 'witchheal', `${(px + jitterX).toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`);
                break;
              }
              case 'cat_leap_heal': {
                show(`+${event.amount} HP`, 'heal', `${px.toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`);
                break;
              }
              case 'hp_cost': {
                show(`🩸 -${event.amount} HP`, 'cost', `${px.toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`);
                break;
              }
              case 'winion_death': {
                show(event.expired ? '👁️ POOF' : '👁️ BLOCK!', 'winion', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'bone_wall_hit': {
                show(`🦴 -${Math.round(event.damage)}`, 'bone', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'bone_wall_break': {
                show(event.expired ? '🦴 CRUMBLE' : '🦴 CRUNCH!', 'bone', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'requiem_revive': {
                if (event.spawner === 'sunray') {
                  // Skelly Belly's Requiem on his Sun teammate's beam: its tip's first Skeleton calls it out
                  const cast = `${event.spawnerId ?? -1}:${event.cast ?? 0}`;
                  const firstAt = requiemSunrayCasts.current.get(cast);
                  if (firstAt === undefined || live.tick < firstAt || live.tick - firstAt > REQUIEM_SUNRAY_CALLOUT_TICKS) {
                    if (requiemSunrayCasts.current.size > 32) requiemSunrayCasts.current.clear();
                    requiemSunrayCasts.current.set(cast, live.tick);
                    show('☀️💀 REQUIEM SUNRAY!', 'requiemsunray', `${px.toFixed(1)}px`, `${(py - 34).toFixed(1)}px`);
                  }
                  show('💀 +SKELETON', 'revive', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                  break;
                }
                show('💀 RISE!', 'revive', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'heaven_ascension': {
                show('😇 TO HEAVEN!', 'heaven', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'skull_cremated': {
                show('🔥 Cremated', 'cremated', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'shield_deflect': {
                show(event.kind === 'sunray' ? '🛡️ BLOCK!' : '🛡️ PARRY!', 'deflect', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'tentacle_deflect': {
                show(event.kind === 'sunray' ? '🌀 PUSH!' : '🌀 FLICK!', 'deflect', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'sos_cramp': {
                // The overhead caption carries the rotating gag lines; this is the big "boing"
                show('🦵💥 CRAMP!', 'cramp', `${px.toFixed(1)}px`, `${(py - 52).toFixed(1)}px`);
                break;
              }
              case 'interrupt': {
                show('💥 CANCEL!', 'wall', `${px.toFixed(1)}px`, `${(py - 52).toFixed(1)}px`);
                break;
              }
              case 'stun': {
                show(event.stunned ? '⚡ STUN!' : '🐌 SLOW!', 'stun', `${px.toFixed(1)}px`, `${(py - 26).toFixed(1)}px`);
                break;
              }
              case 'wall_slam': {
                show(`💥 SLAM -${event.damage}`, 'wall', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'block': {
                show('🛡️ BLOCK!', 'block', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`);
                break;
              }
              case 'boar_brawl': {
                show('🐗💥 BRAWL!', 'wall', `${px.toFixed(1)}px`, `${(py - 12).toFixed(1)}px`);
                break;
              }
              case 'hide_armor':
              case 'rage_shield': {
                const broken = event.remaining <= 0;
                show(
                  broken ? `-${Math.round(event.absorbed)}` : `-${Math.round(event.absorbed)} 🛡️`,
                  'block',
                  `${px.toFixed(1)}px`,
                  `${(py - 10).toFixed(1)}px`,
                  broken,
                );
                break;
              }
              case 'fighter_down': {
                // 2v2: one warrior is out, the match goes on (the big K.O. slam waits for the team)
                show(`💀 ${getWarriorDefinition(event.warriorId).name.toUpperCase()} DOWN!`, 'down', `${px.toFixed(1)}px`, `${(py - 18).toFixed(1)}px`);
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
