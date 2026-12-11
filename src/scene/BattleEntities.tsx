import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import type { GameSimulation } from '../engine/simulation';
import type { SimEvent, Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { ProjectilesLayer } from './ProjectilesLayer';
import { CatRig } from './warriors/CatRig';

export type TauntBubbleProjectHandler = (
  team: Team,
  text: string | null,
  px: number,
  py: number,
  opacity: number,
  scale: number,
) => void;

export interface ProjectedCombatEvent {
  readonly event: SimEvent;
  readonly px: number;
  readonly py: number;
}

export type CombatPopupProjectorCallback = (
  projectedEvents: readonly ProjectedCombatEvent[],
) => void;

function WarriorRig({
  simulation,
  team,
  warriorId,
}: {
  simulation: GameSimulation;
  team: Team;
  warriorId: string;
}) {
  switch (warriorId) {
    case 'cat':
    default:
      return <CatRig simulation={simulation} team={team} />;
  }
}

/**
 * Projects 3D fighter taunt coordinates (in useFrame) and discrete SimEvents
 * (on hit / dodge / ko) into 2D viewport pixel coordinates using the active
 * Three.js PerspectiveCamera.
 */
function SceneOverlayProjector({
  session,
  onProjectTaunt,
  onProjectWorldPoint,
}: {
  session: GameSession;
  onProjectTaunt?: TauntBubbleProjectHandler;
  onProjectWorldPoint?: CombatPopupProjectorCallback;
}) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  const cameraRef = useRef(camera);
  const sizeRef = useRef(size);
  useEffect(() => {
    cameraRef.current = camera;
    sizeRef.current = size;
  }, [camera, size]);

  const projVecRef = useRef(new Vector3());
  const wasVisibleRef = useRef<[boolean, boolean]>([false, false]);

  useEffect(() => {
    if (!onProjectWorldPoint) return;

    const vec = new Vector3();
    return session.subscribeEvents((events) => {
      const cam = cameraRef.current;
      const sz = sizeRef.current;
      const out: ProjectedCombatEvent[] = [];

      for (const ev of events) {
        if (ev.type !== 'hit' && ev.type !== 'dodge' && ev.type !== 'ko') {
          continue;
        }
        const worldY = ev.type === 'dodge' ? 2.1 : ev.type === 'ko' ? 1.8 : 1.45;
        vec.set(ev.x, worldY, ev.z).project(cam);
        const px = (vec.x * 0.5 + 0.5) * sz.width;
        const py = (-vec.y * 0.5 + 0.5) * sz.height;
        out.push({ event: ev, px, py });
      }

      if (out.length > 0) {
        onProjectWorldPoint(out);
      }
    });
  }, [session, onProjectWorldPoint]);

  useFrame(({ camera: frameCam, size: frameSize }) => {
    if (!onProjectTaunt) return;

    const state = session.simulation.getState();
    const vec = projVecRef.current;

    for (const team of [0, 1] as const) {
      const fighter = state.fighters[team];
      if (fighter.tauntTimer > 0 && fighter.tauntText) {
        vec.set(fighter.x, fighter.y + 1.9, fighter.z).project(frameCam);
        const px = (vec.x * 0.5 + 0.5) * frameSize.width;
        const py = (-vec.y * 0.5 + 0.5) * frameSize.height;

        const opacity = Math.min(1, fighter.tauntTimer / 0.18);
        const popIn = Math.min(1, (1.3 - fighter.tauntTimer) / 0.12);
        const scale = 0.84 + popIn * 0.16;

        wasVisibleRef.current[team] = true;
        onProjectTaunt(team, fighter.tauntText, px, py, opacity, scale);
      } else if (wasVisibleRef.current[team]) {
        wasVisibleRef.current[team] = false;
        onProjectTaunt(team, null, 0, 0, 0, 0.84);
      }
    }
  });

  return null;
}

export function BattleEntities({
  session,
  onProjectTaunt,
  onProjectWorldPoint,
}: {
  session: GameSession;
  onProjectTaunt?: TauntBubbleProjectHandler;
  onProjectWorldPoint?: CombatPopupProjectorCallback;
}) {
  const initialState = session.simulation.getState();

  return (
    <group name="battle-entities">
      <WarriorRig
        simulation={session.simulation}
        team={0}
        warriorId={initialState.fighters[0].warriorId}
      />
      <WarriorRig
        simulation={session.simulation}
        team={1}
        warriorId={initialState.fighters[1].warriorId}
      />
      <ProjectilesLayer simulation={session.simulation} />
      <SceneOverlayProjector
        session={session}
        onProjectTaunt={onProjectTaunt}
        onProjectWorldPoint={onProjectWorldPoint}
      />
    </group>
  );
}
