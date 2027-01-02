import { useMemo, useSyncExternalStore, type CSSProperties } from 'react';
import { MATCH_DURATION_SEC, getTeamPalette } from '../engine/constants';
import { DEATHMATCH_OVERTIME_DURATION_SEC } from '../engine/deathmatch';
import { TEAM_SLOTS } from '../engine/teams';
import type { FighterState, GameStateSnapshot, Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { getWarriorMeta } from '../game/warriorMeta';
import type { OnlineSession } from '../net/onlineSession';
import { blurOnClick } from './controls';

function formatDuration(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  return `${Math.floor(clamped / 60)}:${String(clamped % 60).padStart(2, '0')}`;
}

/** How long the fight went on: a Deathmatch's overtime runs its own clock after the full regulation */
function matchElapsedSec(snapshot: GameStateSnapshot): number {
  const clock = snapshot.deathmatchActive ? MATCH_DURATION_SEC + DEATHMATCH_OVERTIME_DURATION_SEC : MATCH_DURATION_SEC;
  return clock - snapshot.timeRemaining;
}

const CONFETTI_COLORS = ['#facc15', '#38bdf8', '#f43f5e', '#a78bfa', '#34d399', '#fb923c'];

/** Deterministic pseudo-random in [0, 1) so the confetti layout is stable across renders */
function hash01(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => ({
        left: `${(hash01(i, 1) * 100).toFixed(1)}%`,
        delay: `${(0.9 + hash01(i, 2) * 2.4).toFixed(2)}s`,
        duration: `${(2.6 + hash01(i, 3) * 2.2).toFixed(2)}s`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        w: 5 + Math.round(hash01(i, 4) * 5),
        h: 8 + Math.round(hash01(i, 5) * 8),
        drift: `${Math.round((hash01(i, 6) - 0.5) * 90)}px`,
        spin: `${Math.round(360 + hash01(i, 7) * 540)}deg`,
      })),
    [],
  );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="end-confetti"
          style={
            {
              left: p.left,
              width: p.w,
              height: p.h,
              background: p.color,
              animationDelay: p.delay,
              animationDuration: p.duration,
              '--drift': p.drift,
              '--spin': p.spin,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Team-colored pennant with the warrior glyph at the top of the stats card */
function Pennant({ team, warriorId }: { team: Team; warriorId: string }) {
  const palette = getTeamPalette(team);
  return (
    <div
      className="end-pennant flex h-14 w-12 items-start justify-center pt-1.5"
      style={{ background: `linear-gradient(180deg, ${palette.light} 0%, ${palette.primary} 60%, ${palette.primary} 100%)` }}
    >
      <span
        aria-hidden="true"
        className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/80 text-lg"
        style={{ background: `radial-gradient(circle at 35% 30%, ${getWarriorMeta(warriorId).color}, #0f172a 90%)` }}
      >
        {getWarriorMeta(warriorId).emoji}
      </span>
    </div>
  );
}

function StatRow({ icon, label, left, right, colors }: {
  icon: string;
  label: string;
  left: number;
  right: number;
  /** [left, right] team colors */
  colors: [string, string];
}) {
  return (
    <div className="grid grid-cols-[auto_1fr_2.6rem_auto_2.6rem] items-center gap-1.5 rounded-xl border border-white/8 bg-slate-800/60 px-2.5 py-1.5">
      <span aria-hidden="true" className="text-base leading-none">
        {icon}
      </span>
      <span className="text-left text-[11px] font-black uppercase tracking-wider text-slate-100">{label}</span>
      <span className="text-center font-mono text-xl font-black tabular-nums" style={{ color: colors[0], opacity: left >= right ? 1 : 0.55 }}>
        {left}
      </span>
      <span aria-hidden="true" className="h-5 w-px bg-white/20" />
      <span className="text-center font-mono text-xl font-black tabular-nums" style={{ color: colors[1], opacity: right >= left ? 1 : 0.55 }}>
        {right}
      </span>
    </div>
  );
}

/** Offline post-match buttons: Menu, Rematch, Warrior Select, and New Matchup when Random is picked */
function OfflineEndActions({ session }: { session: GameSession }) {
  const hasRandom = session.hasRandomPick();
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex w-full gap-2">
        <button type="button" onClick={blurOnClick(session.goToMenu)} className="end-btn end-btn-menu flex-1">
          🏠 Menu
        </button>
        <button type="button" onClick={blurOnClick(session.rematch)} className="end-btn end-btn-rematch flex-[1.5]">
          🔁 REMATCH
        </button>
      </div>
      <div className="flex w-full gap-2">
        <button
          type="button"
          onClick={blurOnClick(session.goToSelect)}
          className="flex-1 rounded-xl border border-white/15 bg-slate-900/80 py-1.5 text-xs font-extrabold text-slate-200 transition hover:bg-slate-800/90 hover:text-white active:scale-95"
        >
          🐾 Warrior Select
        </button>
        {hasRandom && (
          <button
            type="button"
            onClick={blurOnClick(session.rerollMatch)}
            className="flex-1 rounded-xl border border-white/15 bg-slate-900/80 py-1.5 text-xs font-extrabold text-slate-200 transition hover:bg-slate-800/90 hover:text-white active:scale-95"
          >
            🎲 New Matchup
          </button>
        )}
      </div>
    </div>
  );
}

/** Online post-match buttons: Menu (leave room), Rematch & Warrior Select votes (both must agree) */
function OnlineEndActions({ online }: { online: OnlineSession }) {
  const { localRematch, opponentRematch, localReturnSelect, opponentReturnSelect } = useSyncExternalStore(
    online.subscribe,
    online.getView,
  );
  const rematchVotes = (localRematch ? 1 : 0) + (opponentRematch ? 1 : 0);
  const selectVotes = (localReturnSelect ? 1 : 0) + (opponentReturnSelect ? 1 : 0);
  const waiting = (localRematch && !opponentRematch) || (localReturnSelect && !opponentReturnSelect);

  return (
    <div className="flex w-full flex-col gap-2">
      {opponentRematch && !localRematch && (
        <p className="animate-pulse rounded-xl bg-emerald-900/80 px-2 py-1 text-center text-xs font-black text-emerald-100">
          Opponent wants a rematch!
        </p>
      )}
      {opponentReturnSelect && !localReturnSelect && (
        <p className="animate-pulse rounded-xl bg-sky-900/80 px-2 py-1 text-center text-xs font-black text-sky-100">
          Opponent wants to change warriors!
        </p>
      )}
      <div className="flex w-full gap-2">
        <button
          type="button"
          onClick={blurOnClick(() => online.leaveToMenu())}
          className="end-btn end-btn-menu flex-1"
        >
          🏠 Menu
        </button>
        <button
          type="button"
          aria-pressed={localRematch}
          onClick={blurOnClick(online.voteRematch)}
          className={`end-btn end-btn-rematch flex-[1.5] ${localRematch ? 'end-btn-voted' : ''}`}
        >
          {localRematch ? `✓ Rematch (${rematchVotes}/2)` : rematchVotes > 0 ? `🔁 Rematch (${rematchVotes}/2)` : '🔁 REMATCH'}
        </button>
      </div>
      <button
        type="button"
        aria-pressed={localReturnSelect}
        onClick={blurOnClick(online.voteReturnSelect)}
        className={`w-full rounded-xl border py-1.5 text-xs font-extrabold transition active:scale-95 ${
          localReturnSelect
            ? 'border-sky-300/70 bg-sky-700/80 text-white'
            : selectVotes > 0
              ? 'border-sky-300/60 bg-sky-900/80 text-sky-100 hover:bg-sky-800/90'
              : 'border-white/15 bg-slate-900/80 text-slate-200 hover:bg-slate-800/90 hover:text-white'
        }`}
      >
        {localReturnSelect
          ? `✓ Warrior Select (${selectVotes}/2)`
          : selectVotes > 0
            ? `🐾 Warrior Select (${selectVotes}/2)`
            : '🐾 Warrior Select'}
      </button>
      {waiting && (
        <p className="text-center text-[10px] font-bold text-slate-300">Waiting for opponent… tap again to cancel</p>
      )}
    </div>
  );
}

/** A 2v2 team's match stats, both warriors added up, and how many enemies it knocked out */
function teamTotals(fighters: readonly FighterState[], team: Team) {
  const totals = { hits: 0, damage: 0, hpLeft: 0, throws: 0, skills: 0, kos: 0 };
  for (const f of fighters) {
    if (f.team === team) {
      totals.hits += f.hitsLanded;
      totals.damage += f.damageDealt;
      totals.hpLeft += Math.max(0, Math.ceil(f.hp));
      totals.throws += f.projectilesThrown;
      totals.skills += f.specialsUsed;
    } else if (f.hp <= 0) {
      totals.kos += 1;
    }
  }
  totals.damage = Math.round(totals.damage);
  return totals;
}

/** A warrior glyph in a team-colored disc (2v2 podium) */
function WarriorDisc({ warriorId, size, className = '' }: { warriorId: string; size: number; className?: string }) {
  const meta = getWarriorMeta(warriorId);
  return (
    <span
      aria-hidden="true"
      className={`flex items-center justify-center rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.58,
        background: `radial-gradient(circle at 35% 30%, ${meta.color}, #0f172a 88%)`,
      }}
    >
      {meta.emoji}
    </span>
  );
}

/**
 * 2v2 post-match: the winning team crowned on the podium (both warriors), the losing pair holding
 * up the GG sign, team totals on the stats card. `localTeam` is the left column; `solo` (every
 * local player on that team) reads the result as Victory / Defeat.
 */
function TeamMatchEndScreen({
  session,
  snapshot,
  localTeam,
  solo,
  lessAnimation,
}: {
  session: GameSession;
  snapshot: GameStateSnapshot;
  localTeam: Team;
  solo: boolean;
  lessAnimation: boolean;
}) {
  const opponentTeam: Team = localTeam === 0 ? 1 : 0;
  const draw = snapshot.winner === 'draw' || snapshot.winner === null;
  const winnerTeam: Team | null = draw ? null : (snapshot.winner as Team);
  const loserTeam: Team | null = winnerTeam === null ? null : winnerTeam === 0 ? 1 : 0;
  const won = winnerTeam === localTeam;
  const winnerPalette = winnerTeam === null ? null : getTeamPalette(winnerTeam);
  const warriorsOf = (team: Team) => TEAM_SLOTS[team].map((slot) => snapshot.fighters[slot].warriorId);
  const left = teamTotals(snapshot.fighters, localTeam);
  const right = teamTotals(snapshot.fighters, opponentTeam);
  const statColors: [string, string] = [getTeamPalette(localTeam).light, getTeamPalette(opponentTeam).light];

  let headline: string;
  let subline: string | null = null;
  if (winnerPalette === null) {
    headline = 'Draw!';
  } else if (solo) {
    headline = won ? 'Victory!' : 'Defeat';
    subline = `${winnerPalette.label} wins`;
  } else {
    headline = `${winnerPalette.label} Wins!`;
  }
  const defeat = solo && winnerTeam !== null && !won;
  const ribbonColor = defeat ? '#475569' : (winnerPalette?.primary ?? '#475569');
  const ribbonDark = defeat ? '#1e293b' : winnerTeam === 0 ? '#1d4ed8' : winnerTeam === 1 ? '#9f1239' : '#1e293b';

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 overflow-hidden bg-slate-950/55 backdrop-blur-[2px]">
      {!lessAnimation && !defeat && <Confetti />}
      <div className="end-screen-in flex h-full flex-col items-center justify-center gap-2 px-4">
        <span className="end-chip">
          ⏱ {snapshot.status === 'ko' ? 'Knockout' : 'Time up'} · 2v2 · {formatDuration(matchElapsedSec(snapshot))}
        </span>

        <div className="end-ribbon relative w-full max-w-[340px]" style={{ ['--ribbon' as string]: ribbonColor, ['--ribbon-dark' as string]: ribbonDark }}>
          <span aria-hidden="true" className="end-ribbon-tail end-ribbon-tail-left" />
          <span aria-hidden="true" className="end-ribbon-tail end-ribbon-tail-right" />
          <div className="end-ribbon-face">
            <h2 className={`end-headline ${headline.length > 14 ? 'text-[30px]' : 'text-[40px]'} ${defeat ? 'end-headline-defeat' : ''}`}>{headline}</h2>
          </div>
        </div>
        {subline && <p className="-mt-1 text-xs font-black uppercase tracking-widest text-slate-200">{subline}</p>}

        {/* Winning pair on the podium, the losing pair with the GG sign */}
        <div className="relative mt-1 flex h-[150px] w-full max-w-[300px] items-end justify-center">
          <div aria-hidden="true" className={`end-rays ${lessAnimation ? '' : 'end-rays-spin'}`} style={{ ['--ray' as string]: winnerPalette?.glow ?? '#94a3b8' }} />
          {winnerTeam !== null ? (
            <div className="relative flex flex-col items-center">
              <span aria-hidden="true" className="end-crown">👑</span>
              <div className={`flex items-end gap-1.5 ${lessAnimation ? '' : 'end-winner-bob'}`}>
                {warriorsOf(winnerTeam).map((id, i) => (
                  <WarriorDisc
                    key={`${id}-${i}`}
                    warriorId={id}
                    size={70}
                    className="border-4 border-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.55)]"
                  />
                ))}
              </div>
              <span aria-hidden="true" className="absolute -right-8 top-8 text-[30px] drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]">🏆</span>
              <span aria-hidden="true" className="end-podium" />
            </div>
          ) : (
            <span aria-hidden="true" className="relative mb-4 text-[64px]">🤝</span>
          )}
          {loserTeam !== null && (
            <div aria-hidden="true" className="absolute bottom-0 left-0 flex flex-col items-center">
              <span className="end-gg-sign">GG</span>
              <div className="-mt-0.5 flex gap-0.5">
                {warriorsOf(loserTeam).map((id, i) => (
                  <WarriorDisc key={`${id}-${i}`} warriorId={id} size={36} className="border-2 border-white/30 grayscale-[0.35]" />
                ))}
              </div>
              <span className="-mt-2 ml-8 text-sm">😵‍💫</span>
            </div>
          )}
        </div>

        {/* Stats card: team totals */}
        <div className="end-card w-full max-w-[320px]">
          <div className="-mt-9 mb-1 flex items-center justify-center gap-1">
            {warriorsOf(localTeam).map((id, i) => (
              <Pennant key={`l-${i}`} team={localTeam} warriorId={id} />
            ))}
            <span className="select-title px-1 text-lg font-black italic text-amber-300">VS</span>
            {warriorsOf(opponentTeam).map((id, i) => (
              <Pennant key={`r-${i}`} team={opponentTeam} warriorId={id} />
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <StatRow icon="💀" label="KOs" left={left.kos} right={right.kos} colors={statColors} />
            <StatRow icon="🎯" label="Hits" left={left.hits} right={right.hits} colors={statColors} />
            <StatRow icon="💥" label="Damage" left={left.damage} right={right.damage} colors={statColors} />
            <StatRow icon="❤️" label="HP Left" left={left.hpLeft} right={right.hpLeft} colors={statColors} />
            <StatRow icon="☄️" label="Throws" left={left.throws} right={right.throws} colors={statColors} />
            <StatRow icon="✨" label="Skills" left={left.skills} right={right.skills} colors={statColors} />
          </div>
        </div>

        <div className="mt-1 w-full max-w-[320px]">
          <OfflineEndActions session={session} />
        </div>
      </div>
    </div>
  );
}

/**
 * Post-match celebration: result chip, ribbon banner, the winner crowned on a podium
 * (the loser holds up a GG sign), a stats card and Menu / Rematch / Warrior Select. Left column = the
 * local (bottom-screen) side, right = the rival, matching the HUD.
 */
export function MatchEndScreen({
  session,
  online,
  snapshot,
  localTeam,
  solo,
}: {
  session: GameSession;
  online: OnlineSession | null;
  snapshot: GameStateSnapshot;
  localTeam: Team;
  solo: boolean;
}) {
  const { lessAnimation } = useSyncExternalStore(gameSettings.subscribe, gameSettings.getSnapshot);
  if (snapshot.fighters.length > 2) {
    return <TeamMatchEndScreen session={session} snapshot={snapshot} localTeam={localTeam} solo={solo} lessAnimation={lessAnimation} />;
  }
  const opponentTeam: Team = localTeam === 0 ? 1 : 0;
  const left = snapshot.fighters[localTeam];
  const right = snapshot.fighters[opponentTeam];
  const draw = snapshot.winner === 'draw' || snapshot.winner === null;
  const winnerTeam: Team | null = draw ? null : (snapshot.winner as Team);
  const loserTeam: Team | null = winnerTeam === null ? null : winnerTeam === 0 ? 1 : 0;
  const won = winnerTeam === localTeam;
  const statColors: [string, string] = [getTeamPalette(localTeam).light, getTeamPalette(opponentTeam).light];

  const winnerHud = winnerTeam === null ? null : snapshot.fightersHud[winnerTeam];
  const winnerPalette = winnerTeam === null ? null : getTeamPalette(winnerTeam);
  const winnerMeta = winnerHud ? getWarriorMeta(winnerHud.warriorId) : null;
  const loserMeta = loserTeam === null ? null : getWarriorMeta(snapshot.fightersHud[loserTeam].warriorId);

  let headline: string;
  let subline: string | null = null;
  if (winnerTeam === null || !winnerHud || !winnerPalette) {
    headline = 'Draw!';
  } else if (solo) {
    headline = won ? 'Victory!' : 'Defeat';
    subline = `${winnerPalette.shortLabel} ${winnerHud.warriorName} wins`;
  } else {
    headline = `${winnerPalette.shortLabel} ${winnerHud.warriorName} Wins!`;
  }
  const defeat = solo && winnerTeam !== null && !won;
  const ribbonColor = defeat ? '#475569' : (winnerPalette?.primary ?? '#475569');
  const ribbonDark = defeat ? '#1e293b' : winnerTeam === 0 ? '#1d4ed8' : winnerTeam === 1 ? '#9f1239' : '#1e293b';

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 overflow-hidden bg-slate-950/55 backdrop-blur-[2px]">
      {!lessAnimation && !defeat && <Confetti />}
      <div className="end-screen-in flex h-full flex-col items-center justify-center gap-2 px-4">
        {/* Result chip */}
        <span className="end-chip">
          ⏱ {snapshot.status === 'ko' ? 'Knockout' : 'Time up'} · {formatDuration(matchElapsedSec(snapshot))}
        </span>

        {/* Ribbon banner */}
        <div className="end-ribbon relative w-full max-w-[340px]" style={{ ['--ribbon' as string]: ribbonColor, ['--ribbon-dark' as string]: ribbonDark }}>
          <span aria-hidden="true" className="end-ribbon-tail end-ribbon-tail-left" />
          <span aria-hidden="true" className="end-ribbon-tail end-ribbon-tail-right" />
          <div className="end-ribbon-face">
            <h2 className={`end-headline ${headline.length > 14 ? 'text-[30px]' : 'text-[40px]'} ${defeat ? 'end-headline-defeat' : ''}`}>{headline}</h2>
          </div>
        </div>
        {subline && <p className="-mt-1 text-xs font-black uppercase tracking-widest text-slate-200">{subline}</p>}

        {/* Winner podium */}
        <div className="relative mt-1 flex h-[150px] w-full max-w-[300px] items-end justify-center">
          <div aria-hidden="true" className={`end-rays ${lessAnimation ? '' : 'end-rays-spin'}`} style={{ ['--ray' as string]: winnerPalette?.glow ?? '#94a3b8' }} />
          {winnerMeta ? (
            <div className="relative flex flex-col items-center">
              <span aria-hidden="true" className="end-crown">👑</span>
              <span
                aria-hidden="true"
                className={`flex h-[88px] w-[88px] items-center justify-center rounded-full border-4 border-amber-200 text-[52px] shadow-[0_0_30px_rgba(251,191,36,0.6)] ${lessAnimation ? '' : 'end-winner-bob'}`}
                style={{ background: `radial-gradient(circle at 35% 30%, ${winnerMeta.color}, #0f172a 88%)` }}
              >
                {winnerMeta.emoji}
              </span>
              <span aria-hidden="true" className="absolute -right-9 top-8 text-[34px] drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]">🏆</span>
              <span aria-hidden="true" className="end-podium" />
            </div>
          ) : (
            <span aria-hidden="true" className="relative mb-4 text-[64px]">🤝</span>
          )}
          {loserMeta && (
            <div aria-hidden="true" className="absolute bottom-0 left-2 flex flex-col items-center">
              <span className="end-gg-sign">GG</span>
              <span
                className="-mt-0.5 flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/30 text-2xl grayscale-[0.35]"
                style={{ background: `radial-gradient(circle at 35% 30%, ${loserMeta.color}, #0f172a 88%)` }}
              >
                {loserMeta.emoji}
              </span>
              <span className="-mt-2 ml-6 text-sm">😵‍💫</span>
            </div>
          )}
        </div>

        {/* Stats card */}
        <div className="end-card w-full max-w-[320px]">
          <div className="-mt-9 mb-1 flex items-center justify-center gap-1">
            <Pennant team={localTeam} warriorId={left.warriorId} />
            <span className="select-title px-1 text-lg font-black italic text-amber-300">VS</span>
            <Pennant team={opponentTeam} warriorId={right.warriorId} />
          </div>
          <div className="flex flex-col gap-1.5">
            <StatRow icon="🎯" label="Hits" left={left.hitsLanded} right={right.hitsLanded} colors={statColors} />
            <StatRow icon="💥" label="Damage" left={left.damageDealt} right={right.damageDealt} colors={statColors} />
            <StatRow icon="❤️" label="HP Left" left={Math.max(0, Math.ceil(left.hp))} right={Math.max(0, Math.ceil(right.hp))} colors={statColors} />
            <StatRow icon="☄️" label="Throws" left={left.projectilesThrown} right={right.projectilesThrown} colors={statColors} />
            <StatRow icon="✨" label="Skills" left={left.specialsUsed} right={right.specialsUsed} colors={statColors} />
          </div>
        </div>

        {/* Actions */}
        <div className="mt-1 w-full max-w-[320px]">
          {online ? <OnlineEndActions online={online} /> : <OfflineEndActions session={session} />}
        </div>
      </div>
    </div>
  );
}
