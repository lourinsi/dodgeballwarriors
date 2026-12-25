import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial, type Sprite } from 'three';
import type { GameSimulation } from '../engine/simulation';
import type { FighterId } from '../engine/types';
import { gameSettings } from '../game/settings';
import { REQUIEM_BOOST_COLOR, REQUIEM_BOOST_HOT_COLOR } from './requiemBoostVisuals';
import { REQUIEM_RING_TEX_PEAK, spectralRingTexture, spectralSkullTexture } from './requiemSpectralTextures';
import {
  createRequiemSpawnerGhost,
  createRequiemSpawnerMark,
  createRequiemSpawnerView,
  REQUIEM_SPAWNER_MARK_SIZE,
  requiemSpawnerGhost,
  requiemSpawnerMark,
  stepRequiemSpawnerView,
  type RequiemSpawnerView,
} from './requiemSpawnerVisuals';

/** Fighter slots that can play Skelly Belly (a 1v1 has 0 and 1; a 2v2 adds 2 and 3) */
const MAX_FIGHTERS = 4;

interface SpawnerRefs {
  root: Group | null;
  turf: Mesh | null;
  turfMat: MeshBasicMaterial | null;
  halo: Sprite | null;
  skull: Sprite | null;
  ghostTurf: Mesh | null;
  ghostTurfMat: MeshBasicMaterial | null;
  ghost: Sprite | null;
}

function emptyRefs(): SpawnerRefs {
  return { root: null, turf: null, turfMat: null, halo: null, skull: null, ghostTurf: null, ghostTurfMat: null, ghost: null };
}

const mark = createRequiemSpawnerMark();
const ghost = createRequiemSpawnerGhost();

/** Lays a flat ring plane (the ring texture's band at `radius`) at its opacity, hidden when there is nothing */
function placeTurfRing(mesh: Mesh | null, mat: MeshBasicMaterial | null, x: number, z: number, radius: number, opacity: number, y: number): void {
  if (!mesh || !mat) return;
  mesh.visible = opacity > 0.003 && radius > 0;
  if (!mesh.visible) return;
  mesh.position.set(x, y, z);
  const s = radius / REQUIEM_RING_TEX_PEAK;
  mesh.scale.set(s, s, 1);
  mat.opacity = opacity;
}

/**
 * Skelly Belly's Requiem spawner marker and spawn ghost (requiemSpawnerVisuals), one per Skelly Belly: a teal
 * skull in a circle floating over his side's bound spawner with a soft ring under it, and a spectral skull
 * rising out of a little glowing circle where the next Skeleton will emerge. Both glide on a swap and fade out
 * once Requiem is over, he is down or no spawner is bound.
 */
export function RequiemSpawnerLayer({ simulation, owners }: { simulation: GameSimulation; owners: readonly FighterId[] }) {
  const refs = useRef<SpawnerRefs[]>(Array.from({ length: MAX_FIGHTERS }, emptyRefs));
  const views = useRef<RequiemSpawnerView[]>(Array.from({ length: MAX_FIGHTERS }, createRequiemSpawnerView));
  const tex = useMemo(() => ({ skull: spectralSkullTexture(), ring: spectralRingTexture() }), []);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const calm = gameSettings.getSnapshot().lessAnimation;
    const state = simulation.getState();
    const courtHalfWidth = simulation.getCourt().halfWidth;
    for (const slot of owners) {
      const r = refs.current[slot];
      const skelly = state.fighters[slot];
      if (!r.root) continue;
      if (!skelly) {
        r.root.visible = false;
        continue;
      }
      const view = stepRequiemSpawnerView(views.current[slot], skelly, courtHalfWidth, dt);
      r.root.visible = view.seen && view.level > 0.003;
      if (!r.root.visible) continue;
      requiemSpawnerMark(view, t + slot * 0.9, calm, mark);
      placeTurfRing(r.turf, r.turfMat, view.x, view.z, mark.ringRadius, mark.ringOpacity, 0.05);
      for (const s of [r.halo, r.skull]) {
        if (!s) continue;
        s.visible = mark.opacity > 0.003;
        s.position.set(view.x, mark.y, view.z);
        s.material.opacity = s === r.halo ? mark.opacity * 0.8 : mark.opacity;
      }
      if (r.halo) {
        r.halo.scale.setScalar((REQUIEM_SPAWNER_MARK_SIZE * 1.25) / REQUIEM_RING_TEX_PEAK);
        r.halo.material.rotation = mark.spin;
      }
      if (r.skull) r.skull.scale.setScalar(REQUIEM_SPAWNER_MARK_SIZE);
      requiemSpawnerGhost(view, t, calm, ghost);
      placeTurfRing(r.ghostTurf, r.ghostTurfMat, view.ghostX, view.ghostZ, ghost.ringRadius, ghost.ringOpacity, 0.06);
      if (r.ghost) {
        r.ghost.visible = ghost.opacity > 0.003;
        r.ghost.position.set(view.ghostX, ghost.y, view.ghostZ);
        r.ghost.scale.setScalar(ghost.size);
        r.ghost.material.opacity = ghost.opacity;
      }
    }
  });

  const ringMat = (slot: FighterId, part: 'turfMat' | 'ghostTurfMat') => (
    <meshBasicMaterial
      ref={(el) => {
        refs.current[slot][part] = el;
      }}
      map={tex.ring}
      color={part === 'turfMat' ? REQUIEM_BOOST_COLOR : REQUIEM_BOOST_HOT_COLOR}
      transparent
      opacity={0}
      depthWrite={false}
      blending={AdditiveBlending}
      toneMapped={false}
    />
  );

  return (
    <group name="requiem-spawners">
      {owners.map((slot) => (
        <group
          key={slot}
          ref={(el) => {
            refs.current[slot].root = el;
          }}
          visible={false}
        >
          <mesh
            ref={(el) => {
              refs.current[slot].turf = el;
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={2}
          >
            <planeGeometry args={[2, 2]} />
            {ringMat(slot, 'turfMat')}
          </mesh>
          <sprite
            ref={(el) => {
              refs.current[slot].halo = el;
            }}
            renderOrder={5}
          >
            <spriteMaterial map={tex.ring} color={REQUIEM_BOOST_COLOR} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
          </sprite>
          <sprite
            ref={(el) => {
              refs.current[slot].skull = el;
            }}
            renderOrder={6}
          >
            <spriteMaterial map={tex.skull} color={REQUIEM_BOOST_COLOR} transparent opacity={0} depthWrite={false} toneMapped={false} />
          </sprite>
          <mesh
            ref={(el) => {
              refs.current[slot].ghostTurf = el;
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={2}
          >
            <planeGeometry args={[2, 2]} />
            {ringMat(slot, 'ghostTurfMat')}
          </mesh>
          <sprite
            ref={(el) => {
              refs.current[slot].ghost = el;
            }}
            renderOrder={6}
          >
            <spriteMaterial map={tex.skull} color={REQUIEM_BOOST_HOT_COLOR} transparent opacity={0} depthWrite={false} toneMapped={false} />
          </sprite>
        </group>
      ))}
    </group>
  );
}
