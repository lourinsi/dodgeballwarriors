import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react';
import { soundManager } from '../audio/soundManager';
import type { GameplayMode } from '../engine/types';
import type { GameSession } from '../game/session';
import {
  gameSettings,
  type BooleanSettingKey,
  type GameSettings,
} from '../game/settings';
import { TIPS_LEVEL_OPTIONS, type TipsLevel } from '../game/tipsLevel';
import { useBackHandler } from './useBackHandler';

/** Drops focus (so Space/QWER keep driving the game) and plays the UI click */
export function blurOnClick(handler: () => void) {
  return (event: MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    handler();
    soundManager.playUiClick();
  };
}

const SETTINGS_ROWS: readonly {
  key: BooleanSettingKey;
  icon: string;
  label: string;
}[] = [
  { key: 'bgmEnabled', icon: '🎵', label: 'BGM' },
  { key: 'sfxEnabled', icon: '🔊', label: 'SFX' },
  { key: 'voiceEnabled', icon: '🗣️', label: 'Voices' },
  { key: 'lessAnimation', icon: '🍃', label: 'Less Animation' },
  { key: 'hapticsEnabled', icon: '📳', label: 'Haptics' },
];

const HAPTICS_SUPPORTED =
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

const noopSettingsSubscribe = (): (() => void) => () => {};

/** Where the settings open: under their button, or beside it, centred on it (a button half way down the screen) */
type SettingsPlacement = 'below' | 'beside';

function SettingsPopover({
  settings,
  session,
  placement,
  onClose,
}: {
  settings: GameSettings;
  session?: GameSession;
  placement: SettingsPlacement;
  onClose: () => void;
}) {
  const flow = useSyncExternalStore(session ? session.subscribeFlow : noopSettingsSubscribe, () => (session ? session.getFlow() : null));
  const inLiveMatch = flow !== null && (flow.phase === 'countdown' || flow.phase === 'playing');
  const activeMatchMode = session ? session.simulation.getState().gameplayMode : settings.gameplayMode;
  const isOnline = session ? session.isOnline() : false;
  const modePendingNextMatch = inLiveMatch && !isOnline && settings.gameplayMode !== activeMatchMode;
  const deathmatch = useSyncExternalStore(
    session ? session.input.subscribe : noopSettingsSubscribe,
    () => (session ? session.input.getConfig().deathmatch : false),
  );

  const currentTipsOption =
    TIPS_LEVEL_OPTIONS.find((opt) => opt.level === settings.tipsLevel) ?? TIPS_LEVEL_OPTIONS[1];

  const handleSelectMode = (mode: GameplayMode) => {
    gameSettings.setGameplayMode(mode);
  };

  const handleSelectTipsLevel = (level: TipsLevel) => {
    gameSettings.setTipsLevel(level);
  };

  return (
    <div
      role="dialog"
      aria-label="Settings"
      className={`settings-pop-in pointer-events-auto absolute z-30 max-h-[88dvh] w-64 overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/88 p-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl ${
        placement === 'beside' ? 'right-full top-1/2 mr-1.5 -translate-y-1/2' : 'right-0 top-full mt-1.5'
      }`}
    >
      <div className="mb-1 flex items-center justify-between px-1.5 pt-0.5">
        <span className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-300/80">
          Settings
        </span>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close settings"
          onClick={blurOnClick(onClose)}
          className="flex h-6 w-6 items-center justify-center rounded-full text-sm font-black text-slate-300/80 transition hover:bg-white/10 hover:text-white active:scale-90"
        >
          ✕
        </button>
      </div>

      <ul className="flex flex-col gap-0.5">
        {SETTINGS_ROWS.map(({ key, icon, label }) => {
          const on = settings[key];
          const unsupported = key === 'hapticsEnabled' && !HAPTICS_SUPPORTED;
          return (
            <li key={key}>
              <button
                type="button"
                role="switch"
                tabIndex={-1}
                aria-checked={on}
                onClick={blurOnClick(() => gameSettings.toggleSetting(key))}
                className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/8 active:scale-[0.98]"
              >
                <span aria-hidden="true" className="w-5 text-center text-sm">
                  {icon}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-xs font-extrabold text-white">
                    {label}
                  </span>
                  {unsupported && (
                    <span className="text-[9px] font-semibold text-slate-400">
                      Not supported on this device
                    </span>
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                    on
                      ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.55)]'
                      : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] duration-150 ${
                      on ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Game Mode selector (Auto / Classic) */}
      <div className="mt-2 border-t border-white/10 px-1.5 pt-2">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-300/85">
            🎮 Game Mode
          </span>
          <span className="text-[9px] font-bold text-slate-400">
            {settings.gameplayMode === 'standard' ? 'Auto-attack + Ult' : 'Manual Q / W / E'}
          </span>
        </div>
        <div role="radiogroup" aria-label="Game Mode" className="grid grid-cols-2 gap-1">
          <button
            type="button"
            role="radio"
            tabIndex={-1}
            aria-checked={settings.gameplayMode === 'standard'}
            onClick={blurOnClick(() => handleSelectMode('standard'))}
            className={`rounded-lg border px-2 py-1.5 text-[11px] font-black transition active:scale-[0.97] ${
              settings.gameplayMode === 'standard'
                ? 'border-sky-300/70 bg-sky-500/30 text-sky-100 shadow-[0_0_10px_rgba(56,189,248,0.3)]'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            Auto (Std)
          </button>
          <button
            type="button"
            role="radio"
            tabIndex={-1}
            aria-checked={settings.gameplayMode === 'classic'}
            onClick={blurOnClick(() => handleSelectMode('classic'))}
            className={`rounded-lg border px-2 py-1.5 text-[11px] font-black transition active:scale-[0.97] ${
              settings.gameplayMode === 'classic'
                ? 'border-orange-300/70 bg-orange-500/30 text-orange-100 shadow-[0_0_10px_rgba(251,146,60,0.3)]'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            Classic
          </button>
        </div>
        {modePendingNextMatch && (
          <p className="mt-1 text-[9px] font-bold leading-snug text-amber-300/90">
            Takes effect on next match / restart.
          </p>
        )}
        {isOnline && (
          <p className="mt-1 text-[9px] font-semibold leading-snug text-slate-400">
            Saved for offline. The host sets the room&apos;s mode in Warrior Select.
          </p>
        )}
      </div>

      {/* Arena Size / Deathmatch selector (offline) */}
      {session && !isOnline && (
        <div className="mt-2 border-t border-white/10 px-1.5 pt-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-300/85">
              💀 Arena Mode
            </span>
            <span className="text-[9px] font-bold text-slate-400">
              {deathmatch ? '60s + 30s Shrink' : '60s Standard'}
            </span>
          </div>
          <div role="radiogroup" aria-label="Arena Mode" className="grid grid-cols-2 gap-1">
            <button
              type="button"
              role="radio"
              tabIndex={-1}
              disabled={inLiveMatch}
              aria-checked={!deathmatch}
              onClick={blurOnClick(() => session.setDeathmatch(false))}
              className={`rounded-lg border px-2 py-1.5 text-[11px] font-black transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                !deathmatch
                  ? 'border-sky-300/70 bg-sky-500/30 text-sky-100 shadow-[0_0_10px_rgba(56,189,248,0.3)]'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              role="radio"
              tabIndex={-1}
              disabled={inLiveMatch}
              aria-checked={deathmatch}
              onClick={blurOnClick(() => session.setDeathmatch(true))}
              className={`rounded-lg border px-2 py-1.5 text-[11px] font-black transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                deathmatch
                  ? 'border-rose-300/70 bg-rose-500/35 text-rose-100 shadow-[0_0_10px_rgba(244,63,94,0.35)]'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Deathmatch
            </button>
          </div>
        </div>
      )}

      {/* Tips Level selector (Level 1 / 2 / 3) */}
      <div className="mt-2 border-t border-white/10 px-1.5 pt-2">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-300/85">
            💬 Tips Level
          </span>
          <span className="text-[9px] font-bold text-slate-400">
            {currentTipsOption.label.replace(/^Level \d — /, '')}
          </span>
        </div>
        <div role="radiogroup" aria-label="Tips Level" className="grid grid-cols-3 gap-1">
          {TIPS_LEVEL_OPTIONS.map((opt) => {
            const active = settings.tipsLevel === opt.level;
            return (
              <button
                key={opt.level}
                type="button"
                role="radio"
                tabIndex={-1}
                aria-checked={active}
                title={opt.description}
                onClick={blurOnClick(() => handleSelectTipsLevel(opt.level))}
                className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-black transition active:scale-[0.97] ${
                  active
                    ? 'border-emerald-300/70 bg-emerald-500/30 text-emerald-100 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-[9px] font-semibold leading-snug text-slate-300/80">
          {currentTipsOption.description}
        </p>
      </div>
    </div>
  );
}

/** ⚙️ button + translucent popover (Audio / Less Animation / Haptics / Game Mode / Tips Level) */
export function SettingsButton({
  size = 'sm',
  session,
  placement = 'below',
}: {
  size?: 'sm' | 'md';
  session?: GameSession;
  placement?: SettingsPlacement;
}) {
  const settings = useSyncExternalStore(gameSettings.subscribe, gameSettings.getSnapshot);
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: globalThis.PointerEvent) => {
      const anchor = anchorRef.current;
      if (anchor && event.target instanceof Node && anchor.contains(event.target)) return;
      setOpen(false);
    };
    window.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => window.removeEventListener('pointerdown', closeOnOutsidePointer);
  }, [open]);
  useBackHandler(open, () => setOpen(false));

  const dim = size === 'md' ? 'h-10 w-10 text-lg' : 'h-9 w-9 text-base';
  return (
    <div ref={anchorRef} className="relative">
      <button
        type="button"
        tabIndex={-1}
        title="Settings"
        aria-label="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={blurOnClick(() => setOpen((o) => !o))}
        className={`pointer-events-auto flex ${dim} items-center justify-center rounded-full border backdrop-blur-md shadow-md transition active:scale-90 ${
          open ? 'border-amber-300/80 bg-amber-500/25' : 'border-white/20 bg-slate-950/85 hover:border-white/40'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block transition-transform duration-300 ${
            open && !settings.lessAnimation ? 'rotate-90' : ''
          }`}
        >
          ⚙️
        </span>
      </button>
      {open && <SettingsPopover settings={settings} session={session} placement={placement} onClose={() => setOpen(false)} />}
    </div>
  );
}

/**
 * AUTO (Standard) medallion icon: blue ring, glossy red dodgeball, golden crosshair & play triangle
 */
export function AutoModeIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="gm-auto-ring" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#60a5fa" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
        <radialGradient id="gm-ball" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#ff8a80" />
          <stop offset="0.55" stopColor="#ef4444" />
          <stop offset="1" stopColor="#b91c1c" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#gm-auto-ring)" stroke="#1e3a8a" strokeWidth="3" />
      <circle cx="32" cy="32" r="23" fill="#2563eb" />
      <circle cx="32" cy="32" r="18" fill="url(#gm-ball)" stroke="#7f1d1d" strokeWidth="1.5" />
      <ellipse cx="26" cy="22" rx="5.5" ry="2.8" fill="#ffffff" opacity="0.45" transform="rotate(-25 26 22)" />
      {/* Golden crosshair */}
      <g stroke="#fde047" strokeWidth="3" strokeLinecap="round" fill="none">
        <circle cx="32" cy="32" r="10.5" />
        <line x1="32" y1="18" x2="32" y2="23" />
        <line x1="32" y1="41" x2="32" y2="46" />
        <line x1="18" y1="32" x2="23" y2="32" />
        <line x1="41" y1="32" x2="46" y2="32" />
      </g>
      {/* White play triangle with green rim */}
      <path d="M29,26.5 L38,32 L29,37.5 Z" fill="#ffffff" stroke="#16a34a" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * CLASSIC medallion icon: orange-red ring, red dodgeball & yellow arcade joystick
 */
export function ClassicModeIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="gm-classic-ring" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fb923c" />
          <stop offset="1" stopColor="#c2410c" />
        </linearGradient>
        <radialGradient id="gm-classic-ball" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#ff8a80" />
          <stop offset="0.55" stopColor="#ef4444" />
          <stop offset="1" stopColor="#b91c1c" />
        </radialGradient>
        <linearGradient id="gm-stick-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fef08a" />
          <stop offset="1" stopColor="#eab308" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#gm-classic-ring)" stroke="#7c2d12" strokeWidth="3" />
      <circle cx="32" cy="32" r="23" fill="#ea580c" />
      <circle cx="32" cy="29" r="16.5" fill="url(#gm-classic-ball)" stroke="#7f1d1d" strokeWidth="1.5" />
      <ellipse cx="26" cy="20" rx="5" ry="2.5" fill="#ffffff" opacity="0.4" transform="rotate(-25 26 20)" />
      {/* Arcade joystick base */}
      <rect x="20" y="42" width="24" height="11" rx="4" fill="url(#gm-stick-base)" stroke="#854d0e" strokeWidth="2" />
      <ellipse cx="32" cy="43" rx="6" ry="2.6" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
      {/* Shaft */}
      <rect x="29.8" y="32" width="4.4" height="11" rx="1.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.2" />
      {/* Red ball top */}
      <circle cx="32" cy="29" r="6.5" fill="url(#gm-classic-ball)" stroke="#7f1d1d" strokeWidth="1.6" />
      <circle cx="29.8" cy="26.5" r="2" fill="#ffffff" opacity="0.55" />
    </svg>
  );
}

/** Auto (Standard) / Classic gameplay mode toggle */
export function GameplayModeToggle({ session }: { session: GameSession }) {
  const { gameplayMode } = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  const isAuto = gameplayMode === 'standard';
  return (
    <button
      type="button"
      tabIndex={-1}
      title={isAuto ? 'Auto mode (auto-attack + Ult) · tap for Classic' : 'Classic mode (manual skills) · tap for Auto'}
      aria-label={`Gameplay mode: ${isAuto ? 'Auto' : 'Classic'}`}
      onClick={blurOnClick(() => session.input.setGameplayMode(isAuto ? 'classic' : 'standard'))}
      className={`pointer-events-auto flex h-10 items-center gap-1.5 rounded-full border pl-1.5 pr-3 text-xs font-black uppercase tracking-wider text-white shadow-md backdrop-blur-md transition active:scale-95 ${
        isAuto
          ? 'border-sky-300/60 bg-gradient-to-b from-blue-500/90 to-blue-700/90 hover:brightness-110'
          : 'border-orange-300/60 bg-gradient-to-b from-orange-500/90 to-red-600/90 hover:brightness-110'
      }`}
    >
      {isAuto ? <AutoModeIcon className="h-7 w-7 shrink-0" /> : <ClassicModeIcon className="h-7 w-7 shrink-0" />}
      <span>{isAuto ? 'AUTO' : 'CLASSIC'}</span>
    </button>
  );
}

/*
// PC / Mobile manual override toggle (disabled for now — auto-detected from screen/device)
export function ControlModeToggle({ session, showLabel = true }: { session: GameSession; showLabel?: boolean }) {
  const { controlMode } = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  return (
    <button
      type="button"
      tabIndex={-1}
      title="Switch between PC Keyboard (QWER) and Mobile Touch controls"
      onClick={blurOnClick(session.input.toggleControlMode)}
      className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-full border border-cyan-300/40 bg-slate-950/85 px-3 text-xs font-extrabold text-cyan-100 backdrop-blur-md shadow-md transition hover:border-cyan-200/75 active:scale-95"
    >
      <span aria-hidden="true">{controlMode === 'pc' ? '🖥️' : '📱'}</span>
      {showLabel && <span>{controlMode === 'pc' ? 'PC' : 'Mobile'}</span>}
    </button>
  );
}
*/
