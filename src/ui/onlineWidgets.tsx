import { useSyncExternalStore } from 'react';
import type { MatchPhase } from '../engine/types';
import type { OnlineSession } from '../net/onlineSession';
import { blurOnClick } from './controls';

/** Ping colour bands: green < 80ms, amber 80-150ms, red > 150ms */
function pingTone(ms: number | null, stalled: boolean): string {
  if (stalled) return 'border-red-400/70 bg-red-950/85 text-red-100';
  if (ms === null) return 'border-white/20 bg-slate-950/85 text-slate-300';
  if (ms < 80) return 'border-emerald-400/60 bg-emerald-950/80 text-emerald-100';
  if (ms <= 150) return 'border-amber-400/60 bg-amber-950/80 text-amber-100';
  return 'border-red-400/70 bg-red-950/85 text-red-100';
}

function pingDot(ms: number | null, stalled: boolean): string {
  if (stalled || (ms !== null && ms > 150)) return 'bg-red-400';
  if (ms === null) return 'bg-slate-400';
  return ms < 80 ? 'bg-emerald-400' : 'bg-amber-400';
}

/** Live round-trip time to the rival (re-renders only when the measured value changes) */
export function PingBadge({ online }: { online: OnlineSession }) {
  const { pingMs, stalled } = useSyncExternalStore(online.subscribe, online.getView);
  return (
    <div
      title={stalled ? 'Connection unstable: waiting for the host' : 'Round-trip time to your rival'}
      className={`flex h-7 shrink-0 items-center gap-1 rounded-full border px-2 text-[11px] font-black tabular-nums backdrop-blur-md shadow-md ${pingTone(pingMs, stalled)}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${pingDot(pingMs, stalled)}`} />
      {stalled ? 'LAG' : pingMs === null ? '-- ms' : `${pingMs} ms`}
    </div>
  );
}

/** Spinning ring for searching / waiting states */
export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 animate-spin rounded-full border-[3px] border-white/20 border-t-amber-300 ${className}`}
    />
  );
}

/**
 * Shown over Warrior Select / the match / the post-match screen once the rival
 * leaves, forfeits, or stops answering. The match is frozen behind it.
 */
export function OpponentDisconnectedModal({ online, phase }: { online: OnlineSession; phase: MatchPhase }) {
  const { opponentLeft } = useSyncExternalStore(online.subscribe, online.getView);
  if (opponentLeft === null) return null;

  const midMatch = phase === 'countdown' || phase === 'playing';
  const title =
    opponentLeft === 'forfeit' ? 'Opponent Forfeited' : opponentLeft === 'timeout' ? 'Opponent Disconnected' : 'Opponent Left';
  const detail =
    opponentLeft === 'timeout'
      ? 'Lost connection to your rival.'
      : phase === 'ended'
        ? 'Your rival left the lobby.'
        : phase === 'select'
          ? 'Your rival left Warrior Select.'
          : 'Your rival left the match.';

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 px-5 backdrop-blur-[2px]">
      <div
        role="alertdialog"
        aria-label={title}
        className="modal-pop flex w-full max-w-[300px] flex-col items-center gap-3 rounded-3xl border border-rose-300/30 bg-slate-950/92 px-5 py-5 text-center shadow-2xl"
      >
        <span aria-hidden="true" className="text-3xl">{opponentLeft === 'forfeit' ? '🏳️' : '🔌'}</span>
        <h2 className="text-2xl font-black italic tracking-tight text-rose-200">{title}</h2>
        <p className="text-xs font-semibold text-slate-300">
          {detail}
          {midMatch && opponentLeft !== 'timeout' && (
            <span className="mt-1 block font-black text-amber-300">You win by forfeit!</span>
          )}
        </p>
        <div className="flex w-full flex-col gap-2 pt-1">
          <button type="button" onClick={blurOnClick(online.leaveToLobby)} className="menu-btn menu-btn-primary">
            🌐 Find a New Match
          </button>
          <button type="button" onClick={blurOnClick(() => online.leaveToMenu())} className="menu-btn">
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
