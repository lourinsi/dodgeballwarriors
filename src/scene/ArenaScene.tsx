import { memo, useRef, useSyncExternalStore } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { DirectionalLight } from 'three';
import { courtForFighterCount } from '../engine/court';
import type { Team } from '../engine/types';
import type { GameSession } from '../game/session';
import {
  BattleEntities,
  type CombatPopupProjectorCallback,
  type OverheadPlateProjectHandler,
  type TauntBubbleProjectHandler,
} from './BattleEntities';
import { CameraRig } from './CameraRig';
import { cameraView, turnAboutCourt } from './cameraView';
import { Court } from './Court';
import { SelectStage } from './SelectStage';
import { VfxLayer } from './VfxLayer';

/** Key light and rim light positions behind Blue's half; they turn with the camera (cameraView) */
const KEY_LIGHT: readonly [number, number, number] = [13, 24, 11];
const RIM_LIGHT: readonly [number, number, number] = [-12, 11, -14];

function ArenaLighting() {
  const keyRef = useRef<DirectionalLight>(null);
  const rimRef = useRef<DirectionalLight>(null);

  useFrame(() => {
    for (const [light, base] of [
      [keyRef.current, KEY_LIGHT],
      [rimRef.current, RIM_LIGHT],
    ] as const) {
      if (!light) continue;
      const [x, z] = turnAboutCourt(base[0], base[2], cameraView.azimuth);
      light.position.set(x, base[1], z);
    }
  });

  return (
    <>
      <hemisphereLight args={['#fff6e5', '#3b4d7a', 0.95]} />

      <directionalLight
        ref={keyRef}
        position={[...KEY_LIGHT]}
        color="#fff2d6"
        intensity={2.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-10.5}
        shadow-camera-right={10.5}
        shadow-camera-top={13.5}
        shadow-camera-bottom={-13.5}
        shadow-camera-near={4}
        shadow-camera-far={48}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      <directionalLight
        ref={rimRef}
        position={[...RIM_LIGHT]}
        color="#8bb8ff"
        intensity={0.55}
      />
    </>
  );
}

/** The court of the current match: the 1v1 court, or the 20% wider 2v2 one for four fighters */
function MatchCourt({ session }: { session: GameSession }) {
  const roster = useSyncExternalStore(session.subscribeRoster, session.getMatchRoster);
  return <Court court={courtForFighterCount(roster.length)} />;
}

function SimulationTicker({ session }: { session: GameSession }) {
  useFrame((_, delta) => {
    session.advanceFrame(delta);
  });
  return null;
}

export interface ArenaSceneProps {
  session: GameSession;
  localTeam?: Team;
  onProjectTaunt?: TauntBubbleProjectHandler;
  onProjectWorldPoint?: CombatPopupProjectorCallback;
  onProjectOverhead?: OverheadPlateProjectHandler;
}

const CANVAS_DPR: [number, number] = [1, 2];
const CANVAS_GL = { antialias: true, powerPreference: 'high-performance' as const };

export const ArenaScene = memo(function ArenaScene({
  session,
  localTeam = 0,
  onProjectTaunt,
  onProjectWorldPoint,
  onProjectOverhead,
}: ArenaSceneProps) {
  return (
    <Canvas
      shadows="percentage"
      dpr={CANVAS_DPR}
      gl={CANVAS_GL}
      className="block h-full w-full"
    >
      <color attach="background" args={['#1d4338']} />
      <fog attach="fog" args={['#1d4338', 34, 76]} />

      <SimulationTicker session={session} />
      <CameraRig session={session} localTeam={localTeam} />
      <ArenaLighting />
      <MatchCourt session={session} />
      <BattleEntities
        session={session}
        onProjectTaunt={onProjectTaunt}
        onProjectWorldPoint={onProjectWorldPoint}
        onProjectOverhead={onProjectOverhead}
      />
      <VfxLayer session={session} />
      <SelectStage session={session} />
    </Canvas>
  );
});
