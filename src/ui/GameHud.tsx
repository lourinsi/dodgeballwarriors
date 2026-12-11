import {
  useRef,
  useSyncExternalStore,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { MATCH_DURATION_SEC, getTeamPalette } from '../engine/constants';
import {
  SKILL_SLOTS,
  type FighterHud,
  type GameStateSnapshot,
  type SkillMeta,
  type SkillSlot,
  type SkillSlotState,
  type Team,
} from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { SettingsButton, blurOnClick } from './controls';

export type TauntBubbleDomRefs = [HTMLDivElement | null, HTMLDivElement | null];

const SLOT_KEY_LABELS: Readonly<Record<SkillSlot, string>> = {
  q: 'Q',
  w: 'W',
  e: 'E',
  r: 'R',
};

function formatMatchClock(secondsRemaining: number): string {
  const clamped = Math.max(0, Math.ceil(secondsRemaining));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}


function HpBarCard({
  fighter,
  badgeText,
  compact = false,
}: {
  fighter: FighterHud;
  badgeText: string;
  compact?: boolean;
}) {
  const palette = getTeamPalette(fighter.team);
  const hpPercent = Math.max(
    0,
    Math.min(100, (fighter.hp / fighter.maxHp) * 100),
  );

  return (
    <div
      className={`flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/78 px-2.5 py-1.5 backdrop-blur-md shadow-lg ${
        compact ? 'min-w-0 flex-1 max-w-[188px]' : 'w-full max-w-[272px]'
      }`}
    >
      <span
        className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-lg px-1.5 text-[10px] font-black tracking-wider text-white shadow-inner"
        style={{ backgroundColor: palette.primary }}
      >
        {badgeText}
      </span>

      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-200/90">
          <span className="flex items-center gap-1 truncate">
            <span>
              {palette.shortLabel} {fighter.warriorName}
            </span>
            {fighter.isAirborne && (
              <span className="rounded bg-amber-400/25 px-1 py-px text-[8px] font-black text-amber-300">
                AIR
              </span>
            )}
          </span>
          <span className="tabular-nums text-white">
            {Math.ceil(fighter.hp)}/{fighter.maxHp}
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/95 ring-1 ring-white/10">
          <div
            className="h-full rounded-full transition-[width] duration-100 ease-out"
            style={{
              width: `${hpPercent}%`,
              background: `linear-gradient(90deg, ${palette.dark} 0%, ${palette.primary} 55%, ${palette.light} 100%)`,
            }}
          />
        </div>
      </div>
    </div>
  );
}

function PcSkillSlotButton({
  slot,
  meta,
  skill,
  isAirborne,
  isTaunting,
  isPressed,
  lessAnimation,
  teamColor,
  onPressChange,
}: {
  slot: SkillSlot;
  meta: SkillMeta;
  skill: SkillSlotState;
  isAirborne: boolean;
  isTaunting: boolean;
  /** Live keyboard / pointer hold state for this slot */
  isPressed: boolean;
  lessAnimation: boolean;
  teamColor: string;
  onPressChange: (slot: SkillSlot, pressed: boolean) => void;
}) {
  const isUlt = Boolean(meta.isUlt);
  const isTaunt = Boolean(meta.isTaunt);
  const ultActive = isUlt && isAirborne;
  const tauntActive = isTaunt && isTaunting;
  const throwActive = !isUlt && !isTaunt && skill.activeTimer > 0;

  const onCooldown = skill.cooldown > 0.01 && !ultActive;
  const ultReady = isUlt && !onCooldown && !ultActive;
  const cdRatio =
    onCooldown && skill.maxCooldown > 0
      ? Math.min(1, skill.cooldown / skill.maxCooldown)
      : 0;
  const sweepDeg = Math.round(cdRatio * 360);

  const displayTitle = isTaunt ? 'Taunt' : meta.name;

  let slotStyleClass =
    'border-sky-300/45 bg-slate-900/88 text-white hover:border-sky-200/80';
  if (isUlt) {
    slotStyleClass = ultActive
      ? 'scale-105 border-amber-300 bg-gradient-to-b from-amber-500/45 to-amber-900/85 text-amber-50 ring-2 ring-amber-300/90 shadow-[0_0_22px_rgba(251,191,36,0.75)]'
      : 'border-amber-400/65 bg-gradient-to-b from-amber-500/20 to-slate-950/90 text-amber-50 shadow-[0_0_14px_rgba(245,158,11,0.28)] hover:border-amber-300';
  } else if (isTaunt) {
    slotStyleClass = tauntActive
      ? 'border-pink-300/80 bg-pink-950/75 text-pink-100 shadow-[0_0_14px_rgba(244,114,182,0.45)]'
      : 'border-pink-300/30 bg-slate-950/80 text-pink-100/90 hover:border-pink-200/60';
  } else if (throwActive) {
    slotStyleClass =
      'scale-95 border-white/85 bg-slate-800/95 text-white shadow-[0_0_14px_rgba(255,255,255,0.35)]';
  }

  return (
    <button
      type="button"
      tabIndex={-1}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onPressChange(slot, true);
      }}
      onPointerUp={() => onPressChange(slot, false)}
      onPointerCancel={() => onPressChange(slot, false)}
      onLostPointerCapture={() => onPressChange(slot, false)}
      className={`pointer-events-auto relative flex flex-col items-center justify-between overflow-hidden rounded-xl border p-1.5 transition-all duration-75 select-none active:scale-95 ${
        isTaunt ? 'h-14 w-13' : 'h-14 w-16'
      } ${slotStyleClass} ${
        isPressed
          ? 'translate-y-0.5 scale-95 brightness-125 ring-2 ring-white/90'
          : ''
      } ${ultReady && !lessAnimation ? 'ult-ready-pulse' : ''}`}
      style={
        !isUlt && !isTaunt && !onCooldown && !isPressed
          ? { boxShadow: `0 0 12px ${teamColor}30` }
          : undefined
      }
    >
      {/* Top Row: Keycap Badge + ULT / Taunt Tag */}
      <div className="relative z-10 flex w-full items-center justify-between gap-0.5">
        <span
          className={`flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-black leading-none shadow-sm transition-colors duration-75 ${
            isPressed
              ? 'bg-white text-slate-950 shadow-[0_0_8px_rgba(255,255,255,0.9)]'
              : isUlt
                ? 'bg-amber-500 text-slate-950'
                : isTaunt
                  ? 'bg-pink-500/85 text-white'
                  : 'bg-sky-500 text-white'
          }`}
        >
          {SLOT_KEY_LABELS[slot]}
        </span>

        {isUlt && (
          <span
            className={`rounded px-1 py-0.5 text-[8px] font-black uppercase leading-none tracking-wider ${
              ultActive
                ? 'bg-amber-300 text-slate-950 shadow-[0_0_8px_#fde047]'
                : 'bg-amber-400/25 text-amber-300 ring-1 ring-amber-300/40'
            }`}
          >
            {ultActive ? 'AIR' : 'ULT'}
          </span>
        )}

        {isTaunt && (
          <span className="text-[10px] leading-none" aria-hidden="true">
            🐾
          </span>
        )}
      </div>

      {/* Bottom Skill Name */}
      <span className="relative z-10 w-full truncate text-center text-[10px] font-extrabold tracking-tight">
        {displayTitle}
      </span>

      {/* Live Radial Cooldown Sweep + Countdown */}
      {onCooldown && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          style={{
            background: `conic-gradient(rgba(2, 6, 23, 0.84) ${sweepDeg}deg, rgba(2, 6, 23, 0.28) ${sweepDeg}deg)`,
          }}
        >
          <span className="font-mono text-xs font-black tabular-nums text-white drop-shadow">
            {skill.cooldown.toFixed(1)}
          </span>
        </div>
      )}
    </button>
  );
}

const RAIL_KNOB_RADIUS_PX = 22;
const RAIL_EDGE_PADDING_PX = 6;
const RAIL_DEAD_ZONE_PX = 4;
const RAIL_SNAP_TRANSITION = 'transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1)';

/**
 * Horizontal movement rail with a sliding thumb knob. Pointer drag maps to
 * -1..1 and the knob springs back to center on release. All visuals update
 * imperatively via refs: dragging never re-renders React.
 */
function MobileMoveRail({
  onMoveX,
}: {
  onMoveX: (screenMoveX: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const leftChevronRef = useRef<HTMLSpanElement>(null);
  const rightChevronRef = useRef<HTMLSpanElement>(null);
  const activePointerRef = useRef<number | null>(null);
  const travelPxRef = useRef(40);

  const paint = (value: number, snapping: boolean) => {
    const travel = travelPxRef.current;
    const transition = snapping ? RAIL_SNAP_TRANSITION : 'none';
    const held = activePointerRef.current !== null;

    const knob = knobRef.current;
    if (knob) {
      knob.style.transition = transition;
      knob.style.transform = `translate(calc(-50% + ${(value * travel).toFixed(
        1,
      )}px), -50%) scale(${held ? 1.08 : 1})`;
    }
    const fill = fillRef.current;
    if (fill) {
      fill.style.width = `${travel}px`;
      fill.style.transition = snapping ? 'transform 200ms ease-out' : 'none';
      fill.style.transform = `scaleX(${value.toFixed(3)})`;
    }
    if (leftChevronRef.current) {
      leftChevronRef.current.style.opacity = (0.35 + Math.max(0, -value) * 0.65).toFixed(2);
    }
    if (rightChevronRef.current) {
      rightChevronRef.current.style.opacity = (0.35 + Math.max(0, value) * 0.65).toFixed(2);
    }
    trackRef.current?.setAttribute('aria-valuenow', String(Math.round(value * 100)));
  };

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    travelPxRef.current = Math.max(
      16,
      rect.width * 0.5 - RAIL_KNOB_RADIUS_PX - RAIL_EDGE_PADDING_PX,
    );
    const rawDelta = clientX - (rect.left + rect.width * 0.5);
    const value =
      Math.abs(rawDelta) < RAIL_DEAD_ZONE_PX
        ? 0
        : Math.max(-1, Math.min(1, rawDelta / travelPxRef.current));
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
      aria-label="Horizontal movement rail"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={0}
      onPointerDown={(e) => {
        e.preventDefault();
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
      className="pointer-events-auto relative h-14 w-36 touch-none rounded-full border border-sky-300/35 bg-slate-950/70 shadow-[inset_0_2px_10px_rgba(0,0,0,0.55),0_6px_18px_rgba(0,0,0,0.35)] backdrop-blur-md select-none"
    >
      {/* Rail groove */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-5 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/10 shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)]"
      />
      {/* Center detent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/25"
      />
      {/* Directional fill growing from center toward the knob */}
      <div
        ref={fillRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 -translate-y-1/2 origin-left rounded-full bg-gradient-to-r from-sky-400 to-cyan-200 shadow-[0_0_10px_rgba(56,189,248,0.7)]"
        style={{ width: 40, transform: 'scaleX(0)' }}
      />

      <span
        ref={leftChevronRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-black text-sky-200"
        style={{ opacity: 0.35 }}
      >
        ◀
      </span>
      <span
        ref={rightChevronRef}
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-black text-sky-200"
        style={{ opacity: 0.35 }}
      >
        ▶
      </span>

      {/* Sliding thumb knob */}
      <div
        ref={knobRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 flex h-11 w-11 items-center justify-center rounded-full border border-sky-100/80 bg-gradient-to-b from-sky-300/70 to-sky-600/70 shadow-[0_0_16px_rgba(56,189,248,0.55),inset_0_1px_2px_rgba(255,255,255,0.5)]"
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

function MobileArcSkillButton({
  slot,
  meta,
  skill,
  isAirborne,
  isTaunting,
  positionClass,
  sizeClass,
  lessAnimation,
  onPressChange,
}: {
  slot: SkillSlot;
  meta: SkillMeta;
  skill: SkillSlotState;
  isAirborne: boolean;
  isTaunting: boolean;
  positionClass: string;
  sizeClass: string;
  lessAnimation: boolean;
  onPressChange: (slot: SkillSlot, pressed: boolean) => void;
}) {
  const isPrimaryQ = slot === 'q';
  const isUlt = Boolean(meta.isUlt);
  const isTaunt = Boolean(meta.isTaunt);
  const ultActive = isUlt && isAirborne;
  const tauntActive = isTaunt && isTaunting;

  const onCooldown = skill.cooldown > 0.01 && !ultActive;
  const ultReady = isUlt && !onCooldown && !ultActive;
  const cdRatio =
    onCooldown && skill.maxCooldown > 0
      ? Math.min(1, skill.cooldown / skill.maxCooldown)
      : 0;
  const sweepDeg = Math.round(cdRatio * 360);

  let colorClass =
    'border-sky-300/65 bg-gradient-to-b from-sky-500/80 to-blue-700/85 text-white shadow-[0_0_14px_rgba(56,189,248,0.35)]';
  if (isPrimaryQ) {
    colorClass =
      'border-orange-300/85 bg-gradient-to-b from-orange-500/90 to-red-600/90 text-white shadow-[0_0_20px_rgba(249,115,22,0.48)]';
  } else if (isUlt) {
    colorClass = ultActive
      ? 'scale-108 border-amber-200 bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 ring-2 ring-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.9)]'
      : 'border-amber-300/80 bg-gradient-to-b from-amber-500/35 to-slate-950/90 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.35)]';
  } else if (isTaunt) {
    colorClass = tauntActive
      ? 'border-pink-300 bg-pink-600/80 text-white shadow-[0_0_14px_rgba(244,114,182,0.6)]'
      : 'border-pink-300/45 bg-slate-950/80 text-pink-200/90 shadow-md';
  }

  return (
    <button
      type="button"
      tabIndex={-1}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onPressChange(slot, true);
      }}
      onPointerUp={() => onPressChange(slot, false)}
      onPointerCancel={() => onPressChange(slot, false)}
      onLostPointerCapture={() => onPressChange(slot, false)}
      className={`pointer-events-auto absolute ${positionClass} ${sizeClass} flex touch-none flex-col items-center justify-center overflow-hidden rounded-full border backdrop-blur-md transition-all select-none active:scale-92 active:brightness-125 ${colorClass} ${
        ultReady && !lessAnimation ? 'ult-ready-pulse' : ''
      }`}
    >
      {isUlt && (
        <span
          className={`relative z-10 rounded px-1 text-[7px] font-black uppercase leading-tight tracking-wider ${
            ultActive
              ? 'bg-slate-950/80 text-amber-300'
              : 'bg-amber-400/25 text-amber-300'
          }`}
        >
          ULT
        </span>
      )}

      <span
        className={`relative z-10 font-black leading-tight tracking-wider ${
          isPrimaryQ ? 'text-[11px]' : isTaunt ? 'text-[8px]' : 'text-[9px]'
        }`}
      >
        {meta.shortLabel}
      </span>

      <span className="relative z-10 text-[7px] font-bold opacity-75">
        {SLOT_KEY_LABELS[slot]}
      </span>

      {onCooldown && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-full"
          style={{
            background: `conic-gradient(rgba(2, 6, 23, 0.84) ${sweepDeg}deg, rgba(2, 6, 23, 0.28) ${sweepDeg}deg)`,
          }}
        >
          <span className="font-mono text-xs font-black tabular-nums text-white">
            {skill.cooldown.toFixed(1)}
          </span>
        </div>
      )}
    </button>
  );
}


function formatDuration(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  return `${Math.floor(clamped / 60)}:${String(clamped % 60).padStart(2, '0')}`;
}

function StatRow({ label, mine, theirs }: { label: string; mine: number; theirs: number }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl bg-white/5 px-3 py-1.5">
      <span className={`text-right font-mono text-base font-black tabular-nums ${mine >= theirs ? 'text-amber-300' : 'text-white'}`}>
        {mine}
      </span>
      <span className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-300/80">{label}</span>
      <span className={`font-mono text-base font-black tabular-nums ${theirs > mine ? 'text-amber-300' : 'text-white/80'}`}>
        {theirs}
      </span>
    </div>
  );
}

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

function PauseModal({ session }: { session: GameSession }) {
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
        <button type="button" onClick={blurOnClick(session.goToSelect)} className="menu-btn">
          🐾 Warrior Select
        </button>
      </div>
    </ModalShell>
  );
}

function MatchEndModal({
  session,
  snapshot,
  localTeam,
  solo,
}: {
  session: GameSession;
  snapshot: GameStateSnapshot;
  localTeam: Team;
  solo: boolean;
}) {
  const opponentTeam: Team = localTeam === 0 ? 1 : 0;
  const me = snapshot.fighters[localTeam];
  const them = snapshot.fighters[opponentTeam];
  const draw = snapshot.winner === 'draw' || snapshot.winner === null;
  const won = !draw && snapshot.winner === localTeam;

  let headline = 'Draw!';
  let tone = 'text-sky-200';
  if (!draw) {
    if (solo) {
      headline = won ? 'Victory!' : 'Defeat!';
      tone = won ? 'text-amber-300' : 'text-rose-300';
    } else {
      const w = snapshot.winner as Team;
      headline = `${getTeamPalette(w).shortLabel} ${snapshot.fightersHud[w].warriorName} Wins!`;
      tone = w === 0 ? 'text-sky-300' : 'text-rose-300';
    }
  }

  return (
    <ModalShell delayed>
      <span className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-300/90">
        {snapshot.status === 'ko' ? 'Knockout' : 'Time Up'} · {formatDuration(MATCH_DURATION_SEC - snapshot.timeRemaining)}
      </span>
      <h2 className={`end-title text-4xl font-black italic tracking-tight ${tone}`}>{headline}</h2>

      <div className="w-full">
        <div className="mb-1 grid grid-cols-[1fr_auto_1fr] gap-3 px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
          <span className="text-right">{solo ? 'You' : 'P1'}</span>
          <span className="opacity-0">vs</span>
          <span className="text-left">{solo ? 'Rival' : 'P2'}</span>
        </div>
        <div className="flex flex-col gap-1">
          <StatRow label="Hits" mine={me.hitsLanded} theirs={them.hitsLanded} />
          <StatRow label="Dodges" mine={me.dodgesCount} theirs={them.dodgesCount} />
          <StatRow label="Damage" mine={me.damageDealt} theirs={them.damageDealt} />
        </div>
      </div>

      <div className="flex w-full gap-2 pt-1">
        <button type="button" onClick={blurOnClick(session.goToMenu)} className="menu-btn flex-1">
          Menu
        </button>
        <button type="button" onClick={blurOnClick(session.rematch)} className="menu-btn menu-btn-primary flex-[1.6]">
          Rematch
        </button>
      </div>
    </ModalShell>
  );
}

export function GameHud({
  session,
  tauntBubbleRefs,
}: {
  session: GameSession;
  tauntBubbleRefs?: RefObject<TauntBubbleDomRefs>;
}) {
  const snapshot = useSyncExternalStore(session.subscribeHud, session.getHudSnapshot);
  const inputConfig = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  const settings = useSyncExternalStore(gameSettings.subscribe, gameSettings.getSnapshot);
  const flow = useSyncExternalStore(session.subscribeFlow, session.getFlow);

  const { controlMode, matchMode, localTeam, pressedSlots } = inputConfig;
  const { lessAnimation } = settings;
  const opponentTeam: Team = localTeam === 0 ? 1 : 0;

  const localFighter = snapshot.fightersHud[localTeam];
  const opponentFighter = snapshot.fightersHud[opponentTeam];
  const localPalette = getTeamPalette(localTeam);

  const lowTime = snapshot.timeRemaining <= 15 && snapshot.phase === 'playing';
  const isTaunting = localFighter.tauntTimer > 0;
  const canPause = flow.phase === 'countdown' || flow.phase === 'playing';

  const opponentBadge = matchMode === 'local2p' ? (opponentTeam === 0 ? 'P1' : 'P2') : 'AI';
  const localBadge = matchMode === 'local2p' ? (localTeam === 0 ? 'P1' : 'P2') : 'YOU';

  return (
    <div
      aria-label="Game HUD"
      className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between"
      style={{
        paddingTop: 'max(0.55rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.55rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.6rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.6rem, env(safe-area-inset-right))',
      }}
    >
      {/* 3D-projected floating taunt speech bubbles (imperatively positioned) */}
      {([0, 1] as const).map((teamIdx) => {
        const bubblePalette = getTeamPalette(teamIdx);
        return (
          <div
            key={`taunt-bubble-${teamIdx}`}
            ref={(el) => {
              if (tauntBubbleRefs?.current) {
                tauntBubbleRefs.current[teamIdx] = el;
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

      {/* TOP BAR: opponent HP + match timer + pause + settings */}
      <header className="relative flex items-center justify-between gap-1.5">
        <HpBarCard fighter={opponentFighter} badgeText={opponentBadge} compact />

        <div className="flex shrink-0 items-center gap-1">
          <div
            className={`flex items-center gap-1 rounded-full border px-2 py-1 backdrop-blur-md shadow-md ${
              lowTime ? 'border-red-400/60 bg-red-950/80 text-red-100' : 'border-amber-300/25 bg-slate-950/80 text-white'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                lowTime ? 'animate-ping bg-red-400' : 'bg-amber-400 shadow-[0_0_6px_#fbbf24]'
              }`}
            />
            <span className="font-mono text-xs font-extrabold tracking-tight tabular-nums">
              {formatMatchClock(snapshot.timeRemaining)}
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            title="Pause (Esc)"
            aria-label="Pause"
            disabled={!canPause}
            onClick={blurOnClick(session.togglePause)}
            className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-slate-950/85 text-xs font-black text-white backdrop-blur-md shadow-md transition hover:border-white/40 active:scale-90 disabled:opacity-40"
          >
            ⏸
          </button>
          <SettingsButton />
        </div>
      </header>

      {flow.paused && <PauseModal session={session} />}
      {flow.phase === 'ended' && (
        <MatchEndModal session={session} snapshot={snapshot} localTeam={localTeam} solo={matchMode === 'solo'} />
      )}

      {/* ===================================================================
          BOTTOM AREA: PC MOBA QWER Hotbar OR Mobile Touch-Drag + 4-Button Arc
         =================================================================== */}
      <footer className="flex flex-col items-center gap-1.5">
        {controlMode === 'pc' ? (
          <div className="flex w-full flex-col items-center gap-1.5">
            <HpBarCard fighter={localFighter} badgeText={localBadge} />

            {/* 4-Slot MOBA Skill Hotbar (Q: Paw Toss, W: Quick Paw, E: Cat Leap ULT, R: Taunt) */}
            <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/78 px-2 py-1.5 backdrop-blur-md shadow-xl">
              {SKILL_SLOTS.map((slot) => (
                <PcSkillSlotButton
                  key={slot}
                  slot={slot}
                  meta={localFighter.skillMeta[slot]}
                  skill={localFighter.skills[slot]}
                  isAirborne={localFighter.isAirborne}
                  isTaunting={isTaunting}
                  isPressed={pressedSlots[slot]}
                  lessAnimation={lessAnimation}
                  teamColor={localPalette.primary}
                  onPressChange={session.input.setTouchSkill}
                />
              ))}
            </div>

            <p className="rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-200/85 backdrop-blur-sm">
              {matchMode === 'solo'
                ? 'Move: A/D or ←/→  ·  Q/W: Throw  ·  E: Leap (Ult)  ·  R: Taunt'
                : 'P1: A/D + QWER  ·  P2: ←/→ + Num1-4 / UIOP'}
            </p>
          </div>
        ) : (
          <div className="flex w-full flex-col gap-2">
            <div className="flex items-end justify-between px-0.5">
              <MobileMoveRail onMoveX={session.input.setTouchMoveX} />

              {/* Ergonomic 4-Button Mobile Thumb Cluster */}
              <div className="relative h-28 w-38">
                {/* W: Quick Paw (lower-left arc) */}
                <MobileArcSkillButton
                  slot="w"
                  meta={localFighter.skillMeta.w}
                  skill={localFighter.skills.w}
                  isAirborne={localFighter.isAirborne}
                  isTaunting={isTaunting}
                  lessAnimation={lessAnimation}
                  positionClass="bottom-0 left-0"
                  sizeClass="h-12 w-12"
                  onPressChange={session.input.setTouchSkill}
                />

                {/* R: Taunt (compact emote button in mid-upper-left arc) */}
                <MobileArcSkillButton
                  slot="r"
                  meta={localFighter.skillMeta.r}
                  skill={localFighter.skills.r}
                  isAirborne={localFighter.isAirborne}
                  isTaunting={isTaunting}
                  lessAnimation={lessAnimation}
                  positionClass="top-5 left-9"
                  sizeClass="h-10 w-10"
                  onPressChange={session.input.setTouchSkill}
                />

                {/* E: Cat Leap ULTIMATE (prominent golden button upper-right) */}
                <MobileArcSkillButton
                  slot="e"
                  meta={localFighter.skillMeta.e}
                  skill={localFighter.skills.e}
                  isAirborne={localFighter.isAirborne}
                  isTaunting={isTaunting}
                  lessAnimation={lessAnimation}
                  positionClass="top-0 right-0.5"
                  sizeClass="h-13 w-13"
                  onPressChange={session.input.setTouchSkill}
                />

                {/* Q: Paw Toss (primary largest button anchored bottom-right) */}
                <MobileArcSkillButton
                  slot="q"
                  meta={localFighter.skillMeta.q}
                  skill={localFighter.skills.q}
                  isAirborne={localFighter.isAirborne}
                  isTaunting={isTaunting}
                  lessAnimation={lessAnimation}
                  positionClass="bottom-0 right-0"
                  sizeClass="h-16 w-16"
                  onPressChange={session.input.setTouchSkill}
                />
              </div>
            </div>

            <div className="mx-auto flex w-full justify-center">
              <HpBarCard fighter={localFighter} badgeText={localBadge} />
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
