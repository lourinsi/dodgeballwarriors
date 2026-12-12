import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { MATCH_DURATION_SEC, WITCH_CANCEL_SEC, getTeamPalette } from '../engine/constants';
import { getWarriorDefinition } from '../engine/warriors/registry';
import {
  type FighterHud,
  type GameStateSnapshot,
  type Team,
} from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import type { OnlineSession } from '../net/onlineSession';
import { SettingsButton, blurOnClick } from './controls';
import { PingBadge } from './onlineWidgets';

export type TauntBubbleDomRefs = [HTMLDivElement | null, HTMLDivElement | null];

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
            {fighter.poopStacks > 0 && (
              <span
                title={`Poop slow x${fighter.poopStacks}`}
                className="rounded bg-lime-400/25 px-1 py-px text-[8px] font-black text-lime-300"
              >
                💩×{fighter.poopStacks}
              </span>
            )}
            {fighter.regenerating && (
              <span className="rounded bg-emerald-500/30 px-1 py-px text-[8px] font-black text-emerald-200" title="Iron Hide is not up: +1 HP per second">{compact ? '+1' : '✚ REGEN +1/s'}</span>
            )}
            {fighter.ultToggle && fighter.hideState === 'up' && (
              <span className="rounded bg-slate-300/25 px-1 py-px text-[8px] font-black text-slate-100" title="Iron Hide">🛡</span>
            )}
            {fighter.siphonStacks > 0 && (
              <span
                title={`Souls eaten: +${fighter.siphonStacks * 8}% size`}
                className="rounded bg-rose-700/80 px-1 py-px text-[8px] font-black text-rose-50 ring-1 ring-rose-300/60"
              >
                {compact ? `👻${fighter.siphonStacks}` : `SOULS x${fighter.siphonStacks}`}
              </span>
            )}
            {fighter.gkShieldUp && (
              <span className="rounded bg-yellow-400/30 px-1 py-px text-[8px] font-black text-yellow-100" title="Divine Aegis raised">{compact ? '🛡' : '🛡 AEGIS'}</span>
            )}
            {fighter.gkSwordOut && (
              <span className="rounded bg-amber-300/25 px-1 py-px text-[8px] font-black text-amber-100" title="Sacred Sword is out: Q locked until it despawns">{compact ? '🗡' : '🗡 SWORD OUT'}</span>
            )}
            {fighter.tentacleDeflecting && (
              <span className="rounded bg-cyan-400/30 px-1 py-px text-[8px] font-black text-cyan-100" title="Flick: tentacle cocked">{compact ? '🐙' : '🐙 FLICK'}</span>
            )}
            {fighter.slowed && (
              <span className="rounded bg-violet-500/40 px-1 py-px text-[8px] font-black text-violet-100" title="Slowed: 90% slower">{compact ? '🐌' : '🐌 SLOW'}</span>
            )}
            {fighter.inkStacks > 0 && (
              <span
                title={`Ink stacks: Tentacle Slap deals +${fighter.inkStacks * 5}`}
                className="rounded bg-purple-600/80 px-1 py-px text-[8px] font-black text-purple-50 ring-1 ring-purple-300/60"
              >
                INK x{fighter.inkStacks}
              </span>
            )}
            {fighter.sunThornsActive && (
              <span className="rounded bg-amber-400/30 px-1 py-px text-[8px] font-black text-amber-200" title="Sun Star thorns">{compact ? '🌟' : '🌟 THORNS'}</span>
            )}
            {fighter.witchChanneling && !fighter.witchCanceling && (
              <span className="rounded bg-emerald-500/35 px-1 py-px text-[8px] font-black text-emerald-50 ring-1 ring-fuchsia-300/60" title={`Witch Doctoring: heals, cooldowns 2x faster, you crawl at 10% speed but can cast. Press E again to cancel (${WITCH_CANCEL_SEC}s wind-down)`}>{compact ? '🌿' : '🌿 CHANNELING'}</span>
            )}
            {fighter.witchCanceling && (
              <span className="rounded bg-fuchsia-600/45 px-1 py-px text-[8px] font-black tabular-nums text-fuchsia-50 ring-1 ring-fuchsia-300/60" title="Winding down: still slowed, casting allowed, no healing">{compact ? '⏳' : '⏳ CANCELING'} {witchCancelSec(fighter)}s</span>
            )}
            {fighter.winionActive && (
              <span className="rounded bg-violet-500/35 px-1 py-px text-[8px] font-black text-violet-50" title="Winions on guard: each tanks one enemy shot">{compact ? '👁' : '👁 WINION'}{fighter.winionCount > 1 ? ` ×${fighter.winionCount}` : ''}</span>
            )}
            {fighter.sosChanneling && (
              <span className="rounded bg-cyan-400/40 px-1 py-px text-[8px] font-black text-cyan-50 ring-1 ring-cyan-200/60" title="Charging Speed of Sound: crawling, evade chance rising">⚡ {Math.round(fighter.sosCharge * 100)}%</span>
            )}
            {fighter.speedOfSoundActive && (
              <span className="rounded bg-cyan-400/30 px-1 py-px text-[8px] font-black text-cyan-200" title="Speed of Sound">
                {compact ? '⚡' : '⚡ SONIC'}
                {fighter.evadeChance > 0 && ` ${Math.round(fighter.evadeChance * 100)}%`}
              </span>
            )}
            {fighter.sunrayActive && (
              <span className="rounded bg-yellow-300/30 px-1 py-px text-[8px] font-black text-yellow-100" title="Sunray">{compact ? '☀' : '☀ RAY'}</span>
            )}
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
        {(fighter.sosChanneling || fighter.evadeChance > 0) && (
          <div className="mt-1 flex items-center gap-1.5" title="Evade chance against every attack">
            <span className="text-[9px] font-black uppercase tracking-wider text-cyan-200">Evade</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/95 ring-1 ring-cyan-300/30">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-yellow-300"
                style={{ width: `${Math.round((fighter.sosChanneling ? fighter.sosCharge : fighter.evadeChance) * 100)}%` }}
              />
            </div>
            <span className="w-9 text-right text-[11px] font-black tabular-nums text-cyan-100">
              {Math.round((fighter.sosChanneling ? fighter.sosCharge : fighter.evadeChance) * 100)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function UltCooldownSweep({ fighter, round, end }: { fighter: FighterHud; round?: boolean; end?: boolean }) {
  const ratio =
    fighter.ultCooldown > 0.01 && fighter.ultMaxCooldown > 0
      ? Math.min(1, fighter.ultCooldown / fighter.ultMaxCooldown)
      : 0;
  if (ratio <= 0 || fighter.ultActive) return null;
  const sweepDeg = Math.round(ratio * 360);
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-20 flex items-center ${end ? 'justify-end pr-3' : 'justify-center'} ${round ? 'rounded-full' : ''}`}
      style={{
        background: `conic-gradient(rgba(2, 6, 23, 0.84) ${sweepDeg}deg, rgba(2, 6, 23, 0.28) ${sweepDeg}deg)`,
      }}
    >
      <span className="font-mono text-sm font-black tabular-nums text-white drop-shadow">
        {fighter.ultCooldown.toFixed(1)}
      </span>
    </div>
  );
}

/** Standard mode: God's Knight's auto Q waits while his one Sacred Sword is out */
function SwordOutChip() {
  return (
    <div className="pointer-events-none flex items-center gap-1.5 rounded-full border border-amber-200/40 bg-slate-950/78 px-2 py-0.5 backdrop-blur-md">
      <span aria-hidden="true" className="text-xs leading-none">🗡</span>
      <span className="text-[9px] font-black uppercase tracking-wider text-amber-200">Sword out · Q locked</span>
    </div>
  );
}

/** Standard mode: shows the automatic W skill charging (it fires on its own) */
function AutoSkillChip({ fighter }: { fighter: FighterHud }) {
  if (fighter.gkShieldUp) {
    // Divine Aegis: stays raised until it deflects a ball
    return (
      <div className="pointer-events-none flex items-center gap-1.5 rounded-full border border-yellow-200/60 bg-yellow-700/70 px-2 py-0.5 backdrop-blur-md">
        <span aria-hidden="true" className="text-xs leading-none">{fighter.wIcon}</span>
        <span className="text-[9px] font-black uppercase tracking-wider text-yellow-50">{fighter.wName} · Raised</span>
      </div>
    );
  }
  const pct = Math.round(
    (1 - Math.min(1, fighter.wCooldown / Math.max(0.01, fighter.wMaxCooldown))) * 100,
  );
  return (
    <div className="pointer-events-none flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/78 px-2 py-0.5 backdrop-blur-md">
      <span aria-hidden="true" className="text-xs leading-none">{fighter.wIcon}</span>
      <span className="text-[9px] font-black uppercase tracking-wider text-lime-200">Auto {fighter.wName}</span>
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-900 ring-1 ring-white/10">
        <span className="block h-full rounded-full bg-lime-400" style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

/** PC: one sleek centered Ultimate card (Space) with cooldown sweep + ready glow */
function PcUltCard({
  fighter,
  isPressed,
  lessAnimation,
  keyLabel,
  onPressChange,
}: {
  fighter: FighterHud;
  isPressed: boolean;
  lessAnimation: boolean;
  keyLabel: string;
  onPressChange: (pressed: boolean) => void;
}) {
  const active = fighter.ultActive;
  const onCooldown = fighter.ultCooldown > 0.01 && !active;
  const ready = !onCooldown && !active;
  const stateText = fighter.ultToggle
    ? active
      ? 'Shell up · press to drop'
      : fighter.hideState === 'broken'
        ? 'Shattered! · +1 HP/s'
        : 'Off · +1 HP/s · press to raise'
    : active
      ? fighter.ultLeap
        ? 'Airborne!'
        : fighter.witchCanceling
          ? `Canceling · ${witchCancelSec(fighter)}s`
          : fighter.witchChanneling
            ? `Channeling · 2x cooldowns · press to cancel`
        : fighter.sosChanneling
          ? `Charging · ${Math.round(fighter.sosCharge * 100)}% evade · release!`
          : fighter.speedOfSoundActive && fighter.evadeChance > 0
            ? `Sonic · ${Math.round(fighter.evadeChance * 100)}% evade`
        : fighter.tentacleDeflecting
          ? 'Flick ready!'
          : fighter.hellfireCasting
            ? 'Spewing fire!'
            : 'Active!'
      : ready
        ? fighter.ultChannel
          ? 'Hold to charge evade'
          : fighter.ultStance
            ? 'Press to channel'
            : 'Ready'
        : 'Recharging';

  return (
    <button
      type="button"
      tabIndex={-1}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onPressChange(true);
      }}
      onPointerUp={() => onPressChange(false)}
      onPointerCancel={() => onPressChange(false)}
      onLostPointerCapture={() => onPressChange(false)}
      className={`pointer-events-auto relative flex h-14 w-60 items-center gap-2.5 overflow-hidden rounded-2xl border px-2.5 text-left backdrop-blur-md transition-all duration-75 select-none ${
        active
          ? 'scale-105 border-amber-300 bg-gradient-to-b from-amber-500/45 to-amber-900/85 text-amber-50 ring-2 ring-amber-300/90 shadow-[0_0_22px_rgba(251,191,36,0.75)]'
          : ready
            ? 'border-amber-400/70 bg-gradient-to-b from-amber-500/22 to-slate-950/90 text-amber-50 shadow-[0_0_16px_rgba(245,158,11,0.35)]'
            : 'border-white/15 bg-slate-950/85 text-slate-200'
      } ${isPressed ? 'translate-y-0.5 scale-95 brightness-125' : ''} ${
        ready && !lessAnimation ? 'ult-ready-pulse' : ''
      }`}
    >
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950/70 text-xl ring-1 ring-amber-300/40"
      >
        {fighter.ultIcon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[9px] font-black uppercase tracking-widest text-amber-300/90">
          Ultimate
        </span>
        <span className="block truncate text-sm font-black leading-tight">{fighter.ultName}</span>
        <span className="block text-[9px] font-bold uppercase tracking-wider opacity-70">
          {stateText}
        </span>
      </span>
      <span
        className={`flex h-6 min-w-12 items-center justify-center rounded-md px-1.5 text-[10px] font-black tracking-wider ${
          isPressed ? 'bg-white text-slate-950' : 'bg-amber-400 text-slate-950'
        }`}
      >
        {keyLabel}
      </span>
      <UltCooldownSweep fighter={fighter} end />
    </button>
  );
}

/** One classic-mode (QWER) button with key badge + cooldown sweep */
function ClassicKey({
  keyLabel,
  name,
  cooldown,
  maxCooldown,
  tone,
  big,
  active,
  onDown,
  onUp,
}: {
  keyLabel: string;
  name: string;
  cooldown: number;
  maxCooldown: number;
  tone: 'throw' | 'ult' | 'taunt' | 'shield';
  big?: boolean;
  active?: boolean;
  onDown: () => void;
  onUp?: () => void;
}) {
  const ratio = cooldown > 0.01 && maxCooldown > 0 ? Math.min(1, cooldown / maxCooldown) : 0;
  const toneClass =
    tone === 'ult'
      ? active
        ? 'scale-105 border-amber-200 bg-amber-500/60 text-amber-50 ring-2 ring-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.8)]'
        : 'border-amber-400/70 bg-gradient-to-b from-amber-500/25 to-slate-950/90 text-amber-50'
      : tone === 'shield'
        ? active
          ? 'border-slate-100 bg-gradient-to-b from-slate-400/60 to-slate-800/90 text-white ring-2 ring-slate-200/80 shadow-[0_0_16px_rgba(226,232,240,0.6)]'
          : 'border-white/20 bg-slate-950/85 text-slate-400'
      : tone === 'taunt'
        ? 'border-pink-300/40 bg-slate-950/85 text-pink-100'
        : 'border-sky-300/50 bg-slate-950/85 text-white';
  return (
    <button
      type="button"
      tabIndex={-1}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onDown();
      }}
      onPointerUp={() => onUp?.()}
      onPointerCancel={() => onUp?.()}
      onLostPointerCapture={() => onUp?.()}
      className={`pointer-events-auto relative flex touch-none flex-col items-center justify-between overflow-hidden rounded-xl border p-1.5 backdrop-blur-md transition-all duration-75 select-none active:scale-95 ${
        big ? 'h-[68px] w-[68px]' : 'h-14 w-16'
      } ${toneClass}`}
    >
      <span
        className={`flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-black leading-none ${
          tone === 'ult' ? 'bg-amber-500 text-slate-950' : tone === 'shield' ? 'bg-slate-200 text-slate-950' : tone === 'taunt' ? 'bg-pink-500 text-white' : 'bg-sky-500 text-white'
        }`}
      >
        {keyLabel}
      </span>
      <span className="w-full truncate text-center text-[10px] font-extrabold">{name}</span>
      {ratio > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          style={{
            background: `conic-gradient(rgba(2, 6, 23, 0.84) ${Math.round(ratio * 360)}deg, rgba(2, 6, 23, 0.28) ${Math.round(ratio * 360)}deg)`,
          }}
        >
          <span className="font-mono text-xs font-black tabular-nums text-white">{cooldown.toFixed(1)}</span>
        </div>
      )}
    </button>
  );
}

/** Seconds left in Witch's cancel wind-down, one decimal ("1.4") */
function witchCancelSec(fighter: FighterHud): string {
  return (fighter.witchCancelProgress * WITCH_CANCEL_SEC).toFixed(1);
}

/** Fit a skill name on a small key: long names fall back to a short label */
function keyName(name: string, short?: string): string {
  if (name.length <= 9) return name;
  if (short) return short.charAt(0) + short.slice(1).toLowerCase();
  return name.split(' ')[0];
}

/** Classic mode: manual Q / W throws, E ultimate, R taunt */
function ClassicPad({ fighter, session, mobile }: { fighter: FighterHud; session: GameSession; mobile: boolean }) {
  const input = session.input;
  const keys = (
    <>
      <ClassicKey keyLabel="Q" name={fighter.gkSwordOut ? 'SWORD OUT' : fighter.tentacleOut ? 'OUT' : fighter.qName} tone={fighter.gkSwordOut || fighter.tentacleOut ? 'shield' : 'throw'} big={mobile} cooldown={fighter.qCooldown} maxCooldown={fighter.qMaxCooldown}
        onDown={() => input.setTouchAttack('q', true)} onUp={() => input.setTouchAttack('q', false)} />
      <ClassicKey keyLabel="W" name={keyName(fighter.wName, fighter.wShortLabel)} tone={fighter.gkShieldUp ? 'shield' : 'throw'} active={fighter.gkShieldUp} big={mobile} cooldown={fighter.wCooldown} maxCooldown={fighter.wMaxCooldown}
        onDown={() => input.setTouchAttack('w', true)} onUp={() => input.setTouchAttack('w', false)} />
      <ClassicKey keyLabel="E"
        name={fighter.ultToggle ? `Hide ${fighter.hideState === 'up' ? 'ON' : fighter.hideState === 'broken' ? '✕' : 'OFF'}` : fighter.sosChanneling ? `${Math.round(fighter.sosCharge * 100)}%` : fighter.witchCanceling ? `${witchCancelSec(fighter)}s` : fighter.witchChanneling ? 'Cancel' : keyName(fighter.ultName, fighter.ultShortLabel)}
        tone={fighter.ultToggle ? 'shield' : 'ult'} big={mobile} active={fighter.ultActive}
        cooldown={fighter.ultActive ? 0 : fighter.ultCooldown} maxCooldown={fighter.ultMaxCooldown}
        onDown={() => input.setTouchUlt(true)} onUp={() => input.setTouchUlt(false)} />
      <ClassicKey keyLabel="R" name="Taunt" tone="taunt" big={mobile} cooldown={fighter.tauntCooldown} maxCooldown={2.5}
        onDown={() => input.requestTaunt()} />
    </>
  );
  return mobile ? (
    <div className="grid w-[150px] grid-cols-2 gap-2">{keys}</div>
  ) : (
    <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/78 px-2 py-1.5 backdrop-blur-md shadow-xl">
      {keys}
    </div>
  );
}

/** ⋯ button + popover listing every taunt for the local warrior */
function TauntMenu({ session, fighter }: { session: GameSession; fighter: FighterHud }) {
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

  return (
    <div ref={rootRef} className="pointer-events-auto relative">
      <button
        type="button"
        tabIndex={-1}
        title="Taunts"
        aria-label="Taunts"
        aria-expanded={open}
        onClick={blurOnClick(() => setOpen((v) => !v))}
        className={`flex h-7 w-7 items-center justify-center rounded-full border text-sm font-black leading-none text-white backdrop-blur-md shadow-md transition active:scale-90 ${
          open ? 'border-pink-300 bg-pink-600/80' : 'border-white/20 bg-slate-950/85 hover:border-white/40'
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
          className="settings-pop-in absolute right-0 top-9 z-40 flex w-44 flex-col gap-1 rounded-2xl border border-white/15 bg-slate-950/92 p-1.5 shadow-2xl backdrop-blur-md"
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
                session.input.requestTaunt(i);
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

/** Mobile: one large thumb-friendly Ultimate button with a circular cooldown sweep */
function MobileUltButton({
  fighter,
  isPressed,
  lessAnimation,
  onPressChange,
}: {
  fighter: FighterHud;
  isPressed: boolean;
  lessAnimation: boolean;
  onPressChange: (pressed: boolean) => void;
}) {
  const active = fighter.ultActive;
  const ready = fighter.ultCooldown <= 0.01 && !active;

  return (
    <button
      type="button"
      tabIndex={-1}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onPressChange(true);
      }}
      onPointerUp={() => onPressChange(false)}
      onPointerCancel={() => onPressChange(false)}
      onLostPointerCapture={() => onPressChange(false)}
      className={`pointer-events-auto relative flex h-24 w-24 touch-none flex-col items-center justify-center overflow-hidden rounded-full border-2 backdrop-blur-md transition-all select-none ${
        active
          ? 'scale-105 border-amber-200 bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 ring-2 ring-amber-200 shadow-[0_0_26px_rgba(251,191,36,0.9)]'
          : ready
            ? 'border-amber-300/90 bg-gradient-to-b from-amber-500/45 to-slate-950/90 text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.45)]'
            : 'border-white/20 bg-slate-950/85 text-slate-200'
      } ${isPressed ? 'scale-92 brightness-125' : ''} ${ready && !lessAnimation ? 'ult-ready-pulse' : ''}`}
    >
      <span aria-hidden="true" className="relative z-10 text-2xl leading-none">{fighter.ultIcon}</span>
      <span className="relative z-10 text-[13px] font-black leading-tight tracking-wider">
        {fighter.ultShortLabel}
      </span>
      <span className="relative z-10 text-[8px] font-black uppercase tracking-widest opacity-75">
        {fighter.sosChanneling
          ? `${Math.round(fighter.sosCharge * 100)}%`
          : fighter.witchCanceling
            ? `${witchCancelSec(fighter)}s`
            : fighter.witchChanneling
              ? 'CHANNEL'
              : fighter.ultChannel && ready
                ? 'HOLD'
                : 'ULT'}
      </span>
      <UltCooldownSweep fighter={fighter} round />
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

/** Online: the menu is an overlay only, the match keeps running for both players */
function OnlinePauseModal({ session, online }: { session: GameSession; online: OnlineSession }) {
  return (
    <ModalShell>
      <span className="text-[10px] font-black uppercase tracking-[0.25em] text-rose-300">● Live match</span>
      <h2 className="text-2xl font-black italic tracking-tight text-white">Menu</h2>
      <p className="-mt-1 text-xs font-semibold text-slate-300">
        Online matches can&apos;t be paused: the fight continues in real time while this menu is open.
      </p>
      <div className="flex w-full flex-col gap-2 pt-1">
        <button type="button" onClick={blurOnClick(() => session.setPaused(false))} className="menu-btn menu-btn-primary">
          ▶ Resume
        </button>
        <button type="button" onClick={blurOnClick(() => online.leaveToMenu('forfeit'))} className="menu-btn !border-rose-300/40 !bg-rose-900/90">
          🏳️ Leave Match (forfeit)
        </button>
      </div>
    </ModalShell>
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

/** Online post-match buttons: Rematch vote (both must agree) + Leave Lobby */
function OnlineEndActions({ online }: { online: OnlineSession }) {
  const { localRematch, opponentRematch } = useSyncExternalStore(online.subscribe, online.getView);
  const votes = (localRematch ? 1 : 0) + (opponentRematch ? 1 : 0);
  return (
    <div className="flex w-full flex-col gap-2 pt-1">
      {opponentRematch && !localRematch && (
        <p className="animate-pulse rounded-xl bg-emerald-900/70 px-2 py-1 text-xs font-black text-emerald-100">
          Opponent wants a rematch!
        </p>
      )}
      <div className="flex w-full gap-2">
        <button type="button" onClick={blurOnClick(() => online.leaveToMenu())} className="menu-btn flex-1">
          Leave Lobby
        </button>
        <button
          type="button"
          aria-pressed={localRematch}
          onClick={blurOnClick(online.voteRematch)}
          className={`menu-btn menu-btn-primary flex-[1.6] ${localRematch ? '!bg-none !bg-emerald-600' : ''}`}
        >
          {localRematch ? `✓ Rematch (${votes}/2)` : votes > 0 ? `Rematch (${votes}/2)` : 'Rematch'}
        </button>
      </div>
      {localRematch && !opponentRematch && (
        <p className="text-[10px] font-bold text-slate-400">Waiting for your opponent… tap again to cancel</p>
      )}
    </div>
  );
}

function MatchEndModal({
  session,
  online,
  snapshot,
  localTeam,
  solo,
  spectate,
}: {
  session: GameSession;
  online: OnlineSession | null;
  snapshot: GameStateSnapshot;
  localTeam: Team;
  solo: boolean;
  spectate: boolean;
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
          <span className="text-right">{solo ? 'You' : spectate ? getTeamPalette(localTeam).shortLabel : 'P1'}</span>
          <span className="opacity-0">vs</span>
          <span className="text-left">{solo ? 'Rival' : spectate ? getTeamPalette(opponentTeam).shortLabel : 'P2'}</span>
        </div>
        <div className="flex flex-col gap-1">
          <StatRow label="Hits" mine={me.hitsLanded} theirs={them.hitsLanded} />
          <StatRow label="Dodges" mine={me.dodgesCount} theirs={them.dodgesCount} />
          <StatRow label="Damage" mine={me.damageDealt} theirs={them.damageDealt} />
        </div>
      </div>

      {online ? (
        <OnlineEndActions online={online} />
      ) : (
        <div className="flex w-full gap-2 pt-1">
          <button type="button" onClick={blurOnClick(session.goToMenu)} className="menu-btn flex-1">
            Menu
          </button>
          <button type="button" onClick={blurOnClick(session.rematch)} className="menu-btn menu-btn-primary flex-[1.6]">
            Rematch
          </button>
        </div>
      )}
    </ModalShell>
  );
}

export function GameHud({
  session,
  online,
  tauntBubbleRefs,
}: {
  session: GameSession;
  online?: OnlineSession;
  tauntBubbleRefs?: RefObject<TauntBubbleDomRefs>;
}) {
  const snapshot = useSyncExternalStore(session.subscribeHud, session.getHudSnapshot);
  const inputConfig = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  const settings = useSyncExternalStore(gameSettings.subscribe, gameSettings.getSnapshot);
  const flow = useSyncExternalStore(session.subscribeFlow, session.getFlow);

  const { controlMode, matchMode, localTeam, ultPressed, gameplayMode } = inputConfig;
  const classic = gameplayMode === 'classic';
  const { lessAnimation } = settings;
  const opponentTeam: Team = localTeam === 0 ? 1 : 0;

  const localFighter = snapshot.fightersHud[localTeam];
  const opponentFighter = snapshot.fightersHud[opponentTeam];

  const lowTime = snapshot.timeRemaining <= 15 && snapshot.phase === 'playing';
  const canPause = flow.phase === 'countdown' || flow.phase === 'playing';

  const spectate = matchMode === 'aivai';
  const onlineLink = matchMode === 'online' && online ? online : null;
  /** You vs one rival (AI or online): keyboard scheme, Victory / Defeat wording */
  const soloLike = matchMode === 'solo' || onlineLink !== null;
  const opponentBadge = onlineLink ? 'RIVAL' : matchMode === 'local2p' ? (opponentTeam === 0 ? 'P1' : 'P2') : 'AI';
  const localBadge = spectate ? 'AI' : matchMode === 'local2p' ? (localTeam === 0 ? 'P1' : 'P2') : 'YOU';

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
          {onlineLink && <PingBadge online={onlineLink} />}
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
            title={onlineLink ? 'Menu (Esc) · the match keeps running' : 'Pause (Esc)'}
            aria-label={onlineLink ? 'Menu' : 'Pause'}
            disabled={!canPause}
            onClick={blurOnClick(session.togglePause)}
            className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-slate-950/85 text-xs font-black text-white backdrop-blur-md shadow-md transition hover:border-white/40 active:scale-90 disabled:opacity-40"
          >
            ⏸
          </button>
          {!spectate && <TauntMenu session={session} fighter={localFighter} />}
          <SettingsButton />
        </div>
      </header>

      {flow.paused && (onlineLink ? <OnlinePauseModal session={session} online={onlineLink} /> : <PauseModal session={session} />)}
      {flow.phase === 'ended' && (
        <MatchEndModal
          session={session}
          online={onlineLink}
          snapshot={snapshot}
          localTeam={localTeam}
          solo={soloLike}
          spectate={spectate}
        />
      )}

      {/* ===================================================================
          BOTTOM AREA: PC Ultimate card OR Mobile drag rail + Ultimate button
         =================================================================== */}
      <footer className="flex flex-col items-center gap-1.5">
        {spectate ? (
          <div className="flex w-full flex-col items-center gap-1.5">
            <HpBarCard fighter={localFighter} badgeText={localBadge} />
            <p className="rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-200/85 backdrop-blur-sm">
              🍿 Spectating · AI vs AI
            </p>
          </div>
        ) : controlMode === 'pc' ? (
          <div className="flex w-full flex-col items-center gap-1.5">
            <HpBarCard fighter={localFighter} badgeText={localBadge} />

            {!classic && localFighter.hasSecondary && <AutoSkillChip fighter={localFighter} />}
            {!classic && localFighter.gkSwordOut && <SwordOutChip />}
            {classic ? (
              <ClassicPad fighter={localFighter} session={session} mobile={false} />
            ) : (
              <PcUltCard
                fighter={localFighter}
                isPressed={ultPressed}
                lessAnimation={lessAnimation}
                keyLabel={soloLike ? 'SPACE' : localTeam === 0 ? 'SPACE' : 'ENTER'}
                onPressChange={session.input.setTouchUlt}
              />
            )}

            <p className="rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-200/85 backdrop-blur-sm">
              {classic
                ? soloLike
                  ? `Move: A / D or ← / →  •  Q/W: Skills  •  E: ${localFighter.ultName}  •  R: Taunt`
                  : 'P1: A/D + QWER  •  P2: ←/→ + Num1-4 / UIOP'
                : soloLike
                  ? localFighter.sunrayActive
                    ? 'Channeling Sunray: A / D or ← / → steers the beam'
                    : 'Move: A / D or ← / →  •  Q & W fire automatically  •  R: Taunt'
                  : 'P1: A/D + Space  •  P2: ←/→ + Enter  •  Auto-Attacks Every 1s'}
            </p>
          </div>
        ) : (
          <div className="flex w-full flex-col gap-2">
            <div className="flex items-end justify-between px-0.5">
              <MobileMoveRail onMoveX={session.input.setTouchMoveX} />

              {classic ? (
                <ClassicPad fighter={localFighter} session={session} mobile />
              ) : (
                <MobileUltButton
                  fighter={localFighter}
                  isPressed={ultPressed}
                  lessAnimation={lessAnimation}
                  onPressChange={session.input.setTouchUlt}
                />
              )}
            </div>

            <div className="mx-auto flex w-full flex-col items-center gap-1">
              {!classic && localFighter.hasSecondary && <AutoSkillChip fighter={localFighter} />}
            {!classic && localFighter.gkSwordOut && <SwordOutChip />}
              <HpBarCard fighter={localFighter} badgeText={localBadge} />
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
