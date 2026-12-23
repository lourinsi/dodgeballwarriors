import { useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from '@react-three/drei';
import { Vector3, type PerspectiveCamera as PerspectiveCameraImpl } from 'three';
import type { Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { STAGE_CAM_DISTANCE, STAGE_CAM_HEIGHT, STAGE_LOOK_Y, STAGE_Z } from './turntable';

const REFERENCE_PORTRAIT_ASPECT = 9 / 16;
const HORIZONTAL_TELEPHOTO_FOV_DEG = 34;

/** Tabletop combat framing (before localTeam mirroring) */
const TABLE_HEIGHT = 21;
const TABLE_DISTANCE = 15.5;
/** A 2v2's wider court: the tabletop camera pulls back this much more so both side walls stay in view */
const TEAM_TABLE_PULLBACK = 1.08;

export interface CameraRigProps {
  session: GameSession;
  localTeam: Team;
}

/**
 * Persistent camera director for every screen:
 * - menu: slow cinematic orbit above the sunlit court
 * - select: versus shot of both warriors on their pedestals
 * - countdown / playing / ended: Clash-style tabletop view with trauma shake
 *   and a gentle KO zoom
 * Glides between framings inside useFrame (zero React re-renders).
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

  const camPosRef = useRef(new Vector3());
  const lookRef = useRef(new Vector3());
  const targetPosRef = useRef(new Vector3());
  const targetLookRef = useRef(new Vector3());
  const initializedRef = useRef(false);
  const orbitAngleRef = useRef(0);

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
        if (ev.type === 'hit' && ev.damageType === 'lingering') {
          addShake(0.05);
        } else if (ev.type === 'hit' && ev.damageType === 'burn') {
          addShake(0.1);
        } else if (ev.type === 'hellfire_start') {
          addShake(0.14);
        } else if (ev.type === 'shield_deflect' || ev.type === 'tentacle_deflect') {
          addShake(0.16);
        } else if (ev.type === 'wall_bounce') {
          addShake(0.04);
        } else if (ev.type === 'tentacle_slap') {
          addShake(ev.hit ? 0.1 : 0.04);
        } else if (ev.type === 'gods_hand_impact') {
          addShake(ev.hit ? 0.42 : 0.26);
        } else if (ev.type === 'wall_slam') {
          addShake(0.36, Math.sign(ev.x) || undefined);
        } else if (ev.type === 'soul_eat' || ev.type === 'sunray_gulp_start') {
          addShake(0.08);
        } else if (ev.type === 'sunray_gulp_tick') {
          addShake(0.035);
        } else if (ev.type === 'sunray_start') {
          addShake(0.12);
        } else if (ev.type === 'solar_wind') {
          addShake(0.05);
        } else if (ev.type === 'quick_step') {
          addShake(0.05);
        } else if (ev.type === 'speed_of_sound') {
          addShake(0.08);
        } else if (ev.type === 'hit') {
          // Directional trauma: sway toward the impact side, kick along ball travel
          const sideX = Math.abs(ev.x) > 0.25 ? Math.sign(ev.x) : undefined;
          addShake(0.22, sideX);
          if (!gameSettings.getSnapshot().lessAnimation) {
            kickZRef.current = (ev.attacker === 0 ? -1 : 1) * 0.32;
          }
        } else if (ev.type === 'block') {
          addShake(0.14);
        } else if (ev.type === 'boar_brawl') {
          addShake(0.3);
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
    const aspect = size.height > 0 ? size.width / size.height : REFERENCE_PORTRAIT_ASPECT;
    const clampedAspect = Math.min(aspect, REFERENCE_PORTRAIT_ASPECT);
    const halfHorizRad = (HORIZONTAL_TELEPHOTO_FOV_DEG * Math.PI) / 360;
    cam.fov = (2 * Math.atan(Math.tan(halfHorizRad) / clampedAspect) * 180) / Math.PI;
    cam.updateProjectionMatrix();
  }, [size.width, size.height]);

  useFrame((_, rawDelta) => {
    const cam = cameraRef.current;
    if (!cam) return;
    const delta = Math.min(rawDelta, 0.1);

    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    if (lessAnim) {
      shakeTraumaRef.current = 0;
      kickZRef.current = 0;
    }

    const { phase } = session.getFlow();
    const mirrorZ = localTeam === 0 ? 1 : -1;
    const targetPos = targetPosRef.current;
    const targetLook = targetLookRef.current;
    let glideRate = 2.4;

    if (phase === 'menu' || phase === 'lobby') {
      orbitAngleRef.current += delta * (lessAnim ? 0.04 : 0.11);
      const a = orbitAngleRef.current;
      targetPos.set(Math.sin(a) * 12.5, 8.2, Math.cos(a) * 12.5 * mirrorZ);
      targetLook.set(0, 0.4, 0);
      glideRate = 1.6;
    } else if (phase === 'select') {
      // Versus shot: both pedestals side by side, seen from behind the local half
      targetPos.set(0, STAGE_CAM_HEIGHT, (STAGE_Z + STAGE_CAM_DISTANCE) * mirrorZ);
      targetLook.set(0, STAGE_LOOK_Y, STAGE_Z * mirrorZ);
      glideRate = 2.8;
    } else {
      const koBlendTarget = !lessAnim && phase === 'ended' ? 1 : 0;
      koZoomBlendRef.current += (koBlendTarget - koZoomBlendRef.current) * Math.min(1, delta * 3.5);
      const zoom = (1 - koZoomBlendRef.current * 0.085) * (session.simulation.isTeamMatch() ? TEAM_TABLE_PULLBACK : 1);
      targetPos.set(0, TABLE_HEIGHT * zoom, TABLE_DISTANCE * mirrorZ * zoom);
      // Shift look target toward the local side (+mirrorZ) so the court sits higher on screen,
      // clearing the bottom HUD and skill buttons on mobile portrait viewports.
      targetLook.set(0, 0, 0.95 * mirrorZ * (1 - koZoomBlendRef.current * 0.65));
      glideRate = 2.6;
    }
    if (phase !== 'ended') {
      koZoomBlendRef.current = Math.max(0, koZoomBlendRef.current - delta * 3.5);
    }

    const camPos = camPosRef.current;
    const look = lookRef.current;
    if (!initializedRef.current) {
      camPos.copy(targetPos);
      look.copy(targetLook);
      initializedRef.current = true;
    } else {
      const k = 1 - Math.exp(-delta * glideRate);
      camPos.lerp(targetPos, k);
      look.lerp(targetLook, k);
    }

    // Trauma shake + directional kick on top of the glide
    let offsetX = 0;
    let offsetY = 0;
    let offsetZ = 0;
    if (shakeTraumaRef.current > 0.001) {
      shakeTimeRef.current += delta * 46;
      const mag = shakeTraumaRef.current * shakeTraumaRef.current;
      offsetX = Math.sin(shakeTimeRef.current * 1.3) * 0.65 * mag * shakeDirXRef.current;
      offsetY = Math.cos(shakeTimeRef.current * 1.9) * 0.42 * mag;
      offsetZ = Math.sin(shakeTimeRef.current * 1.7) * 0.52 * mag;
      shakeTraumaRef.current = Math.max(0, shakeTraumaRef.current - delta * 2.1);
    }
    if (kickZRef.current !== 0) {
      offsetZ += kickZRef.current;
      kickZRef.current *= Math.exp(-delta * 16);
      if (Math.abs(kickZRef.current) < 0.002) kickZRef.current = 0;
    }

    cam.position.set(camPos.x + offsetX, camPos.y + offsetY, camPos.z + offsetZ);
    cam.lookAt(look.x + offsetX * 0.35, look.y, look.z);
  });

  return (
    <PerspectiveCamera
      ref={cameraRef}
      makeDefault
      near={0.3}
      far={140}
      position={[0, TABLE_HEIGHT, TABLE_DISTANCE]}
    />
  );
}
