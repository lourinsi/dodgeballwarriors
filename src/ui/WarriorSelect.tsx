import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { soundManager } from '../audio/soundManager';
import { CLASSIC_ATTACK_COOLDOWN, getTeamPalette } from '../engine/constants';
import {
  TEAM_CONTROLLER_PRESETS,
  TEAM_SLOTS,
  controllersToSlots,
  lineupToSlots,
  teammateSlotOf,
  teamOfSlot,
  validateTeamLineup,
  type TeamControllerPreset,
} from '../engine/teams';
import type {
  AiDifficulty,
  AttackType,
  FighterId,
  GameplayMode,
  MatchFormat,
  SlotController,
  Team,
  WarriorDefinition,
} from '../engine/types';
import { WARRIOR_ROSTER, getWarriorDefinition } from '../engine/warriors/registry';
import type { GameSession } from '../game/session';
import { ATTACK_TYPE_META, getWarriorMeta, isWarriorUnlocked, speedIcon } from '../game/warriorMeta';
import type { OnlineSession, OnlineView } from '../net/onlineSession';
import { dragTurntable, hoverTurntable, turntable } from '../scene/turntable';
import { blurOnClick } from './controls';
import { PingBadge } from './onlineWidgets';

const DIFFICULTIES: readonly { id: AiDifficulty; label: string; icon: string }[] = [
  { id: 'chill', label: 'Chill', icon: '😌' },
  { id: 'normal', label: 'Normal', icon: '🙂' },
  { id: 'sweaty', label: 'Sweaty', icon: '🥵' },
  { id: 'perfect', label: 'Perfect', icon: '💯' },
];

const COMBAT_MODES: readonly { id: GameplayMode; label: string; hint: string }[] = [
  { id: 'standard', label: 'Auto', hint: 'Auto + Ult' },
  { id: 'classic', label: 'Classic', hint: 'Manual QWE' },
];

type Side = 'p1' | 'p2';

const MATCH_FORMATS: readonly { id: MatchFormat; label: string }[] = [
  { id: '1v1', label: '1v1' },
  { id: '2v2', label: '2v2' },
];

/** Offline: a 1v1 duel or a 2v2 team battle */
function FormatToggle({ session, format }: { session: GameSession; format: MatchFormat }) {
  return (
    <div role="radiogroup" aria-label="Match format" className="flex gap-0.5 rounded-full border border-white/20 bg-slate-950/85 p-0.5 shadow-md">
      {MATCH_FORMATS.map((f) => (
        <button
          key={f.id}
          type="button"
          role="radio"
          aria-checked={format === f.id}
          tabIndex={-1}
          onClick={blurOnClick(() => {
            if (format === f.id) return;
            soundManager.playUiClick();
            session.setMatchFormat(f.id);
          })}
          className={`rounded-full px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider transition active:scale-95 ${
            format === f.id ? 'bg-sky-400 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

interface KitCard {
  key: 'Q' | 'W' | 'E';
  name: string;
  shortName: string;
  icon: string;
  cdLabel: string;
  tags: readonly AttackType[];
  toggle?: boolean;
  blurb: string;
}

function mobileSkillTitle(name: string): string {
  if (name === 'Hellfire Firestorm') return 'Hellfire';
  if (name === 'Summon Mr. Eyeball') return 'Mr. Eyeball';
  return name;
}

function formatCd(sec: number): string {
  return `${Number.isInteger(sec) ? sec.toFixed(1) : Number(sec.toFixed(2))}s`;
}

/** Q / W / E rows: icon, name, cooldown + type chips and short flavor blurb */
function kitCards(warrior: WarriorDefinition, classic: boolean): KitCard[] {
  const meta = getWarriorMeta(warrior.id);
  const w = warrior.secondary;
  const qCd = classic && !w ? (warrior.classicQCooldown ?? CLASSIC_ATTACK_COOLDOWN) : warrior.attackInterval;
  const wCd = w ? w.maxCooldown : (warrior.classicWCooldown ?? CLASSIC_ATTACK_COOLDOWN);
  const qName = warrior.primary?.name ?? warrior.innate.name;
  const wFallback = warrior.classicSecondary?.name ?? 'Quick Toss';

  return [
    {
      key: 'Q',
      name: qName,
      shortName: mobileSkillTitle(qName),
      icon: meta.qIcon,
      cdLabel: formatCd(qCd),
      tags: [warrior.primary?.attackType ?? 'projectile', ...(warrior.primary?.extraTags ?? [])],
      blurb: meta.blurbs.q,
    },
    w
      ? {
          key: 'W',
          name: w.name,
          shortName: mobileSkillTitle(w.name),
          icon: w.icon,
          cdLabel: formatCd(wCd),
          tags: [w.attackType, ...(w.extraTags ?? [])],
          toggle: w.toggle === true,
          blurb: meta.blurbs.w,
        }
      : {
          key: 'W',
          name: wFallback,
          shortName: mobileSkillTitle(wFallback),
          icon: '🧶',
          cdLabel: classic ? formatCd(wCd) : 'Classic',
          tags: ['projectile'],
          blurb: meta.blurbs.w,
        },
    {
      key: 'E',
      name: warrior.ultimate.name,
      shortName: mobileSkillTitle(warrior.ultimate.name),
      icon: warrior.ultimate.icon ?? '🐾',
      cdLabel: formatCd(warrior.ultimate.maxCooldown),
      tags: [warrior.ultimate.attackType, ...(warrior.ultimate.extraTags ?? [])],
      toggle: warrior.ultimate.toggle === true,
      blurb: meta.blurbs.e,
    },
  ];
}

/** Team-tinted side-by-side Skills Panel for one fighter (or Random / Waiting state) */
function SkillsPanel({
  team,
  warriorId,
  random,
  classic,
}: {
  team: Team;
  warriorId: string | null;
  random: boolean;
  classic: boolean;
}) {
  const palette = getTeamPalette(team);

  if (random || !warriorId) {
    return (
      <div
        className="flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border px-3 py-4 text-center backdrop-blur-md"
        style={{
          borderColor: `${palette.primary}66`,
          background: `linear-gradient(180deg, ${palette.primary}1f 0%, rgba(7,11,20,0.92) 45%, rgba(2,6,23,0.96) 100%)`,
          boxShadow: `inset 0 1px 0 ${palette.light}33, 0 8px 20px rgba(0,0,0,0.45)`,
        }}
      >
        <span
          aria-hidden="true"
          className="flex h-12 w-12 items-center justify-center rounded-2xl border text-2xl"
          style={{
            borderColor: `${palette.light}66`,
            background: `radial-gradient(circle at 35% 30%, ${palette.primary}55, rgba(15,23,42,0.95) 80%)`,
            boxShadow: `0 0 18px ${palette.glow}55`,
          }}
        >
          {random ? '❓' : '⏳'}
        </span>
        <p className="text-xs font-black uppercase tracking-wider" style={{ color: palette.light }}>
          {random ? 'Random Skills' : 'Waiting for Rival…'}
        </p>
        <p className="text-[10px] font-semibold leading-snug text-slate-300/85">
          {random ? 'Surprise warrior rolled when the fight starts!' : 'Opponent is still connecting…'}
        </p>
      </div>
    );
  }

  const warrior = getWarriorDefinition(warriorId);
  const cards = kitCards(warrior, classic);

  return (
    <div
      className="flex min-w-0 flex-col rounded-2xl border px-2 py-1 backdrop-blur-md sm:px-2.5 sm:py-1.5"
      style={{
        borderColor: `${palette.primary}70`,
        background: `linear-gradient(180deg, ${palette.primary}24 0%, rgba(10,16,30,0.93) 34%, rgba(4,8,18,0.96) 100%)`,
        boxShadow: `inset 0 1px 0 ${palette.light}38, 0 8px 20px rgba(0,0,0,0.45)`,
      }}
    >
      {/* Panel header */}
      <div className="mb-1 border-b border-white/10 pb-0.5 text-center">
        <h3
          className="truncate text-[11px] font-black uppercase leading-tight tracking-wide sm:text-[12.5px]"
          style={{ color: palette.light, textShadow: `0 0 12px ${palette.glow}66` }}
        >
          {warrior.name} Skills
        </h3>
      </div>

      {/* Q / W / E rows */}
      <div className="flex flex-col gap-1">
        {cards.map((c) => {
          const isUlt = c.key === 'E';
          return (
            <div key={c.key} className="flex min-w-0 items-start gap-1.5">
              {/* Glowing rounded-square skill icon */}
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-[15px] sm:h-8 sm:w-8 sm:rounded-xl sm:text-[17px]"
                style={
                  isUlt
                    ? {
                        borderColor: 'rgba(253, 224, 71, 0.75)',
                        background: 'radial-gradient(circle at 35% 28%, rgba(251,191,36,0.38), rgba(15,23,42,0.95) 80%)',
                        boxShadow: '0 0 10px rgba(251, 191, 36, 0.4), inset 0 1px 0 rgba(255,255,255,0.35)',
                      }
                    : {
                        borderColor: `${palette.light}66`,
                        background: `radial-gradient(circle at 35% 28%, ${palette.primary}4d, rgba(15,23,42,0.95) 82%)`,
                        boxShadow: `0 0 8px ${palette.glow}33, inset 0 1px 0 rgba(255,255,255,0.22)`,
                      }
                }
              >
                {c.icon}
              </span>

              <div className="min-w-0 flex-1">
                {/* [Q] SKILL NAME */}
                <p className="truncate text-[10px] font-black uppercase leading-tight text-white sm:text-[11px]">
                  <span style={{ color: isUlt ? '#fde047' : palette.light }}>[{c.key}]</span>{' '}
                  <span className="sm:hidden">{c.shortName}</span>
                  <span className="hidden sm:inline">{c.name}</span>
                </p>

                {/* Stat / type / toggle pills */}
                <div className="mt-0.5 flex flex-wrap items-center gap-1">
                  <span className="rounded border border-white/12 bg-slate-950/80 px-1 py-px text-[7.5px] font-extrabold leading-none text-slate-200/90">
                    {c.cdLabel}
                  </span>
                  {c.tags.map((tag) => {
                    const type = ATTACK_TYPE_META[tag];
                    return (
                      <span key={tag} className={`rounded border px-1 py-px text-[7.5px] font-extrabold leading-none ${type.className}`}>
                        {type.icon} {type.label}
                      </span>
                    );
                  })}
                  {c.toggle && (
                    <span className="rounded border border-cyan-300/45 bg-cyan-400/15 px-1 py-px text-[7.5px] font-extrabold leading-none text-cyan-200">
                      🔄 Toggle
                    </span>
                  )}
                </div>

                {/* Short funny blurb */}
                <p className="mt-0.5 text-[9px] font-semibold leading-[1.18] text-slate-300/92 sm:text-[9.5px]">{c.blurb}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface SideInfo {
  team: Team;
  label: string;
  avatar: string;
  warriorId: string | null;
  random: boolean;
  editable: boolean;
  ready: boolean;
}

/** Player badge + name + tagline + stat chips for one half of the versus header */
function SideHeader({
  info,
  active,
  onSelect,
  onHover,
}: {
  info: SideInfo;
  active: boolean;
  onSelect?: () => void;
  onHover?: (hovered: boolean) => void;
}) {
  const palette = getTeamPalette(info.team);
  const warrior = info.warriorId ? getWarriorDefinition(info.warriorId) : null;
  const meta = info.warriorId ? getWarriorMeta(info.warriorId) : null;
  const name = info.random ? 'Random' : (warrior?.name ?? 'Choosing…');
  return (
    <button
      type="button"
      tabIndex={-1}
      disabled={!onSelect}
      onClick={onSelect ? blurOnClick(onSelect) : undefined}
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      aria-pressed={active}
      aria-label={`${info.label}: ${name}`}
      className={`flex min-w-0 flex-1 flex-col items-center rounded-2xl px-1 py-0.5 text-center transition ${
        onSelect ? 'cursor-pointer hover:bg-white/5 active:scale-[0.98]' : ''
      }`}
    >
      <span
        className={`flex items-center gap-1.5 rounded-full border-2 py-0.5 pl-0.5 pr-3 text-[10.5px] font-black uppercase tracking-wider transition ${
          active ? 'shadow-[0_0_16px_var(--glow)]' : 'opacity-80'
        }`}
        style={{ borderColor: palette.primary, background: `${palette.primary}2e`, color: palette.light, ['--glow' as string]: palette.glow }}
      >
        <span
          aria-hidden="true"
          className="flex h-5 w-5 items-center justify-center rounded-full text-xs"
          style={{ background: `radial-gradient(circle at 35% 30%, ${palette.light}, ${palette.primary} 70%)` }}
        >
          {info.avatar}
        </span>
        {info.label}
      </span>
      <h2
        className={`select-title mt-0.5 w-full truncate font-black uppercase leading-none text-white ${
          name.length > 10 ? 'text-[18px] sm:text-[21px]' : name.length > 7 ? 'text-[22px] sm:text-[25px]' : 'text-[26px] sm:text-[28px]'
        }`}
      >
        {name}
      </h2>
      <p className="mt-0.5 w-full truncate text-[9.5px] font-semibold text-slate-300/85">
        {info.random ? 'Random every match' : (meta?.tagline ?? ' ')}
      </p>
      {warrior && meta && !info.random ? (
        <div className="mt-0.5 flex flex-wrap justify-center gap-1">
          <span className="stat-badge">
            {meta.role.icon} {meta.role.label}
          </span>
          {meta.secondaryRole && (
            <span className="stat-badge">
              {meta.secondaryRole.icon} {meta.secondaryRole.label}
            </span>
          )}
          <span className="stat-badge">
            {speedIcon(meta.speedLabel)} {meta.speedLabel}
          </span>
        </div>
      ) : (
        <div className="mt-0.5 flex justify-center">
          <span className="stat-badge">🎲 Any warrior</span>
        </div>
      )}
    </button>
  );
}

/** One pedestal's drag-to-spin zone (a tap without dragging picks that side) */
function SpinZone({
  team,
  side,
  active = false,
  random = false,
  onTap,
  onHover,
  label,
}: {
  team: Team;
  side: Side;
  active?: boolean;
  random?: boolean;
  onTap?: () => void;
  onHover?: (hovered: boolean) => void;
  label: string;
}) {
  const dragRef = useRef<{ id: number; x: number; t: number; moved: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    dragRef.current = { id: e.pointerId, x: e.clientX, t: performance.now(), moved: 0 };
    turntable.dragging[team] = true;
    turntable.velocity[team] = 0;
    onHover?.(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const now = performance.now();
    dragTurntable(team, e.clientX - d.x, (now - d.t) / 1000);
    d.moved += Math.abs(e.clientX - d.x);
    d.x = e.clientX;
    d.t = now;
  };
  const onEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (d?.id !== e.pointerId) return;
    dragRef.current = null;
    turntable.dragging[team] = false;
    turntable.velocity[team] = Math.max(-9, Math.min(9, turntable.velocity[team]));
    if (e.type === 'pointerup' && d.moved < 12) onTap?.();
    if (e.pointerType !== 'mouse') onHover?.(false);
  };
  return (
    <div
      aria-label={label}
      className={`pointer-events-auto relative -mt-1 flex flex-1 touch-none select-none items-end justify-center rounded-2xl pb-1 pt-1 transition-colors ${
        onTap ? 'cursor-pointer hover:bg-white/[0.04]' : ''
      } ${active ? 'ring-1 ring-inset ring-white/15' : ''} ${side === 'p1' ? 'select-glow-left' : 'select-glow-right'}`}
      style={{ ['--glow' as string]: getTeamPalette(team).glow }}
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onEnd}
      onPointerCancel={(e) => {
        onEnd(e);
        onHover?.(false);
      }}
      onLostPointerCapture={onEnd}
    >
      {random && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center pb-5"
        >
          <span
            className="select-title text-[72px] font-black leading-none text-white/90 transition-transform"
            style={{
              textShadow: `0 0 28px ${getTeamPalette(team).glow}, 0 6px 18px rgba(0,0,0,0.85)`,
            }}
          >
            ?
          </span>
        </div>
      )}
      <span className="rounded-full border border-white/10 bg-slate-950/65 px-2.5 py-0.5 text-[9.5px] font-bold text-slate-200/85">
        {random ? '🎲 random' : '⟲ drag to spin'}
      </span>
    </div>
  );
}

/** Online: the (host-chosen) Auto / Classic mode in a slim inline bar */
function OnlineModePicker({ online, view }: { online: OnlineSession; view: OnlineView }) {
  if (view.role !== 'host') {
    return (
      <div className="flex items-center justify-center gap-2 pt-0.5">
        <span className="text-[9.5px] font-black uppercase tracking-widest text-slate-400">Combat Mode</span>
        <span className="rounded-full bg-sky-500 px-2.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-slate-950">
          {view.combatMode === 'classic' ? 'Classic' : 'Auto'} (Host)
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-[9.5px] font-black uppercase tracking-wider text-slate-400">Combat Mode</span>
      <div
        role="radiogroup"
        aria-label="Combat mode (you are the host)"
        className="flex flex-1 gap-1 rounded-full border border-white/12 bg-slate-950/85 p-0.5"
      >
        {COMBAT_MODES.map((g) => (
          <button
            key={g.id}
            type="button"
            role="radio"
            aria-checked={view.combatMode === g.id}
            tabIndex={-1}
            onClick={blurOnClick(() => online.setCombatMode(g.id))}
            className={`flex flex-1 items-center justify-center gap-1 rounded-full py-0.5 text-[10px] font-black transition active:scale-95 ${
              view.combatMode === g.id ? 'bg-white text-slate-950 shadow' : 'text-slate-200/85 hover:text-white'
            }`}
          >
            <span>{g.label}</span>
            <span className="text-[8.5px] font-bold opacity-70">· {g.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Team-tinted READY / LOCKED IN toggle button at the bottom corners */
function ReadyButton({
  team,
  ready,
  disabled,
  onToggle,
  caption,
}: {
  team: Team;
  ready: boolean;
  disabled?: boolean;
  onToggle?: () => void;
  caption?: string;
}) {
  const palette = getTeamPalette(team);
  return (
    <button
      type="button"
      tabIndex={-1}
      disabled={disabled || !onToggle}
      aria-pressed={ready}
      onClick={onToggle ? blurOnClick(onToggle) : undefined}
      className="ready-btn flex min-w-0 flex-col items-center justify-center rounded-2xl border-2 py-1.5 transition hover:brightness-110 active:translate-y-0.5"
      style={{
        borderColor: ready ? palette.light : `${palette.light}66`,
        background: ready
          ? `linear-gradient(180deg, ${palette.light} 0%, ${palette.primary} 100%)`
          : `linear-gradient(180deg, ${palette.primary}cc 0%, ${palette.dark}ee 100%)`,
        boxShadow: ready
          ? `0 4px 0 ${palette.dark}, 0 0 18px ${palette.glow}99`
          : `0 4px 0 rgba(2,6,23,0.92), inset 0 1px 0 ${palette.light}44`,
      }}
    >
      <span className="text-[17px] font-black italic leading-none tracking-wide text-white drop-shadow">
        {ready ? 'READY' : 'READY?'}
      </span>
      <span className={`mt-0.5 text-[8.5px] font-black uppercase tracking-widest ${ready ? 'text-white/90' : 'text-white/75'}`}>
        {caption ?? (ready ? 'Locked in' : 'Tap to lock')}
      </span>
    </button>
  );
}

/**
 * 1v1 Warrior Select over the persistent 3D arena:
 * - Top: Title + Versus Header (left pick vs right pick)
 * - Upper-Middle: 3D pedestals with drag-to-spin & hover taunt
 * - Lower-Middle: 2-column side-by-side Skills Panels (full Q / W / E comparison)
 * - Bottom Tray: Tabbed "CHOOSE WARRIOR" dock with 5x2 roster grid + inline AI Difficulty
 * - Footer: Team-tinted READY? · FIGHT! / WATCH! · READY?
 */
export function WarriorSelect({ session, online }: { session: GameSession; online?: OnlineSession }) {
  const { matchMode, matchFormat } = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  // Online play is always a 1v1
  if (matchFormat === '2v2' && matchMode !== 'online') return <TeamWarriorSelect session={session} />;
  return <DuelWarriorSelect session={session} online={online} />;
}

function DuelWarriorSelect({ session, online }: { session: GameSession; online?: OnlineSession }) {
  const roster = useSyncExternalStore(session.subscribeRoster, session.getRoster);
  const { localTeam, matchMode, aiDifficulty, gameplayMode } = useSyncExternalStore(
    session.input.subscribe,
    session.input.getConfig,
  );
  const opponentChoice = useSyncExternalStore(session.subscribeRoster, session.getOpponentChoice);
  const playerRandom = useSyncExternalStore(session.subscribeRoster, session.getPlayerRandom);
  const onlineView = useSyncExternalStore(online?.subscribe ?? noopSubscribe, online?.getView ?? nullView);

  const opponentTeam: Team = localTeam === 0 ? 1 : 0;
  const spectate = matchMode === 'aivai';
  const isOnline = matchMode === 'online' && online !== undefined && onlineView !== null;
  const vsAi = !isOnline && (matchMode === 'solo' || matchMode === 'aivai');
  const classic = gameplayMode === 'classic';

  const [active, setActive] = useState<Side>('p1');
  const [locks, setLocks] = useState<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });

  const p1Id = roster[localTeam];
  const p2Id = isOnline ? onlineView.opponentWarrior : roster[opponentTeam];
  const p1: SideInfo = {
    team: localTeam,
    label: spectate ? `${getTeamPalette(localTeam).shortLabel} AI` : isOnline || matchMode === 'solo' || vsAi ? 'You' : 'Player 1',
    avatar: spectate ? '🤖' : '🙂',
    warriorId: p1Id,
    random: playerRandom && !isOnline,
    editable: !(isOnline && onlineView.localReady),
    ready: isOnline ? onlineView.localReady : locks.p1,
  };
  const p2: SideInfo = {
    team: opponentTeam,
    label: spectate ? `${getTeamPalette(opponentTeam).shortLabel} AI` : isOnline ? 'Rival' : vsAi ? 'AI' : 'Player 2',
    avatar: isOnline ? '🌐' : vsAi ? '🤖' : '😎',
    warriorId: p2Id,
    random: vsAi && opponentChoice === 'random',
    editable: !isOnline,
    ready: isOnline ? onlineView.opponentReady : locks.p2,
  };
  const activeSide: Side = isOnline ? 'p1' : active;
  const activeInfo = activeSide === 'p1' ? p1 : p2;
  const activeLocked = !isOnline && locks[activeSide];

  const p1Unlocked = isWarriorUnlocked(p1Id);

  const pickSide = (side: Side) => {
    if (isOnline || side === activeSide) return;
    soundManager.playUiClick();
    setActive(side);
  };

  const pickWarrior = (id: string) => {
    if (activeLocked || !activeInfo.editable) return;
    if (activeSide === 'p1') session.choosePlayerWarrior(id);
    else session.chooseOpponentWarrior(id);
  };
  const pickRandom = () => {
    if (activeLocked || !activeInfo.editable) return;
    if (activeSide === 'p1') session.rollRandomPlayer();
    else session.rollRandomOpponent();
  };

  const toggleLock = (side: Side) => {
    soundManager.playUiClick();
    const next = { ...locks, [side]: !locks[side] };
    setLocks(next);
    if (next[side]) {
      const other: Side = side === 'p1' ? 'p2' : 'p1';
      if (!next[other]) setActive(other);
    } else {
      setActive(side);
    }
  };

  const startFight = () => {
    if (!p1Unlocked) return;
    if (!isWarriorUnlocked(roster[opponentTeam])) session.setWarrior(opponentTeam, 'cat');
    soundManager.playUiClick();
    session.startMatch();
  };

  const modeLabel = isOnline
    ? `Online PvP · ${onlineView.roomCode ? `Room ${onlineView.roomCode}` : 'Quick Match'} · ${onlineView.role === 'host' ? 'Host' : 'Guest'}`
    : spectate
      ? 'AI vs AI · Spectate'
      : vsAi
        ? 'Solo vs AI'
        : 'Local VS';

  const activeColor = getTeamPalette(activeInfo.team);
  const setHover = (team: Team, hovered: boolean) => {
    turntable.hovered[team] = hovered;
  };
  /** P1 / P2 badges on a roster tile, in the side's team color (null = not that side's pick) */
  const duelBadges = (p1Color: string | null, p2Color: string | null): TileBadge[] => {
    const badges: TileBadge[] = [];
    if (p1Color) badges.push({ key: 'p1', label: 'P1', color: p1Color, ariaLabel: 'Switch to P1', onPick: isOnline ? undefined : () => pickSide('p1') });
    if (p2Color) badges.push({ key: 'p2', label: 'P2', color: p2Color, ariaLabel: 'Switch to P2', onPick: isOnline ? undefined : () => pickSide('p2') });
    return badges;
  };

  useEffect(() => {
    turntable.activeTeam = isOnline ? null : activeInfo.team;
  }, [isOnline, activeInfo.team]);

  useEffect(() => {
    turntable.random =
      localTeam === 0 ? [p1.random, p2.random] : [p2.random, p1.random];
  }, [localTeam, p1.random, p2.random]);

  useEffect(() => {
    return () => {
      turntable.activeTeam = null;
      turntable.hovered = [false, false];
      turntable.random = [false, false];
    };
  }, []);

  return (
    <div
      className="screen-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col"
      style={{
        paddingTop: 'max(0.45rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.55rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.55rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(180deg, rgba(7,11,20,0.92) 0%, rgba(7,11,20,0.45) 18%, rgba(7,11,20,0) 26%, rgba(7,11,20,0) 45%, rgba(7,11,20,0.72) 53%, rgba(7,11,20,0.95) 100%)',
      }}
    >
      {/* ---------------- Title bar ---------------- */}
      <header className="pointer-events-auto relative flex items-center justify-center">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Back"
          onClick={blurOnClick(isOnline ? online.leaveToLobby : session.goToMenu)}
          className="absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-slate-950/85 text-base font-black text-white shadow-md transition active:scale-90"
        >
          ←
        </button>
        <div className="flex flex-col items-center">
          <h1 className="select-title text-[20px] font-black uppercase leading-none tracking-tight text-white sm:text-[22px]">
            Warrior Select
          </h1>
          {vsAi ? (
            <div role="radiogroup" aria-label="Solo mode" className="mt-1 flex gap-0.5 rounded-full border border-white/20 bg-slate-950/80 p-0.5">
              {(
                [
                  { id: 'solo', label: '🤖 Player vs AI' },
                  { id: 'aivai', label: '🍿 AI vs AI' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={matchMode === m.id}
                  tabIndex={-1}
                  onClick={blurOnClick(() => session.input.setMatchMode(m.id))}
                  className={`rounded-full px-2.5 py-0.5 text-[8.5px] font-black uppercase tracking-wider transition active:scale-95 ${
                    matchMode === m.id ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="mt-1 rounded-full border border-white/20 bg-slate-950/70 px-3 py-0.5 text-[8.5px] font-black uppercase tracking-[0.18em] text-slate-300">
              {modeLabel}
            </span>
          )}
        </div>
        {isOnline ? (
          <div className="absolute right-0 top-0">
            <PingBadge online={online} />
          </div>
        ) : (
          <div className="absolute right-0 top-0">
            <FormatToggle session={session} format="1v1" />
          </div>
        )}
      </header>

      {/* ---------------- Versus header ---------------- */}
      <div className="pointer-events-auto mt-0.5 flex items-start">
        <SideHeader
          info={p1}
          active={!isOnline && activeSide === 'p1'}
          onSelect={isOnline ? undefined : () => pickSide('p1')}
          onHover={(h) => setHover(localTeam, h)}
        />
        <div aria-hidden="true" className="mt-7 h-12 w-px shrink-0 bg-gradient-to-b from-transparent via-white/25 to-transparent" />
        <SideHeader
          info={p2}
          active={!isOnline && activeSide === 'p2'}
          onSelect={isOnline ? undefined : () => pickSide('p2')}
          onHover={(h) => setHover(opponentTeam, h)}
        />
      </div>

      {/* ---------------- Pedestals (3D behind) + VS bolt ---------------- */}
      <div className="relative flex min-h-[96px] flex-1">
        <SpinZone
          team={localTeam}
          side="p1"
          active={!isOnline && activeSide === 'p1'}
          random={p1.random}
          label={`Drag to spin ${p1.label}'s warrior`}
          onTap={isOnline ? undefined : () => pickSide('p1')}
          onHover={(h) => setHover(localTeam, h)}
        />
        <SpinZone
          team={opponentTeam}
          side="p2"
          active={!isOnline && activeSide === 'p2'}
          random={p2.random}
          label={`Drag to spin ${p2.label}'s warrior`}
          onTap={isOnline ? undefined : () => pickSide('p2')}
          onHover={(h) => setHover(opponentTeam, h)}
        />
        <div aria-hidden="true" className="vs-bolt pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2">
          <span className="vs-bolt-flash">⚡</span>
          <span className="vs-bolt-text">VS</span>
        </div>
        {!p1Unlocked && (
          <div className="absolute left-1/4 top-1 -translate-x-1/2 whitespace-nowrap rounded-full border border-fuchsia-300/50 bg-fuchsia-950/80 px-3 py-0.5 text-[10px] font-black text-fuchsia-100 shadow-lg">
            🔒 Preview only
          </div>
        )}
      </div>

      {/* ---------------- Side-by-side Skills Panels ---------------- */}
      <div className="pointer-events-auto mt-1 grid grid-cols-2 gap-1.5">
        <SkillsPanel team={p1.team} warriorId={p1Id} random={p1.random} classic={classic} />
        <SkillsPanel team={p2.team} warriorId={p2Id} random={p2.random} classic={classic} />
      </div>

      {/* ---------------- Tabbed Roster Dock (5x2 grid: 9 warriors + Random, + inline AI Difficulty) ---------------- */}
      <div className="pointer-events-auto mt-1.5 flex flex-col">
        {/* Top cockpit tab */}
        <div
          className="mx-auto flex items-center gap-1 rounded-t-xl border-x border-t border-white/20 bg-gradient-to-b from-slate-800/95 to-slate-950/95 px-3.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-slate-200 shadow"
          style={{ boxShadow: `inset 0 1px 0 ${activeColor.light}44` }}
        >
          {isOnline ? (
            <span>{onlineView.localReady ? 'Locked In' : 'Choose Warrior'}</span>
          ) : activeLocked ? (
            <span style={{ color: activeColor.light }}>{activeInfo.label} Locked</span>
          ) : (
            <>
              <span className="text-slate-300">Picking:</span>
              <span style={{ color: activeColor.light }}>{activeInfo.label}</span>
            </>
          )}
        </div>

        {/* Tray body */}
        <div className="flex flex-col gap-1 rounded-2xl border border-white/15 bg-slate-950/88 p-1 shadow-xl backdrop-blur-md sm:p-1.5">
          <div
            role="listbox"
            aria-label="Warrior roster"
            aria-disabled={activeLocked || !activeInfo.editable}
            className={`grid grid-cols-5 gap-1 transition-opacity sm:gap-1.5 ${activeLocked || !activeInfo.editable ? 'opacity-50' : ''}`}
          >
            {WARRIOR_ROSTER.map((w) => {
              const m = getWarriorMeta(w.id);
              const ready = isWarriorUnlocked(w.id);
              const isP1 = !p1.random && w.id === p1Id;
              const isP2 = !p2.random && w.id === p2Id;
              const selected = activeSide === 'p1' ? isP1 : isP2;
              return (
                <RosterTile
                  key={w.id}
                  label={w.name}
                  glyph={m.emoji}
                  glyphColor={m.color}
                  locked={!ready}
                  selected={selected}
                  selectColor={activeColor.light}
                  badges={duelBadges(isP1 ? getTeamPalette(p1.team).primary : null, isP2 ? getTeamPalette(p2.team).primary : null)}
                  onClick={() => pickWarrior(w.id)}
                />
              );
            })}
            <RosterTile
              label="Random"
              glyph="🎲"
              glyphColor="#a78bfa"
              selected={activeSide === 'p1' ? p1.random : p2.random}
              selectColor={activeColor.light}
              badges={duelBadges(p1.random ? getTeamPalette(p1.team).primary : null, p2.random ? getTeamPalette(p2.team).primary : null)}
              onClick={pickRandom}
            />
          </div>

          {isOnline && <OnlineModePicker online={online} view={onlineView} />}
        </div>
      </div>

      {/* ---------------- Footer: Solo (AI Difficulty + FIGHT!) or PvP (READY · FIGHT · READY) ---------------- */}
      {vsAi ? (
        <div className="pointer-events-auto mt-1.5 flex items-stretch gap-1.5">
          <div className="flex min-w-0 flex-[1.6] flex-col justify-center gap-0.5 rounded-2xl border border-white/15 bg-slate-950/90 px-1 py-1">
            <span className="text-center text-[8px] font-black uppercase tracking-widest text-slate-400">AI Level</span>
            {/* Four levels: emoji stacked over the word so every label fits on a phone */}
            <div className="flex gap-0.5">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  tabIndex={-1}
                  aria-pressed={aiDifficulty === d.id}
                  onClick={blurOnClick(() => session.input.setAiDifficulty(d.id))}
                  className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-px rounded-xl px-0.5 py-0.5 text-[8.5px] font-black transition active:scale-95 ${
                    aiDifficulty === d.id ? 'bg-white text-slate-950 shadow' : 'bg-white/5 text-slate-200/85 hover:bg-white/10'
                  }`}
                >
                  <span aria-hidden="true" className="text-[12px] leading-none">{d.icon}</span>
                  <span className="max-w-full truncate leading-tight">{d.label}</span>
                </button>
              ))}
            </div>
          </div>
          <button type="button" disabled={!p1Unlocked} onClick={startFight} className="play-btn fight-btn min-w-0 flex-1 !py-1.5 !text-[21px]">
            {!p1Unlocked ? '🔒' : spectate ? 'WATCH!' : 'FIGHT!'}
          </button>
        </div>
      ) : (
        <div className="pointer-events-auto mt-1.5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] items-stretch gap-1.5">
          {isOnline ? (
            <>
              <ReadyButton
                team={localTeam}
                ready={onlineView.localReady}
                disabled={!p1Unlocked}
                onToggle={() => {
                  soundManager.playUiClick();
                  online.setReady(!onlineView.localReady);
                }}
                caption={onlineView.localReady ? 'Tap to cancel' : 'Tap to lock'}
              />
              <div className="fight-btn play-btn flex flex-col items-center justify-center !py-1 !text-[17px] leading-tight" aria-live="polite">
                {onlineView.localReady && onlineView.opponentReady ? 'STARTING!' : onlineView.localReady ? 'WAITING…' : 'LOCK IN!'}
              </div>
              <ReadyButton team={opponentTeam} ready={onlineView.opponentReady} caption={onlineView.opponentReady ? 'Locked in' : 'Choosing…'} />
            </>
          ) : (
            <>
              <ReadyButton team={localTeam} ready={locks.p1} onToggle={() => toggleLock('p1')} />
              <button type="button" disabled={!p1Unlocked} onClick={startFight} className="play-btn fight-btn !py-1.5 !text-[21px]">
                {!p1Unlocked ? '🔒' : 'FIGHT!'}
              </button>
              <ReadyButton team={opponentTeam} ready={locks.p2} onToggle={() => toggleLock('p2')} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** A pick badge on a roster tile: who has this warrior (P1 / P2 in a 1v1, a 2v2 slot like A1) */
interface TileBadge {
  key: string;
  label: string;
  /** Team color */
  color: string;
  ariaLabel: string;
  /** Tapping the badge switches the picker to that side / slot */
  onPick?: () => void;
}

function RosterTile({
  label,
  glyph,
  glyphColor,
  locked = false,
  unavailable,
  selected,
  selectColor,
  badges,
  onClick,
}: {
  label: string;
  glyph: string;
  glyphColor: string;
  locked?: boolean;
  /** Why this warrior can't be picked here (2v2: the teammate already has it); the tile is disabled */
  unavailable?: string;
  selected: boolean;
  selectColor: string;
  badges: readonly TileBadge[];
  onClick: () => void;
}) {
  return (
    <div className="relative flex min-w-0">
      <button
        type="button"
        role="option"
        aria-selected={selected}
        aria-disabled={unavailable !== undefined}
        disabled={unavailable !== undefined}
        title={unavailable}
        tabIndex={-1}
        onClick={blurOnClick(onClick)}
        className={`flex min-w-0 flex-1 flex-col items-center rounded-xl border-2 px-0.5 py-0.5 transition ${
          unavailable !== undefined ? 'cursor-not-allowed opacity-40' : 'hover:bg-slate-800/70 active:scale-95'
        } ${selected ? 'bg-slate-800/95' : 'border-white/10 bg-slate-900/80'}`}
        style={selected ? { borderColor: selectColor, boxShadow: `0 0 12px ${selectColor}88` } : undefined}
      >
        <span
          aria-hidden="true"
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[13px] sm:h-6 sm:w-6 sm:text-[15px] ${locked ? 'opacity-70 grayscale-[0.6]' : ''}`}
          style={{ background: `radial-gradient(circle at 35% 30%, ${glyphColor}, #0f172a 85%)` }}
        >
          {glyph}
        </span>
        <span className="mt-0.5 w-full truncate text-center text-[8px] font-black leading-tight text-white sm:text-[8.5px]">
          {locked ? '🔒 ' : ''}
          {label}
        </span>
      </button>
      {badges.length > 0 && (
        <span className={`absolute -right-1 -top-1.5 z-10 flex ${badges.length > 2 ? 'gap-px' : 'gap-0.5'}`}>
          {badges.map((b) => (
            <button
              key={b.key}
              type="button"
              tabIndex={-1}
              disabled={!b.onPick}
              aria-label={b.ariaLabel}
              onClick={b.onPick ? blurOnClick(b.onPick) : undefined}
              className={`relative rounded-full py-px text-[8px] font-black leading-[13px] text-white shadow ring-1 ring-white/40 transition before:absolute before:-inset-1.5 before:content-[''] ${
                badges.length > 2 ? 'px-1' : 'px-1.5'
              } ${b.onPick ? 'cursor-pointer hover:scale-110 active:scale-95' : ''}`}
              style={{ background: b.color }}
            >
              {b.label}
            </button>
          ))}
        </span>
      )}
    </div>
  );
}

/* ==========================================================================
   2v2 Warrior Select: two warriors a side, each slot driven by the AI, P1 or P2
   ========================================================================== */

const TEAM_LETTERS = ['A', 'B'] as const;

/** "A1" / "A2" (Team A = Blue) and "B1" / "B2" (Team B = Red) for slots [A0, B0, A1, B1] */
function slotLabel(slot: FighterId): string {
  return `${TEAM_LETTERS[teamOfSlot(slot)]}${slot < 2 ? 1 : 2}`;
}

const CONTROLLER_OPTIONS: readonly { id: SlotController; label: string }[] = [
  { id: 'ai', label: 'AI' },
  { id: 'p1', label: 'P1' },
  { id: 'p2', label: 'P2' },
];

const CONTROLLER_PRESETS: readonly { id: TeamControllerPreset; label: string }[] = [
  { id: 'vsAi', label: '2v2 vs AI' },
  { id: 'coop', label: 'P1+P2 vs AI' },
  { id: 'versus', label: 'P1+AI vs P2+AI' },
  { id: 'allAi', label: 'AI ×4' },
];

/** One slot of a 2v2 team: its warrior (tap to pick for it) and who drives it (AI / P1 / P2) */
function TeamSlotRow({
  slot,
  warriorId,
  random,
  controller,
  active,
  onSelect,
  onController,
  onHover,
}: {
  slot: FighterId;
  warriorId: string;
  random: boolean;
  controller: SlotController;
  active: boolean;
  onSelect: () => void;
  onController: (controller: SlotController) => void;
  onHover: (hovered: boolean) => void;
}) {
  const palette = getTeamPalette(teamOfSlot(slot));
  const meta = getWarriorMeta(warriorId);
  const name = random ? 'Random' : getWarriorDefinition(warriorId).name;
  return (
    <div
      className={`flex min-w-0 items-center gap-1 rounded-xl border py-0.5 pl-0.5 pr-1 transition ${active ? 'bg-white/10' : 'bg-slate-950/75'}`}
      style={{
        borderColor: active ? palette.light : `${palette.primary}55`,
        boxShadow: active ? `0 0 12px ${palette.glow}66` : undefined,
      }}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-pressed={active}
        aria-label={`${slotLabel(slot)}: ${name}`}
        onClick={blurOnClick(onSelect)}
        className="flex min-w-0 flex-1 items-center gap-1 rounded-lg text-left transition active:scale-[0.98]"
      >
        <span className="shrink-0 rounded px-1 py-px text-[8px] font-black leading-none text-white" style={{ background: palette.primary }}>
          {slotLabel(slot)}
        </span>
        <span
          aria-hidden="true"
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[12px]"
          style={{ background: `radial-gradient(circle at 35% 30%, ${random ? '#a78bfa' : meta.color}, #0f172a 85%)` }}
        >
          {random ? '🎲' : meta.emoji}
        </span>
        <span className="min-w-0 truncate text-[10px] font-black uppercase leading-tight text-white">{name}</span>
      </button>
      <div
        role="radiogroup"
        aria-label={`${slotLabel(slot)} controller`}
        className="flex shrink-0 gap-px rounded-full bg-slate-900/90 p-px ring-1 ring-white/10"
      >
        {CONTROLLER_OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={controller === o.id}
            tabIndex={-1}
            onClick={blurOnClick(() => onController(o.id))}
            className={`rounded-full px-1 py-px text-[8px] font-black leading-[13px] transition active:scale-90 ${
              controller === o.id
                ? o.id === 'ai'
                  ? 'bg-slate-200 text-slate-950'
                  : 'bg-amber-400 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * 2v2 Warrior Select over the 3D arena, laid out like the 1v1 screen:
 * - Top: title + 1v1 | 2v2 toggle, controller presets, both teams' slots (warrior + AI / P1 / P2)
 * - Middle: one pedestal per team showing the slot being picked (or last picked) for that team
 * - Skills Panels for those two warriors, the roster dock picking for the active slot
 * - Footer: AI Level + FIGHT! (WATCH! when four AIs play)
 */
function TeamWarriorSelect({ session }: { session: GameSession }) {
  const lineup = useSyncExternalStore(session.subscribeRoster, session.getLineup);
  const randomBySlot = useSyncExternalStore(session.subscribeRoster, session.getLineupRandom);
  const { localTeam, aiDifficulty, gameplayMode, slotControllers } = useSyncExternalStore(
    session.input.subscribe,
    session.input.getConfig,
  );
  const classic = gameplayMode === 'classic';
  const ids = lineupToSlots(lineup);
  const controllers = slotControllers;
  const opponentTeam: Team = localTeam === 0 ? 1 : 0;

  const [activeSlot, setActiveSlot] = useState<FighterId>(() => {
    const p1 = slotControllers.indexOf('p1');
    return p1 >= 0 ? p1 : 0;
  });
  /** The slot each team's pedestal shows: the one being picked, or that team's last pick */
  const [shown, setShown] = useState<[FighterId, FighterId]>(() =>
    teamOfSlot(activeSlot) === 0 ? [activeSlot, 1] : [0, activeSlot],
  );
  const activeTeam = teamOfSlot(activeSlot);
  const activeColor = getTeamPalette(activeTeam);
  const spectate = !controllers.includes('p1') && !controllers.includes('p2');
  // Every warrior unlocked, and a team's two warriors differ (the session keeps it so; the engine
  // refuses anything else)
  const canFight = ids.every(isWarriorUnlocked) && validateTeamLineup(ids).length === 0;
  const preset = CONTROLLER_PRESETS.find((p) => {
    const slots = controllersToSlots(TEAM_CONTROLLER_PRESETS[p.id]);
    return slots.every((c, i) => c === controllers[i]);
  })?.id;

  const selectSlot = (slot: FighterId) => {
    if (slot !== activeSlot) soundManager.playUiClick();
    setActiveSlot(slot);
    setShown((prev) => (teamOfSlot(slot) === 0 ? [slot, prev[1]] : [prev[0], slot]));
  };
  const startFight = () => {
    if (!canFight) return;
    soundManager.playUiClick();
    session.startMatch();
  };

  useEffect(() => {
    turntable.activeTeam = activeTeam;
  }, [activeTeam]);

  useEffect(() => {
    turntable.shownSlot = [shown[0], shown[1]];
    turntable.random = [randomBySlot[shown[0]] ?? false, randomBySlot[shown[1]] ?? false];
  }, [shown, randomBySlot]);

  useEffect(() => {
    return () => {
      turntable.activeTeam = null;
      turntable.hovered = [false, false];
      turntable.random = [false, false];
      turntable.shownSlot = [0, 1];
    };
  }, []);

  const badgesFor = (matches: (slot: FighterId) => boolean): TileBadge[] =>
    ids.flatMap((_, slot) =>
      matches(slot)
        ? [
            {
              key: `slot-${slot}`,
              label: slotLabel(slot),
              color: getTeamPalette(teamOfSlot(slot)).primary,
              ariaLabel: `Switch to ${slotLabel(slot)}`,
              onPick: () => selectSlot(slot),
            },
          ]
        : [],
    );

  const teamColumn = (team: Team) => {
    const palette = getTeamPalette(team);
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-center text-[9px] font-black uppercase tracking-widest" style={{ color: palette.light }}>
          Team {TEAM_LETTERS[team]} · {palette.shortLabel}
        </span>
        {TEAM_SLOTS[team].map((slot) => (
          <TeamSlotRow
            key={slot}
            slot={slot}
            warriorId={ids[slot]}
            random={randomBySlot[slot] ?? false}
            controller={controllers[slot] ?? 'ai'}
            active={slot === activeSlot}
            onSelect={() => selectSlot(slot)}
            onController={(c) => {
              soundManager.playUiClick();
              session.input.setSlotController(slot, c);
            }}
            onHover={(h) => hoverTurntable(team, h)}
          />
        ))}
      </div>
    );
  };

  return (
    <div
      className="screen-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col"
      style={{
        paddingTop: 'max(0.45rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.55rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.55rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(180deg, rgba(7,11,20,0.92) 0%, rgba(7,11,20,0.55) 24%, rgba(7,11,20,0) 32%, rgba(7,11,20,0) 45%, rgba(7,11,20,0.72) 53%, rgba(7,11,20,0.95) 100%)',
      }}
    >
      {/* ---------------- Title bar ---------------- */}
      <header className="pointer-events-auto relative flex items-center justify-center">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Back"
          onClick={blurOnClick(session.goToMenu)}
          className="absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-slate-950/85 text-base font-black text-white shadow-md transition active:scale-90"
        >
          ←
        </button>
        <div className="flex flex-col items-center">
          <h1 className="select-title text-[20px] font-black uppercase leading-none tracking-tight text-white sm:text-[22px]">
            Warrior Select
          </h1>
          <span className="mt-1 rounded-full border border-white/20 bg-slate-950/70 px-3 py-0.5 text-[8.5px] font-black uppercase tracking-[0.18em] text-slate-300">
            2v2 Team Battle
          </span>
        </div>
        <div className="absolute right-0 top-0">
          <FormatToggle session={session} format="2v2" />
        </div>
      </header>

      {/* ---------------- Controller presets ---------------- */}
      <div role="group" aria-label="Controller presets" className="pointer-events-auto mt-1 flex flex-wrap justify-center gap-1">
        {CONTROLLER_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            tabIndex={-1}
            aria-pressed={preset === p.id}
            onClick={blurOnClick(() => {
              soundManager.playUiClick();
              session.input.applyControllerPreset(p.id);
            })}
            className={`rounded-full border px-2 py-0.5 text-[8.5px] font-black uppercase tracking-wider transition active:scale-95 ${
              preset === p.id
                ? 'border-amber-200 bg-amber-400 text-slate-950 shadow'
                : 'border-white/15 bg-slate-950/80 text-slate-200 hover:text-white'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* ---------------- Both teams: slot warrior + controller ---------------- */}
      <div className="pointer-events-auto mt-1 grid grid-cols-2 gap-1.5">
        {teamColumn(localTeam)}
        {teamColumn(opponentTeam)}
      </div>

      {/* ---------------- Pedestals (3D behind) + VS bolt ---------------- */}
      <div className="relative flex min-h-[80px] flex-1">
        {([localTeam, opponentTeam] as const).map((team, i) => (
          <SpinZone
            key={team}
            team={team}
            side={i === 0 ? 'p1' : 'p2'}
            active={activeTeam === team}
            random={randomBySlot[shown[team]] ?? false}
            label={`Drag to spin ${slotLabel(shown[team])}'s warrior`}
            onTap={() => selectSlot(shown[team])}
            onHover={(h) => hoverTurntable(team, h)}
          />
        ))}
        <div aria-hidden="true" className="vs-bolt pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2">
          <span className="vs-bolt-flash">⚡</span>
          <span className="vs-bolt-text">VS</span>
        </div>
      </div>

      {/* ---------------- Skills Panels for the two warriors on the pedestals ---------------- */}
      <div className="pointer-events-auto mt-1 grid grid-cols-2 gap-1.5">
        {([localTeam, opponentTeam] as const).map((team) => (
          <SkillsPanel
            key={team}
            team={team}
            warriorId={ids[shown[team]]}
            random={randomBySlot[shown[team]] ?? false}
            classic={classic}
          />
        ))}
      </div>

      {/* ---------------- Roster dock: picks for the active slot ---------------- */}
      <div className="pointer-events-auto mt-1.5 flex flex-col">
        <div
          className="mx-auto flex items-center gap-1 rounded-t-xl border-x border-t border-white/20 bg-gradient-to-b from-slate-800/95 to-slate-950/95 px-3.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-slate-200 shadow"
          style={{ boxShadow: `inset 0 1px 0 ${activeColor.light}44` }}
        >
          <span className="text-slate-300">Picking:</span>
          <span style={{ color: activeColor.light }}>
            {slotLabel(activeSlot)} · {CONTROLLER_TAGS[controllers[activeSlot] ?? 'ai']}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border border-white/15 bg-slate-950/88 p-1 shadow-xl backdrop-blur-md sm:p-1.5">
          <div role="listbox" aria-label="Warrior roster" className="grid grid-cols-5 gap-1 sm:gap-1.5">
            {WARRIOR_ROSTER.map((w) => {
              const m = getWarriorMeta(w.id);
              // A team's two warriors differ: the teammate's own pick is not on offer for this slot
              const mateSlot = teammateSlotOf(activeSlot);
              const takenByMate = !randomBySlot[mateSlot] && ids[mateSlot] === w.id;
              return (
                <RosterTile
                  key={w.id}
                  label={w.name}
                  glyph={m.emoji}
                  glyphColor={m.color}
                  locked={!isWarriorUnlocked(w.id)}
                  unavailable={takenByMate ? `${w.name} is already on ${slotLabel(mateSlot)}: a team can't field the same warrior twice` : undefined}
                  selected={!randomBySlot[activeSlot] && ids[activeSlot] === w.id}
                  selectColor={activeColor.light}
                  badges={badgesFor((slot) => !randomBySlot[slot] && ids[slot] === w.id)}
                  onClick={() => session.setSlotWarrior(activeSlot, w.id)}
                />
              );
            })}
            <RosterTile
              label="Random"
              glyph="🎲"
              glyphColor="#a78bfa"
              selected={randomBySlot[activeSlot] ?? false}
              selectColor={activeColor.light}
              badges={badgesFor((slot) => randomBySlot[slot] ?? false)}
              onClick={() => session.rollRandomSlot(activeSlot)}
            />
          </div>
        </div>
      </div>

      {/* ---------------- Footer: AI Level + FIGHT! / WATCH! ---------------- */}
      <div className="pointer-events-auto mt-1.5 flex items-stretch gap-1.5">
        <div className="flex min-w-0 flex-[1.6] flex-col justify-center gap-0.5 rounded-2xl border border-white/15 bg-slate-950/90 px-1 py-1">
          <span className="text-center text-[8px] font-black uppercase tracking-widest text-slate-400">AI Level</span>
          <div className="flex gap-0.5">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                tabIndex={-1}
                aria-pressed={aiDifficulty === d.id}
                onClick={blurOnClick(() => session.input.setAiDifficulty(d.id))}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-px rounded-xl px-0.5 py-0.5 text-[8.5px] font-black transition active:scale-95 ${
                  aiDifficulty === d.id ? 'bg-white text-slate-950 shadow' : 'bg-white/5 text-slate-200/85 hover:bg-white/10'
                }`}
              >
                <span aria-hidden="true" className="text-[12px] leading-none">{d.icon}</span>
                <span className="max-w-full truncate leading-tight">{d.label}</span>
              </button>
            ))}
          </div>
        </div>
        <button type="button" disabled={!canFight} onClick={startFight} className="play-btn fight-btn min-w-0 flex-1 !py-1.5 !text-[21px]">
          {!canFight ? '🔒' : spectate ? 'WATCH!' : 'FIGHT!'}
        </button>
      </div>
    </div>
  );
}

const CONTROLLER_TAGS: Record<SlotController, string> = { p1: 'P1', p2: 'P2', ai: 'AI' };

const noopSubscribe = (): (() => void) => () => {};
const nullView = (): OnlineView | null => null;
