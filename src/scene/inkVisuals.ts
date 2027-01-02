/**
 * Pure TypeScript visual scaling math and zero-allocation hit-flash bridge for
 * Hentopius's Ink (`hentopius_ink`). Zero Three.js, React, or DOM imports so
 * Node verification scripts can import and test every curve directly.
 */

import type { FighterId, FighterState } from '../engine/types';
import { isBoarRaging } from '../engine/warriors/boar';
import { INK_MAX_SLOW, INK_MAX_STACKS, INK_SLOW_PER_STACK } from '../engine/warriors/constants/hentopius_skills';

/** Stack count where the permanent Ink movement slow reaches INK_MAX_SLOW (50% at 3 stacks) */
export const INK_SLOW_CAP_STACKS = Math.ceil(INK_MAX_SLOW / INK_SLOW_PER_STACK);

/** Duration (s) of the dark-purple/magenta sheen flash played on each Ink impact */
export const INK_IMPACT_FLASH_SEC = 0.22;

/** Maximum number of fighter slots in any match (1v1 uses 0..1, 2v2 uses 0..3) */
const MAX_SLOTS = 4;

/**
 * Deterministic sculpted body blotch anchors in rig-local space (facing +Z):
 * [x, y, z, rotX, rotY, rotZ, baseRx, baseRy, baseRz]
 * Placed around torso, chest sides, shoulders, upper limbs, flanks, and back while
 * keeping the warrior's face (+Z, y ~ 1.05..1.25) clearly unobstructed.
 * Index i activates at `stacks >= i + 1`.
 */
export const WARRIOR_INK_BLOTCHES: readonly (readonly [
  number, number, number,
  number, number, number,
  number, number, number,
])[] = [
  // 1: upper-left front torso spot
  [-0.14, 0.64, 0.25, 0.15, -0.45, 0.25, 0.088, 0.072, 0.044],
  // 2: lower-right flank
  [0.24, 0.48, 0.12, 0.08, 1.08, -0.22, 0.092, 0.076, 0.046],
  // 3: left shoulder cap
  [-0.27, 0.78, 0.05, -0.25, -1.3, 0.35, 0.098, 0.078, 0.052],
  // 4: lower-front center-right torso
  [0.09, 0.45, 0.24, 0.18, 0.32, 0.12, 0.095, 0.074, 0.048],
  // 5: right shoulder cap
  [0.28, 0.76, -0.02, -0.18, 1.48, -0.3, 0.102, 0.082, 0.054],
  // 6: mid-back upper
  [-0.08, 0.68, -0.24, -0.12, 2.85, 0.4, 0.112, 0.09, 0.056],
  // 7: left hip / upper leg limb
  [-0.23, 0.39, 0.08, 0.14, -1.25, -0.18, 0.104, 0.086, 0.054],
  // 8: right chest / upper arm
  [0.22, 0.66, 0.2, 0.22, 0.76, 0.3, 0.108, 0.088, 0.056],
  // 9: lower-back right
  [0.14, 0.44, -0.23, 0.1, -2.6, -0.25, 0.116, 0.094, 0.058],
  // 10: upper-back collar / mantle edge
  [0.03, 0.88, -0.2, -0.32, 3.05, 0.15, 0.115, 0.086, 0.058],
];

/**
 * Deterministic ink stain anchors across the Bone Wall's 5 femur shafts
 * (`WALL_BONE_XS = [-1.0, -0.5, 0, 0.5, 1.0]`):
 * [x, y, zOffset, rotZ, baseRx, baseRy, baseRz]
 * `zOffset` is signed relative to the wall curve; index i activates at `wall.inkStacks >= i + 1`.
 */
export const WALL_INK_STAINS: readonly (readonly [
  number, number, number, number,
  number, number, number,
])[] = [
  [0.04, 0.74, 0.04, 0.35, 0.115, 0.088, 0.125],
  [-0.5, 0.54, 0.02, -0.48, 0.11, 0.085, 0.12],
  [0.52, 0.66, 0.03, 0.72, 0.112, 0.09, 0.122],
  [-0.98, 0.68, 0.02, -0.3, 0.108, 0.082, 0.118],
  [0.98, 0.46, 0.02, 0.55, 0.11, 0.086, 0.12],
  [-0.04, 0.38, -0.02, -0.62, 0.118, 0.084, 0.128],
  [-0.52, 0.9, 0.02, 0.22, 0.108, 0.086, 0.12],
  [0.48, 0.32, -0.01, -0.42, 0.116, 0.082, 0.126],
  [-0.96, 0.36, -0.01, 0.68, 0.112, 0.084, 0.122],
  [0.96, 0.84, 0.02, -0.26, 0.11, 0.086, 0.122],
];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Normalized stack fraction in [0, 1] (`0` at 0 stacks, `1` at INK_MAX_STACKS) */
export function inkStackFraction(stacks: number): number {
  return clamp(stacks / INK_MAX_STACKS, 0, 1);
}

/** High-stack ramp in [0, 1]: `0` at 0..5 stacks, `0.2..1.0` across 6..10 stacks */
export function inkHighStackFraction(stacks: number): number {
  const start = Math.floor(INK_MAX_STACKS * 0.5);
  return clamp((stacks - start) / Math.max(1, INK_MAX_STACKS - start), 0, 1);
}

export interface InkSplatterBurstMetrics {
  dropletCount: number;
  speedMult: number;
  dropletScale: number;
  ringEndScale: number;
  flashEndScale: number;
}

/** Sizing and density for the on-hit splatter burst, scaling slightly upward as stacks climb */
export function inkSplatterBurstMetrics(stacks: number, lessAnim: boolean): InkSplatterBurstMetrics {
  const frac = inkStackFraction(Math.max(1, stacks));
  return {
    dropletCount: lessAnim ? Math.round(6 + frac * 4) : Math.round(12 + frac * 10),
    speedMult: 0.92 + frac * 0.34,
    dropletScale: 1 + frac * 0.42,
    ringEndScale: 1.05 + frac * 0.6,
    flashEndScale: 0.95 + frac * 0.5,
  };
}

export interface InkBlotchScale {
  visible: boolean;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

/**
 * Per-stack blotch scale: blotch `i` appears at `stacks >= i + 1` and grows strictly
 * larger in both radius (X/Y) and thickness (Z) with every additional stack `1 -> INK_MAX_STACKS`.
 */
export function inkBlotchScale(stacks: number, blotchIndex: number): InkBlotchScale {
  const clamped = clamp(Math.floor(stacks), 0, INK_MAX_STACKS);
  if (clamped <= 0 || blotchIndex < 0 || blotchIndex >= clamped || blotchIndex >= WARRIOR_INK_BLOTCHES.length) {
    return { visible: false, scaleX: 0, scaleY: 0, scaleZ: 0 };
  }
  const frac = inkStackFraction(clamped);
  const ageStacks = clamped - (blotchIndex + 1);
  // Global growth ensures every existing blotch grows on every single stack,
  // while ageStacks gives earlier blotches an extra spread into broad torso coverage.
  const radius = 0.62 + frac * 1.18 + ageStacks * 0.085;
  const thickness = 0.58 + frac * 1.05 + ageStacks * 0.065;
  return {
    visible: true,
    scaleX: radius * 1.08,
    scaleY: radius * 0.96,
    scaleZ: thickness,
  };
}

export interface InkCoatShellMetrics {
  visible: boolean;
  scale: number;
  opacity: number;
}

/**
 * Translucent glossy wet-ink body coat that begins subtly at stack 3 and expands into
 * a thick enveloping coat across stacks 7..10 without hiding the fighter's silhouette.
 */
export function inkCoatShellMetrics(stacks: number): InkCoatShellMetrics {
  const clamped = clamp(stacks, 0, INK_MAX_STACKS);
  if (clamped < 3) {
    return { visible: false, scale: 0.96, opacity: 0 };
  }
  const u = (clamped - 2) / Math.max(1, INK_MAX_STACKS - 2);
  return {
    visible: true,
    scale: 0.96 + u * 0.16,
    opacity: 0.06 + Math.pow(u, 1.35) * 0.36,
  };
}

export interface InkGroundPuddleMetrics {
  visible: boolean;
  radiusScale: number;
  opacity: number;
  ringVisible: boolean;
  ringScale: number;
  ringOpacity: number;
}

/**
 * Ground puddle & foot-ring scaling: grows on every stack 1..10, expands noticeably at
 * INK_SLOW_CAP_STACKS (3+ stacks, revealing the wet slow-cap rim ring), and keeps widening
 * to 10 stacks. When `slowPaused` is true (e.g. Boar Rage), the heavy ring is hidden and
 * the puddle dims so Rage's fire ring stays clear while body ink stains remain intact.
 */
export function inkGroundPuddleMetrics(
  stacks: number,
  bodyScale = 1,
  slowPaused = false,
): InkGroundPuddleMetrics {
  const clamped = clamp(stacks, 0, INK_MAX_STACKS);
  if (clamped <= 0) {
    return {
      visible: false,
      radiusScale: 0,
      opacity: 0,
      ringVisible: false,
      ringScale: 0,
      ringOpacity: 0,
    };
  }
  const cap = INK_SLOW_CAP_STACKS;
  const rawBase =
    clamped < cap
      ? 0.62 + clamped * 0.16
      : 1.24 + (clamped - cap) * 0.095;
  const sizeFactor = 1 + Math.max(0, bodyScale - 1) * 0.65;
  const frac = inkStackFraction(clamped);
  const rawOpacity = 0.34 + frac * 0.44 + (clamped >= cap ? 0.1 : 0);

  if (slowPaused) {
    return {
      visible: true,
      radiusScale: rawBase * sizeFactor * 0.78,
      opacity: rawOpacity * 0.3,
      ringVisible: false,
      ringScale: 0,
      ringOpacity: 0,
    };
  }

  return {
    visible: true,
    radiusScale: rawBase * sizeFactor,
    opacity: Math.min(0.88, rawOpacity),
    ringVisible: clamped >= cap,
    ringScale: (rawBase + 0.08) * sizeFactor,
    ringOpacity: clamped >= cap ? 0.42 + ((clamped - cap) / Math.max(1, INK_MAX_STACKS - cap)) * 0.44 : 0,
  };
}

/** Whether a fighter should actively stamp wet inky foot-smudge trail marks while moving */
export function shouldEmitInkFootTrail(fighter: Readonly<FighterState>): boolean {
  return fighter.inkStacks > 0 && fighter.hp > 0 && fighter.y <= 0.05 && !isBoarRaging(fighter);
}

export interface InkBodySheenMetrics {
  emissiveMix: number;
  emissiveIntensity: number;
  magentaShift: number;
  colorTintMix: number;
  rimOpacity: number;
  dripCount: number;
  vaporCount: number;
  bubbleCount: number;
}

/**
 * Persistent iridescent dark-purple/magenta sheen, drips, rising vapor, and surface bubbles.
 * High stacks (6..10) deepen the magenta rim highlight so dark models (Demzo, Skelly Belly)
 * stay clearly readable against dark arenas.
 */
export function inkBodySheen(stacks: number, t: number, lessAnim: boolean): InkBodySheenMetrics {
  const clamped = clamp(stacks, 0, INK_MAX_STACKS);
  if (clamped <= 0) {
    return {
      emissiveMix: 0,
      emissiveIntensity: 0,
      magentaShift: 0,
      colorTintMix: 0,
      rimOpacity: 0,
      dripCount: 0,
      vaporCount: 0,
      bubbleCount: 0,
    };
  }
  const frac = inkStackFraction(clamped);
  const high = inkHighStackFraction(clamped);
  const pulse = lessAnim ? 0.5 : 0.5 + 0.5 * Math.sin(t * (2.8 + high * 2.2));
  const magentaShift = clamp(0.12 + frac * 0.36 + high * (0.28 + pulse * 0.18), 0, 1);

  return {
    emissiveMix: 0.08 + frac * 0.22 + high * 0.34,
    emissiveIntensity: 0.12 + frac * 0.28 + high * (0.34 + pulse * 0.2),
    magentaShift,
    colorTintMix: 0.04 + frac * 0.18,
    rimOpacity: high > 0 ? 0.16 + high * (0.32 + pulse * 0.12) : 0,
    dripCount: Math.min(8, Math.max(2, Math.round(1.5 + frac * 6.5))),
    vaporCount: high > 0 ? Math.min(6, Math.max(2, Math.round(1 + high * 5))) : 0,
    bubbleCount: high > 0 ? Math.min(4, Math.max(1, Math.round(high * 4))) : 0,
  };
}

export interface BoneWallInkStainMetrics {
  visible: boolean;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  emissiveIntensity: number;
}

/**
 * Bone Wall ink stain metrics: stain `i` appears at `stacks >= i + 1` and grows larger
 * and glossier with each stack up to INK_MAX_STACKS.
 */
export function boneWallInkStainMetrics(stacks: number, stainIndex: number): BoneWallInkStainMetrics {
  const clamped = clamp(Math.floor(stacks), 0, INK_MAX_STACKS);
  if (clamped <= 0 || stainIndex < 0 || stainIndex >= clamped || stainIndex >= WALL_INK_STAINS.length) {
    return { visible: false, scaleX: 0, scaleY: 0, scaleZ: 0, emissiveIntensity: 0 };
  }
  const frac = inkStackFraction(clamped);
  const ageStacks = clamped - (stainIndex + 1);
  const grow = 0.68 + frac * 1.12 + ageStacks * 0.075;
  return {
    visible: true,
    scaleX: grow * 1.12,
    scaleY: grow * 0.92,
    scaleZ: grow * 1.24,
    emissiveIntensity: 0.28 + frac * 0.52,
  };
}

export interface BoneWallInkBaseMetrics {
  visible: boolean;
  scaleX: number;
  scaleZ: number;
  opacity: number;
  dripCount: number;
}

/** Base wet puddle and slow bone drips beneath an inked Bone Wall */
export function boneWallInkBaseMetrics(stacks: number): BoneWallInkBaseMetrics {
  const clamped = clamp(stacks, 0, INK_MAX_STACKS);
  if (clamped <= 0) {
    return { visible: false, scaleX: 0, scaleZ: 0, opacity: 0, dripCount: 0 };
  }
  const frac = inkStackFraction(clamped);
  return {
    visible: true,
    scaleX: 0.58 + frac * 0.96,
    scaleZ: 0.45 + frac * 0.85,
    opacity: 0.28 + frac * 0.48,
    dripCount: clamped < 3 ? 0 : Math.min(4, Math.max(2, Math.floor((clamped - 1) / 2))),
  };
}

// ---- Zero-allocation per-simulation ink-hit flash bridge ----

const inkHitFlags = new WeakMap<object, Float32Array>();

function getInkHitFlags(sim: object): Float32Array {
  let flags = inkHitFlags.get(sim);
  if (!flags) {
    flags = new Float32Array(MAX_SLOTS);
    inkHitFlags.set(sim, flags);
  }
  return flags;
}

/** Marks a fighter slot as struck by Ink so WarriorShell plays the flash even at max stacks */
export function notifyInkHit(sim: object, slot: FighterId): void {
  if (slot < 0 || slot >= MAX_SLOTS) return;
  getInkHitFlags(sim)[slot] = 1;
}

/** Consumes a pending Ink-hit flash flag for a fighter slot (returns true once per hit) */
export function consumeInkHit(sim: object, slot: FighterId): boolean {
  if (slot < 0 || slot >= MAX_SLOTS) return false;
  const flags = inkHitFlags.get(sim);
  if (!flags || flags[slot] === 0) return false;
  flags[slot] = 0;
  return true;
}

/** Clears all pending Ink-hit flash flags for a simulation (called on match reset) */
export function clearInkHits(sim: object): void {
  const flags = inkHitFlags.get(sim);
  if (flags) flags.fill(0);
}
