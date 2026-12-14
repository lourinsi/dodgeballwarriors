import { useSyncExternalStore } from 'react';
import { soundManager } from '../audio/soundManager';
import { getTeamPalette } from '../engine/constants';
import type { GameSession } from '../game/session';
import { GAME_VERSION } from '../game/version';
import type { OnlineSession } from '../net/onlineSession';
import { ControlModeToggle, SettingsButton, blurOnClick } from './controls';
import { TitleLogo } from './TitleLogo';

/**
 * Title screen floating over the live, slowly orbiting 3D arena.
 */
export function MainMenu({ session, online }: { session: GameSession; online: OnlineSession }) {
  const { matchMode, controlMode, localTeam, gameplayMode } = useSyncExternalStore(
    session.input.subscribe,
    session.input.getConfig,
  );
  const { onlineCount } = useSyncExternalStore(online.subscribe, online.getView);
  const sidePalette = getTeamPalette(localTeam);

  const pickMode = (mode: 'solo' | 'local2p' | 'aivai') => {
    session.input.setMatchMode(mode);
  };

  return (
    <div
      className="font-menu-display screen-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(180deg, rgba(14,26,22,0.78) 0%, rgba(14,26,22,0.45) 22%, rgba(14,26,22,0) 40%, rgba(7,11,20,0) 68%, rgba(7,11,20,0.45) 100%)',
      }}
    >
      <div className="flex items-start justify-end gap-2">
        <div className="mr-auto mt-1 flex flex-wrap items-center gap-1.5 select-none">
          <span className="rounded-full border border-white/15 bg-slate-950/60 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-slate-300/90 backdrop-blur-sm">
            Patch {GAME_VERSION}
          </span>
          {onlineCount !== null && (
            <span
              className="flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-950/70 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-emerald-200 backdrop-blur-sm"
              aria-label={`${onlineCount} players online`}
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              {onlineCount} online
            </span>
          )}
        </div>
        <ControlModeToggle session={session} />
        <SettingsButton size="md" />
      </div>

      <h1 className="m-0 mt-[1.5vh] select-none">
        <TitleLogo className="mx-auto w-[min(86vw,460px,52vh)]" />
      </h1>

      <div className="flex-1" />

      <div className="pointer-events-auto mx-auto flex w-full max-w-[340px] flex-col items-center gap-3">
        <div role="radiogroup" aria-label="Game mode" className="flex w-full gap-1.5 rounded-2xl border border-white/15 bg-slate-950/75 p-1.5 backdrop-blur-md">
          {(
            [
              { id: 'solo', label: 'Vs AI', icon: '🤖' },
              { id: 'local2p', label: 'Local 2P', icon: '🎮' },
              { id: 'aivai', label: 'AI vs AI', icon: '🍿' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={matchMode === m.id}
              tabIndex={-1}
              onClick={blurOnClick(() => pickMode(m.id))}
              className={`flex min-w-0 flex-1 flex-col items-center rounded-xl px-1 py-2 text-[13px] font-semibold transition active:scale-95 ${
                matchMode === m.id
                  ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                  : 'text-slate-100/90 hover:bg-white/8'
              }`}
            >
              <span aria-hidden="true" className="text-base leading-none">{m.icon}</span>
              <span className="mt-0.5">{m.label}</span>
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={false}
            tabIndex={-1}
            title="Live 1v1 against another player: Quick Match or a private room code"
            onClick={blurOnClick(online.openLobby)}
            className="relative flex min-w-0 flex-1 flex-col items-center rounded-xl px-1 py-2 text-[13px] font-semibold text-slate-100/90 transition hover:bg-white/8 active:scale-95"
          >
            <span aria-hidden="true" className="text-base leading-none">🌐</span>
            <span className="mt-0.5">Online PvP</span>
            <span className="absolute -right-1 -top-2 rotate-6 rounded-full bg-emerald-400 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-950 shadow">
              Live
            </span>
          </button>
        </div>

        <div role="radiogroup" aria-label="Gameplay style" className="flex w-full gap-1 rounded-xl border border-white/15 bg-slate-950/75 p-1 backdrop-blur-md">
          {(
            [
              { id: 'standard', label: 'Standard', hint: 'Auto + Ult' },
              { id: 'classic', label: 'Classic', hint: controlMode === 'mobile' ? 'Tap skills' : 'Manual Q W E R' },
            ] as const
          ).map((g) => (
            <button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={gameplayMode === g.id}
              tabIndex={-1}
              onClick={blurOnClick(() => session.input.setGameplayMode(g.id))}
              className={`flex flex-1 flex-col items-center rounded-lg px-2 py-1 transition active:scale-95 ${
                gameplayMode === g.id
                  ? 'bg-gradient-to-b from-sky-300 to-sky-500 text-slate-950'
                  : 'text-slate-200/80 hover:bg-white/8'
              }`}
            >
              <span className="text-[13px] font-semibold leading-tight">{g.label}</span>
              <span className="font-menu-body text-[9px] font-bold leading-tight opacity-75">{g.hint}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            soundManager.playUiClick();
            session.goToSelect();
          }}
          className="play-btn play-btn-title w-full"
        >
          PLAY
        </button>

        <div className="font-menu-body flex w-full items-center justify-between text-[10px] font-extrabold text-slate-200/80">
          <button
            type="button"
            tabIndex={-1}
            title="Switch camera side"
            onClick={blurOnClick(session.input.toggleLocalTeam)}
            className="rounded-full bg-slate-950/50 px-2 py-0.5 transition hover:text-white"
          >
            ⇄ <span style={{ color: sidePalette.light }}>{sidePalette.shortLabel}</span>
          </button>
          {controlMode === 'pc' && (
            <span>
              {matchMode === 'aivai'
                ? 'Spectate · AI vs AI'
                : gameplayMode === 'classic'
                  ? 'A/D move · Q W skills · Space/E Ult'
                  : 'A/D move · Space/E Ult'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
