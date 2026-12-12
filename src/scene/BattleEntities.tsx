import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import type { SimEvent, Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { ProjectilesLayer } from './ProjectilesLayer';
import { GodsHandLayer } from './GodsHandLayer';
import { SunrayLayer } from './SunrayLayer';
import { TentacleSlapLayer } from './TentacleSlapLayer';
import { WinionLayer } from './WinionLayer';
import { WarriorRig } from './warriors/WarriorRig';

/** Which teams need Winion figurines (only Witch teams) */
const BOTH_TEAMS = [0, 1] as const;
const TEAM_0 = [0] as const;
const TEAM_1 = [1] as const;

const POPUP_EVENT_TYPES: ReadonlySet<SimEvent['type']> = new Set([
  'hit',
  'dodge',
  'block',
  'ko',
  'ink_stack',
  'thorns_reflect',
  'speed_of_sound',
  'soul_eat',
  'shield_deflect',
  'tentacle_deflect',
  'regen',
  'stun',
  'wall_slam',
  'witch_heal',
  'hp_cost',
  'winion_death',
]);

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
        if (!POPUP_EVENT_TYPES.has(ev.type) || !('x' in ev)) {
          continue;
        }
        const worldY =
          ev.type === 'dodge' ||
          ev.type === 'ink_stack' ||
          ev.type === 'speed_of_sound' ||
          ev.type === 'soul_eat' ||
          ev.type === 'stun' ||
          ev.type === 'witch_heal' ||
          ev.type === 'hp_cost'
            ? 2.1
            : ev.type === 'ko' || ev.type === 'thorns_reflect'
              ? 1.8
              : 1.45;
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
  const roster = useSyncExternalStore(session.subscribeRoster, session.getRoster);

  return (
    <group name="battle-entities">
      {([0, 1] as const).map((team) => (
        <WarriorRig
          key={`${team}-${roster[team]}`}
          simulation={session.simulation}
          team={team}
          warriorId={roster[team]}
        />
      ))}
      <ProjectilesLayer simulation={session.simulation} roster={roster} />
      {(roster[0] === 'sun' || roster[1] === 'sun') && <SunrayLayer simulation={session.simulation} />}
      {(roster[0] === 'hentopius' || roster[1] === 'hentopius') && (
        <TentacleSlapLayer simulation={session.simulation} />
      )}
      {(roster[0] === 'gods_knight' || roster[1] === 'gods_knight') && (
        <GodsHandLayer simulation={session.simulation} />
      )}
      {(roster[0] === 'witch' || roster[1] === 'witch') && (
        <WinionLayer
          key={`${roster[0]}-${roster[1]}`}
          simulation={session.simulation}
          teams={roster[0] === 'witch' ? (roster[1] === 'witch' ? BOTH_TEAMS : TEAM_0) : TEAM_1}
        />
      )}
      <SceneOverlayProjector
        session={session}
        onProjectTaunt={onProjectTaunt}
        onProjectWorldPoint={onProjectWorldPoint}
      />
    </group>
  );
}
