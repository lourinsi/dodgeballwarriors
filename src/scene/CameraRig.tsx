import { useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from '@react-three/drei';
import { Vector3, type PerspectiveCamera as PerspectiveCameraImpl } from 'three';
import { DEATHMATCH_CAMERA_ZOOM, deathmatchShrinkEase } from '../engine/deathmatch';
import type { Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { cameraView, turnAboutCourt, viewAzimuthFor } from './cameraView';
import { STAGE_Z, stageFrame } from './turntable';

const REFERENCE_PORTRAIT_ASPECT = 9 / 16;
const HORIZONTAL_TELEPHOTO_FOV_DEG = 34;

/** Tabletop combat framing (behind Blue's half, before turning to the local team) */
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
 * - select: versus shot of the warriors on their pedestals, always from Blue's side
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
  /** Deathmatch earthquake phase tracking for synced multi-frequency shake + lock-in aftershock */
  const dmPrevProgressRef = useRef(0);
  const dmWasActiveRef = useRef(false);
  const dmSettleAgeRef = useRef(-1);
  const dmQuakeClockRef = useRef(0);

  const camPosRef = useRef(new Vector3());
  const lookRef = useRef(new Vector3());
  const targetPosRef = useRef(new Vector3());
  const targetLookRef = useRef(new Vector3());
  const initializedRef = useRef(false);
  const orbitAngleRef = useRef(0);
  /** The view's turn about the court (see cameraView), gliding with the framing */
  const azimuthRef = useRef(0);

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
        } else if (ev.type === 'deathmatch_start') {
          addShake(0.22);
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

    const dmActive = session.simulation.isDeathmatchActive();
    const dmProgress = session.simulation.getDeathmatchShrinkProgress();
    if (!dmActive || dmProgress < dmPrevProgressRef.current - 1e-4) {
      dmPrevProgressRef.current = 0;
      dmWasActiveRef.current = false;
      dmSettleAgeRef.current = -1;
      dmQuakeClockRef.current = 0;
    }
    if (dmActive && dmWasActiveRef.current && dmPrevProgressRef.current < 1 && dmProgress >= 1) {
      dmSettleAgeRef.current = 0;
      if (!lessAnim) {
        shakeTraumaRef.current = Math.min(0.85, shakeTraumaRef.current + 0.36);
      }
    }
    if (dmSettleAgeRef.current >= 0 && dmSettleAgeRef.current < 1.0) {
      dmSettleAgeRef.current += delta;
    }
    dmWasActiveRef.current = dmActive;
    dmPrevProgressRef.current = dmProgress;

    const { phase } = session.getFlow();
    // Framings are built behind Blue's half (+Z) and then turned to the view's azimuth: Warrior
    // Select always stays on Blue's side (Blue left, Red right, whoever plays which side); the menu
    // and the match sit behind the local team, so starting a match as Red swings round the court.
    const targetAzimuth = viewAzimuthFor(phase, localTeam);
    const targetPos = targetPosRef.current;
    const targetLook = targetLookRef.current;
    let glideRate = 2.4;

    if (phase === 'menu' || phase === 'lobby') {
      orbitAngleRef.current += delta * (lessAnim ? 0.04 : 0.11);
      const a = orbitAngleRef.current;
      targetPos.set(Math.sin(a) * 12.5, 8.2, Math.cos(a) * 12.5);
      targetLook.set(0, 0.4, 0);
      glideRate = 1.6;
    } else if (phase === 'select') {
      // Versus shot: the pedestals side by side (a 2v2's four warriors from further back)
      const frame = stageFrame(session.simulation.getState().fighters.length);
      targetPos.set(0, frame.height, STAGE_Z + frame.distance);
      targetLook.set(0, frame.lookY, STAGE_Z);
      glideRate = 2.8;
    } else {
      const koBlendTarget = !lessAnim && phase === 'ended' ? 1 : 0;
      koZoomBlendRef.current += (koBlendTarget - koZoomBlendRef.current) * Math.min(1, delta * 3.5);
      const dmZoom =
        1 + (DEATHMATCH_CAMERA_ZOOM - 1) * deathmatchShrinkEase(session.simulation.getDeathmatchShrinkProgress());
      const zoom =
        (1 - koZoomBlendRef.current * 0.085) *
        (session.simulation.isTeamMatch() ? TEAM_TABLE_PULLBACK : 1) *
        dmZoom;
      targetPos.set(0, TABLE_HEIGHT * zoom, TABLE_DISTANCE * zoom);
      // Shift look target toward the local side so the court sits higher on screen,
      // clearing the bottom HUD and skill buttons on mobile portrait viewports.
      targetLook.set(0, 0, 0.95 * (1 - koZoomBlendRef.current * 0.65));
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
      azimuthRef.current = targetAzimuth;
      initializedRef.current = true;
    } else {
      const k = 1 - Math.exp(-delta * glideRate);
      camPos.lerp(targetPos, k);
      look.lerp(targetLook, k);
      azimuthRef.current += (targetAzimuth - azimuthRef.current) * k;
      if (Math.abs(targetAzimuth - azimuthRef.current) < 1e-4) azimuthRef.current = targetAzimuth;
    }
    const azimuth = azimuthRef.current;
    cameraView.azimuth = azimuth;
    const [camX, camZ] = turnAboutCourt(camPos.x, camPos.z, azimuth);
    const [lookX, lookZ] = turnAboutCourt(look.x, look.z, azimuth);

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

    // Deathmatch earthquake: three-beat multi-frequency rumble (zero offset when calm or settled)
    let quakeX = 0;
    let quakeY = 0;
    let quakeZ = 0;
    if (dmActive && !lessAnim && (phase === 'playing' || phase === 'ended')) {
      dmQuakeClockRef.current += delta;
      const qt = dmQuakeClockRef.current;
      const preQuakeEnd = 0.14;
      if (dmProgress > 0 && dmProgress <= preQuakeEnd) {
        const amp = 0.08 * (dmProgress / preQuakeEnd);
        quakeX = Math.sin(qt * 19) * amp;
        quakeY = Math.cos(qt * 23) * amp * 0.7;
        quakeZ = Math.sin(qt * 17 + 0.8) * amp * 0.65;
      } else if (dmProgress > preQuakeEnd && dmProgress < 1) {
        const norm = (dmProgress - preQuakeEnd) / (1 - preQuakeEnd);
        const env = (1 - norm * 0.55) * Math.min(1, norm * 4.5);
        quakeX = (Math.sin(qt * 19) * 0.45 + Math.sin(qt * 37 + 0.6) * 0.35 + Math.sin(qt * 53) * 0.2) * 0.38 * env;
        quakeY = (Math.cos(qt * 23) * 0.4 + Math.sin(qt * 41 + 1.1) * 0.35 + Math.cos(qt * 53) * 0.25) * 0.26 * env;
        quakeZ = (Math.sin(qt * 21 + 1.4) * 0.5 + Math.cos(qt * 37) * 0.3 + Math.sin(qt * 51) * 0.2) * 0.24 * env;
      } else if (dmProgress >= 1 && dmSettleAgeRef.current >= 0 && dmSettleAgeRef.current < 0.55) {
        const s = dmSettleAgeRef.current;
        const damp = Math.exp(-s * 7.5);
        quakeX = Math.sin(s * 39) * 0.18 * damp;
        quakeY = -0.24 * damp * Math.cos(s * 24);
        quakeZ = Math.cos(s * 35) * 0.14 * damp;
      }
    }

    offsetX += quakeX;
    offsetY += quakeY;
    offsetZ += quakeZ;

    cam.position.set(camX + offsetX, camPos.y + offsetY, camZ + offsetZ);
    cam.lookAt(lookX + offsetX * 0.35, look.y + quakeY * 0.25, lookZ);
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
