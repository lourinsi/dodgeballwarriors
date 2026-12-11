import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react';
import { soundManager } from '../audio/soundManager';
import type { GameSession } from '../game/session';
import {
  gameSettings,
  type BooleanSettingKey,
  type GameSettings,
} from '../game/settings';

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

function SettingsPopover({
  settings,
  onClose,
}: {
  settings: GameSettings;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-label="Settings"
      className="settings-pop-in pointer-events-auto absolute right-0 top-full z-30 mt-1.5 w-56 rounded-2xl border border-white/15 bg-slate-950/82 p-2 shadow-[0_14px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl"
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
    </div>
  );
}

/** ⚙️ button + translucent popover (BGM / SFX / Voices / Less Animation / Haptics) */
export function SettingsButton({ size = 'sm' }: { size?: 'sm' | 'md' }) {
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
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', closeOnOutsidePointer);
    // Capture phase so Escape closes settings before it toggles pause
    window.addEventListener('keydown', closeOnEscape, true);
    return () => {
      window.removeEventListener('pointerdown', closeOnOutsidePointer);
      window.removeEventListener('keydown', closeOnEscape, true);
    };
  }, [open]);

  const dim = size === 'md' ? 'h-10 w-10 text-lg' : 'h-7 w-7 text-sm';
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
      {open && <SettingsPopover settings={settings} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** 🖥️ PC / 📱 Mobile control scheme toggle */
export function ControlModeToggle({ session, showLabel = true }: { session: GameSession; showLabel?: boolean }) {
  const { controlMode, matchMode } = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  return (
    <button
      type="button"
      tabIndex={-1}
      title="Switch between PC Keyboard (QWER) and Mobile Touch controls"
      onClick={blurOnClick(() => {
        if (controlMode === 'pc' && matchMode === 'local2p') {
          session.input.setMatchMode('solo');
        }
        session.input.toggleControlMode();
      })}
      className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-full border border-cyan-300/40 bg-slate-950/85 px-3 text-xs font-extrabold text-cyan-100 backdrop-blur-md shadow-md transition hover:border-cyan-200/75 active:scale-95"
    >
      <span aria-hidden="true">{controlMode === 'pc' ? '🖥️' : '📱'}</span>
      {showLabel && <span>{controlMode === 'pc' ? 'PC' : 'Mobile'}</span>}
    </button>
  );
}
