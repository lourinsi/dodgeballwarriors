import { memo, useRef, useSyncExternalStore } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { DirectionalLight } from 'three';
import { courtForFormat } from '../engine/court';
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
import { ActiveMapProvider, MapArena as Court } from './maps/MapArena';
import { useActiveMap } from './maps/useActiveMap';
import { SelectStage } from './SelectStage';
import { VfxLayer } from './VfxLayer';

/** Key light and rim light positions behind Blue's half; they turn with the camera (cameraView) */
const KEY_LIGHT: readonly [number, number, number] = [13, 24, 11];
const RIM_LIGHT: readonly [number, number, number] = [-12, 11, -14];

/** The arena's own light (maps.ts), set up the same way in every one of them */
function ArenaLighting() {
  const { ambient, key, rim } = useActiveMap().theme.lighting;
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
      <hemisphereLight color={ambient.sky} groundColor={ambient.ground} intensity={ambient.intensity} />

      <directionalLight
        ref={keyRef}
        position={[...KEY_LIGHT]}
        color={key.color}
        intensity={key.intensity}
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
        color={rim.color}
        intensity={rim.intensity}
      />
    </>
  );
}

/** The court of the current match: built at 1.0x for the match format and smoothly scaled during Deathmatch shrink */
function MatchCourt({ session }: { session: GameSession }) {
  const court = useSyncExternalStore(session.subscribeRoster, session.getMatchCourt);
  return <Court court={courtForFormat(court.format)} session={session} />;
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
      <SimulationTicker session={session} />
      <CameraRig session={session} localTeam={localTeam} />
      <ActiveMapProvider session={session}>
        <ArenaLighting />
        <MatchCourt session={session} />
      </ActiveMapProvider>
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
