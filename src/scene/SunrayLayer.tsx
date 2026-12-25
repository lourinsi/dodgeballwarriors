import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  DoubleSide,
  type BufferAttribute,
  type BufferGeometry,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type Sprite,
} from 'three';
import { P1_BASELINE_Z, P2_BASELINE_Z } from '../engine/constants';
import { SUNRAY_DURATION_SEC, SUNRAY_END_ANIM_SEC, SUNRAY_MUZZLE_OFFSET } from '../engine/warriors/constants/sun_skills';
import { siphonScale } from '../engine/warriors/demzo';
import { fighterSunrayBeam, sunrayHitsBody } from '../engine/warriors/sunray';
import type { GameSimulation } from '../engine/simulation';
import { gulpsSunrayOf, opponentOf } from '../engine/teams';
import type { FighterId, FighterState } from '../engine/types';
import { gameSettings } from '../game/settings';
import { REQUIEM_BOOST_COLOR, stepRequiemFade } from './requiemBoostVisuals';
import { REQUIEM_RING_TEX_PEAK, spectralRingTexture, spectralSkullTexture, spectralWispTexture } from './requiemSpectralTextures';
import {
  createSunrayRequiemFlare,
  createSunrayRequiemSprite,
  createSunrayRequiemTipSkull,
  SUNRAY_REQUIEM_FLARE_COLOR,
  SUNRAY_REQUIEM_FLARE_HOT_COLOR,
  SUNRAY_REQUIEM_SKULLS,
  SUNRAY_REQUIEM_TINTS,
  SUNRAY_REQUIEM_TIP_SKULLS,
  SUNRAY_REQUIEM_WISPS,
  sunrayRequiemBeat,
  sunrayRequiemBoosted,
  sunrayRequiemFlare,
  sunrayRequiemSkull,
  sunrayRequiemTipSkull,
  sunrayRequiemWisp,
  type SunrayRequiemFrame,
  type SunrayRequiemSprite,
} from './sunrayRequiemVisuals';

/** Fighter slots that can play Sun (a 1v1 has 0 and 1; a 2v2 adds 2 and 3) */
const MAX_FIGHTERS = 4;
const DUEL_OWNERS: readonly FighterId[] = [0, 1];
const BEAM_Y = 0.95;
/** Sun's mouth height and forward offset (where the ending beam shrinks back into) */
const SUN_MOUTH_Y = 1.0;
const SUN_MOUTH_Z_OFFSET = 0.33;
const RAMP_IN_SEC = 0.12;
/** Duration over which Demzo visually yanks the snatched beam from the grab point into his jaws */
const GULP_PULL_SEC = 0.18;
/** Height subdivisions along each beam cylinder so it bends smoothly into Demzo's jaws */
const BEND_SEGMENTS = 18;

interface RetractSnapshot {
  hasLast: boolean;
  ctrlWorldX: number;
  ctrlWorldY: number;
  ctrlWorldZ: number;
  endWorldX: number;
  endWorldY: number;
  endWorldZ: number;
}

interface BeamRefs {
  root: Group | null;
  core: Mesh | null;
  inner: Mesh | null;
  outer: Mesh | null;
  outerMat: MeshBasicMaterial | null;
  origin: Mesh | null;
  flare: Group | null;
  flareRing: Mesh | null;
  lane: Mesh | null;
  laneMat: MeshBasicMaterial | null;
  /** Requiem's spectral look on the beam (sunrayRequiemVisuals): its wisps and ghost skulls along it... */
  requiem: Group | null;
  requiemWisps: (Sprite | null)[];
  requiemSkulls: (Sprite | null)[];
  /** ...and its green-gold flare at the tip, in the flare group */
  requiemFlare: Group | null;
  requiemGlow: Mesh | null;
  requiemGlowMat: MeshBasicMaterial | null;
  requiemRing: Mesh | null;
  requiemRingMat: MeshBasicMaterial | null;
  requiemTipSkulls: (Sprite | null)[];
}

function emptyRefs(): BeamRefs {
  return {
    root: null,
    core: null,
    inner: null,
    outer: null,
    outerMat: null,
    origin: null,
    flare: null,
    flareRing: null,
    lane: null,
    laneMat: null,
    requiem: null,
    requiemWisps: new Array<Sprite | null>(SUNRAY_REQUIEM_WISPS).fill(null),
    requiemSkulls: new Array<Sprite | null>(SUNRAY_REQUIEM_SKULLS).fill(null),
    requiemFlare: null,
    requiemGlow: null,
    requiemGlowMat: null,
    requiemRing: null,
    requiemRingMat: null,
    requiemTipSkulls: new Array<Sprite | null>(SUNRAY_REQUIEM_TIP_SKULLS).fill(null),
  };
}

const REQUIEM_WISP_KEYS = Array.from({ length: SUNRAY_REQUIEM_WISPS }, (_, k) => k);
const REQUIEM_SKULL_KEYS = Array.from({ length: SUNRAY_REQUIEM_SKULLS }, (_, k) => k);
const REQUIEM_TIP_KEYS = Array.from({ length: SUNRAY_REQUIEM_TIP_SKULLS }, (_, k) => k);

/** Scratch for the Requiem look's sprites (one frame at a time) */
const requiemFrame: SunrayRequiemFrame = { level: 0, strength: 0, beat: -1, t: 0, phase: 0, lessAnim: false };
const requiemSprite = createSunrayRequiemSprite();
const requiemFlare = createSunrayRequiemFlare();
const requiemTipSkull = createSunrayRequiemTipSkull();
const spinePoint = { x: 0, y: 0, z: 0 };

/**
 * A point off the beam's spine, the quadratic Bezier from its root through (ctrl) to (end) that
 * deformBeamMesh bends the beam along: `v` along it (0 at Sun's hands, 1 at the tip), then `across` and
 * `up` in its own cross-section frame (the beam root's frame)
 */
function placeOnSpine(
  out: { x: number; y: number; z: number },
  ctrlX: number,
  ctrlY: number,
  ctrlZ: number,
  endX: number,
  endY: number,
  endZ: number,
  v: number,
  across: number,
  up: number,
): void {
  const inv = 1 - v;
  const c1 = 2 * inv * v;
  const c2 = v * v;
  let tx = 2 * inv * ctrlX + 2 * v * (endX - ctrlX);
  let ty = 2 * inv * ctrlY + 2 * v * (endY - ctrlY);
  let tz = 2 * inv * ctrlZ + 2 * v * (endZ - ctrlZ);
  const tLen = Math.hypot(tx, ty, tz) || 1;
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;
  let rightX = tz;
  let rightZ = -tx;
  const rLen = Math.hypot(rightX, rightZ);
  if (rLen > 1e-5) {
    rightX /= rLen;
    rightZ /= rLen;
  } else {
    rightX = 1;
    rightZ = 0;
  }
  const upX = ty * rightZ;
  const upY = tz * rightX - tx * rightZ;
  const upZ = -ty * rightX;
  out.x = c1 * ctrlX + c2 * endX + rightX * across + upX * up;
  out.y = c1 * ctrlY + c2 * endY + upY * up;
  out.z = c1 * ctrlZ + c2 * endZ + rightZ * across + upZ * up;
}

function placeSpineSprite(
  s: Sprite | null,
  p: Readonly<SunrayRequiemSprite>,
  ctrlX: number,
  ctrlY: number,
  ctrlZ: number,
  endX: number,
  endY: number,
  endZ: number,
): void {
  if (!s) return;
  s.visible = p.opacity > 0.003;
  if (!s.visible) return;
  placeOnSpine(spinePoint, ctrlX, ctrlY, ctrlZ, endX, endY, endZ, p.v, p.across, p.up);
  s.position.set(spinePoint.x, spinePoint.y, spinePoint.z);
  s.scale.set(p.w, p.h, 1);
  s.material.opacity = p.opacity;
  s.material.rotation = p.spin;
}

/**
 * Stands Requiem's spectral look on one beam for this frame (hidden at level 0): the wisps and ghost skulls
 * along its spine, the green-gold flare and its tiny skulls in its flare group (riding its flare's own
 * placement and scale)
 */
function drawSunrayRequiem(
  b: BeamRefs,
  f: Readonly<SunrayRequiemFrame>,
  ctrlX: number,
  ctrlY: number,
  ctrlZ: number,
  endX: number,
  endY: number,
  endZ: number,
): void {
  const on = f.level > 0.003 && f.strength > 0.003;
  if (b.requiem) b.requiem.visible = on;
  if (b.requiemFlare) b.requiemFlare.visible = on;
  if (!on) return;
  for (let w = 0; w < b.requiemWisps.length; w++) {
    placeSpineSprite(b.requiemWisps[w], sunrayRequiemWisp(w, f, requiemSprite), ctrlX, ctrlY, ctrlZ, endX, endY, endZ);
  }
  for (let k = 0; k < b.requiemSkulls.length; k++) {
    placeSpineSprite(b.requiemSkulls[k], sunrayRequiemSkull(k, f, requiemSprite), ctrlX, ctrlY, ctrlZ, endX, endY, endZ);
  }
  sunrayRequiemFlare(f, requiemFlare);
  if (b.requiemGlow && b.requiemGlowMat) {
    b.requiemGlow.scale.setScalar(requiemFlare.glowScale);
    b.requiemGlowMat.opacity = requiemFlare.glowOpacity;
  }
  if (b.requiemRing && b.requiemRingMat) {
    b.requiemRing.scale.setScalar(requiemFlare.ringScale / REQUIEM_RING_TEX_PEAK);
    b.requiemRing.rotation.z = requiemFlare.ringSpin;
    b.requiemRingMat.opacity = requiemFlare.ringOpacity;
  }
  for (let j = 0; j < b.requiemTipSkulls.length; j++) {
    const s = b.requiemTipSkulls[j];
    if (!s) continue;
    const p = sunrayRequiemTipSkull(j, f, requiemTipSkull);
    s.visible = p.opacity > 0.003;
    if (!s.visible) continue;
    s.position.set(p.x, p.y, p.z);
    s.scale.set(p.size, p.size, 1);
    s.material.opacity = p.opacity;
  }
}

/** This frame's Requiem look on `sun`'s beam: its fade stepped toward whether it wears the look now */
function stepSunrayRequiemFrame(
  levels: number[],
  fighters: readonly FighterState[],
  sun: FighterState,
  firing: boolean,
  strength: number,
  dt: number,
  t: number,
  calm: boolean,
): SunrayRequiemFrame {
  const slot = sun.id;
  levels[slot] = stepRequiemFade(levels[slot] ?? 0, firing && sunrayRequiemBoosted(fighters, sun), dt);
  requiemFrame.level = levels[slot];
  requiemFrame.strength = strength;
  requiemFrame.beat = firing ? sunrayRequiemBeat(fighters, sun) : -1;
  requiemFrame.t = t;
  requiemFrame.phase = slot * 1.7;
  requiemFrame.lessAnim = calm;
  return requiemFrame;
}

/** Cached un-deformed cylinder vertex positions (lazily captured once per geometry) */
const restPositions = new WeakMap<BufferGeometry, Float32Array>();

function getRestPositions(geom: BufferGeometry): Float32Array {
  let cached = restPositions.get(geom);
  if (!cached) {
    const pos = geom.getAttribute('position') as BufferAttribute;
    cached = new Float32Array(pos.array as ArrayLike<number>);
    restPositions.set(geom, cached);
  }
  return cached;
}

/**
 * Deforms a unit-height open cylinder (y in [-0.5, +0.5]) along a 3D Quadratic Bezier curve
 * from `(0, 0, 0)` through `(ctrlX, ctrlY, ctrlZ)` to `(endX, endY, endZ)`.
 * When `gulped` is true (`pullK > 0`), ripples travel into Demzo's mouth and the tip funnels
 * down so the beam terminates cleanly inside his wide-open jaws.
 */
function deformBeamMesh(
  mesh: Mesh,
  ctrlX: number,
  ctrlY: number,
  ctrlZ: number,
  endX: number,
  endY: number,
  endZ: number,
  baseWidth: number,
  pullK: number,
  retractK: number,
  t: number,
  calm: boolean,
): void {
  const geom = mesh.geometry;
  const rest = getRestPositions(geom);
  const pos = geom.getAttribute('position') as BufferAttribute;
  const arr = pos.array as Float32Array;
  const count = pos.count;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const rx0 = rest[i3];
    const v = rest[i3 + 1] + 0.5; // 0 at Sun's hands -> 1 at tip / Demzo's mouth
    const rz0 = rest[i3 + 2];
    const inv = 1 - v;

    // Quadratic Bezier spine C(v) with P0 = (0, 0, 0)
    const c1 = 2 * inv * v;
    const c2 = v * v;
    const cx = c1 * ctrlX + c2 * endX;
    const cy = c1 * ctrlY + c2 * endY;
    const cz = c1 * ctrlZ + c2 * endZ;

    // Tangent T(v) = 2(1-v)(P1 - P0) + 2v(P2 - P1)
    let tx = 2 * inv * ctrlX + 2 * v * (endX - ctrlX);
    let ty = 2 * inv * ctrlY + 2 * v * (endY - ctrlY);
    let tz = 2 * inv * ctrlZ + 2 * v * (endZ - ctrlZ);
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    // Orthonormal cross-section frame: Right = normalize(WorldUp x T), Up2 = T x Right
    let rightX = tz;
    let rightZ = -tx;
    const rLen = Math.hypot(rightX, rightZ);
    if (rLen > 1e-5) {
      rightX /= rLen;
      rightZ /= rLen;
    } else {
      rightX = 1;
      rightZ = 0;
    }
    const upX = ty * rightZ;
    const upY = tz * rightX - tx * rightZ;
    const upZ = -ty * rightX;

    let radiusMult = baseWidth;
    if (pullK > 0) {
      // Funnel the last 32% of the beam straight into Demzo's jaws so it terminates inside his mouth
      if (v > 0.68) {
        const u = Math.min(1, (v - 0.68) / 0.32);
        const smoothU = u * u * (3 - 2 * u);
        radiusMult *= 1 - 0.64 * smoothU * pullK;
      }
      if (!calm) {
        radiusMult *= 1 + Math.sin(v * 15 - t * 24) * 0.13 * pullK;
      }
    }
    if (retractK > 0) {
      // Funnel the near end (v -> 0) into Sun's mouth as the beam shrinks back in
      if (v < 0.32) {
        const near = 1 - v / 0.32;
        const smoothN = near * near * (3 - 2 * near);
        radiusMult *= 1 - 0.68 * smoothN * retractK;
      }
      // Also taper the trailing far tip slightly as it zips home
      if (v > 0.72) {
        const tail = (v - 0.72) / 0.28;
        radiusMult *= 1 - 0.45 * tail * retractK;
      }
    }

    const ox = rx0 * radiusMult;
    const oz = rz0 * radiusMult;
    arr[i3] = cx + rightX * ox + upX * oz;
    arr[i3 + 1] = cy + upY * oz;
    arr[i3 + 2] = cz + rightZ * ox + upZ * oz;
  }

  pos.needsUpdate = true;
}

/**
 * Sun's full-court Sunray: one pre-mounted beam per Sun fighter (core + glow layers,
 * hand glow, tip flare, and a lane marker on the target baseline).
 * When grabbed by Demzo's Soul Siphon, the beam physically bends across the court
 * and funnels directly inside Demzo's wide-open jaws as he swells on each tick,
 * snapping cleanly back to full straight length if Demzo is interrupted.
 */
export function SunrayLayer({
  simulation,
  owners = DUEL_OWNERS,
}: {
  simulation: GameSimulation;
  /** The Suns' fighter slots (each gets a beam) */
  owners?: readonly FighterId[];
}) {
  const beams = useRef<BeamRefs[]>(Array.from({ length: MAX_FIGHTERS }, emptyRefs));
  /** Requiem's look on each Sun's beam: its fade (stepRequiemFade) by fighter slot */
  const requiemLevels = useRef<number[]>(new Array<number>(MAX_FIGHTERS).fill(0));
  const tex = useMemo(
    () => ({ skull: spectralSkullTexture(), wisp: spectralWispTexture(), ring: spectralRingTexture() }),
    [],
  );
  /** Smooths Demzo's mouth Y/X/Z in lockstep with DemzoRig's eased growth scale */
  const smoothMouthRef = useRef<
    Array<{ active: boolean; x: number; y: number; z: number }>
  >(Array.from({ length: MAX_FIGHTERS }, () => ({ active: false, x: 0, y: BEAM_Y, z: 0 })));
  /** Latest active beam world endpoints per Sun so the shrink-to-mouth anim starts seamlessly */
  const retractRef = useRef<RetractSnapshot[]>(
    Array.from({ length: MAX_FIGHTERS }, () => ({
      hasLast: false,
      ctrlWorldX: 0,
      ctrlWorldY: BEAM_Y,
      ctrlWorldZ: 0,
      endWorldX: 0,
      endWorldY: BEAM_Y,
      endWorldZ: 0,
    })),
  );

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = simulation.getState();
    const t = clock.elapsedTime;
    const calm = gameSettings.getSnapshot().lessAnimation;

    const courtHalfWidth = simulation.getCourt().halfWidth;
    for (const slot of owners) {
      const b = beams.current[slot];
      const sun = state.fighters[slot];
      if (!b.root || !sun) continue;
      // The enemy the beam is on: the Demzo gulping it if one is, else the one Sun faces
      const foe = opponentOf(state.fighters, sun);
      const snap = retractRef.current[slot];

      // ---- Ending / cancelled Sunray: beam shrinks rapidly back into Sun's mouth ----
      if (sun.sunrayTimer <= 0) {
        smoothMouthRef.current[slot].active = false;
        if (sun.sunrayEndTimer <= 0 || sun.hp <= 0) {
          b.root.visible = false;
          if (b.lane) b.lane.visible = false;
          snap.hasLast = false;
          requiemLevels.current[slot] = 0;
          continue;
        }
        const u = Math.min(1, Math.max(0, 1 - sun.sunrayEndTimer / SUNRAY_END_ANIM_SEC));
        // Pull the origin smoothly from Sun's hands into his mouth while tracking his live position
        const pullIn = Math.min(1, u / 0.35);
        const easePull = 1 - (1 - pullIn) * (1 - pullIn);
        const originX = sun.x;
        const originY = sun.y + BEAM_Y + (SUN_MOUTH_Y - BEAM_Y) * easePull;
        const originZ =
          sun.z + sun.facingZ * (SUNRAY_MUZZLE_OFFSET + (SUN_MOUTH_Z_OFFSET - SUNRAY_MUZZLE_OFFSET) * easePull);

        if (!snap.hasLast) {
          const fallback = fighterSunrayBeam(sun, undefined, courtHalfWidth);
          snap.hasLast = true;
          snap.endWorldX = fallback.startX + fallback.dirX * fallback.length;
          snap.endWorldY = BEAM_Y;
          snap.endWorldZ = fallback.startZ + fallback.dirZ * fallback.length;
          snap.ctrlWorldX = (fallback.startX + snap.endWorldX) * 0.5;
          snap.ctrlWorldY = BEAM_Y;
          snap.ctrlWorldZ = (fallback.startZ + snap.endWorldZ) * 0.5;
        }

        // Far tip whips back to (0, 0, 0) at Sun's mouth
        const retract = Math.pow(1 - u, 1.45);
        const endX = (snap.endWorldX - originX) * retract;
        const endY = (snap.endWorldY - originY) * retract;
        const endZ = (snap.endWorldZ - originZ) * retract;
        const ctrlX = (snap.ctrlWorldX - originX) * retract;
        const ctrlY = (snap.ctrlWorldY - originY) * retract;
        const ctrlZ = (snap.ctrlWorldZ - originZ) * retract;

        b.root.visible = true;
        b.root.position.set(originX, originY, originZ);
        const widthScale = Math.max(0.06, 1 - u * 0.85);
        const retractK = Math.min(1, u * 1.4);

        for (const [mesh, width] of [
          [b.core, 1],
          [b.inner, 1],
          [b.outer, 1.05],
        ] as const) {
          if (!mesh) continue;
          deformBeamMesh(
            mesh,
            ctrlX,
            ctrlY,
            ctrlZ,
            endX,
            endY,
            endZ,
            widthScale * width,
            0,
            retractK,
            t,
            calm,
          );
        }

        if (b.outerMat) b.outerMat.opacity = 0.32 * (1 - u);
        if (b.origin) {
          // Mouth glow swells briefly as it swallows the beam, then snaps shut
          const mouthPulse = (0.65 + Math.sin(u * Math.PI) * 0.55) * (1 - u * u);
          b.origin.scale.setScalar(Math.max(0.01, mouthPulse));
        }
        if (b.flare) {
          b.flare.position.set(endX, endY, endZ);
          b.flare.rotation.set(0, Math.atan2(endX - ctrlX, endZ - ctrlZ), 0);
          b.flare.scale.setScalar(Math.max(0.02, (1 - u * 0.78) * 0.95));
        }
        if (b.flareRing) b.flareRing.rotation.z = t * 16;
        if (b.lane && b.laneMat) {
          b.lane.visible = u < 0.55;
          b.laneMat.opacity = 0.45 * (1 - u) * (1 - u);
        }
        // Requiem's look dissolves off the shrinking beam (the cast is over), riding it as it goes
        drawSunrayRequiem(
          b,
          stepSunrayRequiemFrame(requiemLevels.current, state.fighters, sun, false, 1 - u, dt, t, calm),
          ctrlX,
          ctrlY,
          ctrlZ,
          endX,
          endY,
          endZ,
        );
        continue;
      }

      const gulped = gulpsSunrayOf(foe, sun) && foe.hp > 0;
      b.root.visible = true;
      if (b.lane) b.lane.visible = !gulped;

      const elapsed = SUNRAY_DURATION_SEC - sun.sunrayTimer;
      const ramp = Math.min(1, elapsed / RAMP_IN_SEC);
      const pulse = calm ? 1 : 1 + Math.sin(t * 38) * 0.14 + Math.sin(t * 17) * 0.06;

      // Exactly the beam the engine hit-tests (truncated at Demzo's mouth while gulped)
      const beam = fighterSunrayBeam(sun, foe, courtHalfWidth);
      const targetZ = sun.team === 0 ? P2_BASELINE_Z : P1_BASELINE_Z;

      b.root.position.set(beam.startX, BEAM_Y, beam.startZ);

      let endX: number;
      let endY: number;
      let endZ: number;
      let ctrlX: number;
      let ctrlY: number;
      let ctrlZ: number;
      let pullK = 0;

      if (gulped) {
        const sm = smoothMouthRef.current[slot];
        if (!sm.active) {
          sm.active = true;
          sm.x = foe.demzoMouthX;
          sm.y = foe.demzoMouthY;
          sm.z = foe.demzoMouthZ;
        } else {
          const ease = Math.min(1, dt * 8);
          sm.x += (foe.demzoMouthX - sm.x) * ease;
          sm.y += (foe.demzoMouthY - sm.y) * ease;
          sm.z += (foe.demzoMouthZ - sm.z) * ease;
        }

        const pullRaw = Math.min(1, foe.demzoGulpTime / GULP_PULL_SEC);
        pullK = 1 - (1 - pullRaw) * (1 - pullRaw) * (1 - pullRaw);

        const grabRelX = foe.demzoGrabX - beam.startX;
        const grabRelZ = foe.demzoGrabZ - beam.startZ;
        const mouthRelX = sm.x - beam.startX;
        const mouthRelY = sm.y - BEAM_Y;
        const mouthRelZ = sm.z - beam.startZ;

        endX = grabRelX + (mouthRelX - grabRelX) * pullK;
        endY = mouthRelY * pullK;
        endZ = grabRelZ + (mouthRelZ - grabRelZ) * pullK;

        // Leave Sun's hands horizontally along Sun's lane, then bend across and up into Demzo's jaws
        const sunSteerAttempt = (simulation.getLastInputs()[slot]?.moveX ?? 0) * 0.42;
        const grabBow = (grabRelX - mouthRelX) * (1 - pullK * 0.65);
        const whip = calm ? 0 : Math.sin(t * 19) * 0.08;
        ctrlX = endX * 0.22 + grabBow * 0.55 + sunSteerAttempt + whip;
        ctrlY = endY * 0.12 - 0.14 * pullK + (calm ? 0 : Math.sin(t * 15) * 0.04);
        ctrlZ = endZ * 0.48;
      } else {
        smoothMouthRef.current[slot].active = false;
        endX = beam.dirX * beam.length;
        endY = 0;
        endZ = beam.dirZ * beam.length;
        ctrlX = endX * 0.5;
        ctrlY = 0;
        ctrlZ = endZ * 0.5;
      }

      snap.hasLast = true;
      snap.ctrlWorldX = beam.startX + ctrlX;
      snap.ctrlWorldY = BEAM_Y + ctrlY;
      snap.ctrlWorldZ = beam.startZ + ctrlZ;
      snap.endWorldX = beam.startX + endX;
      snap.endWorldY = BEAM_Y + endY;
      snap.endWorldZ = beam.startZ + endZ;

      for (const [mesh, width] of [
        [b.core, 1],
        [b.inner, 1],
        [b.outer, 1.05],
      ] as const) {
        if (!mesh) continue;
        deformBeamMesh(
          mesh,
          ctrlX,
          ctrlY,
          ctrlZ,
          endX,
          endY,
          endZ,
          ramp * pulse * width,
          pullK,
          0,
          t,
          calm,
        );
      }

      if (b.outerMat) b.outerMat.opacity = 0.32 * ramp;
      if (b.origin) b.origin.scale.setScalar(ramp * (0.9 + Math.sin(t * 30) * 0.12));

      if (b.flare) {
        b.flare.position.set(endX, endY, endZ);
        b.flare.rotation.set(0, Math.atan2(endX - ctrlX, endZ - ctrlZ), 0);
        const flareScale = gulped
          ? 0.36 * (0.75 + 0.25 * siphonScale(foe.siphonStacks))
          : 1;
        b.flare.scale.setScalar(ramp * flareScale * (1 + Math.sin(t * 24) * 0.18));
      }
      if (b.flareRing) b.flareRing.rotation.z = t * (gulped ? 14 : 6);

      // Lane marker where an ungrabbed beam crosses the target's baseline (world space)
      if (!gulped && b.lane && b.laneMat) {
        const reaches = sunrayHitsBody(beam, sun.sunrayX, targetZ, foe.radius);
        b.lane.position.set(sun.sunrayX, 0.05, targetZ);
        b.lane.scale.setScalar(0.9 + Math.sin(t * 18) * 0.08);
        b.laneMat.opacity = (reaches ? 0.65 : 0.18) * ramp;
      }

      // Skelly Belly's Requiem on it (2v2): the spectral wisps, ghost skulls and tip flare, faded with it
      drawSunrayRequiem(
        b,
        stepSunrayRequiemFrame(requiemLevels.current, state.fighters, sun, true, ramp, dt, t, calm),
        ctrlX,
        ctrlY,
        ctrlZ,
        endX,
        endY,
        endZ,
      );
    }
  });

  return (
    <group name="sunray-beams">
      {owners.map((slot) => (
        <group key={slot}>
          <group
            ref={(el) => {
              beams.current[slot].root = el;
            }}
            visible={false}
          >
            <mesh
              ref={(el) => {
                beams.current[slot].core = el;
              }}
              frustumCulled={false}
              renderOrder={3}
            >
              <cylinderGeometry args={[0.12, 0.12, 1, 14, BEND_SEGMENTS, true]} />
              <meshBasicMaterial color="#fffbe8" toneMapped={false} />
            </mesh>
            <mesh
              ref={(el) => {
                beams.current[slot].inner = el;
              }}
              frustumCulled={false}
              renderOrder={3}
            >
              <cylinderGeometry args={[0.3, 0.3, 1, 18, BEND_SEGMENTS, true]} />
              <meshBasicMaterial
                color="#ffd23f"
                transparent
                opacity={0.55}
                blending={AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <mesh
              ref={(el) => {
                beams.current[slot].outer = el;
              }}
              frustumCulled={false}
              renderOrder={2}
            >
              <cylinderGeometry args={[0.62, 0.62, 1, 22, BEND_SEGMENTS, true]} />
              <meshBasicMaterial
                ref={(el) => {
                  beams.current[slot].outerMat = el;
                }}
                color="#ff9d1c"
                transparent
                opacity={0.32}
                blending={AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>

            {/* Glow cupped in Sun's hands */}
            <mesh
              ref={(el) => {
                beams.current[slot].origin = el;
              }}
            >
              <sphereGeometry args={[0.38, 18, 14]} />
              <meshBasicMaterial color="#fff1a8" transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>

            {/* Far-wall impact flare (shrinks into a mouth-gulp glow when Demzo drinks the beam) */}
            <group
              ref={(el) => {
                beams.current[slot].flare = el;
              }}
            >
              <mesh>
                <sphereGeometry args={[0.55, 18, 14]} />
                <meshBasicMaterial color="#fff6c4" transparent opacity={0.9} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
              </mesh>
              <mesh
                ref={(el) => {
                  beams.current[slot].flareRing = el;
                }}
              >
                <ringGeometry args={[0.7, 1.05, 10]} />
                <meshBasicMaterial color="#ffb400" transparent opacity={0.7} blending={AdditiveBlending} depthWrite={false} side={2} toneMapped={false} />
              </mesh>
              {/* Requiem: the green-gold spectral flare where the skeletons emerge, a teal ring and tiny skulls round it */}
              <group
                ref={(el) => {
                  beams.current[slot].requiemFlare = el;
                }}
                visible={false}
              >
                <mesh
                  ref={(el) => {
                    beams.current[slot].requiemGlow = el;
                  }}
                  renderOrder={4}
                >
                  <sphereGeometry args={[0.55, 16, 12]} />
                  <meshBasicMaterial
                    ref={(el) => {
                      beams.current[slot].requiemGlowMat = el;
                    }}
                    color={SUNRAY_REQUIEM_FLARE_COLOR}
                    transparent
                    opacity={0}
                    blending={AdditiveBlending}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </mesh>
                <mesh
                  ref={(el) => {
                    beams.current[slot].requiemRing = el;
                  }}
                  renderOrder={4}
                >
                  <planeGeometry args={[2, 2]} />
                  <meshBasicMaterial
                    ref={(el) => {
                      beams.current[slot].requiemRingMat = el;
                    }}
                    map={tex.ring}
                    color={REQUIEM_BOOST_COLOR}
                    transparent
                    opacity={0}
                    side={DoubleSide}
                    blending={AdditiveBlending}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </mesh>
                {REQUIEM_TIP_KEYS.map((k) => (
                  <sprite
                    key={`tip-skull-${k}`}
                    ref={(el) => {
                      beams.current[slot].requiemTipSkulls[k] = el;
                    }}
                    renderOrder={5}
                  >
                    <spriteMaterial
                      map={tex.skull}
                      color={k % 2 === 0 ? SUNRAY_REQUIEM_FLARE_HOT_COLOR : REQUIEM_BOOST_COLOR}
                      transparent
                      opacity={0}
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </sprite>
                ))}
              </group>
            </group>

            {/* Requiem: teal-green wisps spiralling up the beam to its tip, ghost skulls drifting along it */}
            <group
              ref={(el) => {
                beams.current[slot].requiem = el;
              }}
              visible={false}
            >
              {REQUIEM_WISP_KEYS.map((k) => (
                <sprite
                  key={`wisp-${k}`}
                  ref={(el) => {
                    beams.current[slot].requiemWisps[k] = el;
                  }}
                  renderOrder={4}
                >
                  <spriteMaterial
                    map={tex.wisp}
                    color={SUNRAY_REQUIEM_TINTS[k % SUNRAY_REQUIEM_TINTS.length]}
                    transparent
                    opacity={0}
                    depthWrite={false}
                    blending={AdditiveBlending}
                    toneMapped={false}
                  />
                </sprite>
              ))}
              {REQUIEM_SKULL_KEYS.map((k) => (
                <sprite
                  key={`skull-${k}`}
                  ref={(el) => {
                    beams.current[slot].requiemSkulls[k] = el;
                  }}
                  renderOrder={5}
                >
                  <spriteMaterial
                    map={tex.skull}
                    color={SUNRAY_REQUIEM_TINTS[k % SUNRAY_REQUIEM_TINTS.length]}
                    transparent
                    opacity={0}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </sprite>
              ))}
            </group>
          </group>

          <mesh
            ref={(el) => {
              beams.current[slot].lane = el;
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={2}
          >
            <ringGeometry args={[0.55, 0.85, 32]} />
            <meshBasicMaterial
              ref={(el) => {
                beams.current[slot].laneMat = el;
              }}
              color="#ffd23f"
              transparent
              opacity={0}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
