import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { soundManager } from './audio/soundManager';
import type { FighterId } from './engine/types';
import { localPlayersTeamOf } from './engine/teams';
import { closeNewestPopover } from './game/backStack';
import { attachNativeBackButton } from './game/nativeBackButton';
import { GameSession, isMatchPhase } from './game/session';
import { OnlineSession } from './net/onlineSession';
import { ArenaScene } from './scene/ArenaScene';
import type { OverheadCaptionTone, OverheadHoldKind, ProjectedCombatEvent } from './scene/BattleEntities';
import { CombatPopups, type CombatPopupsHandle } from './ui/CombatPopups';
import { CountdownCallout } from './ui/CountdownCallout';
import { GameHud, type TauntBubbleDomRefs } from './ui/GameHud';
import { paintOverheadPlate, type OverheadPlateDomRefs } from './ui/OverheadPlates';
import { MainMenu } from './ui/MainMenu';
import { OnlineLobby } from './ui/OnlineLobby';
import { OpponentDisconnectedModal } from './ui/onlineWidgets';
import { PortraitShell } from './ui/PortraitShell';
import { WarriorSelect } from './ui/WarriorSelect';

/**
 * Root: one persistent 3D <Canvas> for every screen (no WebGL context churn)
 * with phase-driven overlays: Main Menu -> (Online Lobby ->) Warrior Select ->
 * countdown -> match HUD -> post-match summary.
 */
export function App() {
  const [session] = useState(() => new GameSession());
  const [online] = useState(() => new OnlineSession(session));
  // One taunt bubble and one overhead plate per fighter slot (2 in a 1v1, 4 in a 2v2)
  const tauntBubbleRefs = useRef<TauntBubbleDomRefs>([null, null, null, null]);
  const overheadRefs = useRef<OverheadPlateDomRefs>([null, null, null, null]);
  const lastTextsRef = useRef<(string | null)[]>([null, null, null, null]);
  const popupsRef = useRef<CombatPopupsHandle>(null);

  const flow = useSyncExternalStore(session.subscribeFlow, session.getFlow);
  const inputConfig = useSyncExternalStore(session.input.subscribe, session.input.getConfig);
  const inMatch = isMatchPhase(flow.phase);

  useEffect(() => session.input.attach(), [session]);
  useEffect(() => attachNativeBackButton(session, online), [session, online]);
  useEffect(() => online.attach(), [online]);
  useEffect(() => online.startGlobalPresence(), [online]);

  // Web Audio: unlock on first gesture, route SimEvents to SFX / voice / haptics
  useEffect(() => {
    const detachAudio = soundManager.attach();
    const unsubscribe = session.subscribeEvents((events) => {
      const { matchMode, localTeam, slotControllers } = session.input.getConfig();
      // Solo / online: your own KO sting (victory vs defeat); shared-screen modes stay neutral.
      // A 2v2 has a side when every local player is on the same team.
      const perspective = session.simulation.isTeamMatch()
        ? localPlayersTeamOf(slotControllers)
        : matchMode === 'solo' || matchMode === 'online'
          ? localTeam
          : null;
      soundManager.handleSimEvents(events, perspective);
    });
    return () => {
      unsubscribe();
      detachAudio();
    };
  }, [session]);

  // Cut lingering long one-shots (KO gong, long whooshes) whenever a new screen / match starts
  useEffect(() => {
    if (flow.phase === 'countdown' || flow.phase === 'menu' || flow.phase === 'lobby' || flow.phase === 'select') {
      soundManager.stopLongOneShots();
    }
  }, [flow.phase]);

  // Escape closes the newest open popover, else toggles pause during the countdown or a live match
  // (never behind the dialog of a rival who left)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat || closeNewestPopover()) return;
      if (session.isOnline() && online.getView().opponentLeft !== null) return;
      const { phase } = session.getFlow();
      if (phase === 'countdown' || phase === 'playing') {
        session.togglePause();
        soundManager.playUiClick();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, online]);

  const handleProjectWorldPoint = useCallback((projected: readonly ProjectedCombatEvent[]) => {
    popupsRef.current?.spawn(projected);
  }, []);

  const handleProjectTaunt = useCallback(
    (slot: FighterId, text: string | null, px: number, py: number, opacity: number, scale: number) => {
      const el = tauntBubbleRefs.current[slot];
      if (!el) return;

      if (text && opacity > 0) {
        if (lastTextsRef.current[slot] !== text) {
          const textNode = el.querySelector('[data-taunt-text]');
          if (textNode) {
            textNode.textContent = text;
          }
          lastTextsRef.current[slot] = text;
        }
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(
          1,
        )}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      } else {
        el.style.opacity = '0';
        lastTextsRef.current[slot] = null;
      }
    },
    [],
  );

  // Overhead HP plates: moved + updated straight on the DOM every frame (no React renders)
  const handleProjectOverhead = useCallback(
    (
      slot: FighterId,
      px: number,
      py: number,
      hp: number,
      maxHp: number,
      ultReady: boolean,
      visible: boolean,
      caption: string | null,
      armor: number,
      armorMax: number,
      shield: number,
      shieldMax: number,
      hold: string | null,
      holdKind: OverheadHoldKind | null,
      captionTone: OverheadCaptionTone | null,
    ) => {
      const el = overheadRefs.current[slot];
      if (el) {
        paintOverheadPlate(el, { px, py, hp, maxHp, ultReady, visible, caption, captionTone, armor, armorMax, shield, shieldMax, hold, holdKind });
      }
    },
    [],
  );

  return (
    <PortraitShell>
      <div className="absolute inset-0">
        <ArenaScene
          session={session}
          localTeam={inputConfig.localTeam}
          onProjectTaunt={handleProjectTaunt}
          onProjectWorldPoint={handleProjectWorldPoint}
          onProjectOverhead={handleProjectOverhead}
        />
      </div>
      <CombatPopups ref={popupsRef} session={session} />
      <CountdownCallout session={session} />
      {flow.phase === 'menu' && <MainMenu session={session} online={online} />}
      {flow.phase === 'lobby' && <OnlineLobby online={online} />}
      {flow.phase === 'select' && <WarriorSelect session={session} online={online} />}
      {inMatch && <GameHud session={session} online={online} tauntBubbleRefs={tauntBubbleRefs} overheadRefs={overheadRefs} />}
      {inputConfig.matchMode === 'online' && <OpponentDisconnectedModal online={online} phase={flow.phase} />}
    </PortraitShell>
  );
}

export default App;
