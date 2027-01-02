import { skillGateTag } from './crampLines';
import { FLICK_ACTIVE_SEC, INK_MAX_SLOW, INK_MAX_STACKS, INK_SLOW_PER_STACK } from '../engine/warriors/constants/hentopius_skills';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { getTeamPalette } from '../engine/constants';
import {
  BOAR_BRAWL_DAMAGE,
  BOAR_MUD_PUDDLE_SLOW_MULT,
  BOAR_RAGE_MUD_DAMAGE_BONUS,
  IRON_HIDE_UP_MOVE_MULT,
} from '../engine/warriors/constants/boar_skills';
import { CAT_YARN_PATCH_DPS, CAT_YARN_PATCH_SLOW_MULT } from '../engine/warriors/constants/cat_skills';
import {
  HELLFIRE_LINGER_BURN_SEC,
  HELLFIRE_LINGER_TICK_DAMAGE,
  HELLFIRE_LINGER_TICK_SEC,
  SIPHON_BEAM_HEAL,
  SIPHON_GROWTH_PER_STACK,
  SIPHON_MAX_STACKS,
} from '../engine/warriors/constants/demzo_skills';
import {
  QUICK_STEP_COOLDOWN_SEC,
  QUICK_STEP_SOS_COOLDOWN_SEC,
  QUICK_STEP_DODGE_DIST,
  QUICK_STEP_SHOCKWAVE_RADIUS,
  QUICK_STEP_SHOT_NAME,
  VOLT_BALL_DAMAGE,
  VOLT_BALL_SOS_DAMAGE,
} from '../engine/warriors/constants/fastboy_skills';
import { GK_PARRY_MAX_HITS, GK_PARRY_SEC } from '../engine/warriors/constants/gods_knight_skills';
import { SUNRAY_TICK_SEC } from '../engine/warriors/constants/sun_skills';
import {
  WITCH_RITUAL_CD_SPEED_MULT,
  WITCH_RITUAL_DRAIN_HP,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_FIRST_TICK_SEC,
} from '../engine/warriors/constants/witch_skills';
import {
  BONE_WALL_SPAWN_SKELETONS,
  REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC,
  REQUIEM_QW_UNLOCK_SEC,
  REQUIEM_REVIVE_INTERVAL_SEC,
  REQUIEM_SKELETON_SPEED_MULT,
  REQUIEM_SPEED_MULT,
  SKELETON_DAMAGE,
  SKELETON_MAX_HITS,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN,
  SKELLY_NON_BACKWALL_BOUNCE_MAX,
  SKELLY_NON_BACKWALL_BOUNCE_MIN,
  SKULL_BOUNCE_LATERAL_SPREAD,
  SKULL_BURN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_TRANSITION_SEC,
} from '../engine/warriors/constants/skelly_belly_skills';
import { getWarriorDefinition } from '../engine/warriors/registry';
import { TEAM_SLOTS, leadSlotOf, localPlayersTeamOf, teamOfSlot } from '../engine/teams';
import {
  type FighterHud,
  type FighterId,
  type GameStateSnapshot,
  type SlotController,
  type Team,
} from '../engine/types';
import type { InputConfigSnapshot } from '../game/input';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { shouldShowOverheadTip, type TipsLevel } from '../game/tipsLevel';
import { getWarriorMeta } from '../game/warriorMeta';
import type { OnlineSession } from '../net/onlineSession';
import { SettingsButton, blurOnClick } from './controls';
import { useBackHandler } from './useBackHandler';
import { MatchEndScreen } from './MatchEndScreen';
import { PingBadge } from './onlineWidgets';
import { OverheadPlates, type OverheadPlateDomRefs } from './OverheadPlates';

/** One taunt bubble per fighter slot (2 in a 1v1, 4 in a 2v2) */
export type TauntBubbleDomRefs = (HTMLDivElement | null)[];

function formatMatchClock(secondsRemaining: number): string {
  const clamped = Math.max(0, Math.ceil(secondsRemaining));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Big cooldown counter: whole seconds ("5s"), tenths in the last second ("0.4") */
function formatCooldown(sec: number): string {
  return sec >= 1 ? `${Math.ceil(sec)}s` : sec.toFixed(1);
}

/** "RED GOD'S KNIGHT": team + warrior, never truncated */
function fighterTitle(fighter: FighterHud): string {
  return `${getTeamPalette(fighter.team).shortLabel} ${fighter.warriorName}`.toUpperCase();
}

/* ==========================================================================
   Status badges (INK x2, SLOWED, STUN, BURN, SOULS x3 ...)
   ========================================================================== */

function Badge({ className, title, children }: { className: string; title?: string; children: ReactNode }) {
  return (
    <span title={title} className={`whitespace-nowrap rounded-md px-1.5 py-px text-[9px] font-black leading-[14px] tracking-wide shadow-sm ${className}`}>
      {children}
    </span>
  );
}

function StatusBadges({ fighter, align }: { fighter: FighterHud; align: 'start' | 'end' }) {
  const items: ReactNode[] = [];
  if (fighter.slowed) items.push(<Badge key="slow" className="bg-violet-600/90 text-violet-50 ring-1 ring-violet-300/70" title="Slowed by a debuff, Cat's Tangled Yarn Patch, Boar's Mud Puddle, or Speed of Sound cramp; slows stack">🐌 SLOW</Badge>);
  if (fighter.stunned) items.push(<Badge key="stun" className="bg-fuchsia-700/90 text-fuchsia-50 ring-1 ring-fuchsia-300/70" title="Stunned: cannot move or cast abilities until the stun ends">⚡ STUN</Badge>);
  if (fighter.burning) {
    const burnTitle = fighter.hellfireBurning
      ? `Burning: Hellfire deals ${HELLFIRE_LINGER_TICK_DAMAGE} dmg every ${HELLFIRE_LINGER_TICK_SEC}s for ${HELLFIRE_LINGER_BURN_SEC}s after leaving or blocking it`
      : fighter.yarnTangled
        ? `Burning: taking ${CAT_YARN_PATCH_DPS} dmg/s in Cat's Tangled Yarn Patch`
        : 'Burning: taking Hellfire Firestorm damage';
    items.push(<Badge key="burn" className="bg-orange-700/90 text-orange-50 ring-1 ring-orange-300/70" title={burnTitle}>🔥 BURN</Badge>);
  }
  if (fighter.yarnTangled) items.push(<Badge key="yarn" className="bg-amber-600/90 text-amber-50 ring-1 ring-amber-300/70" title={`Tangled Yarn Patch: ${Math.round((1 - CAT_YARN_PATCH_SLOW_MULT) * 100)}% slower and ${CAT_YARN_PATCH_DPS} dmg/s while inside`}>🧶 TANGLED</Badge>);
  if (fighter.inMudPuddle) items.push(<Badge key="mud" className="bg-amber-900/90 text-amber-50 ring-1 ring-amber-500/60" title={`Mud Puddle: ${Math.round((1 - BOAR_MUD_PUDDLE_SLOW_MULT) * 100)}% slower while inside (no damage)`}>🟤 MUDDY</Badge>);
  if (fighter.inkStacks > 0) items.push(<Badge key="ink" className="bg-purple-700/90 text-purple-50 ring-1 ring-purple-300/60" title={`Ink stacks (permanent, max ${INK_MAX_STACKS}): every hit you take deals +${fighter.inkStacks} damage, and you move ${Math.round(Math.min(INK_MAX_SLOW, Math.max(0, fighter.inkStacks - fighter.inkSlowHeld) * INK_SLOW_PER_STACK) * 100)}% slower`}>🖋️ x{fighter.inkStacks}</Badge>);
  if (fighter.siphonStacks > 0) items.push(<Badge key="souls" className="bg-rose-800/90 text-rose-50 ring-1 ring-rose-300/60" title={`Souls eaten (max ${SIPHON_MAX_STACKS}): +${Math.round(fighter.siphonStacks * SIPHON_GROWTH_PER_STACK * 100)}% size`}>😈 x{fighter.siphonStacks}</Badge>);
  if (fighter.gulpingSunray) items.push(<Badge key="gulp" className="bg-amber-500/95 text-amber-950 ring-1 ring-rose-300/80" title={`Sunray Gulp: rooted while drinking the enemy Sunray (+1 Soul & +${SIPHON_BEAM_HEAL} HP per ${SUNRAY_TICK_SEC}s tick)`}>😋 GULP</Badge>);
  if (fighter.poopStacks > 0) items.push(<Badge key="poop" className="bg-lime-700/85 text-lime-50 ring-1 ring-lime-300/50" title="Poop slow">💩 x{fighter.poopStacks}</Badge>);
  if (fighter.siphonArmed) items.push(<Badge key="siphon" className="bg-rose-700/85 text-rose-50" title="Soul Siphon armed: the first thing to come within reach gets eaten (press W again to unarm)">👅 SIPHON</Badge>);
  if (fighter.digesting) items.push(<Badge key="digest" className="bg-red-800/85 text-red-50">😋 DIGEST</Badge>);
  if (fighter.regenerating) items.push(<Badge key="regen" className="bg-emerald-700/85 text-emerald-50 ring-1 ring-emerald-300/60" title={`Regenerating: +${SIPHON_BEAM_HEAL} HP every ${SUNRAY_TICK_SEC}s while gulping Sunray`}>💚 REGEN</Badge>);
  if (fighter.boarBrawling) items.push(<Badge key="brawl" className="bg-amber-600/95 text-amber-50 ring-1 ring-red-400/80" title={`Boar vs Boar brawl: both take ${BOAR_BRAWL_DAMAGE} damage`}>🐗💥 BRAWL!</Badge>);
  if (fighter.boarRaging) items.push(<Badge key="rage" className="bg-red-700/90 text-orange-50 ring-1 ring-orange-300/70" title={`Rage: midline hold, ${fighter.rageShieldMax} HP shield, larger +${BOAR_RAGE_MUD_DAMAGE_BONUS} dmg aimed mud`}>🔥 RAGE{fighter.boarRageLeft > 0 ? ` ${fighter.boarRageLeft.toFixed(1)}s` : ''}</Badge>);
  if (fighter.hideState === 'up') items.push(<Badge key="hide" className="bg-slate-500/85 text-white" title={`Iron Hide: armor soaks damage until it shatters (slows and interrupts still land).${(IRON_HIDE_UP_MOVE_MULT as number) < 1 ? ` ${Math.round((1 - IRON_HIDE_UP_MOVE_MULT) * 100)}% slower while on.` : ''}`}>🛡️ HIDE</Badge>);
  if (fighter.gkShieldUp) items.push(fighter.gkParryLeft > 0
    ? <Badge key="aegis" className="bg-yellow-500/95 text-yellow-950 ring-1 ring-yellow-200/80" title={`Divine Aegis active parry: projectiles and Hellfire columns are parried diagonally (${fighter.gkParryHitsLeft}/${GK_PARRY_MAX_HITS} hits left)`}>🛡️ PARRY {fighter.gkParryLeft.toFixed(1)}s</Badge>
    : <Badge key="aegis" className="bg-yellow-600/85 text-yellow-50" title={`Divine Aegis: the first hit starts a ${GK_PARRY_SEC}s / ${GK_PARRY_MAX_HITS}-hit active parry`}>🛡️ AEGIS</Badge>);
  if (fighter.tentacleDeflecting) items.push(<Badge key="flick" className="bg-cyan-700/85 text-cyan-50" title={`Flick armed: the first attack about to reach him sets off a ${FLICK_ACTIVE_SEC}s C-curve that flicks it back to sender`}>🌀 FLICK</Badge>);
  if (fighter.sunWindArmed) items.push(fighter.sunWindLeft > 0
    ? <Badge key="wind" className="bg-amber-200/95 text-amber-950 ring-1 ring-amber-50/80" title="Solar Wind: incoming attacks are slowed, curved toward the sidelines, and shrunk">🌬️ {fighter.sunWindLeft.toFixed(1)}s</Badge>
    : <Badge key="wind" className="bg-amber-200/70 text-amber-950">🌬️ WIND</Badge>);
  if (fighter.sunOrbCount > 0) items.push(fighter.sunOrbsArmed
    ? <Badge key="sun-orbs" className="bg-yellow-300/95 text-amber-950 ring-1 ring-amber-50/90" title="Armed Solar Orbs (from Sunray & Solar Wind burns): slingshot straight ahead from Sun's release shoulder at 1.25x speed on the next intercept or hit">☀️×{fighter.sunOrbCount}</Badge>
    : <Badge key="sun-orbs" className="bg-amber-300/80 text-amber-950" title="Orbiting Solar Orbs (triggers paused during Sunray)">☀️×{fighter.sunOrbCount}</Badge>);
  if (fighter.quickStepArmed) items.push(<Badge key="step" className="bg-yellow-300/90 text-yellow-950 ring-1 ring-sky-200/80" title={`Quick Step armed: the instant a dodgeable attack reaches him he blinks ${QUICK_STEP_DODGE_DIST} units left or right out of its way (no damage, knockback, slow or stun), sends every Skeleton on him to heaven, zaps every enemy Skeleton within ${QUICK_STEP_SHOCKWAVE_RADIUS} units of where he lands with a lightning shockwave and fires a free ${QUICK_STEP_SHOT_NAME} (${VOLT_BALL_DAMAGE} dmg; ${VOLT_BALL_SOS_DAMAGE} dmg during Speed of Sound). Grounded/planted abilities (Mud Puddles, grounded Tangled Yarn Patches, planted Sacred Swords) and unblockable attacks (God's Hand) do not set it off and still hit. ${QUICK_STEP_COOLDOWN_SEC}s cooldown from the blink (${QUICK_STEP_SOS_COOLDOWN_SEC}s during Speed of Sound)`}>🌩️ ARMED</Badge>);
  if (fighter.sosAllyQuickStepActive) {
    items.push(
      <Badge
        key="sos-ally-step"
        className={
          fighter.sosAllyQuickStepCooldown <= 0.01
            ? 'bg-cyan-300/95 text-slate-950 ring-1 ring-yellow-300/90'
            : 'bg-cyan-800/85 text-cyan-100 ring-1 ring-cyan-300/60'
        }
        title={`Quick Step Buff (from Fastboy's Speed of Sound): Auto-blinks ${QUICK_STEP_DODGE_DIST} units away from incoming dodgeable attacks every ${QUICK_STEP_SOS_COOLDOWN_SEC}s and fires a ${VOLT_BALL_SOS_DAMAGE}-dmg ${QUICK_STEP_SHOT_NAME}. Grounded/planted abilities (Mud Puddles, grounded Tangled Yarn Patches, planted Sacred Swords) do not set it off. Your W skill stays untouched — no shockwave or cramp.`}
      >
        {fighter.sosAllyQuickStepCooldown <= 0.01 ? '⚡ STEP READY' : `⚡ STEP ${fighter.sosAllyQuickStepCooldown.toFixed(1)}s`}
      </Badge>,
    );
  }
  if (fighter.sunrayActive) items.push(<Badge key="ray" className="bg-yellow-500/90 text-yellow-950">☀️ RAY</Badge>);
  if (fighter.witchRitualActive) {
    items.push(
      <Badge
        key="ritual"
        className={`bg-fuchsia-700/90 text-fuchsia-50 ring-1 ${fighter.witchRitualInside ? 'ring-emerald-300/70' : 'ring-slate-400/50'}`}
        title={`Cursed Ritual Circle: ${fighter.witchRitualInside ? 'inside' : 'outside'}; +${Math.round((WITCH_RITUAL_CD_SPEED_MULT - 1) * 100)}% Q / W / Mr. Eyeball cooldown speed and lose ${WITCH_RITUAL_DRAIN_HP} HP ${WITCH_RITUAL_FIRST_TICK_SEC}s after every step in, then every ${WITCH_RITUAL_DRAIN_SEC}s while inside. Full movement speed.`}
      >
        🕯️ {fighter.witchRitualTime.toFixed(1)}s {fighter.witchRitualInside ? 'IN' : 'OUT'}
      </Badge>,
    );
  }
  if (fighter.winionActive) items.push(<Badge key="winion" className="bg-violet-700/85 text-violet-50" title="Mr. Eyeball on guard: blocks one basic attack or one Sunray damage tick">👁️{fighter.winionCount > 1 ? ` x${fighter.winionCount}` : ''}</Badge>);
  if (fighter.skellyRequiem) items.push(<Badge key="requiem" className="bg-purple-700/90 text-amber-100 ring-1 ring-amber-300/70" title={`Requiem: aura farming at ${Math.round(REQUIEM_SPEED_MULT * 100)}% movement speed. Revives the closest skull every ${REQUIEM_REVIVE_INTERVAL_SEC}s, active spawner pops 1 Skeleton every ${REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC}s, and allied skeletons & shots move ${REQUIEM_SKELETON_SPEED_MULT}x as fast; effects linger ${REQUIEM_QW_UNLOCK_SEC}s after it ends while Q / W stay locked`}>🙌 REQUIEM {fighter.skellyRequiemTime.toFixed(1)}s</Badge>);
  if (fighter.skellyRequiemLingering) items.push(<Badge key="requiem-linger" className="bg-teal-800/90 text-teal-100 ring-1 ring-teal-300/70" title={`Requiem Linger: all Requiem effects remain active for ${REQUIEM_QW_UNLOCK_SEC}s while arms lower; Q / W unlock when it finishes`}>🙌 LINGER {fighter.skellyHandsLockLeft.toFixed(1)}s</Badge>);
  if (!fighter.skellyRequiem && !fighter.skellyRequiemLingering && fighter.requiemBuffed) {
    items.push(
      <Badge
        key="requiem-ally"
        className={fighter.requiemLingering ? 'bg-teal-800/90 text-teal-100 ring-1 ring-teal-300/70' : 'bg-teal-700/90 text-cyan-50 ring-1 ring-cyan-300/70'}
        title={`Allied Requiem${fighter.requiemLingering ? ' (Linger)' : ''}: your shots in flight, a Sunray's steering and a God's Hand's fall are ${REQUIEM_SKELETON_SPEED_MULT}x as fast (never a cast, an arm raise or a cooldown), and eligible planted/active abilities can spawn skeletons`}
      >
        💀 {fighter.requiemLingering ? 'LINGER' : 'REQUIEM'}
      </Badge>,
    );
  }
  if (fighter.boneWallActive) items.push(<Badge key="bonewall" className="bg-stone-500/90 text-stone-50 ring-1 ring-stone-200/60" title={`Bone Wall: ${fighter.boneWallMaxHits}-hit barrier; absorbs any hit and spawns ${(BONE_WALL_SPAWN_SKELETONS as number) === 1 ? 'a Skeleton' : `${BONE_WALL_SPAWN_SKELETONS} Skeletons`} on break or expiry`}>🦴 WALL{fighter.boneWallMaxHits > 1 ? ` ×${fighter.boneWallHits}` : ''}</Badge>);
  if (fighter.skeletonCount > 0) items.push(<Badge key="skeletons" className="bg-stone-700/90 text-stone-50 ring-1 ring-cyan-300/50" title={`Mini skeletons on court: latch on and swing ${SKELETON_MAX_HITS}x (${SKELETON_DAMAGE} dmg each), then crumble (a Skeleton Ball's, killed or crumbled on its first life, pops a Skull Marker ${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX} back toward you, up to ${SKULL_BOUNCE_LATERAL_SPREAD} to either side; a raised one or a Bone Wall's ascends to heaven). Skeleton Ball bounces: ${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX} back off a hit, its skull ${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN}-${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX} in off a back wall`}>☠️ x{fighter.skeletonCount}</Badge>);
  if (fighter.skullCount > 0) items.push(<Badge key="skulls" className="bg-slate-800/90 text-cyan-100 ring-1 ring-cyan-300/60" title={`Skull markers (max ${SKULL_MAX_PER_TEAM}): ${SKULL_TRANSITION_SEC}s bury transition, then eligible for Requiem revive or Hellfire burn (${SKULL_BURN_SEC}s -> Cremated)`}>💀 {fighter.skullCount}/{SKULL_MAX_PER_TEAM}</Badge>);
  if (fighter.sosChanneling) items.push(<Badge key="sosc" className="bg-cyan-600/90 text-cyan-50">⚡ {Math.round(fighter.sosCharge * 100)}%</Badge>);
  if (fighter.speedOfSoundActive) items.push(<Badge key="sos" className="bg-cyan-700/85 text-cyan-50">⚡ SONIC</Badge>);
  if (fighter.isAirborne) items.push(<Badge key="air" className="bg-amber-500/85 text-amber-950">AIR</Badge>);
  if (items.length === 0) return null;
  return <div className={`flex flex-wrap gap-1 ${align === 'end' ? 'justify-end' : 'justify-start'}`}>{items}</div>;
}

/* ==========================================================================
   Fighter cards (portrait frame + full name + bold HP bar)
   ========================================================================== */

function Portrait({ fighter, size }: { fighter: FighterHud; size: number }) {
  const palette = getTeamPalette(fighter.team);
  const meta = getWarriorMeta(fighter.warriorId);
  return (
    <span
      aria-hidden="true"
      className="relative flex shrink-0 items-center justify-center rounded-xl"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(145deg, ${palette.light}, ${palette.dark})`,
        boxShadow: `0 0 0 2px rgba(255,255,255,0.85), 0 0 0 4px ${palette.primary}, 0 4px 12px rgba(0,0,0,0.5)`,
      }}
    >
      <span
        className="flex items-center justify-center rounded-lg bg-slate-950/55"
        style={{ width: size - 6, height: size - 6, fontSize: size * 0.52 }}
      >
        {meta.emoji}
      </span>
    </span>
  );
}

function FighterCard({
  fighter,
  tag,
  placement,
  compact = false,
  showKo = false,
}: {
  fighter: FighterHud;
  tag: string;
  placement: 'top' | 'bottom';
  /** 2v2: the slimmer card for the teammate and the two enemies */
  compact?: boolean;
  /** 2v2: a fighter at 0 HP is out (greyed, KO tag) while the match goes on */
  showKo?: boolean;
}) {
  const palette = getTeamPalette(fighter.team);
  const ratio = Math.max(0, Math.min(1, fighter.hp / Math.max(1, fighter.maxHp)));
  const ko = showKo && fighter.hp <= 0;
  const critical = placement === 'bottom' && !compact && ratio < 0.3 && fighter.hp > 0;
  const big = placement === 'bottom' && !compact;

  return (
    <div
      className={`flex min-w-0 flex-col gap-1 ${big ? 'w-full' : compact ? 'w-full max-w-[212px]' : 'w-full max-w-[236px]'}${
        ko ? ' opacity-60 grayscale' : ''
      }`}
    >
      {placement === 'bottom' && !ko && <StatusBadges fighter={fighter} align="start" />}
      <div
        className={`flex items-center gap-2 rounded-2xl border bg-slate-950/82 shadow-[0_6px_18px_rgba(0,0,0,0.45)] backdrop-blur-md ${
          compact ? 'py-1 pl-1 pr-1.5' : 'py-1.5 pl-1.5 pr-2'
        }`}
        style={{ borderColor: `${palette.primary}99` }}
      >
        <Portrait fighter={fighter} size={big ? 42 : compact ? 28 : 38} />
        <div className="min-w-0 flex-1">
          <div className={`flex items-center gap-1.5 ${compact ? 'mb-0.5' : 'mb-1'}`}>
            <span
              className={`whitespace-nowrap font-black leading-none tracking-wide text-white drop-shadow ${
                compact ? 'text-[10px]' : 'text-[11px]'
              }`}
            >
              {fighterTitle(fighter)}
            </span>
            <span
              className="rounded px-1 py-px text-[8px] font-black leading-none tracking-wider text-white"
              style={{ backgroundColor: palette.primary }}
            >
              {tag}
            </span>
            {ko && (
              <span className="rounded bg-red-600 px-1 py-px text-[8px] font-black leading-none tracking-wider text-white">💀 KO</span>
            )}
          </div>
          <div
            className={`relative w-full overflow-hidden rounded-md bg-slate-900 ring-1 ring-white/20 ${big ? 'h-[18px]' : compact ? 'h-3' : 'h-4'}`}
            role="meter"
            aria-label={`${fighterTitle(fighter)} HP`}
            aria-valuemin={0}
            aria-valuemax={fighter.maxHp}
            aria-valuenow={Math.ceil(fighter.hp)}
          >
            <div
              className={`h-full transition-[width] duration-150 ease-out ${critical ? 'hp-critical' : ''}`}
              style={{
                width: `${ratio * 100}%`,
                background: `linear-gradient(180deg, ${palette.light} 0%, ${palette.primary} 55%, ${palette.dark} 100%)`,
              }}
            />
            <span
              className={`absolute inset-0 flex items-center justify-center font-mono font-black tabular-nums tracking-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.95),0_0_4px_rgba(0,0,0,0.8)] ${
                compact ? 'text-[9.5px]' : 'text-[11px]'
              }`}
            >
              {ko ? 'K.O.' : `${Math.ceil(fighter.hp)} / ${fighter.maxHp}`}
            </span>
          </div>
          {fighter.hideArmor > 0 && (
            <div className="mt-1 flex items-center gap-1.5" title="Iron Hide armor: soaks damage before HP, shatters when emptied">
              <span className="text-[10px] leading-none" aria-label="Armor">🛡️</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-300/50">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-slate-500 via-slate-300 to-stone-100 shadow-[0_0_6px_rgba(226,232,240,0.6)] transition-[width] duration-150"
                  style={{ width: `${Math.round(Math.min(1, fighter.hideArmor / fighter.hideArmorMax) * 100)}%` }}
                />
              </div>
              <span className="text-[10px] font-black tabular-nums text-slate-100">{Math.ceil(fighter.hideArmor)}</span>
            </div>
          )}
          {fighter.rageShield > 0 && (
            <div className="mt-1 flex items-center gap-1.5" title="Rage shield: soaks damage before HP">
              <span className="text-[10px] leading-none" aria-label="Shield">🛡️</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-900 ring-1 ring-amber-300/50">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-300 to-yellow-100 shadow-[0_0_8px_rgba(251,191,36,0.8)] transition-[width] duration-150"
                  style={{ width: `${Math.round((fighter.rageShield / fighter.rageShieldMax) * 100)}%` }}
                />
              </div>
              <span className="text-[10px] font-black tabular-nums text-amber-100">{Math.ceil(fighter.rageShield)}</span>
            </div>
          )}
        </div>
      </div>
      {placement === 'top' && <StatusBadges fighter={fighter} align="start" />}
    </div>
  );
}

/* ==========================================================================
   Skill cluster: Q / W circular badges + big ornate E button
   ========================================================================== */

/** Dark radial sweep: covers the remaining fraction of the cooldown */
function sweepStyle(ratio: number): CSSProperties {
  const deg = Math.round(ratio * 360);
  return { background: `conic-gradient(rgba(2,6,23,0.86) ${deg}deg, rgba(2,6,23,0.12) ${deg}deg)` };
}

interface SkillState {
  icon: string;
  slot: 'Q' | 'W';
  label: string;
  /** Seconds left (0 = ready) and full cooldown */
  remaining: number;
  max: number;
  /** Something blocks the skill outright (sword out, tentacle out) */
  lockedText?: string;
  /**
   * Held back for now, but its cooldown keeps running and stays on show (Skelly Belly's hands
   * busy with Requiem): a one-word tag under the cooldown number instead of hiding it
   */
  busyText?: string;
  /** Seconds until the hold ends (his arms coming down or Fastboy cramp): the center number once the cooldown is done */
  busyLeft?: number;
  /** Visual tone for `busyText`: 'aura' (default fuchsia) or 'locked' (grayed/locked cramp) */
  busyTone?: 'aura' | 'locked';
  /** The skill is up and doing its thing (Aegis raised, Winion standing) */
  activeText?: string;
}

/**
 * Hold-to-press handlers for a skill button. The press belongs to the finger that started it (another one
 * landing on the button or leaving it changes nothing), and a button that goes away mid-hold lets go.
 */
function useHoldPress(interactive: boolean, onPress: ((pressed: boolean) => void) | undefined) {
  const pointerRef = useRef<number | null>(null);
  const onPressRef = useRef(onPress);
  useEffect(() => {
    onPressRef.current = onPress;
  }, [onPress]);
  useEffect(() => {
    if (!interactive) return;
    return () => {
      if (pointerRef.current === null) return;
      pointerRef.current = null;
      onPressRef.current?.(false);
    };
  }, [interactive]);

  const release = (e: PointerEvent<HTMLButtonElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    pointerRef.current = null;
    onPress?.(false);
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (!interactive || pointerRef.current !== null) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      pointerRef.current = e.pointerId;
      onPress?.(true);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
  };
}

function SkillBadge({
  skill,
  auto,
  mobile = false,
  interactive,
  onPress,
}: {
  skill: SkillState;
  auto: boolean;
  mobile?: boolean;
  interactive: boolean;
  onPress?: (pressed: boolean) => void;
}) {
  const holdPress = useHoldPress(interactive, onPress);
  const cooling = skill.remaining > 0.01 && !skill.lockedText;
  const ratio = cooling && skill.max > 0 ? Math.min(1, skill.remaining / skill.max) : 0;
  const busy = !skill.lockedText && skill.busyText !== undefined;
  const busyLocked = busy && skill.busyTone === 'locked';
  const ready = !cooling && !skill.lockedText && !busy;
  const compact = auto;
  const ring = skill.lockedText || busyLocked
    ? 'border-slate-500/80'
    : busy
      ? 'border-fuchsia-400/85 shadow-[0_0_10px_rgba(217,70,239,0.55)]'
    : skill.activeText
      ? 'border-violet-300 shadow-[0_0_12px_rgba(196,181,253,0.7)]'
      : ready
        ? 'border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.75)]'
        : 'border-slate-400/50';

  return (
    <div className="flex flex-col items-center gap-0.5">
      <button
        type="button"
        tabIndex={-1}
        disabled={!interactive}
        aria-label={`${skill.slot}: ${skill.label}${ready ? ' ready' : cooling ? ` ${formatCooldown(skill.remaining)}` : ''}${
          busy ? ` (${skill.busyText}${skill.busyLeft !== undefined ? ` ${formatCooldown(skill.busyLeft)}` : ''})` : ''
        }`}
        {...holdPress}
        className={`relative flex touch-none items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-slate-700/95 to-slate-950/95 transition-transform duration-75 select-none ${
          compact ? 'h-[42px] w-[42px] border-2' : 'h-[54px] w-[54px] border-[3px]'
        } ${ring} ${
          interactive ? 'pointer-events-auto active:scale-90' : 'pointer-events-none'
        }`}
      >
        <span
          aria-hidden="true"
          className={`leading-none ${compact ? 'text-[19px]' : 'text-[24px]'} ${
            skill.lockedText || busyLocked || (busy && !cooling) ? 'opacity-40 grayscale' : ''
          }`}
        >
          {skill.icon}
        </span>
        {cooling && (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center rounded-full" style={sweepStyle(ratio)}>
            <span
              className={`font-mono font-black tabular-nums ${busyLocked ? 'text-slate-200' : 'text-white'} [text-shadow:0_1px_3px_rgba(0,0,0,0.9)] ${
                compact ? 'text-[13px]' : 'text-[17px]'
              }`}
            >
              {formatCooldown(skill.remaining)}
            </span>
          </span>
        )}
        {skill.lockedText && (
          <span className="absolute inset-x-0 bottom-1 text-center text-[7.5px] font-black tracking-wider text-slate-200">{skill.lockedText}</span>
        )}
        {busy && !cooling && skill.busyLeft !== undefined && (
          // Cooldown done, hold still running (arms lowering or cramp lockout): center counts it out
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center rounded-full">
            <span
              className={`font-mono font-black tabular-nums ${busyLocked ? 'text-slate-300' : 'text-fuchsia-200'} [text-shadow:0_1px_3px_rgba(0,0,0,0.9)] ${
                compact ? 'text-[13px]' : 'text-[17px]'
              }`}
            >
              {formatCooldown(skill.busyLeft)}
            </span>
          </span>
        )}
        {busy && (
          // One word under the center number: the cooldown keeps counting above it
          <span
            className={`absolute inset-x-0 bottom-0.5 whitespace-nowrap text-center text-[7.5px] font-black leading-none tracking-wider ${
              busyLocked ? 'text-slate-200' : 'text-fuchsia-100'
            } [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]`}
          >
            {skill.busyText}
          </span>
        )}
        {auto && !skill.lockedText && !busy && (
          <span className="absolute right-0.5 top-0.5 rounded-full bg-sky-500 px-1 text-[6.5px] font-black leading-[10px] text-white">A</span>
        )}
      </button>
      <span className="whitespace-nowrap rounded-full bg-slate-950/75 px-1.5 text-[7.5px] font-black uppercase leading-[12px] tracking-wider text-slate-100">
        {mobile ? (skill.activeText ?? skill.label) : `${skill.slot} • ${skill.activeText ?? skill.label}`}
      </span>
    </div>
  );
}

function ultStateText(f: FighterHud): string | null {
  if (!f.ultActive) return null;
  if (f.boarBrawling) return 'BRAWL!';
  if (f.boarRaging) return f.boarRageLeft > 0 ? `RAGE ${f.boarRageLeft.toFixed(1)}s` : 'RETURN';
  if (f.witchRitualActive) return `RITUAL ${f.witchRitualTime.toFixed(1)}s`;
  if (f.skellyRequiem) {
    // Raising skulls, or an active spawner popping skeletons
    if (f.skellyRequiemState === 'reviving') return f.skullCount > 0 ? `RAISE ×${f.skullCount}` : f.boneWallActive ? 'RAISE · WALL' : 'RAISE · SPAWN';
    return f.skellyRequiemState === 'commanding' ? `GO ×${f.skeletonCount}` : 'AURA...';
  }
  if (f.sosChanneling) return `${Math.round(f.sosCharge * 100)}%`;
  if (f.ultLeap) return 'AIRBORNE';
  if (f.sunrayActive) return f.sunrayCanCancel ? 'CANCEL' : 'BEAM';
  if (f.tentacleOut) return 'SLAP!';
  if (f.hellfireCasting) return 'FIRE!';
  if (f.speedOfSoundActive) return 'SONIC';
  return 'ACTIVE';
}

function UltButton({
  fighter,
  pressed,
  interactive,
  mobile = false,
  keyLabel = 'Space/E',
  lessAnimation,
  onPressChange,
}: {
  fighter: FighterHud;
  pressed: boolean;
  interactive: boolean;
  mobile?: boolean;
  keyLabel?: string;
  lessAnimation: boolean;
  onPressChange: (pressed: boolean) => void;
}) {
  const holdPress = useHoldPress(interactive, onPressChange);
  const state = ultStateText(fighter);
  const active = fighter.ultActive;
  const cooling = !active && fighter.ultCooldown > 0.01;
  const ready = fighter.ultReady && !active;
  const ratio = cooling && fighter.ultMaxCooldown > 0 ? Math.min(1, fighter.ultCooldown / fighter.ultMaxCooldown) : 0;
  const requiem = fighter.skellyRequiem;
  const channel = fighter.witchRitualActive || requiem;
  const statusLabel = fighter.sunrayCanCancel ? ' active, tap to cancel'
    : active ? ' active'
    : ready ? ' ready'
    : cooling ? ` ${formatCooldown(fighter.ultCooldown)}`
    : '';

  return (
    <div className="flex flex-col items-center gap-0.5">
      <button
        type="button"
        tabIndex={-1}
        disabled={!interactive}
        aria-label={`Space/E: ${fighter.ultName}${statusLabel}`}
        {...holdPress}
        className={`ult-e-frame relative flex h-[92px] w-[92px] touch-none items-center justify-center rounded-full p-[5px] transition-transform duration-75 select-none ${
          interactive ? 'pointer-events-auto' : 'pointer-events-none'
        } ${ready ? 'is-ready' : ''} ${active ? 'is-active' : ''} ${ready && !lessAnimation ? 'ult-e-ready-pulse' : ''} ${
          pressed ? 'scale-90 brightness-125' : ''
        }`}
      >
        <span
          className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-full ${
            active
              ? requiem
                ? 'bg-gradient-to-b from-amber-300 via-fuchsia-500 to-purple-800'
                : channel
                  ? 'bg-gradient-to-b from-emerald-400 to-violet-700'
                  : 'bg-gradient-to-b from-amber-300 to-amber-600'
              : 'bg-gradient-to-b from-[#3b1d6e] to-[#120624]'
          }`}
        >
          <span aria-hidden="true" className={`text-[30px] leading-none ${cooling ? 'opacity-50' : ''}`}>{fighter.ultIcon}</span>
          <span className={`mt-0.5 text-[11px] font-black leading-none tracking-wider ${active ? 'text-white' : ready ? 'text-amber-200' : 'text-slate-300'}`}>
            {state ?? (ready ? 'READY!' : fighter.ultShortLabel)}
          </span>
          {cooling && (
            <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center rounded-full" style={sweepStyle(ratio)}>
              <span className="font-mono text-[26px] font-black tabular-nums text-white [text-shadow:0_2px_4px_rgba(0,0,0,0.9)]">
                {formatCooldown(fighter.ultCooldown)}
              </span>
            </span>
          )}
        </span>
      </button>
      <span className="whitespace-nowrap rounded-full bg-gradient-to-r from-violet-900/90 via-slate-950/90 to-violet-900/90 px-2 text-[9px] font-black uppercase leading-[14px] tracking-wider text-amber-200 ring-1 ring-amber-300/50">
        {mobile ? '' : `${keyLabel} • `}
        {channel ? 'Tap to end' : fighter.sunrayCanCancel ? 'Tap to cancel' : 'Ultimate'}
      </span>
    </div>
  );
}

/** Q / W displays from the HUD: Classic shows the manual cooldowns, Standard the live auto-cast timers */
function buildSkills(f: FighterHud, classic: boolean, mobile: boolean): { q: SkillState; w: SkillState | null } {
  const meta = getWarriorMeta(f.warriorId);
  // Skelly Belly's Requiem keeps his hands busy, and his arms take a moment to come down after it.
  // Q / W cooldowns keep running meanwhile, so the button keeps showing them over the tag
  const handsText = f.skellyRequiem ? 'AURA' : f.skellyHandsLockLeft > 0 ? 'ARMS' : undefined;
  const handsLeft = !f.skellyRequiem && f.skellyHandsLockLeft > 0 ? f.skellyHandsLockLeft : undefined;
  const q: SkillState = {
    icon: meta.qIcon,
    slot: 'Q',
    label: mobile ? f.qName : f.qFullName,
    remaining: classic ? f.qCooldown : (1 - Math.min(1, f.attackProgress)) * f.qMaxCooldown,
    max: f.qMaxCooldown,
    lockedText: f.gulpingSunray ? 'GULPING' : undefined,
    busyText: handsText,
    busyLeft: handsLeft,
  };
  if (!classic && !f.hasSecondary) return { q, w: null };
  const fastboyCramped = f.warriorId === 'fastboy' && f.sosCrampLeft > 0;
  const w: SkillState = {
    icon: f.wIcon,
    slot: 'W',
    label: f.wShortLabel || f.wName,
    remaining: f.gkShieldUp || f.sunWindArmed || (f.quickStepArmed && !fastboyCramped) || f.gulpingSunray || f.digesting ? 0 : f.wCooldown,
    max: f.wMaxCooldown,
    // Classic: a gated skill (Soul Siphon) is disabled while it can't be armed (digesting, full HP)
    lockedText: classic && !f.gulpingSunray && f.wCooldown <= 0 && f.wGateReason !== null ? skillGateTag(f.wGateReason) : undefined,
    busyText: fastboyCramped ? 'CRAMP' : handsText,
    busyLeft: fastboyCramped ? f.sosCrampLeft : handsLeft,
    busyTone: fastboyCramped ? 'locked' : undefined,
    activeText: fastboyCramped
      ? 'LOCKED'
      : f.gulpingSunray
      ? 'GULPING!'
      : f.digesting
        ? 'DIGESTING'
      : f.gkShieldUp
      ? f.gkParryLeft > 0
        ? `PARRY ${f.gkParryLeft.toFixed(1)}s ×${f.gkParryHitsLeft}`
        : 'RAISED'
      : f.sunWindArmed
        ? f.sunWindLeft > 0
          ? `WIND ${f.sunWindLeft.toFixed(1)}s`
          : 'ARMED'
      : f.quickStepArmed || f.tentacleDeflecting || f.siphonArmed
        ? 'ARMED'
        : f.warriorId === 'boar' && f.hideState === 'up'
        ? 'ARMORED'
        : f.boneWallActive
        ? 'WALL UP'
        : !classic && f.winionActive
          ? 'ON GUARD'
          : undefined,
  };
  return { q, w };
}

function SkillCluster({
  fighter,
  team,
  session,
  classic,
  mobile,
  ultKeyLabel,
  interactive,
  ultPressed,
  lessAnimation,
  tipsLevel,
}: {
  fighter: FighterHud;
  team: Team;
  session: GameSession;
  classic: boolean;
  mobile: boolean;
  ultKeyLabel?: string;
  interactive: boolean;
  ultPressed: boolean;
  lessAnimation: boolean;
  tipsLevel: TipsLevel;
}) {
  const { q, w } = buildSkills(fighter, classic, mobile);
  const input = session.input;
  const tappable = interactive && classic;
  const showAllyStepTip =
    fighter.sosAllyQuickStepActive && shouldShowOverheadTip('ally_buff_helper', tipsLevel);
  const allyStepReady = fighter.sosAllyQuickStepCooldown <= 0.01;
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      {showAllyStepTip && (
        <div
          className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider shadow-md backdrop-blur-md ${
            allyStepReady
              ? 'border-yellow-300/85 bg-cyan-950/90 text-cyan-100 shadow-[0_0_12px_rgba(56,189,248,0.55)]'
              : 'border-sky-400/50 bg-slate-950/85 text-sky-200'
          }`}
          title={`Quick Step Buff from Fastboy's Speed of Sound: auto-blinks ${QUICK_STEP_DODGE_DIST} units out of incoming dodgeable attacks every ${QUICK_STEP_SOS_COOLDOWN_SEC}s and fires a ${VOLT_BALL_SOS_DAMAGE}-dmg ${QUICK_STEP_SHOT_NAME}. Grounded/planted abilities (Mud Puddles, grounded Tangled Yarn Patches, planted Sacred Swords) do not set it off. Your own W stays yours (no shockwave or cramp).`}
        >
          <span aria-hidden="true">⚡</span>
          <span>
            {allyStepReady
              ? mobile
                ? 'QUICK STEP READY'
                : classic
                  ? `QUICK STEP BUFF · AUTO-DODGE + ${VOLT_BALL_SOS_DAMAGE} DMG VOLT (W STAYS YOURS)`
                  : `QUICK STEP BUFF · AUTO-DODGE + ${VOLT_BALL_SOS_DAMAGE} DMG VOLT READY`
              : `QUICK STEP BUFF · RECHARGING ${fighter.sosAllyQuickStepCooldown.toFixed(1)}s`}
          </span>
        </div>
      )}
      <div className="flex shrink-0 items-end gap-1.5">
        <div className="flex flex-col items-center gap-1">
          {w && <SkillBadge skill={w} auto={!classic} mobile={mobile} interactive={tappable} onPress={(p) => input.setTouchAttack('w', p, team)} />}
          <SkillBadge skill={q} auto={!classic} mobile={mobile} interactive={tappable} onPress={(p) => input.setTouchAttack('q', p, team)} />
        </div>
        <UltButton
          fighter={fighter}
          pressed={ultPressed}
          interactive={interactive}
          mobile={mobile}
          keyLabel={ultKeyLabel}
          lessAnimation={lessAnimation}
          onPressChange={(p) => input.setTouchUlt(p, team)}
        />
      </div>
    </div>
  );
}

/* ==========================================================================
   Taunt menu
   ========================================================================== */

/** ⋯ button + popover listing every taunt for the local warrior */
function TauntMenu({
  session,
  fighter,
  team,
  dropUp = false,
}: {
  session: GameSession;
  fighter: FighterHud;
  team: Team;
  dropUp?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const taunts = getWarriorDefinition(fighter.warriorId).taunts;
  const cooling = fighter.tauntCooldown > 0.01;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [open]);
  useBackHandler(open, () => setOpen(false));

  return (
    <div ref={rootRef} className="pointer-events-auto relative">
      <button
        type="button"
        tabIndex={-1}
        title="Taunts (R)"
        aria-label="Taunts"
        aria-expanded={open}
        onClick={blurOnClick(() => setOpen((v) => !v))}
        className={`flex h-9 w-9 items-center justify-center rounded-full border text-sm font-black leading-none text-white backdrop-blur-md shadow-md transition active:scale-90 ${
          open ? 'border-pink-300 bg-pink-600/80' : 'border-white/25 bg-slate-950/85 hover:border-white/45'
        }`}
      >
        <span aria-hidden="true" className="flex gap-0.5">
          <span className="h-1 w-1 rounded-full bg-white" />
          <span className="h-1 w-1 rounded-full bg-white" />
          <span className="h-1 w-1 rounded-full bg-white" />
        </span>
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Taunts"
          className={`settings-pop-in absolute z-40 flex w-44 flex-col gap-1 rounded-2xl border border-white/15 bg-slate-950/92 p-1.5 shadow-2xl backdrop-blur-md ${
            dropUp ? 'bottom-11 left-0' : 'right-0 top-11'
          }`}
        >
          <span className="px-1.5 pt-0.5 text-[9px] font-black uppercase tracking-widest text-pink-300/90">
            Taunts {cooling ? `· ${fighter.tauntCooldown.toFixed(1)}s` : ''}
          </span>
          {taunts.map((line, i) => (
            <button
              key={line}
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={cooling}
              onClick={blurOnClick(() => {
                session.input.requestTaunt(i, team);
                setOpen(false);
              })}
              className="rounded-xl bg-white/8 px-2.5 py-1.5 text-left text-xs font-extrabold text-white transition hover:bg-pink-500/30 active:scale-95 disabled:opacity-40"
            >
              {line}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   Mobile movement pad: wide track, analog thumb drag + full-speed edge tap zones
   ========================================================================== */

/** Fraction of the half-width that maps to full speed: the outer ends act as tap zones */
const PAD_FULL_AT = 0.55;
const PAD_DEAD_ZONE = 0.06;
const PAD_SNAP_TRANSITION = 'transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1)';

/**
 * Pointer position across the pad maps to -1..1: drag the thumb for analog
 * control, or tap / hold either end zone for full speed. All visuals update
 * imperatively via refs: dragging never re-renders React.
 */
function MovementPad({ onMoveX, flipped = false }: { onMoveX: (screenMoveX: number) => void; flipped?: boolean }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const leftZoneRef = useRef<HTMLSpanElement>(null);
  const rightZoneRef = useRef<HTMLSpanElement>(null);
  /** The finger steering: the first one down, until it lifts */
  const activePointerRef = useRef<number | null>(null);
  const onMoveXRef = useRef(onMoveX);
  useEffect(() => {
    onMoveXRef.current = onMoveX;
  }, [onMoveX]);
  // A pad that goes away mid-drag (knocked out, match over) stops steering
  useEffect(
    () => () => {
      if (activePointerRef.current !== null) onMoveXRef.current(0);
    },
    [],
  );

  const paint = (value: number, snapping: boolean) => {
    const el = trackRef.current;
    const knob = knobRef.current;
    if (el && knob) {
      const travel = Math.max(10, el.clientWidth * 0.5 - 30);
      knob.style.transition = snapping ? PAD_SNAP_TRANSITION : 'none';
      knob.style.transform = `translate(calc(-50% + ${(value * travel).toFixed(1)}px), -50%) scale(${activePointerRef.current !== null ? 1.08 : 1})`;
    }
    const lit = (zone: HTMLSpanElement | null, amt: number) => {
      if (!zone) return;
      zone.style.opacity = (0.45 + amt * 0.55).toFixed(2);
      zone.style.boxShadow = amt > 0.95 ? 'inset 0 0 14px rgba(125,211,252,0.85)' : 'none';
    };
    lit(leftZoneRef.current, Math.max(0, -value));
    lit(rightZoneRef.current, Math.max(0, value));
    el?.setAttribute('aria-valuenow', String(Math.round(value * 100)));
  };

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const half = rect.width * 0.5;
    const rawRel = (clientX - (rect.left + half)) / half; // -1..1 across the physical screen
    const rel = flipped ? -rawRel : rawRel;
    const value = Math.abs(rel) < PAD_DEAD_ZONE ? 0 : Math.max(-1, Math.min(1, rel / PAD_FULL_AT));
    paint(value, false);
    onMoveX(value);
  };

  const release = () => {
    activePointerRef.current = null;
    paint(0, true);
    onMoveX(0);
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label="Movement pad"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={0}
      onPointerDown={(e) => {
        e.preventDefault();
        if (activePointerRef.current !== null) return;
        activePointerRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e: PointerEvent<HTMLDivElement>) => {
        if (activePointerRef.current !== e.pointerId) return;
        updateFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        if (activePointerRef.current === e.pointerId) release();
      }}
      onPointerCancel={(e) => {
        if (activePointerRef.current === e.pointerId) release();
      }}
      onLostPointerCapture={(e) => {
        if (activePointerRef.current === e.pointerId) release();
      }}
      className="pointer-events-auto relative h-[58px] w-full touch-none rounded-2xl border border-sky-300/40 bg-slate-950/72 shadow-[inset_0_2px_10px_rgba(0,0,0,0.55),0_6px_18px_rgba(0,0,0,0.35)] backdrop-blur-md select-none"
    >
      {/* Full-speed tap zones */}
      <span
        ref={leftZoneRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-1 left-1 flex w-[26%] items-center justify-center rounded-xl bg-sky-500/25 text-lg font-black text-sky-100"
        style={{ opacity: 0.45 }}
      >
        ◀
      </span>
      <span
        ref={rightZoneRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-1 right-1 flex w-[26%] items-center justify-center rounded-xl bg-sky-500/25 text-lg font-black text-sky-100"
        style={{ opacity: 0.45 }}
      >
        ▶
      </span>
      {/* Groove + center detent */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-[27%] top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/12 shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)]" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/30" />
      {/* Thumb knob */}
      <div
        ref={knobRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 flex h-11 w-11 items-center justify-center rounded-full border border-sky-100/80 bg-gradient-to-b from-sky-300/80 to-sky-600/80 shadow-[0_0_16px_rgba(56,189,248,0.55),inset_0_1px_2px_rgba(255,255,255,0.5)]"
        style={{ transform: 'translate(-50%, -50%)' }}
      >
        <div className="flex gap-0.5">
          <span className="h-3.5 w-0.5 rounded-full bg-white/85" />
          <span className="h-3.5 w-0.5 rounded-full bg-white/85" />
          <span className="h-3.5 w-0.5 rounded-full bg-white/85" />
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   Modals
   ========================================================================== */

function ModalShell({ children, delayed = false }: { children: ReactNode; delayed?: boolean }) {
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/45 px-5 backdrop-blur-[2px]">
      <div
        className={`modal-pop flex w-full max-w-[300px] flex-col items-center gap-3 rounded-3xl border border-white/15 bg-slate-950/90 px-5 py-5 text-center shadow-2xl ${
          delayed ? 'modal-pop-delayed' : ''
        }`}
      >
        {children}
      </div>
    </div>
  );
}

/** Online: the menu is an overlay only, the match keeps running for both players */
function OnlinePauseModal({ session, online }: { session: GameSession; online: OnlineSession }) {
  return (
    <ModalShell>
      <span className="text-[10px] font-black uppercase tracking-[0.25em] text-rose-300">● Live match</span>
      <h2 className="text-2xl font-black italic tracking-tight text-white">Menu</h2>
      <p className="-mt-1 text-xs font-semibold text-slate-300">
        Live match — fight keeps going!
      </p>
      <div className="flex w-full flex-col gap-2 pt-1">
        <button type="button" onClick={blurOnClick(() => session.setPaused(false))} className="menu-btn menu-btn-primary">
          ▶ Resume
        </button>
        <button type="button" onClick={blurOnClick(() => online.leaveToMenu('forfeit'))} className="menu-btn !border-rose-300/40 !bg-rose-900/90">
          🏳️ Forfeit
        </button>
      </div>
    </ModalShell>
  );
}

function PauseModal({ session }: { session: GameSession }) {
  const hasRandom = session.hasRandomPick();
  return (
    <ModalShell>
      <span className="text-[10px] font-black uppercase tracking-[0.25em] text-sky-300">Paused</span>
      <h2 className="text-2xl font-black italic tracking-tight text-white">Take a breather</h2>
      <div className="flex w-full flex-col gap-2 pt-1">
        <button type="button" onClick={blurOnClick(() => session.setPaused(false))} className="menu-btn menu-btn-primary">
          ▶ Resume
        </button>
        <button type="button" onClick={blurOnClick(session.rematch)} className="menu-btn">
          ↻ Restart Match
        </button>
        {hasRandom && (
          <button type="button" onClick={blurOnClick(session.rerollMatch)} className="menu-btn">
            🎲 New Matchup
          </button>
        )}
        <button type="button" onClick={blurOnClick(session.goToSelect)} className="menu-btn">
          🐾 Warrior Select
        </button>
      </div>
    </ModalShell>
  );
}

/** 3D-projected floating taunt speech bubbles, one per fighter slot (imperatively positioned) */
function TauntBubbles({ refs, fighterCount }: { refs?: RefObject<TauntBubbleDomRefs>; fighterCount: number }) {
  return (
    <>
      {Array.from({ length: fighterCount }, (_, slot) => {
        const bubblePalette = getTeamPalette(teamOfSlot(slot));
        return (
          <div
            key={`taunt-bubble-${slot}`}
            ref={(el) => {
              if (refs?.current) {
                refs.current[slot] = el;
              }
            }}
            style={{ opacity: 0, borderColor: bubblePalette.primary, willChange: 'transform, opacity' }}
            className="pointer-events-none absolute left-0 top-0 z-20 flex items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 bg-white px-3 py-1 text-xs font-black tracking-tight text-slate-900 shadow-[0_8px_20px_rgba(0,0,0,0.38)]"
          >
            <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: bubblePalette.primary }} />
            <span data-taunt-text="">I&apos;m a cute kitten!</span>
            <span
              aria-hidden="true"
              style={{ borderColor: bubblePalette.primary }}
              className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 bg-white"
            />
          </div>
        );
      })}
    </>
  );
}

function MatchClockPill({
  timeRemaining,
  low,
  deathmatchActive = false,
}: {
  timeRemaining: number;
  low: boolean;
  deathmatchActive?: boolean;
}) {
  return (
    <div
      className={`flex h-9 items-center gap-1.5 rounded-full border px-3 shadow-md backdrop-blur-md ${
        deathmatchActive
          ? 'border-rose-400/85 bg-rose-950/90 text-rose-100 shadow-[0_0_12px_rgba(244,63,94,0.45)]'
          : low
            ? 'border-red-400/70 bg-red-950/85 text-red-100'
            : 'border-amber-300/40 bg-slate-950/85 text-white'
      }`}
      aria-label={deathmatchActive ? 'Deathmatch overtime' : 'Match time'}
    >
      {deathmatchActive ? (
        <span aria-hidden="true" className="text-xs leading-none">
          💀
        </span>
      ) : (
        <span className={`h-1.5 w-1.5 rounded-full ${low ? 'animate-ping bg-red-400' : 'bg-amber-400 shadow-[0_0_6px_#fbbf24]'}`} />
      )}
      <span className="font-mono text-sm font-black tracking-tight tabular-nums">{formatMatchClock(timeRemaining)}</span>
    </div>
  );
}

const CONTROLLER_TAGS: Record<SlotController, string> = { p1: 'P1', p2: 'P2', ai: 'AI' };

/**
 * Who the 2v2 HUD puts where. The bottom of the screen is the camera's team (the players' side):
 * its lead player (leadSlotOf: P1, or P2 once P1 is down beside them) on the big card with the skill
 * buttons and touch controls, their teammate on a slim card above it. The two enemies sit at the top.
 */
function teamHudLayout(controllers: readonly SlotController[], localTeam: Team, isDown: (slot: FighterId) => boolean) {
  const [first, second] = TEAM_SLOTS[localTeam];
  const p1 = controllers.indexOf('p1');
  const p2 = controllers.indexOf('p2');
  const lead = leadSlotOf(controllers, localTeam, isDown);
  const primarySlot = lead ?? first;
  return {
    /** P1 / P2 for the player on the big card, null when four AIs play */
    leadPlayer: lead === null ? null : controllers[lead] === 'p1' ? ('p1' as const) : ('p2' as const),
    primarySlot,
    mateSlot: primarySlot === first ? second : first,
    enemySlots: TEAM_SLOTS[localTeam === 0 ? 1 : 0],
    /** Both local players are in (one keyboard, split keys) */
    shared: p1 >= 0 && p2 >= 0,
    tags: controllers.map((c) => CONTROLLER_TAGS[c]),
    humanSlots: controllers.flatMap((c, slot) => (c === 'ai' ? [] : [slot])),
  };
}

function teamKeyHint(player: 'p1' | 'p2', shared: boolean, classic: boolean): string {
  if (shared) {
    return classic
      ? 'P1: A/D + Q W E (R taunt) • P2: ←/→ + I O P (U taunt)'
      : 'P1: A/D + E (R taunt) • P2: ←/→ + P (U taunt)';
  }
  if (player === 'p2') {
    return classic ? '←/→ move • I/O skills • P ultimate • U taunt' : '←/→ move • Q & W auto-cast • P ultimate • U taunt';
  }
  return classic
    ? 'A/D or ←/→ move • Q/W skills • Space/E ultimate • R taunt'
    : 'A/D or ←/→ move • Q & W auto-cast • Space/E ultimate • R taunt';
}

/** The 2v2 HUD: both enemies on top, the players' side at the bottom (see teamHudLayout) */
function TeamMatchHud({
  session,
  snapshot,
  inputConfig,
  canPause,
  lessAnimation,
  tipsLevel,
  tauntBubbleRefs,
  overheadRefs,
  paused,
  ended,
}: {
  session: GameSession;
  snapshot: GameStateSnapshot;
  inputConfig: InputConfigSnapshot;
  canPause: boolean;
  lessAnimation: boolean;
  tipsLevel: TipsLevel;
  tauntBubbleRefs?: RefObject<TauntBubbleDomRefs>;
  overheadRefs?: RefObject<OverheadPlateDomRefs>;
  paused: boolean;
  ended: boolean;
}) {
  const { controlMode, localTeam, slotControllers, ultPressedByPlayer } = inputConfig;
  const classic = snapshot.gameplayMode === 'classic';
  const mobile = controlMode !== 'pc';
  const fighterCount = snapshot.fightersHud.length;
  const controllers = slotControllers.slice(0, fighterCount);
  const layout = teamHudLayout(controllers, localTeam, (slot) => snapshot.fightersHud[slot].hp <= 0);
  const { leadPlayer, primarySlot, mateSlot, enemySlots, shared, tags } = layout;
  const primary = snapshot.fightersHud[primarySlot];
  const mate = snapshot.fightersHud[mateSlot];
  const spectate = leadPlayer === null;
  const primaryDown = primary.hp <= 0;
  const playing = !spectate && !primaryDown;
  const lowTime = snapshot.timeRemaining <= 15 && snapshot.phase === 'playing';
  const ultKeyLabel = leadPlayer === 'p2' ? 'P' : shared ? 'E' : 'Space/E';
  const ultPressed = leadPlayer === 'p1' ? ultPressedByPlayer[0] : leadPlayer === 'p2' ? ultPressedByPlayer[1] : false;
  const playersTeam = localPlayersTeamOf(controllers);

  let footerLine: ReactNode = null;
  if (spectate) {
    footerLine = (
      <p className="mx-auto rounded-full border border-white/15 bg-slate-950/75 px-3 py-0.5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-100 backdrop-blur-sm">
        🍿 Spectating • 2v2 AI
      </p>
    );
  } else if ((primaryDown && mate.hp > 0) || (!primaryDown && mate.hp <= 0 && controllers[mateSlot] !== 'ai')) {
    const [down, up] = primaryDown ? [primarySlot, mateSlot] : [mateSlot, primarySlot];
    footerLine = (
      <p className="mx-auto rounded-full border border-red-300/30 bg-slate-950/75 px-3 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] text-red-100 backdrop-blur-sm">
        💀 {tags[down]} is down • {tags[up]} fights on
      </p>
    );
  } else if (!mobile && leadPlayer !== null) {
    footerLine = (
      <p className="mx-auto rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[9px] font-semibold tracking-wide text-slate-200/85 backdrop-blur-sm">
        {teamKeyHint(leadPlayer, shared, classic)}
      </p>
    );
  }

  return (
    <div
      aria-label="Game HUD"
      className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between"
      style={{
        paddingTop: 'max(0.55rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.45rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.6rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.6rem, env(safe-area-inset-right))',
      }}
    >
      <OverheadPlates refs={overheadRefs} ultSlots={layout.humanSlots} fighterCount={fighterCount} tags={tags} showKo />
      <TauntBubbles refs={tauntBubbleRefs} fighterCount={fighterCount} />

      {/* TOP: both enemies (slim cards) · timer, pause, settings, taunts */}
      <header className="relative flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {enemySlots.map((slot) => (
            <FighterCard key={slot} fighter={snapshot.fightersHud[slot]} tag={tags[slot]} placement="top" compact showKo />
          ))}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <MatchClockPill timeRemaining={snapshot.timeRemaining} low={lowTime} deathmatchActive={snapshot.deathmatchActive === true} />
            <button
              type="button"
              tabIndex={-1}
              title="Pause (Esc)"
              aria-label="Pause"
              disabled={!canPause}
              onClick={blurOnClick(session.togglePause)}
              className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-slate-950/85 text-sm font-black text-white shadow-md backdrop-blur-md transition hover:border-white/45 active:scale-90 disabled:opacity-40"
            >
              ⏸
            </button>
            <SettingsButton session={session} />
          </div>
          {playing && <TauntMenu session={session} fighter={primary} team={localTeam} />}
        </div>
      </header>

      {paused && <PauseModal session={session} />}
      {ended && (
        <MatchEndScreen
          session={session}
          online={null}
          snapshot={snapshot}
          localTeam={playersTeam ?? localTeam}
          solo={playersTeam !== null}
        />
      )}

      {/* BOTTOM: teammate (slim) over the lead player's card (+ touch pad) · Q/W/E skill cluster */}
      <footer className="flex flex-col gap-1.5">
        <div className="flex items-end justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <FighterCard fighter={mate} tag={tags[mateSlot]} placement="bottom" compact showKo />
            <FighterCard fighter={primary} tag={tags[primarySlot]} placement="bottom" showKo />
            {mobile && playing && <MovementPad onMoveX={(x) => session.input.setTouchMoveX(x, localTeam)} />}
          </div>
          {!primaryDown && (
            <SkillCluster
              fighter={primary}
              team={localTeam}
              session={session}
              classic={classic}
              mobile={mobile}
              ultKeyLabel={ultKeyLabel}
              interactive={playing}
              ultPressed={ultPressed}
              lessAnimation={lessAnimation}
              tipsLevel={tipsLevel}
            />
          )}
        </div>
        {footerLine}
      </footer>
    </div>
  );
}

const ULT_SLOTS_BOTH: readonly FighterId[] = [0, 1];
const ULT_SLOTS_0: readonly FighterId[] = [0];
const ULT_SLOTS_1: readonly FighterId[] = [1];

export function GameHud({
  session,
  online,
  tauntBubbleRefs,
  overheadRefs,
}: {
  session: GameSession;
  online?: OnlineSession;
  tauntBubbleRefs?: RefObject<TauntBubbleDomRefs>;
  overheadRefs?: RefObject<OverheadPlateDomRefs>;
}) {
  const snapshot = useSyncExternalStore(session.subscribeHud, session.getHudSnapshot);
  const inputConfig = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  const settings = useSyncExternalStore(gameSettings.subscribe, gameSettings.getSnapshot);
  const flow = useSyncExternalStore(session.subscribeFlow, session.getFlow);

  const { controlMode, matchMode, localTeam, ultPressedByTeam } = inputConfig;
  const classic = snapshot.gameplayMode === 'classic';
  const { lessAnimation, tipsLevel } = settings;
  const canPause = flow.phase === 'countdown' || flow.phase === 'playing';

  if (snapshot.fightersHud.length > 2) {
    return (
      <TeamMatchHud
        session={session}
        snapshot={snapshot}
        inputConfig={inputConfig}
        canPause={canPause}
        lessAnimation={lessAnimation}
        tipsLevel={tipsLevel}
        tauntBubbleRefs={tauntBubbleRefs}
        overheadRefs={overheadRefs}
        paused={flow.paused}
        ended={flow.phase === 'ended'}
      />
    );
  }

  const opponentTeam: Team = localTeam === 0 ? 1 : 0;

  const localFighter = snapshot.fightersHud[localTeam];
  const opponentFighter = snapshot.fightersHud[opponentTeam];

  const lowTime = snapshot.timeRemaining <= 15 && snapshot.phase === 'playing';

  const spectate = matchMode === 'aivai';
  const mobile = controlMode !== 'pc';
  const mobileLocal2p = mobile && matchMode === 'local2p';
  const onlineLink = matchMode === 'online' && online ? online : null;
  /** You vs one rival (AI or online): keyboard scheme, Victory / Defeat wording */
  const soloLike = matchMode === 'solo' || onlineLink !== null;
  const { duelControllers } = inputConfig;
  /** Local 2P: who plays a side (P1 or P2, either way round) */
  const sideTag = (team: Team) => (duelControllers[team] === 'p2' ? 'P2' : 'P1');
  const opponentTag = spectate ? 'AI' : onlineLink ? 'RIVAL' : matchMode === 'local2p' ? sideTag(opponentTeam) : 'AI';
  const localTag = spectate ? 'AI' : matchMode === 'local2p' ? sideTag(localTeam) : 'YOU';
  /** P2 alone against the AI plays P2's own keys */
  const soloP2 = matchMode === 'solo' && duelControllers[localTeam] === 'p2';

  const keyHint = soloP2
    ? teamKeyHint('p2', false, classic)
    : classic
    ? soloLike
      ? `A/D or ←/→ move • Q/W skills • Space/E ${localFighter.ultName} • R taunt`
      : 'P1: A/D + Q W E (R taunt) • P2: ←/→ + I O P (U taunt)'
    : soloLike
      ? localFighter.sunrayActive
        ? localFighter.sunrayCanCancel
          ? 'Sunray: A/D or ←/→ steers • Space/E cancels'
          : 'Sunray: A/D or ←/→ steers the beam'
        : 'A/D or ←/→ move • Q & W auto-cast • Space/E ultimate • R taunt'
      : 'P1: A/D + E • P2: ←/→ + P';

  return (
    <div
      aria-label="Game HUD"
      className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between"
      style={{
        paddingTop: 'max(0.55rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.45rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.6rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.6rem, env(safe-area-inset-right))',
      }}
    >
      {/* 3D-projected overhead HP plates (imperatively positioned, no re-renders) */}
      <OverheadPlates refs={overheadRefs} ultSlots={matchMode === 'local2p' ? ULT_SLOTS_BOTH : localTeam === 0 ? ULT_SLOTS_0 : ULT_SLOTS_1} />

      <TauntBubbles refs={tauntBubbleRefs} fighterCount={2} />

      {/* TOP BAR: flipped P2 touch HUD in mobile Local 2P, or opponent card + utilities */}
      {mobileLocal2p ? (
        <>
          <header className="flex rotate-180 flex-col gap-1.5">
            <div className="flex items-end justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex items-center gap-1.5">
                  <FighterCard fighter={opponentFighter} tag={opponentTag} placement="bottom" />
                  <TauntMenu session={session} fighter={opponentFighter} team={opponentTeam} dropUp />
                </div>
                <MovementPad flipped onMoveX={(x) => session.input.setTouchMoveX(x, opponentTeam)} />
              </div>
              <SkillCluster
                fighter={opponentFighter}
                team={opponentTeam}
                session={session}
                classic={classic}
                mobile={mobile}
                interactive
                ultPressed={ultPressedByTeam[opponentTeam]}
                lessAnimation={lessAnimation}
                tipsLevel={tipsLevel}
              />
            </div>
          </header>

          {/* Midline utility controls (timer + pause + settings) out of both players' thumb zones */}
          <div className="pointer-events-none absolute right-2 top-1/2 z-20 flex -translate-y-1/2 flex-col items-end gap-1.5">
            <div
              className={`flex h-7 items-center gap-1.5 rounded-full border px-2.5 shadow-md backdrop-blur-md ${
                snapshot.deathmatchActive
                  ? 'border-rose-400/85 bg-rose-950/90 text-rose-100 shadow-[0_0_12px_rgba(244,63,94,0.45)]'
                  : lowTime
                    ? 'border-red-400/70 bg-red-950/85 text-red-100'
                    : 'border-amber-300/40 bg-slate-950/85 text-white'
              }`}
              aria-label={snapshot.deathmatchActive ? 'Deathmatch overtime' : 'Match time'}
            >
              {snapshot.deathmatchActive ? (
                <span aria-hidden="true" className="text-[11px] leading-none">
                  💀
                </span>
              ) : (
                <span className={`h-1.5 w-1.5 rounded-full ${lowTime ? 'animate-ping bg-red-400' : 'bg-amber-400 shadow-[0_0_6px_#fbbf24]'}`} />
              )}
              <span className="font-mono text-xs font-black tracking-tight tabular-nums">{formatMatchClock(snapshot.timeRemaining)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                title="Pause (Esc)"
                aria-label="Pause"
                disabled={!canPause}
                onClick={blurOnClick(session.togglePause)}
                className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-slate-950/85 text-sm font-black text-white shadow-md backdrop-blur-md transition hover:border-white/45 active:scale-90 disabled:opacity-40"
              >
                ⏸
              </button>
              <SettingsButton session={session} placement="beside" />
            </div>
          </div>
        </>
      ) : (
        <header className="relative flex items-start justify-between gap-2">
          <FighterCard fighter={opponentFighter} tag={opponentTag} placement="top" />

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5">
              <MatchClockPill timeRemaining={snapshot.timeRemaining} low={lowTime} deathmatchActive={snapshot.deathmatchActive === true} />
              <button
                type="button"
                tabIndex={-1}
                title={onlineLink ? 'Menu (Esc) · the match keeps running' : 'Pause (Esc)'}
                aria-label={onlineLink ? 'Menu' : 'Pause'}
                disabled={!canPause}
                onClick={blurOnClick(session.togglePause)}
                className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-slate-950/85 text-sm font-black text-white shadow-md backdrop-blur-md transition hover:border-white/45 active:scale-90 disabled:opacity-40"
              >
                ⏸
              </button>
              <SettingsButton session={session} />
            </div>
            {(onlineLink || !spectate) && (
              <div className="flex items-center gap-1.5">
                {onlineLink && <PingBadge online={onlineLink} />}
                {!spectate && <TauntMenu session={session} fighter={localFighter} team={localTeam} />}
              </div>
            )}
          </div>
        </header>
      )}

      {flow.paused && (onlineLink ? <OnlinePauseModal session={session} online={onlineLink} /> : <PauseModal session={session} />)}
      {flow.phase === 'ended' && (
        <MatchEndScreen
          session={session}
          online={onlineLink}
          snapshot={snapshot}
          localTeam={localTeam}
          solo={soloLike}
        />
      )}

      {/* BOTTOM: player card (+ mobile movement pad) left · Q/W/E skill cluster right */}
      <footer className="flex flex-col gap-1.5">
        <div className="flex items-end justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <FighterCard fighter={localFighter} tag={localTag} placement="bottom" />
            {mobile && !spectate && <MovementPad onMoveX={(x) => session.input.setTouchMoveX(x, localTeam)} />}
          </div>
          <SkillCluster
            fighter={localFighter}
            team={localTeam}
            session={session}
            classic={classic}
            mobile={mobile}
            ultKeyLabel={matchMode === 'local2p' ? (sideTag(localTeam) === 'P2' ? 'P' : 'E') : soloP2 ? 'P' : 'Space/E'}
            interactive={!spectate}
            ultPressed={ultPressedByTeam[localTeam]}
            lessAnimation={lessAnimation}
            tipsLevel={tipsLevel}
          />
        </div>

        {spectate ? (
          <p className="mx-auto rounded-full border border-white/15 bg-slate-950/75 px-3 py-0.5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-100 backdrop-blur-sm">
            🍿 Spectating • AI vs AI
          </p>
        ) : (
          !mobile && (
            <p className="mx-auto rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[9px] font-semibold tracking-wide text-slate-200/85 backdrop-blur-sm">
              {keyHint}
            </p>
          )
        )}
      </footer>
    </div>
  );
}
