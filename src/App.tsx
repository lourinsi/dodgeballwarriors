import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { soundManager } from './audio/soundManager';
import type { Team } from './engine/types';
import { GameSession } from './game/session';
import { ArenaScene } from './scene/ArenaScene';
import type { ProjectedCombatEvent } from './scene/BattleEntities';
import { CombatPopups, type CombatPopupsHandle } from './ui/CombatPopups';
import { GameHud, type TauntBubbleDomRefs } from './ui/GameHud';
import { PortraitShell } from './ui/PortraitShell';

export function App() {
  const [session] = useState(() => new GameSession());
  const tauntBubbleRefs = useRef<TauntBubbleDomRefs>([null, null]);
  const lastTextsRef = useRef<[string | null, string | null]>([null, null]);
  const popupsRef = useRef<CombatPopupsHandle>(null);

  useEffect(() => {
    return session.input.attach();
  }, [session]);

  // Web Audio: unlock on first gesture, route SimEvents to SFX/voice/haptics
  useEffect(() => {
    const detachAudio = soundManager.attach();
    const unsubscribe = session.subscribeEvents((events) => {
      const { matchMode, localTeam } = session.input.getConfig();
      soundManager.handleSimEvents(
        events,
        matchMode === 'solo' ? localTeam : null,
      );
    });
    return () => {
      unsubscribe();
      detachAudio();
    };
  }, [session]);

  const handleProjectWorldPoint = useCallback(
    (projected: readonly ProjectedCombatEvent[]) => {
      popupsRef.current?.spawn(projected);
    },
    [],
  );

  const handleProjectTaunt = useCallback(
    (
      team: Team,
      text: string | null,
      px: number,
      py: number,
      opacity: number,
      scale: number,
    ) => {
      const el = tauntBubbleRefs.current[team];
      if (!el) return;

      if (text && opacity > 0) {
        if (lastTextsRef.current[team] !== text) {
          const textNode = el.querySelector('[data-taunt-text]');
          if (textNode) {
            textNode.textContent = text;
          }
          lastTextsRef.current[team] = text;
        }
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(
          1,
        )}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      } else {
        el.style.opacity = '0';
        lastTextsRef.current[team] = null;
      }
    },
    [],
  );

  const inputConfig = useSyncExternalStore(
    session.input.subscribe,
    session.input.getConfig,
  );

  return (
    <PortraitShell>
      <div className="absolute inset-0">
        <ArenaScene
          session={session}
          localTeam={inputConfig.localTeam}
          onProjectTaunt={handleProjectTaunt}
          onProjectWorldPoint={handleProjectWorldPoint}
        />
      </div>
      <CombatPopups ref={popupsRef} session={session} />
      <GameHud session={session} tauntBubbleRefs={tauntBubbleRefs} />
    </PortraitShell>
  );
}

export default App;
