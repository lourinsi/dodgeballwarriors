import { useLayoutEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { ConcreteMapId } from '../../engine/maps';
import type { GameSession } from '../../game/session';
import { gameSettings } from '../../game/settings';
import { ArenaView } from './arenaView';
import { buildArena } from './buildArena';
import { courtBoundsKey, resolveCourtBounds, type CourtBoundsSource, type MapCourtBounds } from './courtBounds';
import { ActiveMapContext, useActiveMap } from './useActiveMap';

/** Tells the court and the lights inside it which arena the match is in (GameState.activeMapId) */
export function ActiveMapProvider({ session, children }: { session: GameSession; children: ReactNode }) {
  const mapId = useSyncExternalStore(session.subscribeHud, () => session.simulation.getState().activeMapId);
  return <ActiveMapContext value={mapId}>{children}</ActiveMapContext>;
}

/** Arenas on their way out, each with the animation frame that comes next for it */
const leaving = new Map<ArenaView, number>();

/**
 * Frees an arena once the one after it has been drawn, two frames from now. three.js throws a shader
 * away with the last material using it: freed any sooner, every arena would have to build them all
 * again, and the game would stand still for that at the start of a match.
 */
function disposeSoon(view: ArenaView): void {
  const nextFrame = (then: () => void) => leaving.set(view, requestAnimationFrame(then));
  nextFrame(() =>
    nextFrame(() => {
      leaving.delete(view);
      view.dispose();
    }),
  );
}

/** For a view that is back at once: Strict Mode takes every new one down and up again */
function keep(view: ArenaView): void {
  cancelAnimationFrame(leaving.get(view) ?? 0);
  leaving.delete(view);
}

/** One arena, for as long as it is up: everything it made goes with it */
function Arena({ mapId, bounds, session }: { mapId: ConcreteMapId; bounds: MapCourtBounds; session?: GameSession }) {
  const getThree = useThree((state) => state.get);
  const view = useMemo(() => new ArenaView(buildArena(mapId, bounds)), [mapId, bounds]);
  useLayoutEffect(() => {
    keep(view);
    // All at once, instead of one by one as its parts are first drawn. Also those this arena has no use for: the next one may
    const { gl, camera, scene } = getThree();
    gl.compile(view.group, camera, scene);
    return () => disposeSoon(view);
  }, [view, getThree]);
  useFrame(({ camera }, delta) => {
    const calm = gameSettings.getSnapshot().lessAnimation;
    view.update(delta, camera.position.z, calm);
    if (session) {
      const activeCourt = session.simulation.getCourt();
      view.setDeathmatchShrink(
        activeCourt.widthScale,
        activeCourt.lengthScale,
        session.simulation.isDeathmatchActive(),
        session.simulation.getDeathmatchShrinkProgress(),
        calm,
        delta,
      );
    }
  });
  return <primitive object={view.group} dispose={null} />;
}

/**
 * The arena of the current match: sky, stands, crowd, floor and court lines, built around `court`
 * whatever its size. When `session` is passed, Deathmatch overtime smoothly shrinks the arena
 * from 1.0x to 0.8x in-place without rebuilding geometry.
 */
export function MapArena({ court, session }: { court?: CourtBoundsSource; session?: GameSession }) {
  const { id: mapId, theme } = useActiveMap();
  const bounds = useMemo(() => resolveCourtBounds(court), [court]);
  const { skyHorizon, fog } = theme.lighting;
  return (
    <>
      <color attach="background" args={[skyHorizon]} />
      <fog attach="fog" args={[fog.color, fog.near, fog.far]} />
      <Arena key={`${mapId}|${courtBoundsKey(bounds)}`} mapId={mapId} bounds={bounds} session={session} />
    </>
  );
}
