import { useSyncExternalStore } from 'react';
import { soundManager } from '../audio/soundManager';
import { getTeamPalette } from '../engine/constants';
import type { GameSession } from '../game/session';
import { ControlModeToggle, SettingsButton, blurOnClick } from './controls';

/**
 * Title screen floating over the live, slowly orbiting 3D arena.
 */
export function MainMenu({ session }: { session: GameSession }) {
  const { matchMode, controlMode, localTeam } = useSyncExternalStore(
    session.input.subscribe,
    session.input.getConfig,
  );
  const sidePalette = getTeamPalette(localTeam);

  const pickMode = (mode: 'solo' | 'local2p') => {
    if (mode === 'local2p' && controlMode === 'mobile') {
      // Shared-keyboard 2P needs the PC control scheme
      session.input.setControlMode('pc');
    }
    session.input.setMatchMode(mode);
  };

  return (
    <div
      className="screen-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(180deg, rgba(7,11,20,0.72) 0%, rgba(7,11,20,0.05) 38%, rgba(7,11,20,0.1) 60%, rgba(7,11,20,0.82) 100%)',
      }}
    >
      <div className="flex justify-end gap-2">
        <ControlModeToggle session={session} />
        <SettingsButton size="md" />
      </div>

      <h1 className="title-logo mt-[8vh] select-none text-center" aria-label="Dodge Ball Warriors">
        <span className="title-logo-top">DODGE BALL</span>
        <span className="title-logo-main">WARRIORS</span>
      </h1>

      <div className="flex-1" />

      <div className="pointer-events-auto mx-auto flex w-full max-w-[340px] flex-col items-center gap-3">
        <div role="radiogroup" aria-label="Game mode" className="flex w-full gap-1.5 rounded-2xl border border-white/15 bg-slate-950/75 p-1.5 backdrop-blur-md">
          {(
            [
              { id: 'solo', label: 'Vs AI', icon: '🤖' },
              { id: 'local2p', label: 'Local 2P', icon: '🎮' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={matchMode === m.id}
              tabIndex={-1}
              onClick={blurOnClick(() => pickMode(m.id))}
              className={`flex flex-1 flex-col items-center rounded-xl px-2 py-2 text-xs font-black transition active:scale-95 ${
                matchMode === m.id
                  ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                  : 'text-slate-200/80 hover:bg-white/8'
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
            aria-disabled="true"
            tabIndex={-1}
            title="Online PvP is coming soon"
            className="relative flex flex-1 cursor-not-allowed flex-col items-center rounded-xl px-2 py-2 text-xs font-black text-slate-400/70"
          >
            <span aria-hidden="true" className="text-base leading-none grayscale">🌐</span>
            <span className="mt-0.5">Online PvP</span>
            <span className="absolute -right-1 -top-2 rotate-6 rounded-full bg-fuchsia-500 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-white shadow">
              Soon
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundManager.playUiClick();
            session.goToSelect();
          }}
          className="play-btn w-full"
        >
          PLAY
        </button>

        <div className="flex w-full items-center justify-between text-[10px] font-bold text-slate-300/70">
          <button
            type="button"
            tabIndex={-1}
            title="Preview online camera & input mirroring from either side"
            onClick={blurOnClick(session.input.toggleLocalTeam)}
            className="rounded-full bg-slate-950/50 px-2 py-0.5 transition hover:text-white"
          >
            ⇄ Side: <span style={{ color: sidePalette.light }}>{sidePalette.shortLabel}</span>
          </button>
          <span>{controlMode === 'pc' ? 'A/D move · Q W E R skills' : 'Slide to move · tap skills'}</span>
        </div>
      </div>
    </div>
  );
}
