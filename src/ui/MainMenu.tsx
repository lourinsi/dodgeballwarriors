import { useEffect, useState, useSyncExternalStore } from 'react';
import { soundManager } from '../audio/soundManager';
import type { GameSession } from '../game/session';
import { GAME_VERSION } from '../game/version';
import type { OnlineSession } from '../net/onlineSession';
import { GameplayModeToggle, SettingsButton, blurOnClick } from './controls';
import { PvpCrest, SoloCrest } from './ModeCrests';
import { TitleLogo } from './TitleLogo';

type ModeBranch = 'solo' | 'pvp';

/**
 * Title screen floating over the live, slowly orbiting 3D arena.
 * Two big arcade crests (VS AI / PVP) each open a compact prequel picker:
 * - Solo -> Player vs AI or AI vs AI
 * - PvP  -> Online PvP or Local PvP
 */
export function MainMenu({ session, online }: { session: GameSession; online: OnlineSession }) {
  const { controlMode } = useSyncExternalStore(
    session.input.subscribe,
    session.input.getConfig,
  );
  const { onlineCount } = useSyncExternalStore(online.subscribe, online.getView);
  const [branch, setBranch] = useState<ModeBranch | null>(null);

  useEffect(() => {
    if (!branch) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBranch(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [branch]);

  const startOffline = (mode: 'solo' | 'aivai' | 'local2p') => {
    soundManager.playUiClick();
    session.input.setMatchMode(mode);
    session.input.alignSlotControllersToMode(mode);
    setBranch(null);
    session.goToSelect();
  };

  const startOnline = () => {
    soundManager.playUiClick();
    setBranch(null);
    online.openLobby();
  };

  return (
    <div
      className="font-menu-display screen-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(180deg, rgba(10,22,20,0.82) 0%, rgba(10,22,20,0.38) 22%, rgba(10,22,20,0) 42%, rgba(7,11,20,0) 68%, rgba(7,11,20,0.52) 100%)',
      }}
    >
      {/* Top bar: version + live online count on left, Auto/Classic + Settings on right */}
      <div className="flex items-center justify-end gap-2">
        <div className="mr-auto flex flex-wrap items-center gap-1.5 select-none">
          <span className="rounded-full border border-white/15 bg-slate-950/65 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-slate-200/90 backdrop-blur-sm">
            {GAME_VERSION}
          </span>
          {onlineCount !== null && (
            <span
              className="flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-950/75 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-emerald-200 backdrop-blur-sm"
              aria-label={`${onlineCount} players online`}
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              {onlineCount} online
            </span>
          )}
        </div>
        {/* <ControlModeToggle session={session} showLabel={false} /> */}
        <GameplayModeToggle session={session} />
        <SettingsButton size="md" session={session} />
      </div>

      {/* Title logo */}
      <h1 className="m-0 mt-[1.5vh] select-none">
        <TitleLogo className="mx-auto w-[min(88vw,460px,52vh)]" />
      </h1>

      <div className="flex-1" />

      {/* Two main mode crests positioned comfortably above the bottom */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-[440px] items-end justify-center gap-4 px-2 sm:max-w-[480px] sm:gap-8">
        <SoloCrest
          onClick={() => {
            soundManager.playUiClick();
            setBranch('solo');
          }}
        />
        <PvpCrest
          onClick={() => {
            soundManager.playUiClick();
            setBranch('pvp');
          }}
        />
      </div>

      <div className="flex-[0.45]" />

      {/* Prequel mode picker modal */}
      {branch && (
        <div
          className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 px-5 backdrop-blur-[3px]"
          onClick={() => {
            soundManager.playUiClick();
            setBranch(null);
          }}
        >
          <div
            role="dialog"
            aria-label={branch === 'solo' ? 'Choose Solo Mode' : 'Choose PvP Mode'}
            onClick={(e) => e.stopPropagation()}
            className="modal-pop flex w-full max-w-[330px] flex-col gap-3 rounded-3xl border border-white/15 bg-slate-950/92 p-4 text-center shadow-2xl backdrop-blur-xl"
          >
            <div className="relative flex items-center justify-center">
              <h2 className="text-xl font-black uppercase tracking-wide text-white">
                {branch === 'solo' ? '🤖 Solo Mode' : '⚔️ PvP Mode'}
              </h2>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Close"
                onClick={blurOnClick(() => setBranch(null))}
                className="absolute right-0 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sm font-black text-slate-300 transition hover:bg-white/15 hover:text-white active:scale-90"
              >
                ✕
              </button>
            </div>

            {branch === 'solo' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => startOffline('solo')}
                  className="flex flex-col items-center gap-1 rounded-2xl border-2 border-indigo-400/60 bg-gradient-to-b from-indigo-500/35 to-indigo-950/85 px-2 py-4 text-white shadow-[0_4px_0_#1e1b4b] transition hover:brightness-110 active:translate-y-0.5 active:scale-[0.98]"
                >
                  <span aria-hidden="true" className="text-3xl leading-none">🤖</span>
                  <span className="mt-1 text-base font-black leading-tight">Player vs AI</span>
                  <span className="font-menu-body text-[10px] font-bold text-indigo-200/85">Fight the bot</span>
                </button>
                <button
                  type="button"
                  onClick={() => startOffline('aivai')}
                  className="flex flex-col items-center gap-1 rounded-2xl border-2 border-amber-400/55 bg-gradient-to-b from-amber-500/30 to-amber-950/80 px-2 py-4 text-white shadow-[0_4px_0_#451a03] transition hover:brightness-110 active:translate-y-0.5 active:scale-[0.98]"
                >
                  <span aria-hidden="true" className="text-3xl leading-none">🍿</span>
                  <span className="mt-1 text-base font-black leading-tight">AI vs AI</span>
                  <span className="font-menu-body text-[10px] font-bold text-amber-200/85">Watch bots fight</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={startOnline}
                  className="relative flex flex-col items-center gap-1 rounded-2xl border-2 border-emerald-400/65 bg-gradient-to-b from-emerald-500/35 to-emerald-950/85 px-2 py-4 text-white shadow-[0_4px_0_#022c22] transition hover:brightness-110 active:translate-y-0.5 active:scale-[0.98]"
                >
                  {onlineCount !== null && (
                    <span className="absolute -top-2 right-2 flex items-center gap-1 rounded-full bg-emerald-400 px-1.5 py-0.5 text-[9px] font-black text-emerald-950 shadow">
                      ● {onlineCount}
                    </span>
                  )}
                  <span aria-hidden="true" className="text-3xl leading-none">🌐</span>
                  <span className="mt-1 text-base font-black leading-tight">Online</span>
                  <span className="font-menu-body text-[10px] font-bold text-emerald-200/85">Quick / Room code</span>
                </button>
                <button
                  type="button"
                  onClick={() => startOffline('local2p')}
                  className="flex flex-col items-center gap-1 rounded-2xl border-2 border-rose-400/60 bg-gradient-to-b from-rose-500/35 to-rose-950/85 px-2 py-4 text-white shadow-[0_4px_0_#4c0519] transition hover:brightness-110 active:translate-y-0.5 active:scale-[0.98]"
                >
                  <span aria-hidden="true" className="text-3xl leading-none">🎮</span>
                  <span className="mt-1 text-base font-black leading-tight">Local</span>
                  <span className="font-menu-body text-[10px] font-bold text-rose-200/85">
                    {controlMode === 'mobile' ? 'Tabletop 2P' : 'Same keyboard'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
