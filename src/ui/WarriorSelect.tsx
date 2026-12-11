import { useRef, useSyncExternalStore, type PointerEvent } from 'react';
import { soundManager } from '../audio/soundManager';
import type { AiDifficulty, SkillSlot, Team } from '../engine/types';
import { SKILL_SLOTS } from '../engine/types';
import { WARRIOR_ROSTER, getWarriorDefinition } from '../engine/warriors/registry';
import type { GameSession } from '../game/session';
import { getWarriorMeta, isWarriorUnlocked } from '../game/warriorMeta';
import { dragTurntable, turntable } from '../scene/turntable';
import { blurOnClick } from './controls';

const DIFFICULTIES: readonly { id: AiDifficulty; label: string; icon: string }[] = [
  { id: 'chill', label: 'Chill', icon: '😌' },
  { id: 'normal', label: 'Normal', icon: '🙂' },
  { id: 'sweaty', label: 'Sweaty', icon: '🥵' },
];

const SLOT_TONE: Readonly<Record<SkillSlot, string>> = {
  q: 'bg-sky-500',
  w: 'bg-sky-500',
  e: 'bg-amber-400 text-slate-950',
  r: 'bg-pink-500',
};

function speedLabel(speed: number): string {
  if (speed >= 9.5) return 'Very Fast';
  if (speed >= 8) return 'Fast';
  if (speed >= 6.5) return 'Medium';
  return 'Slow';
}

/**
 * Hero select screen over the persistent 3D arena. The selected warrior
 * stands on a glowing pedestal; drag horizontally to spin the figurine.
 */
export function WarriorSelect({ session }: { session: GameSession }) {
  const roster = useSyncExternalStore(session.subscribeRoster, session.getRoster);
  const { localTeam, matchMode, aiDifficulty } = useSyncExternalStore(
    session.input.subscribe,
    session.input.getConfig,
  );
  const opponentTeam: Team = localTeam === 0 ? 1 : 0;

  const selectedId = roster[localTeam];
  const warrior = getWarriorDefinition(selectedId);
  const meta = getWarriorMeta(selectedId);
  const unlocked = isWarriorUnlocked(selectedId);

  const dragRef = useRef<{ id: number; x: number; t: number } | null>(null);

  const onDragStart = (e: PointerEvent<HTMLDivElement>) => {
    dragRef.current = { id: e.pointerId, x: e.clientX, t: performance.now() };
    turntable.dragging = true;
    turntable.velocity = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onDragMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const now = performance.now();
    dragTurntable(e.clientX - d.x, (now - d.t) / 1000);
    d.x = e.clientX;
    d.t = now;
  };
  const onDragEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id !== e.pointerId) return;
    dragRef.current = null;
    turntable.dragging = false;
    // Keep flick inertia, but cap it so the model can't spin wildly
    turntable.velocity = Math.max(-9, Math.min(9, turntable.velocity));
  };

  const startFight = () => {
    if (!unlocked) return;
    // Opponent must also be a finished kit (AI / P2 default to Cat)
    if (!isWarriorUnlocked(roster[opponentTeam])) {
      session.setWarrior(opponentTeam, 'cat');
    }
    soundManager.playUiClick();
    session.startMatch();
  };

  return (
    <div
      className="screen-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col"
      style={{
        paddingTop: 'max(0.6rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(180deg, rgba(7,11,20,0.78) 0%, rgba(7,11,20,0) 30%, rgba(7,11,20,0) 52%, rgba(7,11,20,0.9) 78%)',
      }}
    >
      {/* ---------------- Header ---------------- */}
      <header className="pointer-events-auto flex items-start gap-2">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Back to menu"
          onClick={blurOnClick(session.goToMenu)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-slate-950/85 text-lg font-black text-white shadow-md transition active:scale-90"
        >
          ←
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h2 className="truncate text-2xl font-black italic tracking-tight text-white drop-shadow">{warrior.name}</h2>
            <span className="truncate text-[11px] font-bold text-slate-300/80">{meta.tagline}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            <span className="stat-badge">❤ {warrior.maxHp} HP</span>
            <span className="stat-badge">⚡ {speedLabel(warrior.baseMoveSpeed)}</span>
          </div>
        </div>
      </header>

      <div className="pointer-events-auto mt-2 grid grid-cols-2 gap-1.5">
        {SKILL_SLOTS.map((slot) => {
          const s = warrior.skills[slot];
          return (
            <div key={slot} className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-slate-950/75 px-2 py-1.5 backdrop-blur-md">
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-black text-white ${SLOT_TONE[slot]}`}>
                {slot.toUpperCase()}
              </span>
              <span className="truncate text-[11px] font-extrabold text-white">{s.name}</span>
              {s.isUlt && <span className="ml-auto rounded bg-amber-400/25 px-1 text-[8px] font-black text-amber-300">ULT</span>}
            </div>
          );
        })}
      </div>

      {/* ---------------- Drag-to-spin showcase zone ---------------- */}
      <div
        aria-label="Drag to spin the warrior"
        className="pointer-events-auto relative flex-1 touch-none select-none"
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        onLostPointerCapture={onDragEnd}
      >
        {!unlocked && (
          <div className="absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-full border border-fuchsia-300/50 bg-fuchsia-950/80 px-3 py-1 text-[11px] font-black text-fuchsia-100 shadow-lg">
            🔒 Preview · playable in Phase 5
          </div>
        )}
        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/55 px-2.5 py-0.5 text-[10px] font-bold text-slate-200/80">
          ⟲ drag to spin
        </span>
      </div>

      {/* ---------------- Difficulty + roster + fight ---------------- */}
      <div className="pointer-events-auto flex flex-col gap-2">
        {matchMode === 'solo' && (
          <div className="flex items-center justify-center gap-1.5">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-300/80">AI</span>
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                tabIndex={-1}
                aria-pressed={aiDifficulty === d.id}
                onClick={blurOnClick(() => session.input.setAiDifficulty(d.id))}
                className={`rounded-full px-2.5 py-1 text-[11px] font-black transition active:scale-95 ${
                  aiDifficulty === d.id
                    ? 'bg-white text-slate-950 shadow'
                    : 'border border-white/15 bg-slate-950/70 text-slate-200/85'
                }`}
              >
                {d.icon} {d.label}
              </button>
            ))}
          </div>
        )}

        <div role="listbox" aria-label="Warrior roster" className="roster-strip -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {WARRIOR_ROSTER.map((w) => {
            const m = getWarriorMeta(w.id);
            const ready = isWarriorUnlocked(w.id);
            const selected = w.id === selectedId;
            return (
              <button
                key={w.id}
                type="button"
                role="option"
                aria-selected={selected}
                tabIndex={-1}
                onClick={blurOnClick(() => session.setWarrior(localTeam, w.id))}
                className={`relative flex w-[74px] shrink-0 flex-col items-center gap-0.5 rounded-2xl border-2 px-1 pb-1.5 pt-2 transition active:scale-95 ${
                  selected ? 'border-amber-300 bg-slate-900/95 shadow-[0_0_18px_rgba(251,191,36,0.45)]' : 'border-white/10 bg-slate-950/80'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-2xl ${ready ? '' : 'grayscale-[0.6] opacity-80'}`}
                  style={{ background: `radial-gradient(circle at 35% 30%, ${m.color}, #0f172a 85%)` }}
                >
                  {m.emoji}
                </span>
                <span className="w-full truncate text-center text-[10px] font-black text-white">{w.name}</span>
                {ready ? (
                  <span className="rounded-full bg-emerald-500 px-1.5 text-[8px] font-black uppercase text-slate-950">Ready</span>
                ) : (
                  <span className="rounded-full bg-slate-700 px-1.5 text-[8px] font-black uppercase text-slate-200">🔒 Phase 5</span>
                )}
              </button>
            );
          })}
        </div>

        <button type="button" disabled={!unlocked} onClick={startFight} className="play-btn fight-btn w-full">
          {unlocked ? 'FIGHT!' : '🔒 LOCKED'}
        </button>
      </div>
    </div>
  );
}
