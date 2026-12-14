import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { soundManager } from '../audio/soundManager';
import { getTeamPalette } from '../engine/constants';
import type { AiDifficulty, AttackType, GameplayMode, Team, WarriorDefinition } from '../engine/types';
import { WARRIOR_ROSTER, getWarriorDefinition } from '../engine/warriors/registry';
import type { GameSession } from '../game/session';
import { ATTACK_TYPE_META, getWarriorMeta, isWarriorUnlocked } from '../game/warriorMeta';
import type { OnlineSession, OnlineView } from '../net/onlineSession';
import { dragTurntable, turntable } from '../scene/turntable';
import { blurOnClick } from './controls';
import { PingBadge } from './onlineWidgets';

const DIFFICULTIES: readonly { id: AiDifficulty; label: string; icon: string }[] = [
  { id: 'chill', label: 'Chill', icon: '😌' },
  { id: 'normal', label: 'Normal', icon: '🙂' },
  { id: 'sweaty', label: 'Sweaty', icon: '🥵' },
];

const COMBAT_MODES: readonly { id: GameplayMode; label: string; hint: string }[] = [
  { id: 'standard', label: 'Standard', hint: 'Auto + Ult' },
  { id: 'classic', label: 'Classic', hint: 'Manual QWE' },
];

type Side = 'p1' | 'p2';

function speedLabel(speed: number): string {
  if (speed >= 9.5) return 'Very Fast';
  if (speed >= 8) return 'Fast';
  if (speed >= 6.5) return 'Medium';
  return 'Slow';
}

interface KitCard {
  key: 'Q' | 'W' | 'E';
  name: string;
  attackType: AttackType | null;
  blurb: string;
}

/** Q / W / E cards: name, attack type and a short flavor blurb (the numbers live in the kit) */
function kitCards(warrior: WarriorDefinition, classic: boolean): KitCard[] {
  const meta = getWarriorMeta(warrior.id);
  const w = warrior.secondary;
  return [
    {
      key: 'Q',
      name: warrior.primary?.name ?? warrior.innate.name,
      attackType: warrior.primary?.attackType ?? 'projectile',
      blurb: meta.blurbs.q,
    },
    w
      ? { key: 'W', name: w.name, attackType: w.attackType, blurb: meta.blurbs.w }
      : {
          key: 'W',
          name: classic ? 'Quick Toss' : 'No W skill',
          attackType: classic ? 'projectile' : null,
          blurb: meta.blurbs.w,
        },
    { key: 'E', name: warrior.ultimate.name, attackType: warrior.ultimate.attackType, blurb: meta.blurbs.e },
  ];
}

function SkillCards({ warrior, classic, align }: { warrior: WarriorDefinition; classic: boolean; align: 'left' | 'right' }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {kitCards(warrior, classic).map((c) => {
        const type = c.attackType ? ATTACK_TYPE_META[c.attackType] : null;
        return (
          <div
            key={c.key}
            className={`min-w-0 rounded-xl border px-1.5 py-1 backdrop-blur-md ${
              c.key === 'E' ? 'border-amber-300/35 bg-slate-950/85' : 'border-white/12 bg-slate-950/80'
            } ${align === 'right' ? 'text-right' : ''}`}
          >
            <p className="truncate text-[11px] font-black leading-tight text-white">
              {type && <span aria-hidden="true" className="mr-1">{type.icon}</span>}
              <span className={c.key === 'E' ? 'text-amber-300' : 'text-sky-300'}>{c.key}</span> · {c.name}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold leading-[1.25] text-slate-300/90">{c.blurb}</p>
          </div>
        );
      })}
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
        className={`flex items-center gap-1.5 rounded-full border-2 py-0.5 pl-0.5 pr-3 text-[11px] font-black uppercase tracking-wider transition ${
          active ? 'shadow-[0_0_16px_var(--glow)]' : 'opacity-80'
        }`}
        style={{ borderColor: palette.primary, background: `${palette.primary}2e`, color: palette.light, ['--glow' as string]: palette.glow }}
      >
        <span
          aria-hidden="true"
          className="flex h-6 w-6 items-center justify-center rounded-full text-sm"
          style={{ background: `radial-gradient(circle at 35% 30%, ${palette.light}, ${palette.primary} 70%)` }}
        >
          {info.avatar}
        </span>
        {info.label}
      </span>
      <h2
        className={`select-title mt-1 w-full truncate font-black uppercase leading-none text-white ${
          name.length > 10 ? 'text-[19px]' : name.length > 7 ? 'text-[24px]' : 'text-[30px]'
        }`}
      >
        {name}
      </h2>
      <p className="mt-0.5 w-full truncate text-[10px] font-semibold text-slate-300/85">
        {info.random ? 'Re-rolls every match' : (meta?.tagline ?? ' ')}
      </p>
      {warrior && meta && !info.random ? (
        <div className="mt-1 flex flex-wrap justify-center gap-1">
          <span className="stat-badge">❤️ {warrior.maxHp} HP</span>
          <span className="stat-badge">⚡ {speedLabel(warrior.baseMoveSpeed)}</span>
          <span className="stat-badge">
            {meta.role.icon} {meta.role.label}
          </span>
        </div>
      ) : (
        <div className="mt-1 flex justify-center">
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
    // Keep flick inertia, but cap it so the model can't spin wildly
    turntable.velocity[team] = Math.max(-9, Math.min(9, turntable.velocity[team]));
    if (e.type === 'pointerup' && d.moved < 12) onTap?.();
    if (e.pointerType !== 'mouse') onHover?.(false);
  };
  return (
    <div
      aria-label={label}
      className={`pointer-events-auto relative -mt-2 flex flex-1 touch-none select-none items-end justify-center rounded-2xl pb-1 pt-2 transition-colors ${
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
            className="select-title text-[84px] font-black leading-none text-white/90 transition-transform"
            style={{
              textShadow: `0 0 28px ${getTeamPalette(team).glow}, 0 6px 18px rgba(0,0,0,0.85)`,
            }}
          >
            ?
          </span>
        </div>
      )}
      <span className="rounded-full bg-slate-950/55 px-2.5 py-0.5 text-[10px] font-bold text-slate-200/80">
        {random ? '🎲 random pick' : '⟲ drag to rotate'}
      </span>
    </div>
  );
}

/** Online: the (host-chosen) Standard / Classic mode */
function OnlineModePicker({ online, view }: { online: OnlineSession; view: OnlineView }) {
  if (view.role !== 'host') {
    return (
      <p className="text-center text-[10px] font-bold text-slate-300/85">
        <span className="rounded bg-sky-500 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-950">
          {view.combatMode === 'classic' ? 'Classic' : 'Standard'}
        </span>{' '}
        (Host)
      </p>
    );
  }
  return (
    <div role="radiogroup" aria-label="Combat mode (you are the host)" className="flex gap-1 rounded-xl bg-slate-950/80 p-1">
      {COMBAT_MODES.map((g) => (
        <button
          key={g.id}
          type="button"
          role="radio"
          aria-checked={view.combatMode === g.id}
          tabIndex={-1}
          onClick={blurOnClick(() => online.setCombatMode(g.id))}
          className={`flex flex-1 flex-col items-center rounded-lg px-1 py-0.5 transition active:scale-95 ${
            view.combatMode === g.id ? 'bg-gradient-to-b from-sky-300 to-sky-500 text-slate-950' : 'text-slate-200/80'
          }`}
        >
          <span className="text-[11px] font-black leading-tight">{g.label}</span>
          <span className="text-[8px] font-bold leading-tight opacity-75">{g.hint}</span>
        </button>
      ))}
    </div>
  );
}

/** READY / LOCKED IN toggle under each side's skill cards */
function ReadyButton({ team, ready, disabled, onToggle, caption }: {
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
      className="ready-btn flex min-w-0 flex-col items-center justify-center rounded-2xl border-2 py-1.5 transition active:translate-y-0.5"
      style={{
        borderColor: ready ? palette.light : 'rgba(255,255,255,0.18)',
        background: ready ? `linear-gradient(180deg, ${palette.light} 0%, ${palette.primary} 100%)` : 'rgba(15,23,42,0.88)',
        boxShadow: ready ? `0 4px 0 ${palette.primary}88, 0 0 18px ${palette.glow}88` : '0 4px 0 rgba(2,6,23,0.9)',
      }}
    >
      <span className="text-lg font-black italic leading-none tracking-wide text-white">{ready ? 'READY' : 'READY?'}</span>
      <span className={`mt-0.5 text-[9px] font-black uppercase tracking-widest ${ready ? 'text-white/85' : 'text-slate-400'}`}>
        {caption ?? (ready ? 'Locked in' : 'Tap to lock')}
      </span>
    </button>
  );
}

/**
 * 1v1 Warrior Select over the persistent 3D arena: both warriors stand on pedestals
 * (local pick left, rival right) with their Q / W / E kits underneath, one shared roster
 * in the middle (tap a side to choose who you are picking for), READY toggles per side
 * and FIGHT. Online, the right side mirrors the rival's live pick and Ready state.
 */
export function WarriorSelect({ session, online }: { session: GameSession; online?: OnlineSession }) {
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
    // Locking one side hands the roster to the other (if it still has to pick)
    if (next[side]) {
      const other: Side = side === 'p1' ? 'p2' : 'p1';
      if (!next[other]) setActive(other);
    } else {
      setActive(side);
    }
  };

  const startFight = () => {
    if (!p1Unlocked) return;
    // Opponent must also be a finished kit (AI / P2 default to Cat)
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
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.6rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.6rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(180deg, rgba(7,11,20,0.92) 0%, rgba(7,11,20,0.55) 24%, rgba(7,11,20,0) 38%, rgba(7,11,20,0) 56%, rgba(7,11,20,0.9) 66%, rgba(7,11,20,0.97) 100%)',
      }}
    >
      {/* ---------------- Title bar ---------------- */}
      <header className="pointer-events-auto relative flex items-center justify-center pb-1">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Back"
          onClick={blurOnClick(isOnline ? online.leaveToLobby : session.goToMenu)}
          className="absolute left-0 top-0 flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-slate-950/85 text-lg font-black text-white shadow-md transition active:scale-90"
        >
          ←
        </button>
        <div className="flex flex-col items-center">
          <h1 className="select-title text-[22px] font-black uppercase leading-none tracking-tight text-white">1v1 Warrior Select</h1>
          <span className="mt-1 rounded-full border border-white/20 bg-slate-950/70 px-3 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] text-slate-300">
            {modeLabel}
          </span>
        </div>
        {isOnline && (
          <div className="absolute right-0 top-0">
            <PingBadge online={online} />
          </div>
        )}
      </header>

      {/* ---------------- Versus header ---------------- */}
      <div className="pointer-events-auto mt-1 flex items-start">
        <SideHeader
          info={p1}
          active={!isOnline && activeSide === 'p1'}
          onSelect={isOnline ? undefined : () => pickSide('p1')}
          onHover={(h) => setHover(localTeam, h)}
        />
        <div aria-hidden="true" className="mt-9 h-16 w-px shrink-0 bg-gradient-to-b from-transparent via-white/25 to-transparent" />
        <SideHeader
          info={p2}
          active={!isOnline && activeSide === 'p2'}
          onSelect={isOnline ? undefined : () => pickSide('p2')}
          onHover={(h) => setHover(opponentTeam, h)}
        />
      </div>

      {/* ---------------- Pedestals (3D behind) + VS bolt ---------------- */}
      <div className="relative flex min-h-0 flex-1">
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
        <div aria-hidden="true" className="vs-bolt pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2">
          <span className="vs-bolt-flash">⚡</span>
          <span className="vs-bolt-text">VS</span>
        </div>
        {!p1Unlocked && (
          <div className="absolute left-1/4 top-2 -translate-x-1/2 whitespace-nowrap rounded-full border border-fuchsia-300/50 bg-fuchsia-950/80 px-3 py-1 text-[10px] font-black text-fuchsia-100 shadow-lg">
            🔒 Preview only
          </div>
        )}
      </div>

      {/* ---------------- Kits · roster · kits ---------------- */}
      <div className="pointer-events-auto grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)] gap-1.5">
        {p1.random ? (
          <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-white/12 bg-slate-950/80 px-2 py-3 text-center backdrop-blur-md">
            <span className="text-3xl leading-none">❓</span>
            <p className="text-[11px] font-black text-white">Random Pick</p>
          </div>
        ) : (
          <SkillCards warrior={getWarriorDefinition(p1Id)} classic={classic} align="left" />
        )}

        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-center text-[9px] font-black uppercase tracking-widest" style={{ color: activeColor.light }}>
            {isOnline
              ? onlineView.localReady
                ? 'Locked in'
                : 'Pick your warrior'
              : activeLocked
                ? `${activeInfo.label} locked in`
                : `Picking for ${activeInfo.label}`}
          </p>
          <div
            role="listbox"
            aria-label="Warrior roster"
            aria-disabled={activeLocked || !activeInfo.editable}
            className={`grid grid-cols-3 gap-1 transition-opacity ${activeLocked || !activeInfo.editable ? 'opacity-50' : ''}`}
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
                  p1={isP1 ? getTeamPalette(p1.team).primary : null}
                  p2={isP2 ? getTeamPalette(p2.team).primary : null}
                  onPickP1={isOnline ? undefined : () => pickSide('p1')}
                  onPickP2={isOnline ? undefined : () => pickSide('p2')}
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
              p1={p1.random ? getTeamPalette(p1.team).primary : null}
              p2={p2.random ? getTeamPalette(p2.team).primary : null}
              onPickP1={isOnline ? undefined : () => pickSide('p1')}
              onPickP2={isOnline ? undefined : () => pickSide('p2')}
              onClick={pickRandom}
            />
          </div>

          {vsAi && (
            <div className="flex flex-col items-center gap-0.5">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">AI Difficulty</span>
              <div className="flex w-full gap-1">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    tabIndex={-1}
                    aria-pressed={aiDifficulty === d.id}
                    onClick={blurOnClick(() => session.input.setAiDifficulty(d.id))}
                    className={`flex min-w-0 flex-1 flex-col items-center rounded-xl px-0.5 py-1 font-black transition active:scale-95 ${
                      aiDifficulty === d.id
                        ? 'bg-white text-slate-950 shadow'
                        : 'border border-white/15 bg-slate-950/75 text-slate-200/85'
                    }`}
                  >
                    <span aria-hidden="true" className="text-[13px] leading-none">{d.icon}</span>
                    <span className="text-[8.5px] leading-tight">{d.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {isOnline && <OnlineModePicker online={online} view={onlineView} />}
        </div>

        {p2.random ? (
          <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-white/12 bg-slate-950/80 px-2 py-3 text-center backdrop-blur-md">
            <span className="text-3xl leading-none">❓</span>
            <p className="text-[11px] font-black text-white">Random Pick</p>
          </div>
        ) : p2Id ? (
          <SkillCards warrior={getWarriorDefinition(p2Id)} classic={classic} align="right" />
        ) : (
          <div className="flex items-center justify-center rounded-xl border border-white/10 bg-slate-950/70 text-[10px] font-bold text-slate-400">
            Waiting for rival…
          </div>
        )}
      </div>

      {/* ---------------- READY · FIGHT · READY ---------------- */}
      <div className="pointer-events-auto mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)] items-stretch gap-1.5">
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
            <button type="button" disabled={!p1Unlocked} onClick={startFight} className="play-btn fight-btn !text-[24px]">
              {!p1Unlocked ? '🔒' : spectate ? 'WATCH!' : 'FIGHT!'}
            </button>
            <ReadyButton team={opponentTeam} ready={locks.p2} onToggle={() => toggleLock('p2')} />
          </>
        )}
      </div>
    </div>
  );
}

function RosterTile({
  label,
  glyph,
  glyphColor,
  locked = false,
  selected,
  selectColor,
  p1,
  p2,
  onPickP1,
  onPickP2,
  onClick,
}: {
  label: string;
  glyph: string;
  glyphColor: string;
  locked?: boolean;
  selected: boolean;
  selectColor: string;
  /** Team color of the P1 / P2 badge on this tile (null = not picked by that side) */
  p1: string | null;
  p2: string | null;
  onPickP1?: () => void;
  onPickP2?: () => void;
  onClick: () => void;
}) {
  return (
    <div className="relative flex min-w-0">
      <button
        type="button"
        role="option"
        aria-selected={selected}
        tabIndex={-1}
        onClick={blurOnClick(onClick)}
        className={`flex min-w-0 flex-1 flex-col items-center rounded-xl border-2 px-0.5 pb-0.5 pt-1 transition active:scale-95 ${
          selected ? 'bg-slate-800/95' : 'border-white/10 bg-slate-950/85'
        }`}
        style={selected ? { borderColor: selectColor, boxShadow: `0 0 12px ${selectColor}88` } : undefined}
      >
        <span
          aria-hidden="true"
          className={`flex h-7 w-7 items-center justify-center rounded-full text-[17px] ${locked ? 'opacity-70 grayscale-[0.6]' : ''}`}
          style={{ background: `radial-gradient(circle at 35% 30%, ${glyphColor}, #0f172a 85%)` }}
        >
          {glyph}
        </span>
        <span className="mt-0.5 w-full truncate text-center text-[8.5px] font-black leading-tight text-white">
          {locked ? '🔒 ' : ''}
          {label}
        </span>
      </button>
      {(p1 || p2) && (
        <span className="absolute -right-1 -top-1.5 z-10 flex gap-0.5">
          {p1 && (
            <button
              type="button"
              tabIndex={-1}
              disabled={!onPickP1}
              aria-label="Switch to P1"
              onClick={onPickP1 ? blurOnClick(onPickP1) : undefined}
              className={`relative rounded-full px-1.5 py-px text-[8px] font-black leading-[13px] text-white shadow ring-1 ring-white/40 transition before:absolute before:-inset-1.5 before:content-[''] ${
                onPickP1 ? 'cursor-pointer hover:scale-110 active:scale-95' : ''
              }`}
              style={{ background: p1 }}
            >
              P1
            </button>
          )}
          {p2 && (
            <button
              type="button"
              tabIndex={-1}
              disabled={!onPickP2}
              aria-label="Switch to P2"
              onClick={onPickP2 ? blurOnClick(onPickP2) : undefined}
              className={`relative rounded-full px-1.5 py-px text-[8px] font-black leading-[13px] text-white shadow ring-1 ring-white/40 transition before:absolute before:-inset-1.5 before:content-[''] ${
                onPickP2 ? 'cursor-pointer hover:scale-110 active:scale-95' : ''
              }`}
              style={{ background: p2 }}
            >
              P2
            </button>
          )}
        </span>
      )}
    </div>
  );
}

const noopSubscribe = (): (() => void) => () => {};
const nullView = (): OnlineView | null => null;
