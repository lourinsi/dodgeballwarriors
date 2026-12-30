import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { SOS_CRAMP_SEC, SOS_MIN_CHANNEL_SEC } from '../engine/warriors/constants/fastboy_skills';
import { WITCH_RITUAL_DURATION_SEC } from '../engine/warriors/constants/witch_skills';
import { showsUltReady } from '../engine/ultReady';
import { boarSizeMult, ironHideArmorOf, rageArmorOf } from '../engine/warriors/boar';
import { siphonScale } from '../engine/warriors/demzo';
import {
  boarSwellCaption,
  crampCaption,
  skillDeniedCaption,
  skellyRequiemBark,
  sunrayEndCaption,
} from '../ui/crampLines';
import { teamOfSlot, teammateSlotOf } from '../engine/teams';
import type { FighterId, SimEvent, Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { shouldShowCombatEvent, shouldShowOverheadTip } from '../game/tipsLevel';
import { MudPuddleLayer } from './MudPuddleLayer';
import { ProjectilesLayer } from './ProjectilesLayer';
import { SkillEntityLayer } from './SkillEntityLayer';
import { SunrayLayer } from './SunrayLayer';
import { WinionLayer } from './WinionLayer';
import { CursedRitualLayer } from './CursedRitualLayer';
import { SkellyLayer } from './SkellyLayer';
import { RequiemSpawnerLayer } from './RequiemSpawnerLayer';
import { SkeletonBallLayer } from './SkeletonBallLayer';
import { AllyStepAuraContext } from './warriors/allyStepAura';
import { WarriorRig } from './warriors/WarriorRig';

/** Fighter slots playing `warriorId` (in slot order) */
function slotsOf(roster: readonly string[], warriorId: string): FighterId[] {
  const slots: FighterId[] = [];
  for (let slot = 0; slot < roster.length; slot++) if (roster[slot] === warriorId) slots.push(slot);
  return slots;
}

/** The teams of some fighter slots (each team once, in team order) */
function teamsOf(slots: readonly FighterId[]): Team[] {
  const teams: Team[] = [];
  for (const team of [0, 1] as const) if (slots.some((slot) => teamOfSlot(slot) === team)) teams.push(team);
  return teams;
}

/** Cap simultaneous repetitive burst popups in a single tick (e.g. mass skull ascension) */
const MAX_BURST_POPUPS_PER_TICK = 2;

export type TauntBubbleProjectHandler = (
  slot: FighterId,
  text: string | null,
  px: number,
  py: number,
  opacity: number,
  scale: number,
) => void;

/** Per-frame overhead HP plate update for one fighter slot (screen px of the point above its head) */
export type OverheadPlateProjectHandler = (
  slot: FighterId,
  px: number,
  py: number,
  hp: number,
  maxHp: number,
  ultReady: boolean,
  visible: boolean,
  /** Gag caption floating above the plate (Fastboy's post-Speed-of-Sound cramp), or null */
  caption: string | null,
  /** Iron Hide armor while it is on (0 = no bar) */
  armor: number,
  /** ...and how much a full one holds in this match */
  armorMax: number,
  /** Rage damage shield left (0 = no bar) */
  shield: number,
  shieldMax: number,
  /** Fastboy's Speed of Sound helper ("HOLD 1.2s" / "HOLD AT LEAST 1 SECOND") or 2v2 ally Quick Step helper, or null */
  hold: string | null,
  /** 'charge' = under min hold, 'ready' = past min hold, 'warn' = too early, 'quickstep' = ally Quick Step ready, 'quickstep-cd' = ally Quick Step CD */
  holdKind: OverheadHoldKind | null,
  /** How the caption is dressed: null = the usual gag pill */
  captionTone: OverheadCaptionTone | null,
) => void;

export type OverheadHoldKind = 'charge' | 'ready' | 'warn' | 'quickstep' | 'quickstep-cd';

/** Skelly Belly's Requiem barks: 'aura' = raising / commanding, 'awkward' = aura farming for nobody */
export type OverheadCaptionTone = 'aura' | 'awkward';

/** Height above the fighter's feet where the overhead plate stack sits (world units) */
const OVERHEAD_PLATE_Y = 2.0;
/** Taunt bubbles float above the overhead plate stack (screen px) */
const TAUNT_ABOVE_PLATE_PX = 40;
const WITCH_RITUAL_QUOTES = [
  'Blood for the circle!',
  'Dance in my hex!',
  'Eye see you!',
  'Hex marks the spot!',
] as const;

function witchRitualQuote(timeRemaining: number): string {
  const elapsed = Math.max(0, WITCH_RITUAL_DURATION_SEC - timeRemaining);
  const quoteDuration = WITCH_RITUAL_DURATION_SEC / WITCH_RITUAL_QUOTES.length;
  const index = Math.min(WITCH_RITUAL_QUOTES.length - 1, Math.floor(elapsed / quoteDuration));
  return WITCH_RITUAL_QUOTES[index];
}

export interface ProjectedCombatEvent {
  readonly event: SimEvent;
  readonly px: number;
  readonly py: number;
}

export type CombatPopupProjectorCallback = (
  projectedEvents: readonly ProjectedCombatEvent[],
) => void;

/**
 * Projects 3D fighter taunt coordinates (in useFrame) and discrete SimEvents
 * (on hit / dodge / ko) into 2D viewport pixel coordinates using the active
 * Three.js PerspectiveCamera.
 */
function SceneOverlayProjector({
  session,
  onProjectTaunt,
  onProjectWorldPoint,
  onProjectOverhead,
}: {
  session: GameSession;
  onProjectTaunt?: TauntBubbleProjectHandler;
  onProjectWorldPoint?: CombatPopupProjectorCallback;
  onProjectOverhead?: OverheadPlateProjectHandler;
}) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  const cameraRef = useRef(camera);
  const sizeRef = useRef(size);
  useEffect(() => {
    cameraRef.current = camera;
    sizeRef.current = size;
  }, [camera, size]);

  const projVecRef = useRef(new Vector3());
  const wasVisibleRef = useRef<boolean[]>([false, false, false, false]);

  useEffect(() => {
    if (!onProjectWorldPoint) return;

    const vec = new Vector3();
    return session.subscribeEvents((events) => {
      const tipsLevel = gameSettings.getSnapshot().tipsLevel;
      const cam = cameraRef.current;
      const sz = sizeRef.current;
      let matchEnds = false;
      for (let i = 0; i < events.length; i++) {
        if (events[i].type === 'ko') {
          matchEnds = true;
          break;
        }
      }
      const out: ProjectedCombatEvent[] = [];
      let heavenCount = 0;
      let winionDeathCount = 0;
      let boneBreakCount = 0;

      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        // Pre-allocation gate: skip suppressed tips before any projection or object creation
        if (!('x' in ev) || !shouldShowCombatEvent(ev, tipsLevel)) {
          continue;
        }
        // End-of-game mass cleanup: suppress cleanup spam on the KO tick & cap bursts per tick
        if (ev.type === 'heaven_ascension') {
          if (matchEnds || heavenCount >= MAX_BURST_POPUPS_PER_TICK) continue;
          heavenCount++;
        } else if (ev.type === 'winion_death') {
          if (matchEnds || winionDeathCount >= MAX_BURST_POPUPS_PER_TICK) continue;
          winionDeathCount++;
        } else if (ev.type === 'bone_wall_break') {
          if (matchEnds || boneBreakCount >= MAX_BURST_POPUPS_PER_TICK) continue;
          boneBreakCount++;
        }
        const worldY =
          ev.type === 'dodge' ||
          ev.type === 'ink_stack' ||
          ev.type === 'speed_of_sound' ||
          ev.type === 'sos_ally_quick_step' ||
          ev.type === 'soul_eat' ||
          ev.type === 'sunray_gulp_start' ||
          ev.type === 'sunray_gulp_tick' ||
          ev.type === 'sunray_gulp_end' ||
          ev.type === 'stun' ||
          ev.type === 'witch_heal' ||
          ev.type === 'cat_leap_heal' ||
          ev.type === 'hp_cost'
            ? 2.1
            : ev.type === 'ko' ||
                ev.type === 'fighter_down' ||
                ev.type === 'solar_wind' ||
                ev.type === 'sun_orb_created' ||
                ev.type === 'boar_brawl' ||
                ev.type === 'heaven_ascension'
              ? 1.8
              : ev.type === 'bone_wall_hit' || ev.type === 'bone_wall_break' || ev.type === 'requiem_revive' || ev.type === 'skull_cremated'
                ? 1.15
                : 1.45;
        vec.set(ev.x, worldY, ev.z).project(cam);
        // Behind the camera it would land mirrored on screen (the K.O. slam is centred whatever its spot)
        if (vec.z >= 1 && ev.type !== 'ko') continue;
        const px = (vec.x * 0.5 + 0.5) * sz.width;
        const py = (-vec.y * 0.5 + 0.5) * sz.height;
        out.push({ event: ev, px, py });
      }

      if (out.length > 0) {
        onProjectWorldPoint(out);
      }
    });
  }, [session, onProjectWorldPoint]);

  useFrame(({ camera: frameCam, size: frameSize }) => {
    if (!onProjectTaunt && !onProjectOverhead) return;

    const state = session.simulation.getState();
    const tipsLevel = gameSettings.getSnapshot().tipsLevel;
    const allowHold = shouldShowOverheadTip('hold_prompt', tipsLevel);
    const allowAllyBuffHelper = shouldShowOverheadTip('ally_buff_helper', tipsLevel);
    const allowSkillDenied = shouldShowOverheadTip('skill_denied', tipsLevel);
    const allowFunny = shouldShowOverheadTip('cramp_gag', tipsLevel);
    const allowTaunt = shouldShowOverheadTip('taunt_bubble', tipsLevel);
    const vec = projVecRef.current;

    for (let slot = 0; slot < state.fighters.length; slot++) {
      const fighter = state.fighters[slot];
      const plateY =
        fighter.warriorId === 'demzo'
          ? OVERHEAD_PLATE_Y * (1 + (siphonScale(fighter.siphonStacks) - 1) * 0.78)
          : fighter.warriorId === 'boar'
            ? OVERHEAD_PLATE_Y * (1 + (boarSizeMult(fighter) - 1) * 0.78)
            : OVERHEAD_PLATE_Y;

      const hasTaunt = allowTaunt && fighter.tauntTimer > 0 && Boolean(fighter.tauntText);
      let projected = false;
      let screenX = 0;
      let screenY = 0;
      let inFront = false;

      if (onProjectOverhead || hasTaunt) {
        vec.set(fighter.x, fighter.y + plateY, fighter.z).project(frameCam);
        screenX = (vec.x * 0.5 + 0.5) * frameSize.width;
        screenY = (-vec.y * 0.5 + 0.5) * frameSize.height;
        inFront = vec.z < 1;
        projected = true;
      }

      if (onProjectOverhead) {
        let caption: string | null = null;
        let captionTone: OverheadCaptionTone | null = null;

        if (allowFunny && fighter.sosCrampTimer > 0 && fighter.hp > 0) {
          caption = crampCaption(fighter.sosCrampCount, SOS_CRAMP_SEC - fighter.sosCrampTimer);
        } else if (allowSkillDenied && fighter.skillDeniedTimer > 0 && fighter.hp > 0) {
          caption = skillDeniedCaption(fighter.warriorId, fighter.skillDeniedReason);
        } else if (allowFunny && fighter.sunrayEndCaptionTimer > 0 && fighter.hp > 0) {
          caption = sunrayEndCaption(fighter.sunrayEndCount);
        } else if (allowFunny && fighter.boarSwellTimer > 0 && fighter.hp > 0) {
          caption = boarSwellCaption(fighter.boarSwellCount);
        } else if (allowFunny && fighter.skellyRequiem && fighter.hp > 0) {
          const requiemState = state.fightersHud[slot]?.skellyRequiemState ?? null;
          if (requiemState !== null) {
            caption = skellyRequiemBark(requiemState, fighter.skellyRequiemTime, fighter.skellyRequiemCount);
            captionTone = requiemState === 'empty' ? 'awkward' : 'aura';
          }
        } else if (allowFunny && fighter.warriorId === 'witch' && fighter.hp > 0 && fighter.witchRitualActive) {
          caption = witchRitualQuote(fighter.witchRitualTime);
        }

        const hud = state.fightersHud[slot];
        const allyStepBuff = allowAllyBuffHelper && fighter.hp > 0 && hud?.sosAllyQuickStepActive === true;
        const hold =
          allowHold && fighter.sosChanneling
            ? `HOLD ${fighter.sosCharge.toFixed(1)}s`
            : allowHold && fighter.sosTooShortTimer > 0
              ? `HOLD AT LEAST ${SOS_MIN_CHANNEL_SEC} SECOND`
              : allyStepBuff
                ? hud.sosAllyQuickStepCooldown <= 0.01
                  ? '⚡ AUTO-DODGE READY'
                  : `⚡ STEP CD ${hud.sosAllyQuickStepCooldown.toFixed(1)}s`
                : null;
        const holdKind: OverheadHoldKind | null =
          allowHold && fighter.sosChanneling
            ? fighter.sosCharge >= SOS_MIN_CHANNEL_SEC
              ? 'ready'
              : 'charge'
            : allowHold && fighter.sosTooShortTimer > 0
              ? 'warn'
              : allyStepBuff
                ? hud.sosAllyQuickStepCooldown <= 0.01
                  ? 'quickstep'
                  : 'quickstep-cd'
                : null;

        onProjectOverhead(
          slot,
          screenX,
          screenY,
          fighter.hp,
          fighter.maxHp,
          showsUltReady(fighter, state),
          inFront,
          caption,
          fighter.hideState === 'up' ? fighter.hideArmor : 0,
          ironHideArmorOf(fighter),
          fighter.boarRageShield,
          rageArmorOf(fighter),
          hold,
          holdKind,
          captionTone,
        );
      }
      if (!onProjectTaunt) continue;
      if (hasTaunt && projected) {
        const py = screenY - (onProjectOverhead ? TAUNT_ABOVE_PLATE_PX : 0);
        const opacity = Math.min(1, fighter.tauntTimer / 0.18);
        const popIn = Math.min(1, (1.3 - fighter.tauntTimer) / 0.12);
        const scale = 0.84 + popIn * 0.16;

        wasVisibleRef.current[slot] = true;
        onProjectTaunt(slot, fighter.tauntText, screenX, py, opacity, scale);
      } else if (wasVisibleRef.current[slot]) {
        wasVisibleRef.current[slot] = false;
        onProjectTaunt(slot, null, 0, 0, 0, 0.84);
      }
    }
  });

  return null;
}

export function BattleEntities({
  session,
  onProjectTaunt,
  onProjectWorldPoint,
  onProjectOverhead,
}: {
  session: GameSession;
  onProjectTaunt?: TauntBubbleProjectHandler;
  onProjectWorldPoint?: CombatPopupProjectorCallback;
  onProjectOverhead?: OverheadPlateProjectHandler;
}) {
  // Warriors by fighter slot: [Team 0, Team 1] in a 1v1, [A0, B0, A1, B1] in a 2v2
  const roster = useSyncExternalStore(session.subscribeRoster, session.getMatchRoster);
  const rosterKey = roster.join('-');
  const skellySlots = slotsOf(roster, 'skelly_belly');
  const witchSlots = slotsOf(roster, 'witch');
  const sunSlots = slotsOf(roster, 'sun');

  return (
    <group name="battle-entities">
      {roster.map((warriorId, slot) => (
        // Only a Fastboy's 2v2 teammate can be lent his Quick Step (he wears an aura of his own)
        <AllyStepAuraContext
          key={`${slot}-${warriorId}`}
          value={roster.length > 2 && warriorId !== 'fastboy' && roster[teammateSlotOf(slot)] === 'fastboy'}
        >
          <WarriorRig simulation={session.simulation} team={teamOfSlot(slot)} slot={slot} warriorId={warriorId} />
        </AllyStepAuraContext>
      ))}
      <ProjectilesLayer simulation={session.simulation} roster={roster} />
      {roster.includes('boar') && <MudPuddleLayer simulation={session.simulation} />}
      {/* Ahead of SkellyLayer: it reads the balls this layer tracks, to drop each rider off as its Skeleton */}
      {skellySlots.length > 0 && (
        <SkeletonBallLayer
          key={`skelly-ball-${rosterKey}`}
          simulation={session.simulation}
          teams={teamsOf(skellySlots)}
        />
      )}
      <SkillEntityLayer simulation={session.simulation} fighterCount={roster.length} roster={roster} />
      {sunSlots.length > 0 && <SunrayLayer simulation={session.simulation} owners={sunSlots} />}
      {witchSlots.length > 0 && (
        <WinionLayer key={rosterKey} simulation={session.simulation} owners={witchSlots} />
      )}
      {witchSlots.length > 0 && <CursedRitualLayer simulation={session.simulation} owners={witchSlots} />}
      {skellySlots.length > 0 && (
        <SkellyLayer
          key={`skelly-${rosterKey}`}
          simulation={session.simulation}
          session={session}
          owners={skellySlots}
        />
      )}
      {skellySlots.length > 0 && (
        <RequiemSpawnerLayer key={`requiem-spawner-${rosterKey}`} simulation={session.simulation} owners={skellySlots} />
      )}
      <SceneOverlayProjector
        session={session}
        onProjectTaunt={onProjectTaunt}
        onProjectWorldPoint={onProjectWorldPoint}
        onProjectOverhead={onProjectOverhead}
      />
    </group>
  );
}
