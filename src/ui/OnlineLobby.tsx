import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { soundManager } from '../audio/soundManager';
import { ROOM_CODE_LENGTH, normalizeRoomCode } from '../net/protocol';
import type { OnlineSession } from '../net/onlineSession';
import { SettingsButton, blurOnClick } from './controls';
import { Spinner } from './onlineWidgets';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Insecure context / denied: fall back to a temporary selection
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** "Searching for rival..." with a dot cycle that never re-renders React */
function AnimatedDots() {
  return (
    <span aria-hidden="true" className="inline-flex w-4">
      <span className="animate-pulse">.</span>
      <span className="animate-pulse [animation-delay:200ms]">.</span>
      <span className="animate-pulse [animation-delay:400ms]">.</span>
    </span>
  );
}

function WaitingCard({
  title,
  subtitle,
  onCancel,
  children,
}: {
  title: string;
  subtitle?: string;
  onCancel: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="modal-pop flex w-full flex-col items-center gap-3 rounded-3xl border border-white/15 bg-slate-950/85 px-4 py-5 text-center shadow-2xl backdrop-blur-md">
      {children}
      <div className="flex items-center gap-2.5">
        <Spinner />
        <span className="text-base font-black text-white">
          {title}
          <AnimatedDots />
        </span>
      </div>
      {subtitle && <p className="-mt-1 text-[11px] font-semibold text-slate-300/85">{subtitle}</p>}
      <button type="button" onClick={blurOnClick(onCancel)} className="menu-btn w-full">
        Cancel
      </button>
    </div>
  );
}

/**
 * Online PvP lobby over the orbiting 3D arena: Quick Match, Create Private Room
 * (shareable 4-character code) and Join Private Room.
 */
export function OnlineLobby({ online }: { online: OnlineSession }) {
  const view = useSyncExternalStore(online.subscribe, online.getView);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    },
    [],
  );

  const busy = view.status !== 'idle';

  const submitJoin = (event: FormEvent) => {
    event.preventDefault();
    soundManager.playUiClick();
    (document.activeElement as HTMLElement | null)?.blur();
    void online.joinRoom(code);
  };

  const copyCode = async () => {
    if (!view.roomCode) return;
    soundManager.playUiClick();
    const ok = await copyText(view.roomCode);
    setCopied(ok);
    if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 1600);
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
          'linear-gradient(180deg, rgba(7,11,20,0.8) 0%, rgba(7,11,20,0.25) 35%, rgba(7,11,20,0.35) 60%, rgba(7,11,20,0.88) 100%)',
      }}
    >
      <header className="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Back to menu"
          onClick={blurOnClick(() => online.leaveToMenu())}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-slate-950/85 text-lg font-black text-white shadow-md transition active:scale-90"
        >
          ←
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-black italic tracking-tight text-white drop-shadow">🌐 Online PvP</h2>
          <p className="text-[11px] font-bold text-slate-300/80">Live 1v1 · all 8 warriors</p>
        </div>
        <SettingsButton size="md" />
      </header>

      {!view.configured && (
        <div
          role="note"
          className="pointer-events-auto mt-3 rounded-2xl border border-amber-300/50 bg-amber-950/80 px-3 py-2 text-[11px] font-semibold leading-snug text-amber-100 shadow-lg backdrop-blur-md"
        >
          <span className="font-black text-amber-300">⚠ Supabase is not configured.</span> Add{' '}
          <code className="rounded bg-black/30 px-1">VITE_SUPABASE_URL</code> and{' '}
          <code className="rounded bg-black/30 px-1">VITE_SUPABASE_ANON_KEY</code> to{' '}
          <code className="rounded bg-black/30 px-1">.env.local</code> for internet play. Until then, Online PvP
          only connects tabs in this browser (local test mode).
        </div>
      )}
      {view.configured && view.transport === 'local' && (
        <div className="pointer-events-auto mt-3 rounded-2xl border border-sky-300/40 bg-slate-950/80 px-3 py-2 text-[11px] font-semibold text-sky-100">
          🧪 Local test mode (<code>?net=local</code>): only tabs in this browser can connect.
        </div>
      )}

      <div className="flex-1" />

      <div className="pointer-events-auto mx-auto flex w-full max-w-[340px] flex-col items-stretch gap-3">
        {view.status === 'searching' && (
          <WaitingCard title="Searching for rival" subtitle="You'll be paired with the next player in the queue" onCancel={online.cancel} />
        )}

        {view.status === 'connecting' && <WaitingCard title="Opening room" onCancel={online.cancel} />}

        {view.status === 'joining' && (
          <WaitingCard title={`Joining room ${view.roomCode ?? ''}`} onCancel={online.cancel} />
        )}

        {view.status === 'hosting' && view.roomCode && (
          <WaitingCard title="Waiting for Player 2" subtitle="Share this code with your rival" onCancel={online.cancel}>
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-300/90">Room code</span>
            <div className="flex items-center gap-2">
              <span
                aria-label={`Room code ${view.roomCode.split('').join(' ')}`}
                className="select-all rounded-2xl border-2 border-amber-300/70 bg-slate-900 px-4 py-1.5 font-mono text-4xl font-black tracking-[0.3em] text-white shadow-[0_0_22px_rgba(251,191,36,0.35)]"
              >
                {view.roomCode}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void copyCode()}
              className={`menu-btn w-full ${copied ? 'border-emerald-300/70 !bg-emerald-600' : ''}`}
            >
              {copied ? '✓ Copied!' : '📋 Copy Code'}
            </button>
          </WaitingCard>
        )}

        {!busy && (
          <div className="flex flex-col gap-3 rounded-3xl border border-white/15 bg-slate-950/80 p-3 shadow-2xl backdrop-blur-md">
            <button
              type="button"
              onClick={() => {
                soundManager.playUiClick();
                void online.quickMatch();
              }}
              className="play-btn w-full !text-[26px]"
            >
              ⚡ QUICK MATCH
            </button>

            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
              <span className="h-px flex-1 bg-white/15" />
              or play a friend
              <span className="h-px flex-1 bg-white/15" />
            </div>

            <button type="button" onClick={blurOnClick(() => void online.createRoom())} className="menu-btn menu-btn-primary w-full">
              🏠 Create Private Room
            </button>

            <form onSubmit={submitJoin} className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
                maxLength={ROOM_CODE_LENGTH}
                placeholder="CODE"
                aria-label="Room code"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                enterKeyHint="go"
                className="min-w-0 flex-1 rounded-[14px] border border-white/20 bg-slate-900/95 px-3 text-center font-mono text-xl font-black uppercase tracking-[0.35em] text-white placeholder:text-slate-600 focus:border-amber-300 focus:outline-none"
              />
              <button
                type="submit"
                disabled={code.length !== ROOM_CODE_LENGTH}
                className="menu-btn shrink-0 px-5 disabled:opacity-40"
              >
                Join
              </button>
            </form>

            {view.error && (
              <p role="alert" className="-mt-1 rounded-xl bg-rose-950/80 px-3 py-1.5 text-center text-xs font-black text-rose-200">
                {view.error}
              </p>
            )}
          </div>
        )}

        <button type="button" onClick={blurOnClick(() => online.leaveToMenu())} className="menu-btn w-full">
          Back to Menu
        </button>
      </div>
    </div>
  );
}
