import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';
import { soundManager } from '../audio/soundManager';
import { CLASSIC_ATTACK_COOLDOWN, getTeamPalette } from '../engine/constants';
import { TEAM_SLOTS, lineupToSlots, teammateSlotOf, teamOfSlot, validateTeamLineup } from '../engine/teams';
import type {
  AiDifficulty,
  AttackType,
  FighterId,
  MatchFormat,
  SlotController,
  Team,
  WarriorDefinition,
} from '../engine/types';
import { WARRIOR_ROSTER, getWarriorDefinition } from '../engine/warriors/registry';
import type { GameSession } from '../game/session';
import { ATTACK_TYPE_META, getWarriorMeta, isWarriorUnlocked, speedIcon } from '../game/warriorMeta';
import type { OnlineSession, OnlineView } from '../net/onlineSession';
import { dragTurntable, hoverTurntable, resetTurntableMarks, turntable } from '../scene/turntable';
import { blurOnClick } from './controls';
import { MapSelector } from './MapSelector';
import { PingBadge } from './onlineWidgets';
import { useBackHandler } from './useBackHandler';

const DIFFICULTIES: readonly { id: AiDifficulty; label: string; icon: string }[] = [
  { id: 'chill', label: 'Chill', icon: '😌' },
  { id: 'normal', label: 'Normal', icon: '🙂' },
  { id: 'sweaty', label: 'Sweaty', icon: '🥵' },
  { id: 'perfect', label: 'Perfect', icon: '💯' },
];

const MATCH_FORMATS: readonly { id: MatchFormat; label: string }[] = [
  { id: '1v1', label: '1v1' },
  { id: '2v2', label: '2v2' },
];

/**
 * Warrior Select over the persistent 3D arena. The view never turns: Team A (Blue) always stands on
 * the left and Team B (Red) on the right, whoever drives which side (P1, P2 or the AI).
 * - Top bar: back, LOCAL / ONLINE badge, title, 1v1 | 2v2 toggle (ping online)
 * - Team headers: every slot's warrior and a clickable controller pill (AI / Player 1 / Player 2)
 * - 3D pedestals with drag-to-spin (tap one to pick for it), VS bolt
 * - Skills panels (1v1: both sides; 2v2: the team being picked for), roster dock
 * - Footer: AI difficulty + PLAY (online: READY · status · READY)
 */
export function WarriorSelect({ session, online }: { session: GameSession; online?: OnlineSession }) {
  const { matchMode, matchFormat } = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  // Online play is always a 1v1
  if (matchFormat === '2v2' && matchMode !== 'online') return <TeamWarriorSelect session={session} />;
  return <DuelWarriorSelect session={session} online={online} />;
}

/* ==========================================================================
   Shared pieces
   ========================================================================== */

/** The full-screen select overlay (safe-area padding, dark top and bottom over the 3D stage) */
function SelectShell({ children }: { children: ReactNode }) {
  return (
    <div
      className="@container screen-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col"
      style={{
        paddingTop: 'max(0.45rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.55rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.55rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(180deg, rgba(7,11,20,0.92) 0%, rgba(7,11,20,0.5) 17%, rgba(7,11,20,0) 25%, rgba(7,11,20,0) 46%, rgba(7,11,20,0.72) 54%, rgba(7,11,20,0.95) 100%)',
      }}
    >
      {children}
    </div>
  );
}

/** LOCAL (one device) or ONLINE (a remote rival), always on show next to the back button */
function ModeBadge({ online }: { online: boolean }) {
  return online ? (
    <span
      role="status"
      aria-label="Online match"
      className="flex h-7 shrink-0 items-center gap-1 rounded-full border border-emerald-300/60 bg-emerald-950/85 px-1.5 text-[9px] font-black uppercase tracking-[0.08em] text-emerald-100 shadow-md"
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
      Online
    </span>
  ) : (
    <span
      role="status"
      aria-label="Local match"
      className="flex h-7 shrink-0 items-center gap-1 rounded-full border border-amber-300/55 bg-amber-950/80 px-1.5 text-[9px] font-black uppercase tracking-[0.08em] text-amber-100 shadow-md"
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_#fcd34d]" />
      Local
    </span>
  );
}

/** Offline: a 1v1 duel or a 2v2 team battle, alongside the Deathmatch (60s + 30s shrinking court) toggle */
function FormatToggle({ session, format }: { session: GameSession; format: MatchFormat }) {
  const { deathmatch } = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={deathmatch}
        aria-label="Deathmatch mode"
        title="Deathmatch: After 1 min, court shrinks to 0.8x for 30s overtime"
        tabIndex={-1}
        onClick={blurOnClick(() => session.setDeathmatch(!deathmatch))}
        className={`flex shrink-0 items-center gap-0.5 rounded-full border px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider shadow-md transition active:scale-95 ${
          deathmatch
            ? 'border-rose-300/80 bg-gradient-to-b from-rose-500 to-red-700 text-white shadow-[0_0_10px_rgba(244,63,94,0.45)]'
            : 'border-white/20 bg-slate-950/85 text-slate-300 hover:text-white'
        }`}
      >
        <span aria-hidden="true" className="text-[10px] leading-none">
          💀
        </span>
        <span className="@max-[439px]:hidden">Deathmatch</span>
        <span className="@min-[440px]:hidden">DM</span>
      </button>
      <div role="radiogroup" aria-label="Match format" className="flex shrink-0 gap-0.5 rounded-full border border-white/20 bg-slate-950/85 p-0.5 shadow-md">
        {MATCH_FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={format === f.id}
            tabIndex={-1}
            onClick={blurOnClick(() => {
              if (format === f.id) return;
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
    </div>
  );
}

/**
 * Online: the room's Auto / Classic. The host taps to switch it (which takes back both players' READY), the
 * guest reads it.
 */
function RoomModePill({ online, view }: { online: OnlineSession; view: OnlineView }) {
  const isAuto = view.combatMode === 'standard';
  const host = view.role === 'host';
  const label = isAuto ? 'Auto' : 'Classic';
  return (
    <button
      type="button"
      tabIndex={-1}
      disabled={!host}
      title={host ? `${label} mode · tap for ${isAuto ? 'Classic' : 'Auto'}` : `${label} mode · the host picks`}
      aria-label={`Room game mode: ${label}`}
      onClick={blurOnClick(() => online.setCombatMode(isAuto ? 'classic' : 'standard'))}
      className={`flex h-7 shrink-0 items-center rounded-full border px-2 text-[9.5px] font-black uppercase tracking-wider text-white shadow-md transition active:scale-95 disabled:active:scale-100 ${
        isAuto ? 'border-sky-300/60 bg-blue-700/90' : 'border-orange-300/60 bg-red-600/90'
      } ${host ? 'hover:brightness-110' : 'opacity-80'}`}
    >
      {label}
    </button>
  );
}

/**
 * Top bar: back + LOCAL / ONLINE on the left, the title centred, the format toggle (or ping) on the right. An
 * online room's mode sits beside the ping, or where a narrow phone has room: in place of ONLINE, which the ping says too
 */
function SelectHeader({
  onBack,
  online,
  roomMode = null,
  right,
}: {
  onBack: () => void;
  online: boolean;
  roomMode?: ReactNode;
  right: ReactNode;
}) {
  return (
    <header className="pointer-events-auto relative z-30 flex items-center gap-1.5">
      <div className="flex min-w-0 flex-1 basis-0 items-center gap-1">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Back"
          onClick={blurOnClick(onBack)}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-slate-950/85 text-base font-black text-white shadow-md transition active:scale-90"
        >
          ←
        </button>
        {roomMode !== null && <div className="@min-[500px]:hidden">{roomMode}</div>}
        <div className={roomMode !== null ? '@max-[500px]:hidden' : undefined}>
          <ModeBadge online={online} />
        </div>
      </div>
      <h1 className="select-title shrink-0 whitespace-nowrap text-[clamp(14px,4.2vw,22px)] font-black uppercase leading-none tracking-tight text-white">
        Warrior Select
      </h1>
      <div className="flex min-w-0 flex-1 basis-0 items-center justify-end gap-1">
        {roomMode !== null && <div className="@max-[500px]:hidden">{roomMode}</div>}
        {right}
      </div>
    </header>
  );
}

const CONTROLLER_META: Record<SlotController, { tag: string; label: string; icon: string }> = {
  ai: { tag: 'AI', label: 'AI', icon: '🤖' },
  p1: { tag: 'P1', label: 'Player 1', icon: '🎮' },
  p2: { tag: 'P2', label: 'Player 2', icon: '🎮' },
};

const CONTROLLER_ORDER: readonly SlotController[] = ['ai', 'p1', 'p2'];

/** The keys (or the AI level) behind each controller choice; no key hints on touch screens */
function controllerHint(controller: SlotController, classic: boolean, mobile: boolean, difficulty: AiDifficulty): string | null {
  if (controller === 'ai') return `${DIFFICULTIES.find((d) => d.id === difficulty)?.label ?? 'Normal'} bot`;
  if (mobile) return null;
  if (controller === 'p1') return classic ? 'A/D + Q W E' : 'A/D + E';
  return classic ? 'Arrows + I O P' : 'Arrows + P';
}

/**
 * A slot's controller pill: tap to open AI / Player 1 / Player 2. P1 and P2 drive one slot each
 * (the session moves them cleanly), the AI any number.
 */
function ControllerDropdown({
  team,
  value,
  slotName,
  align,
  hint,
  onChange,
}: {
  team: Team;
  value: SlotController;
  /** "A1", "Blue": names the slot for screen readers */
  slotName: string;
  align: 'left' | 'center' | 'right';
  hint: (controller: SlotController) => string | null;
  onChange: (controller: SlotController) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const palette = getTeamPalette(team);
  const meta = CONTROLLER_META[value];
  const human = value !== 'ai';

  useEffect(() => {
    if (!open) return;
    const onDown = (e: Event) => {
      if (rootRef.current && e.target instanceof Node && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open]);
  useBackHandler(open, () => setOpen(false));

  const menuPosition = align === 'left' ? 'left-0' : align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2';

  return (
    <div ref={rootRef} className="pointer-events-auto relative">
      <button
        type="button"
        tabIndex={-1}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${slotName} controller: ${meta.label}`}
        onClick={blurOnClick(() => {
          soundManager.playUiClick();
          setOpen((o) => !o);
        })}
        className="flex h-6 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-[9px] font-black uppercase tracking-wider text-white shadow-md transition hover:brightness-125 active:scale-95"
        style={{
          borderColor: open || human ? palette.light : `${palette.light}66`,
          background: human ? `linear-gradient(180deg, ${palette.primary}cc 0%, ${palette.dark}f0 100%)` : 'rgba(2,6,23,0.88)',
          boxShadow: open ? `0 0 12px ${palette.glow}88` : undefined,
        }}
      >
        <span aria-hidden="true" className="text-[11px] leading-none">
          {meta.icon}
        </span>
        {/* Narrow screens: P1 / P2 so four pills fit side by side */}
        <span className={value === 'ai' ? '' : '@max-[399px]:hidden'}>{meta.label}</span>
        {value !== 'ai' && <span className="@min-[400px]:hidden">{meta.tag}</span>}
        <span aria-hidden="true" className={`text-[8px] transition-transform ${open ? 'rotate-180' : ''}`}>
          ▼
        </span>
      </button>
      {open && (
        <div
          role="menu"
          aria-label={`${slotName} controller`}
          className={`modal-pop absolute top-full z-40 mt-1 flex w-[150px] flex-col gap-0.5 rounded-xl border border-white/15 bg-slate-950/95 p-1 shadow-2xl backdrop-blur-md ${menuPosition}`}
        >
          {CONTROLLER_ORDER.map((c) => {
            const m = CONTROLLER_META[c];
            const checked = c === value;
            const h = hint(c);
            return (
              <button
                key={c}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                tabIndex={-1}
                onClick={blurOnClick(() => {
                  setOpen(false);
                  if (!checked) onChange(c);
                })}
                className={`flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-left transition ${
                  checked ? 'bg-white/12' : 'hover:bg-white/8'
                }`}
              >
                <span aria-hidden="true" className="w-3 text-[10px] font-black" style={{ color: palette.light }}>
                  {checked ? '✓' : ''}
                </span>
                <span aria-hidden="true" className="text-[13px] leading-none">
                  {m.icon}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-[10px] font-black uppercase tracking-wider text-white">{m.label}</span>
                  {h && <span className="truncate text-[8.5px] font-semibold text-slate-400">{h}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** A pill that only reads (online: YOU / RIVAL) */
function StaticPill({ team, icon, label }: { team: Team; icon: string; label: string }) {
  const palette = getTeamPalette(team);
  return (
    <span
      className="flex h-6 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-[9px] font-black uppercase tracking-wider text-white shadow-md"
      style={{ borderColor: palette.light, background: `linear-gradient(180deg, ${palette.primary}cc 0%, ${palette.dark}f0 100%)` }}
    >
      <span aria-hidden="true" className="text-[11px] leading-none">
        {icon}
      </span>
      {label}
    </span>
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

/** Team-tinted Skills Panel for one warrior (or the Random / Waiting state) */
function SkillsPanel({
  team,
  warriorId,
  random,
  classic,
  prefix,
}: {
  team: Team;
  warriorId: string | null;
  random: boolean;
  classic: boolean;
  /** "A1": titles the panel "A1: Cat Skills" (2v2) */
  prefix?: string;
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
          {prefix ? `${prefix}: ` : ''}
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
          {prefix ? `${prefix}: ` : ''}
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
                <p className="mt-0.5 text-[9px] font-semibold leading-[1.18] text-slate-300/92 sm:text-[9.5px] [@media(max-height:700px)]:hidden">{c.blurb}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** One warrior's drag-to-spin zone over its pedestal (a tap without dragging picks for that slot) */
function SpinZone({
  slot,
  glow,
  active = false,
  random = false,
  hint = true,
  onTap,
  label,
}: {
  slot: FighterId;
  /** Team-coloured floor glow ('left' / 'right' = which way it leans), none for a 2v2 slot (its team zone glows) */
  glow?: 'left' | 'right';
  active?: boolean;
  random?: boolean;
  /** Show the "drag to spin" chip (1v1: room for it) */
  hint?: boolean;
  onTap?: () => void;
  label: string;
}) {
  const team = teamOfSlot(slot);
  const dragRef = useRef<{ id: number; x: number; t: number; moved: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    dragRef.current = { id: e.pointerId, x: e.clientX, t: performance.now(), moved: 0 };
    turntable.dragging[slot] = true;
    turntable.velocity[slot] = 0;
    hoverTurntable(slot, true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const now = performance.now();
    dragTurntable(slot, e.clientX - d.x, (now - d.t) / 1000);
    d.moved += Math.abs(e.clientX - d.x);
    d.x = e.clientX;
    d.t = now;
  };
  const onEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (d?.id !== e.pointerId) return;
    dragRef.current = null;
    turntable.dragging[slot] = false;
    turntable.velocity[slot] = Math.max(-9, Math.min(9, turntable.velocity[slot]));
    if (e.type === 'pointerup' && d.moved < 12) onTap?.();
    if (e.pointerType !== 'mouse') hoverTurntable(slot, false);
  };
  return (
    <div
      aria-label={label}
      className={`pointer-events-auto relative -mt-1 flex min-w-0 flex-1 touch-none select-none items-end justify-center rounded-2xl pb-1 pt-1 transition-colors ${
        onTap ? 'cursor-pointer hover:bg-white/[0.04]' : ''
      } ${active ? 'ring-1 ring-inset ring-white/15' : ''} ${glow === 'left' ? 'select-glow-left' : glow === 'right' ? 'select-glow-right' : ''}`}
      style={{ ['--glow' as string]: getTeamPalette(team).glow }}
      onPointerEnter={() => hoverTurntable(slot, true)}
      onPointerLeave={() => hoverTurntable(slot, false)}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onEnd}
      onPointerCancel={(e) => {
        onEnd(e);
        hoverTurntable(slot, false);
      }}
      onLostPointerCapture={onEnd}
    >
      {random && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center pb-5">
          <span
            className={`select-title font-black leading-none text-white/90 ${hint ? 'text-[72px]' : 'text-[54px]'}`}
            style={{ textShadow: `0 0 28px ${getTeamPalette(team).glow}, 0 6px 18px rgba(0,0,0,0.85)` }}
          >
            ?
          </span>
        </div>
      )}
      {hint && (
        <span className="rounded-full border border-white/10 bg-slate-950/65 px-2.5 py-0.5 text-[9.5px] font-bold text-slate-200/85">
          {random ? '🎲 random' : '⟲ drag to spin'}
        </span>
      )}
    </div>
  );
}

function VsBolt() {
  return (
    <div aria-hidden="true" className="vs-bolt pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2">
      <span className="vs-bolt-flash">⚡</span>
      <span className="vs-bolt-text">VS</span>
    </div>
  );
}

/** A pick badge on a roster tile: who has this warrior (P1 / P2 / AI, or YOU / RIVAL online) */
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
  teammate = false,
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
  /** The pick of the slot being picked for */
  selected: boolean;
  /** 2v2: the teammate's pick (a softer outline in the team colour) */
  teammate?: boolean;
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
          unavailable !== undefined ? 'cursor-not-allowed opacity-55' : 'hover:bg-slate-800/70 active:scale-95'
        } ${selected ? 'bg-slate-800/95' : teammate ? 'bg-slate-900/90' : 'border-white/10 bg-slate-900/80'}`}
        style={
          selected
            ? { borderColor: selectColor, boxShadow: `0 0 12px ${selectColor}88` }
            : teammate
              ? { borderColor: `${selectColor}99` }
              : undefined
        }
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

/** The roster dock: a cockpit tab naming who is being picked for, over the 5x2 grid */
function RosterDock({ tab, accent, disabled = false, children }: { tab: ReactNode; accent: string; disabled?: boolean; children: ReactNode }) {
  return (
    <div className="pointer-events-auto mt-1.5 flex flex-col">
      <div
        className="mx-auto flex items-center gap-1 rounded-t-xl border-x border-t border-white/20 bg-gradient-to-b from-slate-800/95 to-slate-950/95 px-3.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-slate-200 shadow"
        style={{ boxShadow: `inset 0 1px 0 ${accent}44` }}
      >
        {tab}
      </div>
      <div className="flex flex-col gap-1 rounded-2xl border border-white/15 bg-slate-950/88 p-1 shadow-xl backdrop-blur-md sm:p-1.5">
        <div
          role="listbox"
          aria-label="Warrior roster"
          aria-disabled={disabled}
          className={`grid grid-cols-5 gap-1 transition-opacity sm:gap-1.5 ${disabled ? 'opacity-50' : ''}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** AI difficulty: four levels, emoji over the word so every label fits on a phone (dimmed with no AI in the match) */
function DifficultyPicker({ session, value, hasAi }: { session: GameSession; value: AiDifficulty; hasAi: boolean }) {
  return (
    <div
      className={`flex min-w-0 flex-[1.6] flex-col justify-center gap-0.5 rounded-2xl border border-white/15 bg-slate-950/90 px-1 py-1 transition-opacity ${
        hasAi ? '' : 'opacity-55'
      }`}
    >
      <span className="text-center text-[8px] font-black uppercase tracking-widest text-slate-400">
        AI Difficulty{hasAi ? '' : ' · no AI'}
      </span>
      <div role="radiogroup" aria-label="AI difficulty" className="flex gap-0.5">
        {DIFFICULTIES.map((d) => (
          <button
            key={d.id}
            type="button"
            role="radio"
            tabIndex={-1}
            aria-checked={value === d.id}
            onClick={blurOnClick(() => session.input.setAiDifficulty(d.id))}
            className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-px rounded-xl px-0.5 py-0.5 text-[8.5px] font-black transition active:scale-95 ${
              value === d.id ? 'bg-white text-slate-950 shadow' : 'bg-white/5 text-slate-200/85 hover:bg-white/10'
            }`}
          >
            <span aria-hidden="true" className="text-[12px] leading-none">
              {d.icon}
            </span>
            <span className="max-w-full truncate leading-tight">{d.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * The PLAY button's words for a controller set (slot order; a 1v1's slots are its teams): WATCH!
 * with no players, PLAY CO-OP! with both players on one team, FIGHT! otherwise
 */
function playLabel(controllers: readonly SlotController[]): string {
  const playerTeams = controllers.flatMap((c, slot) => (c === 'ai' ? [] : [teamOfSlot(slot)]));
  if (playerTeams.length === 0) return 'WATCH!';
  if (playerTeams.length === 2 && playerTeams[0] === playerTeams[1]) return 'PLAY CO-OP!';
  return 'FIGHT!';
}

function PlayButton({
  label,
  lockedBy,
  onClick,
}: {
  label: string;
  /** Why the match can't start yet, shown on the locked button; null when it can */
  lockedBy: string | null;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      disabled={lockedBy !== null}
      onClick={blurOnClick(onClick)}
      className={`play-btn fight-btn min-w-0 flex-1 whitespace-nowrap !py-1.5 ${lockedBy !== null || label.length > 7 ? '!text-[clamp(14px,4.4cqw,18px)]' : '!text-[21px]'}`}
    >
      {lockedBy !== null ? `🔒 ${lockedBy}` : label}
    </button>
  );
}

/** Team-tinted READY / LOCKED IN toggle button (online) */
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
        boxShadow: ready ? `0 4px 0 ${palette.dark}, 0 0 18px ${palette.glow}99` : `0 4px 0 rgba(2,6,23,0.92), inset 0 1px 0 ${palette.light}44`,
      }}
    >
      <span className="text-[17px] font-black italic leading-none tracking-wide text-white drop-shadow">{ready ? 'READY' : 'READY?'}</span>
      <span className={`mt-0.5 text-[8.5px] font-black uppercase tracking-widest ${ready ? 'text-white/90' : 'text-white/75'}`}>
        {caption ?? (ready ? 'Locked in' : 'Tap to lock')}
      </span>
    </button>
  );
}

/* ==========================================================================
   1v1: Blue (left) vs Red (right), each driven by the AI, P1 or P2 (online: you vs your rival)
   ========================================================================== */

/** One side of the 1v1 header: the warrior's name, its controller pill, tagline and stat chips */
function DuelSideHeader({
  team,
  warriorId,
  random,
  active,
  control,
  onSelect,
}: {
  team: Team;
  warriorId: string | null;
  random: boolean;
  active: boolean;
  control: ReactNode;
  onSelect?: () => void;
}) {
  const palette = getTeamPalette(team);
  const warrior = warriorId ? getWarriorDefinition(warriorId) : null;
  const meta = warriorId ? getWarriorMeta(warriorId) : null;
  const name = random ? 'Random' : (warrior?.name ?? 'Choosing…');
  return (
    <div
      className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center"
      onPointerEnter={() => hoverTurntable(team, true)}
      onPointerLeave={() => hoverTurntable(team, false)}
    >
      <button
        type="button"
        tabIndex={-1}
        disabled={!onSelect}
        aria-pressed={active}
        aria-label={`${palette.shortLabel}: ${name}`}
        onClick={onSelect ? blurOnClick(onSelect) : undefined}
        className={`flex w-full min-w-0 flex-col items-center rounded-2xl px-1 pt-0.5 transition ${
          onSelect ? 'cursor-pointer hover:bg-white/5 active:scale-[0.98]' : ''
        }`}
      >
        <h2
          className={`select-title w-full truncate font-black uppercase leading-none text-white ${
            name.length > 10 ? 'text-[18px] sm:text-[21px]' : name.length > 7 ? 'text-[22px] sm:text-[25px]' : 'text-[26px] sm:text-[28px]'
          }`}
          style={active ? { textShadow: `0 3px 0 #020617, 0 0 16px ${palette.glow}` } : undefined}
        >
          {name}
        </h2>
        <span
          aria-hidden="true"
          className="mt-0.5 h-[3px] w-10 rounded-full transition-opacity"
          style={{ background: palette.light, opacity: active ? 1 : 0, boxShadow: `0 0 8px ${palette.glow}` }}
        />
      </button>
      {control}
      <p className="w-full truncate text-[9.5px] font-semibold text-slate-300/85">{random ? 'Random every match' : (meta?.tagline ?? ' ')}</p>
      {warrior && meta && !random ? (
        <div className="flex flex-wrap justify-center gap-1">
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
        <div className="flex justify-center">
          <span className="stat-badge">🎲 Any warrior</span>
        </div>
      )}
    </div>
  );
}

const TEAMS: readonly Team[] = [0, 1];

function DuelWarriorSelect({ session, online }: { session: GameSession; online?: OnlineSession }) {
  const roster = useSyncExternalStore(session.subscribeRoster, session.getRoster);
  const { localTeam, matchMode, aiDifficulty, gameplayMode, controlMode, duelControllers } = useSyncExternalStore(
    session.input.subscribe,
    session.input.getConfig,
  );
  const opponentChoice = useSyncExternalStore(session.subscribeRoster, session.getOpponentChoice);
  const playerRandom = useSyncExternalStore(session.subscribeRoster, session.getPlayerRandom);
  const onlineView = useSyncExternalStore(online?.subscribe ?? noopSubscribe, online?.getView ?? nullView);

  const isOnline = matchMode === 'online' && online !== undefined && onlineView !== null;
  const vsAi = !isOnline && (matchMode === 'solo' || matchMode === 'aivai');
  const classic = gameplayMode === 'classic';
  const mobile = controlMode === 'mobile';

  // Everything below is by team: Blue (0) on the left, Red (1) on the right
  const aiRandom = vsAi && opponentChoice === 'random';
  const randomByTeam: readonly [boolean, boolean] = isOnline
    ? [false, false]
    : localTeam === 0
      ? [playerRandom, aiRandom]
      : [aiRandom, playerRandom];
  const idByTeam: readonly [string | null, string | null] = isOnline
    ? localTeam === 0
      ? [roster[0], onlineView.opponentWarrior]
      : [onlineView.opponentWarrior, roster[1]]
    : [roster[0], roster[1]];

  /** The side the roster picks for offline (starts on P1's side) */
  const [pickedTeam, setPickedTeam] = useState<Team>(() => {
    const p1 = duelControllers.indexOf('p1');
    return p1 === 1 ? 1 : p1 === 0 ? 0 : localTeam;
  });
  const activeTeam: Team = isOnline ? localTeam : pickedTeam;
  const editable = !(isOnline && onlineView.localReady);
  const localUnlocked = isWarriorUnlocked(roster[localTeam]);
  const activePalette = getTeamPalette(activeTeam);

  /** P1 / P2 / AI offline; YOU / RIVAL online */
  const tagOf = (team: Team): string => (isOnline ? (team === localTeam ? 'YOU' : 'RIVAL') : CONTROLLER_META[duelControllers[team]].tag);

  const selectTeam = (team: Team) => {
    if (isOnline || team === pickedTeam) return;
    soundManager.playUiClick();
    setPickedTeam(team);
  };
  const pickWarrior = (id: string) => {
    if (!editable) return;
    if (activeTeam === localTeam) session.choosePlayerWarrior(id);
    else session.chooseOpponentWarrior(id);
    soundManager.playIntro(id);
  };
  const pickRandom = () => {
    if (!editable) return;
    if (activeTeam === localTeam) session.rollRandomPlayer();
    else session.rollRandomOpponent();
  };
  const startFight = () => {
    if (!localUnlocked) return;
    const otherTeam: Team = localTeam === 0 ? 1 : 0;
    if (!isWarriorUnlocked(roster[otherTeam])) session.setWarrior(otherTeam, 'cat');
    soundManager.playUiClick();
    session.startMatch();
  };

  useEffect(() => {
    turntable.activeTeam = isOnline ? null : activeTeam;
    turntable.activeSlot = isOnline ? null : activeTeam;
  }, [isOnline, activeTeam]);

  const [blueRandom, redRandom] = randomByTeam;
  useEffect(() => {
    turntable.random[0] = blueRandom;
    turntable.random[1] = redRandom;
  }, [blueRandom, redRandom]);

  useEffect(() => resetTurntableMarks, []);

  const badgesFor = (matches: (team: Team) => boolean): TileBadge[] =>
    TEAMS.filter(matches).map((team) => ({
      key: `team-${team}`,
      label: tagOf(team),
      color: getTeamPalette(team).primary,
      ariaLabel: `Switch to ${getTeamPalette(team).shortLabel} (${tagOf(team)})`,
      onPick: isOnline ? undefined : () => selectTeam(team),
    }));

  const controlFor = (team: Team): ReactNode => {
    if (isOnline) return team === localTeam ? <StaticPill team={team} icon="🙂" label="You" /> : <StaticPill team={team} icon="🌐" label="Rival" />;
    return (
      <ControllerDropdown
        team={team}
        value={duelControllers[team]}
        slotName={getTeamPalette(team).label}
        align={team === 0 ? 'left' : 'right'}
        hint={(c) => controllerHint(c, classic, mobile, aiDifficulty)}
        onChange={(c) => {
          soundManager.playUiClick();
          session.setDuelController(team, c);
        }}
      />
    );
  };

  /** Online: each side's READY under its own column (yours toggles, the rival's only shows) */
  const onlineReadyButton = (team: Team): ReactNode => {
    if (!isOnline) return null;
    if (team !== localTeam) {
      return <ReadyButton team={team} ready={onlineView.opponentReady} caption={onlineView.opponentReady ? 'Locked in' : 'Choosing…'} />;
    }
    return (
      <ReadyButton
        team={team}
        ready={onlineView.localReady}
        disabled={!localUnlocked}
        onToggle={() => {
          soundManager.playUiClick();
          online.setReady(!onlineView.localReady);
        }}
        caption={onlineView.localReady ? 'Tap to cancel' : 'Tap to lock'}
      />
    );
  };

  return (
    <SelectShell>
      <SelectHeader
        online={isOnline}
        onBack={isOnline ? online.leaveToLobby : session.goToMenu}
        roomMode={isOnline ? <RoomModePill online={online} view={onlineView} /> : null}
        right={isOnline ? <PingBadge online={online} /> : <FormatToggle session={session} format="1v1" />}
      />

      {/* ---------------- Team headers: Blue left, Red right ---------------- */}
      <div className="pointer-events-auto relative z-20 mt-1 flex items-start">
        {TEAMS.map((team) => (
          <DuelSideHeader
            key={team}
            team={team}
            warriorId={idByTeam[team]}
            random={randomByTeam[team]}
            active={!isOnline && activeTeam === team}
            control={controlFor(team)}
            onSelect={isOnline ? undefined : () => selectTeam(team)}
          />
        ))}
      </div>

      {/* ---------------- Pedestals (3D behind) + VS bolt ---------------- */}
      <div className="relative flex min-h-[96px] flex-1">
        {TEAMS.map((team) => (
          <SpinZone
            key={team}
            slot={team}
            glow={team === 0 ? 'left' : 'right'}
            active={!isOnline && activeTeam === team}
            random={randomByTeam[team]}
            label={`Drag to spin ${getTeamPalette(team).shortLabel}'s warrior`}
            onTap={isOnline ? undefined : () => selectTeam(team)}
          />
        ))}
        <VsBolt />
        {!localUnlocked && (
          <div
            className={`absolute top-1 -translate-x-1/2 whitespace-nowrap rounded-full border border-fuchsia-300/50 bg-fuchsia-950/80 px-3 py-0.5 text-[10px] font-black text-fuchsia-100 shadow-lg ${
              localTeam === 0 ? 'left-1/4' : 'left-3/4'
            }`}
          >
            🔒 Preview only
          </div>
        )}
      </div>

      <MapSelector session={session} hostPicks={isOnline && onlineView.role === 'guest'} />

      {/* ---------------- Skills Panels: Blue left, Red right ---------------- */}
      <div className="pointer-events-auto mt-1 grid grid-cols-2 gap-1.5">
        {TEAMS.map((team) => (
          <SkillsPanel key={team} team={team} warriorId={idByTeam[team]} random={randomByTeam[team]} classic={classic} />
        ))}
      </div>

      {/* ---------------- Roster dock (9 warriors + Random) ---------------- */}
      <RosterDock
        accent={activePalette.light}
        disabled={!editable}
        tab={
          isOnline ? (
            <span>{onlineView.localReady ? 'Locked In' : 'Choose Your Warrior'}</span>
          ) : (
            <>
              <span className="text-slate-300">Choose warrior for</span>
              <span style={{ color: activePalette.light }}>Team {activePalette.shortLabel}</span>
              <span className="rounded px-1 text-[8px] text-white" style={{ background: activePalette.primary }}>
                {tagOf(activeTeam)}
              </span>
            </>
          )
        }
      >
        {WARRIOR_ROSTER.map((w) => {
          const m = getWarriorMeta(w.id);
          const has = (team: Team) => !randomByTeam[team] && idByTeam[team] === w.id;
          return (
            <RosterTile
              key={w.id}
              label={w.name}
              glyph={m.emoji}
              glyphColor={m.color}
              locked={!isWarriorUnlocked(w.id)}
              selected={has(activeTeam)}
              selectColor={activePalette.light}
              badges={badgesFor(has)}
              onClick={() => pickWarrior(w.id)}
            />
          );
        })}
        <RosterTile
          label="Random"
          glyph="🎲"
          glyphColor="#a78bfa"
          selected={randomByTeam[activeTeam]}
          selectColor={activePalette.light}
          badges={badgesFor((team) => randomByTeam[team])}
          onClick={pickRandom}
        />
      </RosterDock>

      {/* ---------------- Footer: AI difficulty + PLAY, or online READY · status · READY ---------------- */}
      {isOnline ? (
        <div className="pointer-events-auto mt-1.5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] items-stretch gap-1.5">
          {onlineReadyButton(0)}
          <div className="fight-btn play-btn flex flex-col items-center justify-center !py-1 !text-[17px] leading-tight" aria-live="polite">
            {onlineView.localReady && onlineView.opponentReady ? 'STARTING!' : onlineView.localReady ? 'WAITING…' : 'LOCK IN!'}
          </div>
          {onlineReadyButton(1)}
        </div>
      ) : (
        <div className="pointer-events-auto mt-1.5 flex items-stretch gap-1.5">
          <DifficultyPicker session={session} value={aiDifficulty} hasAi={duelControllers.includes('ai')} />
          <PlayButton label={playLabel(duelControllers)} lockedBy={localUnlocked ? null : 'Warrior locked'} onClick={startFight} />
        </div>
      )}
    </SelectShell>
  );
}

/* ==========================================================================
   2v2: two warriors a side (A1 A2 | B1 B2, left to right), each slot driven by the AI, P1 or P2
   ========================================================================== */

const TEAM_LETTERS = ['A', 'B'] as const;

/** "A1" / "A2" (Team A = Blue) and "B1" / "B2" (Team B = Red) for slots [A0, B0, A1, B1] */
function slotLabel(slot: FighterId): string {
  return `${TEAM_LETTERS[teamOfSlot(slot)]}${slot < 2 ? 1 : 2}`;
}

/** The slots left to right on screen: A1, A2 (Blue) | B1, B2 (Red) */
const SCREEN_SLOTS: readonly FighterId[] = [0, 2, 1, 3];

/** Font size for "A1: NAME" in a quarter-width column */
function slotNameSize(name: string): string {
  return name.length > 9 ? 'text-[11.5px]' : name.length > 6 ? 'text-[13.5px]' : 'text-[16px]';
}

/** One 2v2 slot's header: "A1: CAT" (tap to pick for it) over its controller pill */
function TeamSlotHeader({
  slot,
  warriorId,
  random,
  active,
  control,
  onSelect,
}: {
  slot: FighterId;
  warriorId: string;
  random: boolean;
  active: boolean;
  control: ReactNode;
  onSelect: () => void;
}) {
  const palette = getTeamPalette(teamOfSlot(slot));
  const name = random ? 'Random' : getWarriorDefinition(warriorId).name;
  return (
    <div
      className="flex min-w-0 flex-1 flex-col items-center gap-1"
      onPointerEnter={() => hoverTurntable(slot, true)}
      onPointerLeave={() => hoverTurntable(slot, false)}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-pressed={active}
        aria-label={`${slotLabel(slot)}: ${name}`}
        onClick={blurOnClick(onSelect)}
        className="flex h-[34px] w-full min-w-0 flex-col items-center justify-end rounded-xl px-0.5 transition hover:bg-white/5 active:scale-[0.97]"
      >
        <span
          className={`select-title w-full break-words text-center font-black uppercase leading-[0.95] text-white ${slotNameSize(name)}`}
          style={active ? { textShadow: `0 3px 0 #020617, 0 0 14px ${palette.glow}` } : undefined}
        >
          <span style={{ color: palette.light }}>{slotLabel(slot)}:</span> {name}
        </span>
        <span
          aria-hidden="true"
          className="mt-0.5 h-[3px] w-8 shrink-0 rounded-full transition-opacity"
          style={{ background: palette.light, opacity: active ? 1 : 0, boxShadow: `0 0 8px ${palette.glow}` }}
        />
      </button>
      <div className="flex w-full justify-center">{control}</div>
    </div>
  );
}

function TeamWarriorSelect({ session }: { session: GameSession }) {
  const lineup = useSyncExternalStore(session.subscribeRoster, session.getLineup);
  const randomBySlot = useSyncExternalStore(session.subscribeRoster, session.getLineupRandom);
  const { aiDifficulty, gameplayMode, controlMode, slotControllers } = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  const classic = gameplayMode === 'classic';
  const mobile = controlMode === 'mobile';
  const ids = lineupToSlots(lineup);
  const controllers = slotControllers;

  const [activeSlot, setActiveSlot] = useState<FighterId>(() => {
    const p1 = slotControllers.indexOf('p1');
    return p1 >= 0 ? p1 : 0;
  });
  const activeTeam = teamOfSlot(activeSlot);
  const activePalette = getTeamPalette(activeTeam);
  // Every warrior unlocked, and a team's two warriors differ (the session keeps it so; the engine
  // refuses anything else)
  const lockedBy = !ids.every(isWarriorUnlocked) ? 'Warrior locked' : validateTeamLineup(ids).length > 0 ? 'Same warrior twice' : null;
  const tagOf = (slot: FighterId) => CONTROLLER_META[controllers[slot] ?? 'ai'].tag;

  const selectSlot = (slot: FighterId) => {
    if (slot === activeSlot) return;
    soundManager.playUiClick();
    setActiveSlot(slot);
  };
  const startFight = () => {
    if (lockedBy !== null) return;
    soundManager.playUiClick();
    session.startMatch();
  };

  useEffect(() => {
    turntable.activeTeam = activeTeam;
    turntable.activeSlot = activeSlot;
  }, [activeTeam, activeSlot]);

  useEffect(() => {
    for (let slot = 0; slot < 4; slot++) turntable.random[slot] = randomBySlot[slot] ?? false;
  }, [randomBySlot]);

  useEffect(() => resetTurntableMarks, []);

  const badgesFor = (matches: (slot: FighterId) => boolean): TileBadge[] =>
    SCREEN_SLOTS.filter(matches).map((slot) => ({
      key: `slot-${slot}`,
      label: tagOf(slot),
      color: getTeamPalette(teamOfSlot(slot)).primary,
      ariaLabel: `Switch to ${slotLabel(slot)} (${tagOf(slot)})`,
      onPick: () => selectSlot(slot),
    }));

  return (
    <SelectShell>
      <SelectHeader online={false} onBack={session.goToMenu} right={<FormatToggle session={session} format="2v2" />} />

      {/* ---------------- Team headers: A1 A2 (Blue) | B1 B2 (Red) ---------------- */}
      <div className="pointer-events-auto relative z-20 mt-1.5 flex items-start gap-0.5">
        {SCREEN_SLOTS.map((slot, i) => {
          const team = teamOfSlot(slot);
          const align = i === 0 ? 'left' : i === SCREEN_SLOTS.length - 1 ? 'right' : 'center';
          return (
            <TeamSlotHeader
              key={slot}
              slot={slot}
              warriorId={ids[slot]}
              random={randomBySlot[slot] ?? false}
              active={slot === activeSlot}
              onSelect={() => selectSlot(slot)}
              control={
                <ControllerDropdown
                  team={team}
                  value={controllers[slot] ?? 'ai'}
                  slotName={slotLabel(slot)}
                  align={align}
                  hint={(c) => controllerHint(c, classic, mobile, aiDifficulty)}
                  onChange={(c) => {
                    soundManager.playUiClick();
                    session.input.setSlotController(slot, c);
                  }}
                />
              }
            />
          );
        })}
      </div>

      {/* ---------------- Pedestals (3D behind): both warriors of a team on its pedestal ---------------- */}
      <div className="relative flex min-h-[90px] flex-1 gap-1">
        {TEAMS.map((team) => (
          <div key={team} className={`flex min-w-0 flex-1 ${team === 0 ? 'select-glow-left' : 'select-glow-right'}`} style={{ ['--glow' as string]: getTeamPalette(team).glow }}>
            {SCREEN_SLOTS.filter((slot) => teamOfSlot(slot) === team).map((slot) => (
              <SpinZone
                key={slot}
                slot={slot}
                active={slot === activeSlot}
                random={randomBySlot[slot] ?? false}
                hint={false}
                label={`Drag to spin ${slotLabel(slot)}'s warrior`}
                onTap={() => selectSlot(slot)}
              />
            ))}
          </div>
        ))}
        <VsBolt />
      </div>

      <MapSelector session={session} />

      {/* ---------------- Skills Panels: the team being picked for ---------------- */}
      <div className="pointer-events-auto mt-1 grid grid-cols-2 gap-1.5">
        {TEAM_SLOTS[activeTeam].map((slot) => (
          <SkillsPanel
            key={slot}
            team={activeTeam}
            warriorId={ids[slot]}
            random={randomBySlot[slot] ?? false}
            classic={classic}
            prefix={slotLabel(slot)}
          />
        ))}
      </div>

      {/* ---------------- Roster dock: picks for the active slot ---------------- */}
      <RosterDock
        accent={activePalette.light}
        tab={
          <>
            <span className="text-slate-300">Choose warriors for</span>
            <span style={{ color: activePalette.light }}>Team {activePalette.shortLabel}</span>
            <span className="rounded px-1 text-[8px] text-white" style={{ background: activePalette.primary }}>
              {slotLabel(activeSlot)}
            </span>
          </>
        }
      >
        {WARRIOR_ROSTER.map((w) => {
          const m = getWarriorMeta(w.id);
          const has = (slot: FighterId) => !randomBySlot[slot] && ids[slot] === w.id;
          // A team's two warriors differ: the teammate's own pick is not on offer for this slot
          const mateSlot = teammateSlotOf(activeSlot);
          return (
            <RosterTile
              key={w.id}
              label={w.name}
              glyph={m.emoji}
              glyphColor={m.color}
              locked={!isWarriorUnlocked(w.id)}
              unavailable={has(mateSlot) ? `${w.name} is already on ${slotLabel(mateSlot)}: a team can't field the same warrior twice` : undefined}
              selected={has(activeSlot)}
              teammate={has(mateSlot)}
              selectColor={activePalette.light}
              badges={badgesFor(has)}
              onClick={() => {
                session.setSlotWarrior(activeSlot, w.id);
                soundManager.playIntro(w.id);
              }}
            />
          );
        })}
        <RosterTile
          label="Random"
          glyph="🎲"
          glyphColor="#a78bfa"
          selected={randomBySlot[activeSlot] ?? false}
          selectColor={activePalette.light}
          badges={badgesFor((slot) => randomBySlot[slot] ?? false)}
          onClick={() => session.rollRandomSlot(activeSlot)}
        />
      </RosterDock>

      {/* ---------------- Footer: AI difficulty + PLAY ---------------- */}
      <div className="pointer-events-auto mt-1.5 flex items-stretch gap-1.5">
        <DifficultyPicker session={session} value={aiDifficulty} hasAi={controllers.includes('ai')} />
        <PlayButton label={playLabel(controllers)} lockedBy={lockedBy} onClick={startFight} />
      </div>
    </SelectShell>
  );
}

const noopSubscribe = (): (() => void) => () => {};
const nullView = (): OnlineView | null => null;
