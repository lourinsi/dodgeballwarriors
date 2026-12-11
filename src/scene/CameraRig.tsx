import { useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from '@react-three/drei';
import type { PerspectiveCamera as PerspectiveCameraImpl } from 'three';
import type { Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';

const REFERENCE_PORTRAIT_ASPECT = 9 / 16;
const HORIZONTAL_TELEPHOTO_FOV_DEG = 34;

export interface CameraRigProps {
  session: GameSession;
  localTeam: Team;
}

/**
 * Online-ready Clash Royale tabletop camera rig with trauma-based directional
 * screen shake and smooth KO match-end zoom. Updates strictly in useFrame with
 * zero React re-renders and respects lessAnimation.
 */
export function CameraRig({ session, localTeam }: CameraRigProps) {
  const cameraRef = useRef<PerspectiveCameraImpl>(null);
  const size = useThree((state) => state.size);

  const shakeTraumaRef = useRef(0);
  const shakeDirXRef = useRef(1);
  const shakeTimeRef = useRef(0);
  /** Decaying world-Z positional kick along the impacting ball's travel direction */
  const kickZRef = useRef(0);
  const koZoomBlendRef = useRef(0);

  useEffect(() => {
    const addShake = (intensity: number, dirX?: number) => {
      if (gameSettings.getSnapshot().lessAnimation) {
        shakeTraumaRef.current = 0;
        kickZRef.current = 0;
        return;
      }
      shakeTraumaRef.current = Math.min(0.85, shakeTraumaRef.current + intensity);
      shakeDirXRef.current = dirX ?? (Math.random() < 0.5 ? -1 : 1);
    };

    return session.subscribeEvents((events) => {
      for (const ev of events) {
        if (ev.type === 'hit') {
          // Directional trauma: sway toward the impact side, kick along ball travel
          const sideX = Math.abs(ev.x) > 0.25 ? Math.sign(ev.x) : undefined;
          addShake(0.22, sideX);
          if (!gameSettings.getSnapshot().lessAnimation) {
            const travelZ = ev.attacker === 0 ? -1 : 1;
            kickZRef.current = travelZ * 0.32;
          }
        } else if (ev.type === 'jump_land') {
          addShake(0.06);
        } else if (ev.type === 'ko') {
          addShake(0.55);
        }
      }
    });
  }, [session]);

  useLayoutEffect(() => {
    const cam = cameraRef.current;
    if (!cam) return;

    const aspect =
      size.height > 0 ? size.width / size.height : REFERENCE_PORTRAIT_ASPECT;
    const clampedAspect = Math.min(aspect, REFERENCE_PORTRAIT_ASPECT);

    const halfHorizRad = (HORIZONTAL_TELEPHOTO_FOV_DEG * Math.PI) / 360;
    const verticalFovDeg =
      (2 * Math.atan(Math.tan(halfHorizRad) / clampedAspect) * 180) / Math.PI;

    const mirrorZ = localTeam === 0 ? 1 : -1;
    cam.fov = verticalFovDeg;
    cam.position.set(0, 21, 15.5 * mirrorZ);
    cam.lookAt(0, 0, -0.4 * mirrorZ);
    cam.updateProjectionMatrix();
  }, [localTeam, size.width, size.height]);

  useFrame((_, delta) => {
    const cam = cameraRef.current;
    if (!cam) return;

    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    if (lessAnim) {
      shakeTraumaRef.current = 0;
      kickZRef.current = 0;
    }

    const state = session.simulation.getState();
    const targetKoZoom =
      !lessAnim && state.status !== 'playing' ? 1 : 0;
    koZoomBlendRef.current +=
      (targetKoZoom - koZoomBlendRef.current) * Math.min(1, delta * 3.5);

    const mirrorZ = localTeam === 0 ? 1 : -1;
    const zoomFactor = 1 - koZoomBlendRef.current * 0.085;

    let offsetX = 0;
    let offsetY = 0;
    let offsetZ = 0;

    if (shakeTraumaRef.current > 0.001) {
      shakeTimeRef.current += delta * 46;
      const mag = shakeTraumaRef.current * shakeTraumaRef.current;
      offsetX =
        Math.sin(shakeTimeRef.current * 1.3) * 0.65 * mag * shakeDirXRef.current;
      offsetY = Math.cos(shakeTimeRef.current * 1.9) * 0.42 * mag;
      offsetZ = Math.sin(shakeTimeRef.current * 1.7) * 0.52 * mag;

      shakeTraumaRef.current = Math.max(
        0,
        shakeTraumaRef.current - delta * 2.1,
      );
    }

    if (kickZRef.current !== 0) {
      offsetZ += kickZRef.current;
      kickZRef.current *= Math.exp(-delta * 16);
      if (Math.abs(kickZRef.current) < 0.002) kickZRef.current = 0;
    }

    const baseY = 21 * zoomFactor;
    const baseZ = 15.5 * mirrorZ * zoomFactor;
    const lookZ = -0.4 * mirrorZ * (1 - koZoomBlendRef.current * 0.5);

    cam.position.set(offsetX, baseY + offsetY, baseZ + offsetZ);
    cam.lookAt(offsetX * 0.35, 0, lookZ);
  });

  const initialMirrorZ = localTeam === 0 ? 1 : -1;

  return (
    <PerspectiveCamera
      ref={cameraRef}
      makeDefault
      near={1}
      far={120}
      position={[0, 21, 15.5 * initialMirrorZ]}
    />
  );
}
