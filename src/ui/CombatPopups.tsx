import { memo, useImperativeHandle, useRef, type Ref } from 'react';
import { SIMULATION_STEP_SEC } from '../engine/constants';
import { localPlayersTeamOf } from '../engine/teams';
import type { Team } from '../engine/types';
import { SUNRAY_DURATION_SEC } from '../engine/warriors/constants/sun_skills';
import { getWarriorDefinition } from '../engine/warriors/registry';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { shouldShowCombatEvent } from '../game/tipsLevel';
import type { ProjectedCombatEvent } from '../scene/BattleEntities';

const POPUP_POOL_SIZE = 12;
/** One Sunray cast's ticks, and a margin: a cast's REQUIEM SUNRAY! callout comes once in them */
const REQUIEM_SUNRAY_CALLOUT_TICKS = Math.ceil((SUNRAY_DURATION_SEC + 1) / SIMULATION_STEP_SEC);
/** Self HP change popups (costs / regen / heals) sit this far below the head callouts */
const SELF_HP_ROW_PX = 34;

/** The callouts a crowded tick must not lose: a full batch drops its last ones, so these go first */
function headlinesFirst(projected: readonly ProjectedCombatEvent[]): readonly ProjectedCombatEvent[] {
  const headlines = projected.filter(({ event }) => event.type === 'ko' || event.type === 'fighter_down');
  return headlines.length === 0 ? projected : [...headlines, ...projected.filter((p) => !headlines.includes(p))];
}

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
  | 'quickstepbuff'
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

interface QueuedPopup {
  el: HTMLDivElement;
  px: number | null;
}

/** Crisp broken-shield icon (Unicode has no broken-shield emoji) */
const BROKEN_SHIELD_SVG =
  '<svg viewBox="0 0 24 24" width="22" height="22" style="display:inline-block;vertical-align:-4px;margin-left:3px;filter:drop-shadow(0 2px 2px rgba(0,0,0,0.85))" aria-hidden="true">' +
  '<path d="M11 2L4 5v6c0 5.1 3 9.7 7 11l1-4.5-2-3 2-3.5-1.5-3L11 2z" fill="#93c5fd" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"/>' +
  '<path d="M13 2l7 3v6c0 5.1 3 9.7-7 11l-1-4.5 2-3-2-3.5 1.5-3L13 2z" fill="#60a5fa" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round" transform="translate(1.4,0.8) rotate(8 16 12)"/>' +
  '<path d="M12 2l-1.5 5 2 3.5-2 3.5 1.5 5" fill="none" stroke="#fde047" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
  '</svg>';

/**
 * Pooled, CSS-animated floating combat callouts ("-15", "DODGED!", "K.O.!").
 * Spawning mutates pre-rendered DOM nodes and restarts their keyframe
 * animation in a batched write -> single read -> write pass (zero layout thrashing),
 * so combat never triggers a React re-render.
 */
export const CombatPopups = memo(function CombatPopups({
  session,
  ref,
}: {
  session: GameSession;
  ref?: Ref<CombatPopupsHandle>;
}) {
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef(0);
  /**
   * Sunray casts (Sun's slot and its cast) whose tip has popped a Requiem Skeleton, and the sim tick it first
   * did: the callout comes once a cast (a new match, its ticks starting over, calls it out afresh)
   */
  const requiemSunrayCasts = useRef(new Map<string, number>());

  useImperativeHandle(
    ref,
    () => {
      const batch: QueuedPopup[] = [];

      const queuePopup = (
        text: string,
        variant: PopupVariant,
        left: string,
        top: string,
        calm: '0' | '1',
        brokenShield = false,
      ) => {
        if (batch.length >= POPUP_POOL_SIZE) return;
        const idx = cursorRef.current % POPUP_POOL_SIZE;
        cursorRef.current += 1;
        const el = slotRefs.current[idx];
        if (!el) return;

        el.textContent = text;
        if (brokenShield) {
          el.insertAdjacentHTML('beforeend', BROKEN_SHIELD_SVG);
        }
        el.dataset.variant = variant;
        el.dataset.calm = calm;
        el.style.left = left;
        el.style.top = top;
        el.classList.remove('is-playing');

        batch.push({
          el,
          px: left.endsWith('px') ? parseFloat(left) : null,
        });
      };

      const flushBatch = () => {
        if (batch.length === 0) return;
        const containerWidth = containerRef.current?.clientWidth ?? 0;
        // Single read phase (one layout calculation for the whole batch)
        const widths = new Array<number>(batch.length);
        for (let i = 0; i < batch.length; i++) {
          widths[i] = batch[i].el.offsetWidth;
        }
        // Single write phase: clamp horizontally and restart keyframe animations
        for (let i = 0; i < batch.length; i++) {
          const item = batch[i];
          if (containerWidth > 0 && item.px !== null) {
            // The float keyframe overshoots to 1.28x, so clamp against the scaled width
            const halfW = (widths[i] / 2) * 1.3;
            const maxX = containerWidth - halfW - 6;
            item.el.style.left = `${Math.max(halfW + 6, Math.min(maxX, item.px)).toFixed(1)}px`;
          }
          item.el.classList.add('is-playing');
        }
        batch.length = 0;
      };

      return {
        spawn(projected) {
          const settings = gameSettings.getSnapshot();
          const tipsLevel = settings.tipsLevel;
          const calm: '0' | '1' = settings.lessAnimation ? '1' : '0';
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

          batch.length = 0;

          for (const { event, px, py } of headlinesFirst(projected)) {
            if (!shouldShowCombatEvent(event, tipsLevel)) continue;
            switch (event.type) {
              case 'hit': {
                const localHurt = hurtTeam !== null && event.target === hurtTeam;
                const jitterX = (Math.random() - 0.5) * 26;
                queuePopup(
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
                  calm,
                );
                break;
              }
              case 'dodge': {
                queuePopup(
                  event.by === 'quick_step'
                    ? event.warriorId !== 'fastboy'
                      ? '⚡ QUICK STEP!'
                      : '🌩️ QUICK STEP!'
                    : '💨 DODGE!',
                  'dodge',
                  `${px.toFixed(1)}px`,
                  `${py.toFixed(1)}px`,
                  calm,
                );
                break;
              }
              case 'ink_stack': {
                queuePopup(`🖋️ x${event.stacks}`, 'ink', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'solar_wind': {
                queuePopup('🌬️ WIND!', 'wind', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'sun_orb_created': {
                if (event.origin === 'fused') {
                  queuePopup('☀️🔥 FUSED ORB!', 'requiemsunray', `${px.toFixed(1)}px`, `${(py - 20).toFixed(1)}px`, calm);
                } else if (event.origin === 'solar_wind_w') {
                  queuePopup('🔥 +BURNT ORB', 'burn', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                } else {
                  queuePopup('☀️ +SOLAR ORB', 'wind', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                }
                break;
              }
              case 'wind_burn': {
                queuePopup('🔥 BURN!', 'burn', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'speed_of_sound': {
                queuePopup('⚡ SONIC!', 'sonic', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'sos_ally_quick_step': {
                queuePopup('⚡ QUICK STEP BUFF!', 'quickstepbuff', `${px.toFixed(1)}px`, `${(py - 24).toFixed(1)}px`, calm);
                if (tipsLevel >= 3) {
                  queuePopup('AUTO-DODGE ACTIVE', 'sonic', `${px.toFixed(1)}px`, `${(py + 6).toFixed(1)}px`, calm);
                }
                break;
              }
              case 'soul_eat': {
                queuePopup(
                  event.grew ? `+${event.hpGained} HP ⬆️` : `+${event.hpGained} HP`,
                  'heal',
                  `${px.toFixed(1)}px`,
                  `${py.toFixed(1)}px`,
                  calm,
                );
                // The heal shows at every level; the callout under it is a tip
                if (tipsLevel >= 2) {
                  queuePopup('😋 DIGEST', 'digest', `${px.toFixed(1)}px`, `${(py + 30).toFixed(1)}px`, calm);
                }
                break;
              }
              case 'sunray_gulp_start': {
                queuePopup('☀️ GULP!', 'heal', `${px.toFixed(1)}px`, `${(py - 18).toFixed(1)}px`, calm);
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
                  queuePopup(label, 'heal', `${(px + jitterX).toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`, calm);
                }
                break;
              }
              case 'sunray_gulp_end': {
                queuePopup('😋 DIGEST', 'digest', `${px.toFixed(1)}px`, `${(py + 30).toFixed(1)}px`, calm);
                break;
              }
              // Self HP changes (ability costs, regen, heals) on their own row under the head,
              // so a same-frame callout (SONIC!) never hides them
              case 'regen': {
                queuePopup(`+${event.amount} HP`, 'heal', `${px.toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`, calm);
                break;
              }
              case 'witch_heal': {
                // Gentle drifting +1s: jitter sideways so back-to-back ticks don't stack
                const jitterX = (Math.random() - 0.5) * 30;
                queuePopup(`🩸 +${event.amount} HP`, 'witchheal', `${(px + jitterX).toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`, calm);
                break;
              }
              case 'cat_leap_heal': {
                queuePopup(`+${event.amount} HP`, 'heal', `${px.toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`, calm);
                break;
              }
              case 'hp_cost': {
                queuePopup(`🩸 -${event.amount} HP`, 'cost', `${px.toFixed(1)}px`, `${(py + SELF_HP_ROW_PX).toFixed(1)}px`, calm);
                break;
              }
              case 'winion_death': {
                queuePopup(event.expired ? '👁️ POOF' : '👁️ BLOCK!', 'winion', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'bone_wall_hit': {
                queuePopup('🦴 BLOCK!', 'bone', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'bone_wall_break': {
                queuePopup(event.expired ? '🦴 CRUMBLE' : '🦴 CRUNCH!', 'bone', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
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
                    queuePopup('☀️💀 REQUIEM SUNRAY!', 'requiemsunray', `${px.toFixed(1)}px`, `${(py - 34).toFixed(1)}px`, calm);
                  }
                  if (tipsLevel >= 3) {
                    queuePopup('💀 +SKELETON', 'revive', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                  }
                  break;
                }
                queuePopup('💀 RISE!', 'revive', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'heaven_ascension': {
                queuePopup('😇 TO HEAVEN!', 'heaven', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'skull_cremated': {
                queuePopup('🔥 Cremated', 'cremated', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'shield_deflect': {
                queuePopup(event.kind === 'sunray' ? '🛡️ BLOCK!' : '🛡️ PARRY!', 'deflect', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'tentacle_deflect': {
                queuePopup(event.kind === 'sunray' ? '🌀 PUSH!' : '🌀 FLICK!', 'deflect', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'sos_cramp': {
                // The overhead caption carries the rotating gag lines; this is the big "boing"
                queuePopup('🦵💥 CRAMP!', 'cramp', `${px.toFixed(1)}px`, `${(py - 52).toFixed(1)}px`, calm);
                break;
              }
              case 'interrupt': {
                queuePopup('💥 CANCEL!', 'wall', `${px.toFixed(1)}px`, `${(py - 52).toFixed(1)}px`, calm);
                break;
              }
              case 'stun': {
                queuePopup(event.stunned ? '⚡ STUN!' : '🐌 SLOW!', 'stun', `${px.toFixed(1)}px`, `${(py - 26).toFixed(1)}px`, calm);
                break;
              }
              case 'wall_slam': {
                queuePopup(`💥 SLAM -${event.damage}`, 'wall', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'block': {
                queuePopup('🛡️ BLOCK!', 'block', `${px.toFixed(1)}px`, `${py.toFixed(1)}px`, calm);
                break;
              }
              case 'boar_brawl': {
                queuePopup('🐗💥 BRAWL!', 'wall', `${px.toFixed(1)}px`, `${(py - 12).toFixed(1)}px`, calm);
                break;
              }
              case 'hide_armor':
              case 'rage_shield': {
                const broken = event.remaining <= 0;
                queuePopup(
                  broken ? `-${Math.round(event.absorbed)}` : `-${Math.round(event.absorbed)} 🛡️`,
                  'block',
                  `${px.toFixed(1)}px`,
                  `${(py - 10).toFixed(1)}px`,
                  calm,
                  broken,
                );
                break;
              }
              case 'fighter_down': {
                // 2v2: one warrior is out, the match goes on (the big K.O. slam waits for the team)
                queuePopup(`💀 ${getWarriorDefinition(event.warriorId).name.toUpperCase()} DOWN!`, 'down', `${px.toFixed(1)}px`, `${(py - 18).toFixed(1)}px`, calm);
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
                queuePopup(label, 'ko', '50%', '32%', calm);
                break;
              }
              default:
                break;
            }
          }

          flushBatch();
        },
      };
    },
    [session],
  );

  return (
    <div
      ref={containerRef}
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
});
