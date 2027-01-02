import { createRef, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type Object3D,
} from 'three';
import {
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  THROW_ANIM_DURATION_SEC,
  getTeamPalette,
} from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { FighterId, FighterState, GameState, Team } from '../../engine/types';
import { isSlowed } from '../../engine/movement';
import { showsUltReady } from '../../engine/ultReady';
import { boarSizeMult } from '../../engine/warriors/boar';
import { siphonScale } from '../../engine/warriors/demzo';
import { STANDARD_TAUNT_DURATION_SEC } from '../../engine/warriors/standardKit';
import { gameSettings } from '../../game/settings';
import { INK_IMPACT_FLASH_SEC, consumeInkHit, inkBodySheen } from '../inkVisuals';
import { matchRestarted } from '../matchRestart';
import { STAGE_TOP_Y, stagePose, turntable } from '../turntable';
import { AllyStepAuraContext } from './allyStepAura';
import { QuickStepAuraFx, type QuickStepAuraHandle } from './QuickStepAuraFx';
import {
  WarriorInkBodyFx,
  WarriorInkGroundFx,
  type WarriorInkBodyHandle,
  type WarriorInkGroundHandle,
} from './WarriorInkFx';

/**
 * Animated joints every warrior rig exposes to the shared WarriorShell.
 * Conventions (rig local space, facing +Z):
 * - armR is the throwing arm on +X and holds `heldBall`; armL is on -X.
 * - Arm/leg groups are pivots at the shoulder/hip; limbs hang toward -Y.
 * - Rest poses come from the JSX transforms; the shell animates relative to them.
 */
export interface RigRefs {
  head: RefObject<Group | null>;
  earL: RefObject<Group | null>;
  earR: RefObject<Group | null>;
  armL: RefObject<Group | null>;
  armR: RefObject<Group | null>;
  footL: RefObject<Group | null>;
  footR: RefObject<Group | null>;
  tail: RefObject<Group | null>;
  heldBall: RefObject<Group | null>;
  /** Expression sets toggled automatically: normal / hurt (hit flash) / KO */
  face: RefObject<Group | null>;
  faceHurt: RefObject<Group | null>;
  faceKo: RefObject<Group | null>;
}

const RIG_REF_KEYS = [
  'head',
  'earL',
  'earR',
  'armL',
  'armR',
  'footL',
  'footR',
  'tail',
  'heldBall',
  'face',
  'faceHurt',
  'faceKo',
] as const;

export function useRigRefs(): RigRefs {
  const [refs] = useState(
    () =>
      Object.fromEntries(RIG_REF_KEYS.map((k) => [k, createRef<Group>()])) as unknown as RigRefs,
  );
  return refs;
}

/** Per-frame animation context handed to each rig's custom animate() (reused object) */
export interface RigAnimContext {
  t: number;
  dt: number;
  state: Readonly<GameState>;
  fighter: Readonly<FighterState>;
  airborne: boolean;
  isKo: boolean;
  taunting: boolean;
  /** 0..1 since taunt start */
  tauntProgress: number;
  hurt: boolean;
  /** 0..1 horizontal speed */
  speedNorm: number;
  /** Signed lateral velocity in rig space (-1..1) */
  strafe: number;
  /** 0..1..0 throw punch curve */
  throwPunch: number;
  /** 0..1 leap progress (0 when grounded) */
  jumpProg: number;
}

/**
 * "Ultimate ready" look for one warrior: when E is ready the rig's signal parts light up
 * (and may shift toward a tint), a pulsing floor ring + rotating "ULT READY" rune ring
 * appear at its feet, and themed motes swirl around it.
 */
export interface UltSignalStyle {
  /** Emissive glow of the signal parts */
  glow: string;
  /** Base-color shift of the signal parts (Witch's hat turns magenta) and how far (0..1) */
  tint?: string;
  tintMix?: number;
  /** Peak emissive intensity of the signal parts */
  glowIntensity?: number;
  /** Floor ring + rune text color */
  ring: string;
  /** Mote color */
  spark: string;
  /** Optional second mote color, alternating with spark (Witch: purple + gold) */
  spark2?: string;
  /** orbit: twinkling motes · rise: embers drifting up · crackle: flickering electric arcs */
  motion: 'orbit' | 'rise' | 'crackle';
  /** Top of the figurine (motes stay below it) */
  height?: number;
  /** Floating halo above the head at this height (God's Knight) */
  haloY?: number;
}

/** Collects the groups whose materials light up when E is ready (see ultPart) */
export function useUltParts(): RefObject<(Object3D | null)[]> {
  return useRef<(Object3D | null)[]>([]);
}

/** Callback ref registering a signal-part group at slot i */
export function ultPart(parts: RefObject<(Object3D | null)[]>, i: number) {
  return (el: Object3D | null) => {
    parts.current[i] = el;
  };
}

interface GlowEntry {
  material: MeshStandardMaterial;
  baseColor: Color;
  baseEmissive: Color;
  baseIntensity: number;
}

const ULT_SPARK_COUNT = 10;
const ULT_RING_RADIUS = 1.02;
let ultRuneTexture: CanvasTexture | null = null;

/** White "ULT READY ✦" rune ring on a transparent canvas, tinted per warrior by the material */
function getUltRuneTexture(): CanvasTexture {
  if (ultRuneTexture) return ultRuneTexture;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (g) {
    const c = size / 2;
    g.strokeStyle = '#ffffff';
    g.fillStyle = '#ffffff';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(c, c, c - 10, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.arc(c, c, c - 76, 0, Math.PI * 2);
    g.stroke();
    // Text runs around the band between the two circles
    g.font = '900 40px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const label = 'ULT READY ✦ ULT READY ✦ ULT READY ✦ ';
    const radius = c - 43;
    const chars = [...label];
    const step = (Math.PI * 2) / chars.length;
    chars.forEach((ch, i) => {
      g.save();
      g.translate(c, c);
      g.rotate(i * step);
      g.translate(0, -radius);
      g.fillText(ch, 0, 0);
      g.restore();
    });
  }
  ultRuneTexture = new CanvasTexture(canvas);
  ultRuneTexture.colorSpace = SRGBColorSpace;
  ultRuneTexture.anisotropy = 4;
  return ultRuneTexture;
}

/** Deterministic 0..1 hash for the electric-arc flicker */
function hash01(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface BaseTransform {
  position: Vector3;
  rotation: Euler;
}

interface FlashEntry {
  material: MeshStandardMaterial;
  baseColor: Color;
  baseEmissive: Color;
  baseIntensity: number;
}

const FLASH_COLOR = new Color('#ffffff');
const INK_FLASH_EMISSIVE = new Color('#d946ef');
const INK_FLASH_TINT = new Color('#3b0764');
const INK_SHEEN_DARK = new Color('#581c87');
const INK_SHEEN_MAGENTA = new Color('#d946ef');
const INK_BODY_TINT = new Color('#240a38');
const YARN_SLOW_TINT = new Color('#c084fc');
const MUD_SLOW_TINT = new Color('#6b4423');
const LANDING_SQUASH_SEC = 0.18;

/** What every warrior rig takes: the match, the fighter's team (colors, facing) and its fighter slot */
export interface RigProps {
  simulation: GameSimulation;
  team: Team;
  /** Index into `fighters` (defaults to `team`: a 1v1's slot is its team; a 2v2 adds slots 2 and 3) */
  slot?: FighterId;
}

export interface WarriorShellProps {
  simulation: GameSimulation;
  team: Team;
  /** Fighter slot this figurine draws (defaults to `team`, as in a 1v1) */
  slot?: FighterId;
  refs: RigRefs;
  /** Custom per-warrior animation (blinks, tentacles, wings, rays...) */
  animate?: (ctx: RigAnimContext) => void;
  shadowRadius?: number;
  /** "Ultimate ready" signal look + the parts that light up (see useUltParts / ultPart) */
  ultSignal?: UltSignalStyle;
  ultParts?: RefObject<(Object3D | null)[]>;
  children: ReactNode;
}

/**
 * Shared animated chassis for every 3D warrior figurine: pinned floor shadow,
 * team ring, leap beacon, elevation, squash & stretch, throw punch, leap pose,
 * taunt twirl, hit wobble + flash, KO flop, walk cycle and expression swaps.
 * Everything updates inside useFrame against refs (zero React re-renders).
 */
export function WarriorShell({
  simulation,
  team,
  slot = team,
  refs,
  animate,
  shadowRadius = 0.56,
  ultSignal,
  ultParts,
  children,
}: WarriorShellProps) {
  const palette = getTeamPalette(team);
  const rootRef = useRef<Group>(null);
  const shadowMeshRef = useRef<Mesh>(null);
  const shadowMatRef = useRef<MeshBasicMaterial>(null);
  const beaconRef = useRef<Mesh>(null);
  const elevatedRef = useRef<Group>(null);
  const bodyPivotRef = useRef<Group>(null);
  const stunRef = useRef<Group>(null);
  const stunFloorRef = useRef<Mesh>(null);
  const slowRef = useRef<Group>(null);
  const burnRef = useRef<Group>(null);
  const sosAllyStepAuraRef = useRef<QuickStepAuraHandle | null>(null);
  const inkBodyFxRef = useRef<WarriorInkBodyHandle | null>(null);
  const inkGroundFxRef = useRef<WarriorInkGroundHandle | null>(null);
  const allyStepAura = useContext(AllyStepAuraContext);
  const ultFloorRef = useRef<Group>(null);
  const ultPulseMatRef = useRef<MeshBasicMaterial>(null);
  const ultRuneRef = useRef<Mesh>(null);
  const ultRuneMatRef = useRef<MeshBasicMaterial>(null);
  const ultSparksRef = useRef<Group>(null);
  const ultSparkRefs = useRef<(Mesh | null)[]>([]);
  const ultHaloRef = useRef<Group>(null);
  const ultHaloMatRef = useRef<MeshBasicMaterial>(null);
  const ultAmtRef = useRef(0);
  const ultGlowRef = useRef<GlowEntry[]>([]);
  const ultGlowAppliedRef = useRef(false);
  const ultTint = useRef(new Color());
  const ultGlow = useRef(new Color());

  const baseRef = useRef(new Map<Object3D, BaseTransform>());
  const flashRef = useRef<FlashEntry[]>([]);
  const flashingRef = useRef(false);
  const inkFlashRef = useRef(0);
  const prevInkStacksRef = useRef(0);
  const inkBodyScaleRef = useRef(1);
  const inkMatDirtyRef = useRef(false);
  const inkSheenWorkRef = useRef(new Color());
  const lastTickRef = useRef(0);
  const hoverBlendRef = useRef(0);
  const hoverBallBaseRef = useRef<{ x: number; y: number; z: number } | null>(null);
  // Per-fighter phase offset so mirror-match idles don't move in lockstep
  const elapsedRef = useRef(slot * 1.7);
  const wasAirborneRef = useRef(false);
  const landingSquashRef = useRef(0);
  /** Eased extra body yaw for a caster turn-around pose (0 = facing the foe, PI = turned away) */
  const turnYawRef = useRef(0);
  const animateRef = useRef(animate);
  useEffect(() => {
    animateRef.current = animate;
  }, [animate]);

  const ctxRef = useRef<RigAnimContext>({
    t: 0,
    dt: 0,
    state: simulation.getState(),
    fighter: simulation.getState().fighters[slot],
    airborne: false,
    isKo: false,
    taunting: false,
    tauntProgress: 0,
    hurt: false,
    speedNorm: 0,
    strafe: 0,
    throwPunch: 0,
    jumpProg: 0,
  });

  // Capture rest poses and flashable materials once the figurine mounts
  useEffect(() => {
    const base = baseRef.current;
    base.clear();
    for (const key of RIG_REF_KEYS) {
      const obj = refs[key].current;
      if (obj) {
        base.set(obj, { position: obj.position.clone(), rotation: obj.rotation.clone() });
      }
    }

    const seen = new Set<MeshStandardMaterial>();
    const entries: FlashEntry[] = [];
    const collectFlashMaterials = (obj: Object3D) => {
      if (obj.userData?.skipHitFlash === true) return;
      const mat = (obj as Mesh).material;
      const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
      for (const m of mats) {
        if (m instanceof MeshStandardMaterial && !seen.has(m)) {
          seen.add(m);
          entries.push({
            material: m,
            baseColor: m.color.clone(),
            baseEmissive: m.emissive.clone(),
            baseIntensity: m.emissiveIntensity,
          });
        }
      }
      for (let i = 0; i < obj.children.length; i++) {
        collectFlashMaterials(obj.children[i]);
      }
    };
    if (bodyPivotRef.current) collectFlashMaterials(bodyPivotRef.current);
    flashRef.current = entries;

    // Signal parts: remember each material's resting color / glow to blend from
    const glow: GlowEntry[] = [];
    const glowSeen = new Set<MeshStandardMaterial>();
    for (const part of ultParts?.current ?? []) {
      part?.traverse((obj) => {
        const mat = (obj as Mesh).material;
        const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
        for (const m of mats) {
          if (m instanceof MeshStandardMaterial && !glowSeen.has(m)) {
            glowSeen.add(m);
            glow.push({
              material: m,
              baseColor: m.color.clone(),
              baseEmissive: m.emissive.clone(),
              baseIntensity: m.emissiveIntensity,
            });
          }
        }
      });
    }
    ultGlowRef.current = glow;
    ultGlowAppliedRef.current = false;
  }, [refs, team, ultParts]);

  const baseRotationY = team === 0 ? Math.PI : 0;

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    elapsedRef.current += delta;
    const t = elapsedRef.current;

    const state = simulation.getState();
    const fighter = state.fighters[slot];
    const root = rootRef.current;
    if (!fighter) return;
    if (!root) return;

    // Warrior Select: glide onto the showcase pedestal (presentation only). Blue's always stand on
    // the left and Red's on the right; a 2v2 team's two warriors share their team's pedestal.
    const stageBlend = turntable.blend;
    const hideForRandom = stageBlend > 0.001 && turntable.random[slot];
    root.visible = !hideForRandom;
    const selectHovered = stageBlend > 0.5 && turntable.hovered[slot] && !hideForRandom;
    let stageYaw = 0;
    if (stageBlend > 0.001) {
      const targetHover = turntable.hovered[slot] ? 1 : turntable.activeSlot === slot ? 0.28 : 0;
      hoverBlendRef.current += (targetHover - hoverBlendRef.current) * Math.min(1, delta * 10);
      const pose = stagePose(slot, state.fighters.length);
      const k = stageBlend * stageBlend * (3 - 2 * stageBlend);
      root.position.set(fighter.x + (pose.x - fighter.x) * k, STAGE_TOP_Y * k, fighter.z + (pose.z - fighter.z) * k);
      root.scale.setScalar((1 + (pose.scale - 1) * k) * (1 + hoverBlendRef.current * 0.1));
      stageYaw = pose.yawOffset * k;
    } else {
      hoverBlendRef.current = 0;
      root.position.set(fighter.x, 0, fighter.z);
      root.scale.setScalar(1);
    }

    const airborne = fighter.jumpTimer > 0 || fighter.y > 0.02;
    if (wasAirborneRef.current && !airborne) {
      landingSquashRef.current = LANDING_SQUASH_SEC;
    }
    wasAirborneRef.current = airborne;
    landingSquashRef.current = Math.max(0, landingSquashRef.current - delta);

    if (shadowMeshRef.current && shadowMatRef.current) {
      const heightRatio = Math.min(1, fighter.y / 3.2);
      const s = 1 - heightRatio * 0.62;
      shadowMeshRef.current.scale.set(s, s, 1);
      shadowMatRef.current.opacity = 0.44 * (1 - heightRatio * 0.55);
    }
    if (beaconRef.current) {
      beaconRef.current.visible = airborne;
      if (airborne) {
        const pulse = 1 + Math.sin(t * 16) * 0.08;
        beaconRef.current.scale.set(pulse, pulse, 1);
      }
    }

    // ---- Distinct CC indicators: true stun (golden electric stars + floor lock ring) vs slow (violet halo) ----
    const isKo = fighter.hp <= 0;
    const isStunned = fighter.statuses.stunned > 0 && !isKo;
    const slowedOnly = !isStunned && isSlowed(fighter) && !isKo;
    const scaleY = fighter.warriorId === 'demzo' ? siphonScale(fighter.siphonStacks) : 1;
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    const restarted =
      matchRestarted(lastTickRef.current, state.tick) ||
      (state.tick === 0 && lastTickRef.current > 0) ||
      (fighter.inkStacks === 0 && state.tick <= 1 && prevInkStacksRef.current > 0);
    lastTickRef.current = state.tick;
    if (restarted) {
      inkFlashRef.current = 0;
      prevInkStacksRef.current = fighter.inkStacks;
    }
    const targetBodyScale =
      fighter.warriorId === 'boar'
        ? isKo
          ? 1
          : boarSizeMult(fighter)
        : scaleY;
    inkBodyScaleRef.current += (targetBodyScale - inkBodyScaleRef.current) * Math.min(1, delta * 8);
    if (
      consumeInkHit(simulation, slot) ||
      fighter.inkStacks > prevInkStacksRef.current
    ) {
      if (!isKo && stageBlend <= 0.05) {
        inkFlashRef.current = INK_IMPACT_FLASH_SEC;
      }
    }
    prevInkStacksRef.current = fighter.inkStacks;
    if (inkFlashRef.current > 0) {
      inkFlashRef.current = Math.max(0, inkFlashRef.current - delta);
    }

    const stun = stunRef.current;
    if (stun) {
      stun.visible = isStunned;
      if (isStunned) {
        stun.rotation.y = t * 8.5;
        stun.position.y = 1.66 * scaleY + Math.sin(t * 10) * 0.045;
        const pulse = 1 + Math.sin(t * 16) * 0.08;
        stun.scale.set(pulse, pulse, pulse);
      }
    }
    const stunFloor = stunFloorRef.current;
    if (stunFloor) {
      stunFloor.visible = isStunned;
      if (isStunned) {
        const pulse = 1 + Math.sin(t * 14) * 0.07;
        stunFloor.scale.set(pulse, pulse, 1);
        stunFloor.rotation.z = -t * 3.2;
      }
    }
    const slow = slowRef.current;
    if (slow) {
      slow.visible = slowedOnly;
      if (slowedOnly) {
        slow.rotation.y = t * 2.4;
        slow.position.y = 1.56 * scaleY + Math.sin(t * 4.5) * 0.03;
      }
    }

    const burn = burnRef.current;
    if (burn) {
      const burning = fighter.hellfireBurnTimer > 0 && !isKo;
      burn.visible = burning;
      if (burning) {
        burn.rotation.y = t * 1.6;
        const pulse = 1 + Math.sin(t * 12) * 0.08;
        burn.scale.set(pulse, pulse, pulse);
      }
    }

    // ---- 2v2 Fastboy Active-SOS ally synergy: exact same Quick Step electric aura as Fastboy ----
    if (sosAllyStepAuraRef.current) {
      let allySosActive = false;
      if (!isKo && state.phase === 'playing' && state.fighters.length > 2 && fighter.warriorId !== 'fastboy') {
        for (let i = 0; i < state.fighters.length; i++) {
          const other = state.fighters[i];
          if (
            other.id !== fighter.id &&
            other.team === fighter.team &&
            other.warriorId === 'fastboy' &&
            other.hp > 0 &&
            other.speedOfSoundTimer > 0
          ) {
            allySosActive = true;
            break;
          }
        }
      }
      const allySosReady = allySosActive && (fighter.sosAllyQuickStepCooldown ?? 0) <= 1e-6;
      // Full Fastboy Quick Step bolts when ready; snaps off on blink and gently crackles while on 1.0s CD
      const targetAmt = allySosReady ? 1 : allySosActive ? 0.32 : 0;
      sosAllyStepAuraRef.current.step(
        t,
        delta,
        targetAmt,
        !allySosReady,
        gameSettings.getSnapshot().lessAnimation,
        scaleY,
      );
    }

    // ---- Shared state ----
    const speedNorm = !isStunned && fighter.moveSpeed > 0 ? Math.min(1, Math.abs(fighter.vx) / fighter.moveSpeed) : 0;
    // Rig faces +Z locally; team 0 is rotated by PI so its local +X is world -X
    const strafe = !isStunned && fighter.moveSpeed > 0 ? (fighter.vx / fighter.moveSpeed) * (team === 0 ? -1 : 1) : 0;
    const taunting = (fighter.tauntTimer > 0 || selectHovered) && !isKo && !isStunned;
    const tauntProgress = selectHovered
      ? (t * 0.85) % 1
      : taunting
        ? Math.min(1, Math.max(0, 1 - fighter.tauntTimer / STANDARD_TAUNT_DURATION_SEC))
        : 0;
    const hurt = fighter.hitFlashTimer > 0 && !isKo;
    const throwProg =
      !isStunned && fighter.throwAnimTimer > 0 ? fighter.throwAnimTimer / THROW_ANIM_DURATION_SEC : 0;
    const throwPunch = Math.sin(throwProg * Math.PI);
    // Caster turn-around pose (Fastboy's retired Fartboy used it; none does now): swing round to face his own baseline while it
    // lasts, then back. Turned away, a throw comes straight out of his backside: no arm swing (the
    // body still pumps with the throw)
    const turnTarget = !isKo && !isStunned && state.fighterHooks[slot]?.pose === 'turnAround' ? Math.PI : 0;
    turnYawRef.current += (turnTarget - turnYawRef.current) * Math.min(1, delta * 16);
    if (Math.abs(turnTarget - turnYawRef.current) < 1e-3) turnYawRef.current = turnTarget;
    const armPunch = turnYawRef.current > Math.PI / 2 ? 0 : throwPunch;
    const jumpProg =
      airborne && fighter.jumpDuration > 0
        ? 1 - fighter.jumpTimer / fighter.jumpDuration
        : 0;

    // ---- Elevation: jump height + stride bob + taunt hop ----
    const strideBob =
      !airborne && !isKo && !isStunned
        ? speedNorm > 0.06
          ? Math.abs(Math.sin(t * 16)) * 0.09 * speedNorm
          : Math.sin(t * 3.1 + team) * 0.022
        : 0;
    const tauntHop = taunting && !airborne ? Math.abs(Math.sin(t * 13)) * 0.14 : 0;
    if (elevatedRef.current) {
      elevatedRef.current.position.y = fighter.y + strideBob + tauntHop;
    }

    // ---- Body pivot: squash/stretch, bank, throw lean, leap flip, taunt twirl, stunned slump ----
    const body = bodyPivotRef.current;
    if (body) {
      if (isKo) {
        body.position.y = 0.2;
        body.rotation.set(-Math.PI * 0.44, baseRotationY, 0);
        body.scale.set(1, 1, 1);
      } else if (isStunned) {
        const dazePitch = 0.16 + Math.sin(t * 11) * 0.05;
        const dazeYaw = Math.cos(t * 6.5) * 0.1;
        const dazeRoll = Math.sin(t * 7.5) * 0.15;
        const hitWobble = hurt ? Math.sin(fighter.hitFlashTimer * 45) * 0.14 : 0;
        const showcaseYaw = stageYaw + turntable.yaw[slot];
        body.position.y = -0.04;
        body.rotation.set(dazePitch + hitWobble, baseRotationY + dazeYaw + showcaseYaw, dazeRoll);
        body.scale.set(1.04, 0.94, 1.04);
      } else {
        const jumpPitch = airborne && jumpProg > 0 ? Math.sin(jumpProg * Math.PI * 2) * -0.28 : 0;
        const tauntSpin = taunting
          ? Math.sin(Math.min(1, tauntProgress / 0.42) * Math.PI * 0.5) * Math.PI * 2
          : 0;
        const hitWobble = hurt ? Math.sin(fighter.hitFlashTimer * 45) * 0.18 : 0;
        // Lean the top of the figurine into the strafe direction
        const bank = -strafe * 0.18;

        let sxz = 1;
        let sy = 1;
        if (landingSquashRef.current > 0) {
          const s = Math.sin((landingSquashRef.current / LANDING_SQUASH_SEC) * Math.PI) * 0.18;
          sxz = 1 + s;
          sy = 1 - s * 0.85;
        } else if (airborne) {
          const stretch = Math.min(0.12, fighter.y * 0.04);
          sxz = 1 - stretch * 0.55;
          sy = 1 + stretch;
        } else if (throwPunch > 0.01) {
          sxz = 1 + throwPunch * 0.08;
          sy = 1 - throwPunch * 0.06;
        }

        const showcaseYaw = stageYaw + turntable.yaw[slot];
        body.position.y = 0;
        body.rotation.set(
          throwPunch * 0.28 + jumpPitch + hitWobble,
          baseRotationY + tauntSpin + showcaseYaw + turnYawRef.current,
          bank,
        );
        body.scale.set(sxz, sy, sxz);
      }
    }

    const base = baseRef.current;

    // ---- Head ----
    const head = refs.head.current;
    const headBase = head && base.get(head);
    if (head && headBase) {
      if (isStunned) {
        head.rotation.set(
          headBase.rotation.x + 0.24,
          headBase.rotation.y + Math.cos(t * 7.5) * 0.2,
          headBase.rotation.z + Math.sin(t * 9.5) * 0.24,
        );
      } else {
        const tilt = taunting ? Math.sin(t * 14) * 0.18 : Math.sin(t * 2.5 + team) * 0.04;
        head.rotation.set(
          headBase.rotation.x + (airborne ? -0.18 : 0) + (isKo ? 0.25 : 0),
          headBase.rotation.y,
          headBase.rotation.z + tilt,
        );
      }
    }

    // ---- Ears ----
    const earWiggle = isStunned ? Math.sin(t * 16) * 0.12 : taunting ? Math.sin(t * 24) * 0.24 : Math.sin(t * 3.8) * 0.05;
    const earBack = isStunned ? -0.35 : airborne ? -0.22 : hurt ? -0.3 : 0;
    for (const [ref, side] of [
      [refs.earL, 1],
      [refs.earR, -1],
    ] as const) {
      const ear = ref.current;
      const b = ear && base.get(ear);
      if (ear && b) {
        ear.rotation.set(b.rotation.x + earBack, b.rotation.y, b.rotation.z + side * earWiggle);
      }
    }

    // ---- Arms (armR = throwing arm on +X) ----
    const punchAngle = armPunch * 1.35;
    for (const [ref, side] of [
      [refs.armR, 1],
      [refs.armL, -1],
    ] as const) {
      const arm = ref.current;
      const b = arm && base.get(arm);
      if (!arm || !b) continue;
      let dx = 0;
      let out = 0;
      if (isKo) {
        dx = -0.4;
        out = 0.9;
      } else if (isStunned) {
        dx = -0.22 + Math.sin(t * 8 + side) * 0.08;
        out = 0.55;
      } else if (airborne) {
        dx = -0.6;
        out = 0.22;
      } else if (taunting) {
        if (side === 1) {
          dx = -1.9 + Math.sin(t * 18) * 0.35;
          out = 0.15 + Math.cos(t * 18) * 0.25;
        } else {
          dx = -0.1;
          out = -0.05;
        }
      } else {
        const isThrowArm = (fighter.throwHand === 1) === (side === 1);
        const runSwing = Math.sin(t * 14) * 0.32 * speedNorm * side;
        dx = isThrowArm && armPunch > 0.01 ? -punchAngle : runSwing;
        out = hurt ? 0.35 : 0;
      }
      arm.rotation.set(b.rotation.x + dx, b.rotation.y, b.rotation.z + out * side);
    }

    // ---- Legs / feet: walk cycle, mid-air tuck, immobilized on stun ----
    const walk = Math.sin(t * 16) * 0.42 * speedNorm;
    for (const [ref, phase] of [
      [refs.footL, 1],
      [refs.footR, -1],
    ] as const) {
      const foot = ref.current;
      const b = foot && base.get(foot);
      if (!foot || !b) continue;
      if (isKo) {
        foot.rotation.set(b.rotation.x - 0.3, b.rotation.y, b.rotation.z);
        foot.position.copy(b.position);
      } else if (isStunned) {
        foot.rotation.copy(b.rotation);
        foot.position.copy(b.position);
      } else if (airborne) {
        foot.rotation.set(b.rotation.x + 0.55, b.rotation.y, b.rotation.z);
        foot.position.set(b.position.x, b.position.y + 0.07, b.position.z);
      } else {
        const swing = walk * phase;
        foot.rotation.set(b.rotation.x + swing, b.rotation.y, b.rotation.z);
        foot.position.set(b.position.x, b.position.y + Math.max(0, swing) * 0.14, b.position.z);
      }
    }

    // ---- Tail ----
    const tail = refs.tail.current;
    const tailBase = tail && base.get(tail);
    if (tail && tailBase) {
      const wagSpeed = taunting ? 16 : 4.6 + speedNorm * 5;
      const wagAmp = taunting ? 0.55 : 0.3;
      tail.rotation.set(
        tailBase.rotation.x + Math.cos(t * 3.2) * 0.08 - (airborne ? 0.35 : 0),
        tailBase.rotation.y,
        tailBase.rotation.z + Math.sin(t * wagSpeed + team) * wagAmp,
      );
    }

    // ---- Held ball when a throw is ready (or juggled/hovered on Warrior Select) ----
    const held = refs.heldBall.current;
    if (held) {
      if (!hoverBallBaseRef.current) {
        hoverBallBaseRef.current = { x: held.position.x, y: held.position.y, z: held.position.z };
      }
      const basePos = hoverBallBaseRef.current;
      if (selectHovered) {
        held.visible = true;
        held.position.set(
          basePos.x + Math.sin(t * 7) * 0.06,
          basePos.y + Math.abs(Math.sin(t * 9)) * 0.18 + 0.06,
          basePos.z + Math.cos(t * 7) * 0.06,
        );
        held.rotation.y = t * 6;
      } else {
        held.position.set(basePos.x, basePos.y, basePos.z);
        held.rotation.y = 0;
        const ready = fighter.throwAnimTimer <= 0.02;
        held.visible = !isKo && !isStunned && state.status === 'playing' && ready;
      }
    }

    // ---- Expression swaps ----
    if (refs.face.current) refs.face.current.visible = !isKo && !((hurt || isStunned) && refs.faceHurt.current);
    if (refs.faceHurt.current) refs.faceHurt.current.visible = (hurt || isStunned) && !isKo;
    if (refs.faceKo.current) refs.faceKo.current.visible = isKo;

    // ---- Hit flash & under-the-ink sheen across every lit material ----
    const inkFlashActive = inkFlashRef.current > 0 && !isKo && stageBlend <= 0.05;
    const showInkSheen = !isKo && stageBlend <= 0.05 && fighter.inkStacks > 0;
    const inkSheen = showInkSheen ? inkBodySheen(fighter.inkStacks, t, lessAnim) : null;

    if (inkFlashActive) {
      const k = Math.min(1, inkFlashRef.current / INK_IMPACT_FLASH_SEC);
      for (const e of flashRef.current) {
        e.material.emissive.copy(e.baseEmissive).lerp(INK_FLASH_EMISSIVE, 0.92 * k);
        e.material.emissiveIntensity = e.baseIntensity + (1.35 - e.baseIntensity) * k;
      }
      flashingRef.current = true;
      inkMatDirtyRef.current = true;
    } else if (hurt) {
      const k = Math.min(1, fighter.hitFlashTimer / 0.12);
      for (const e of flashRef.current) {
        e.material.emissive.copy(FLASH_COLOR);
        e.material.emissiveIntensity = 0.85 * k;
      }
      flashingRef.current = true;
    } else if (inkSheen) {
      const sheenColor = inkSheenWorkRef.current.copy(INK_SHEEN_DARK).lerp(INK_SHEEN_MAGENTA, inkSheen.magentaShift);
      for (const e of flashRef.current) {
        e.material.emissive.copy(e.baseEmissive).lerp(sheenColor, inkSheen.emissiveMix);
        e.material.emissiveIntensity = Math.max(e.baseIntensity, inkSheen.emissiveIntensity);
      }
      flashingRef.current = false;
      inkMatDirtyRef.current = true;
    } else if (flashingRef.current || inkMatDirtyRef.current) {
      for (const e of flashRef.current) {
        e.material.emissive.copy(e.baseEmissive);
        e.material.emissiveIntensity = e.baseIntensity;
      }
      flashingRef.current = false;
      inkMatDirtyRef.current = false;
    }

    const yarnTint = fighter.yarnTangled && isSlowed(fighter);
    const mudTint = fighter.inMudPuddle && isSlowed(fighter);
    const inkFlashTintK = inkFlashActive ? Math.min(1, inkFlashRef.current / INK_IMPACT_FLASH_SEC) * 0.34 : 0;
    for (const e of flashRef.current) {
      e.material.color.copy(e.baseColor);
      if (inkSheen) e.material.color.lerp(INK_BODY_TINT, inkSheen.colorTintMix);
      if (inkFlashTintK > 0) e.material.color.lerp(INK_FLASH_TINT, inkFlashTintK);
      if (yarnTint) e.material.color.lerp(YARN_SLOW_TINT, 0.14);
      if (mudTint) e.material.color.lerp(MUD_SLOW_TINT, 0.22);
    }

    // ---- Step stack-scaling body & ground ink visual effects ----
    const hideInk = stageBlend > 0.05;
    inkBodyFxRef.current?.step(fighter, inkBodyScaleRef.current, isKo, hideInk, t, delta, lessAnim, restarted);
    inkGroundFxRef.current?.step(fighter, inkBodyScaleRef.current, isKo, hideInk, t, delta, lessAnim, restarted);

    // ---- Ultimate ready: glowing parts, floor ring + rune ring, motes, halo ----
    if (ultSignal) {
      const live = state.phase === 'playing' || state.phase === 'countdown';
      const ready = live && !isKo && showsUltReady(fighter, state);
      ultAmtRef.current += ((ready ? 1 : 0) - ultAmtRef.current) * Math.min(1, delta * 6);
      const amt = ultAmtRef.current < 0.01 && !ready ? 0 : ultAmtRef.current;
      const pulse = 0.5 + Math.sin(t * 4.2) * 0.5;

      const floor = ultFloorRef.current;
      if (floor) {
        floor.visible = amt > 0.01;
        if (floor.visible) {
          const s = 0.92 + amt * 0.08 + pulse * 0.05;
          floor.scale.set(s, s, 1);
          if (ultPulseMatRef.current) ultPulseMatRef.current.opacity = amt * (0.45 + pulse * 0.4);
          if (ultRuneRef.current) ultRuneRef.current.rotation.z = t * 0.55;
          if (ultRuneMatRef.current) ultRuneMatRef.current.opacity = amt * (0.55 + pulse * 0.3);
        }
      }

      const sparks = ultSparksRef.current;
      if (sparks) {
        sparks.visible = amt > 0.01;
        if (sparks.visible) {
          const height = ultSignal.height ?? 1.3;
          ultSparkRefs.current.forEach((m, i) => {
            if (!m) return;
            const phase = (i / ULT_SPARK_COUNT) * Math.PI * 2;
            if (ultSignal.motion === 'rise') {
              const p = (t * 0.55 + i / ULT_SPARK_COUNT) % 1;
              const r = 0.3 + hash01(i, 1) * 0.32;
              const a = phase + t * 0.4;
              m.position.set(Math.cos(a) * r, 0.15 + p * height, Math.sin(a) * r);
              m.scale.setScalar(amt * (1 - p) * (0.8 + hash01(i, 2) * 0.6));
            } else if (ultSignal.motion === 'crackle') {
              const slot = Math.floor(t * 11 + i * 0.37);
              const on = hash01(i, slot) > 0.45;
              const a = hash01(i * 3, slot) * Math.PI * 2;
              const r = 0.32 + hash01(i * 5, slot) * 0.25;
              m.visible = on;
              m.position.set(Math.cos(a) * r, 0.3 + hash01(i * 7, slot) * height * 0.8, Math.sin(a) * r);
              m.rotation.set(hash01(i, slot + 1) * 3, a, hash01(i * 11, slot) * 3);
              m.scale.set(amt, amt * (0.7 + hash01(i, slot + 2)), amt);
            } else {
              const a = phase + t * 1.5;
              const r = 0.55 + Math.sin(t * 2 + i) * 0.08;
              m.position.set(Math.cos(a) * r, 0.25 + (i % 5) * (height / 5.5) + Math.sin(t * 2.4 + i) * 0.07, Math.sin(a) * r);
              m.rotation.set(t * 2 + i, t * 3, 0);
              m.scale.setScalar(amt * (0.7 + Math.sin(t * 9 + i * 1.7) * 0.35));
            }
          });
        }
      }

      const halo = ultHaloRef.current;
      if (halo) {
        halo.visible = amt > 0.01;
        if (halo.visible) {
          halo.position.y = (ultSignal.haloY ?? 1.6) + Math.sin(t * 2.6) * 0.035;
          halo.rotation.y = t * 0.8;
          halo.scale.setScalar(0.6 + amt * 0.4);
          if (ultHaloMatRef.current) ultHaloMatRef.current.opacity = amt * (0.75 + pulse * 0.25);
        }
      }

      // Signal parts (the hit flash and ink impact flash own the emissive while they play)
      if (!hurt && inkFlashRef.current <= 0 && (amt > 0 || ultGlowAppliedRef.current)) {
        ultTint.current.set(ultSignal.tint ?? ultSignal.glow);
        ultGlow.current.set(ultSignal.glow);
        const mix = amt * (ultSignal.tintMix ?? 0);
        const peak = ultSignal.glowIntensity ?? 1.1;
        for (const e of ultGlowRef.current) {
          e.material.color.copy(e.baseColor).lerp(ultTint.current, mix);
          e.material.emissive.copy(e.baseEmissive).lerp(ultGlow.current, amt);
          e.material.emissiveIntensity = e.baseIntensity + (peak * (0.7 + pulse * 0.45) - e.baseIntensity) * amt;
        }
        ultGlowAppliedRef.current = amt > 0;
      }
    }

    // ---- Per-warrior flourishes ----
    const fn = animateRef.current;
    if (fn) {
      const ctx = ctxRef.current;
      ctx.t = t;
      ctx.dt = delta;
      ctx.state = state;
      ctx.fighter = fighter;
      ctx.airborne = airborne;
      ctx.isKo = isKo;
      ctx.taunting = taunting;
      ctx.tauntProgress = tauntProgress;
      ctx.hurt = hurt;
      ctx.speedNorm = speedNorm;
      ctx.strafe = strafe;
      ctx.throwPunch = armPunch;
      ctx.jumpProg = jumpProg;
      fn(ctx);
    }
  });

  return (
    <group ref={rootRef} position={[0, 0, team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z]}>
      <mesh ref={shadowMeshRef} position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[shadowRadius, 32]} />
        <meshBasicMaterial ref={shadowMatRef} color="#0a121c" transparent opacity={0.44} depthWrite={false} />
      </mesh>

      <WarriorInkGroundFx handleRef={inkGroundFxRef} shadowRadius={shadowRadius} />

      <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[shadowRadius - 0.04, shadowRadius + 0.09, 40]} />
        <meshStandardMaterial
          color={palette.light}
          emissive={palette.glow}
          emissiveIntensity={1.25}
          roughness={0.28}
        />
      </mesh>

      <mesh ref={beaconRef} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[shadowRadius + 0.12, shadowRadius + 0.24, 40]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#f59e0b"
          emissiveIntensity={1.6}
          transparent
          opacity={0.85}
          roughness={0.2}
        />
      </mesh>

      <mesh ref={stunFloorRef} position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[shadowRadius + 0.08, shadowRadius + 0.22, 6]} />
        <meshBasicMaterial
          color="#facc15"
          transparent
          opacity={0.88}
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      {ultSignal && (
        <group ref={ultFloorRef} position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <mesh>
            <ringGeometry args={[shadowRadius + 0.1, shadowRadius + 0.2, 48]} />
            <meshBasicMaterial
              ref={ultPulseMatRef}
              color={ultSignal.ring}
              transparent
              opacity={0}
              depthWrite={false}
              blending={AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
          <mesh ref={ultRuneRef} position={[0, 0, 0.002]}>
            <planeGeometry args={[ULT_RING_RADIUS * 2, ULT_RING_RADIUS * 2]} />
            <meshBasicMaterial
              ref={ultRuneMatRef}
              map={getUltRuneTexture()}
              color={ultSignal.ring}
              transparent
              opacity={0}
              depthWrite={false}
              blending={AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}

      <group ref={elevatedRef}>
        <group ref={bodyPivotRef} rotation={[0, baseRotationY, 0]}>
          {children}
          <WarriorInkBodyFx handleRef={inkBodyFxRef} />
        </group>
        {ultSignal && (
          <group ref={ultSparksRef} visible={false}>
            {Array.from({ length: ULT_SPARK_COUNT }).map((_, i) => (
              <mesh
                key={i}
                ref={(el) => {
                  ultSparkRefs.current[i] = el;
                }}
              >
                {ultSignal.motion === 'crackle' ? (
                  <boxGeometry args={[0.018, 0.2, 0.018]} />
                ) : (
                  <octahedronGeometry args={[ultSignal.motion === 'rise' ? 0.035 : 0.045, 0]} />
                )}
                <meshBasicMaterial color={i % 2 === 1 && ultSignal.spark2 ? ultSignal.spark2 : ultSignal.spark} transparent opacity={0.95} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
              </mesh>
            ))}
          </group>
        )}
        {ultSignal?.haloY !== undefined && (
          <group ref={ultHaloRef} visible={false}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.27, 0.035, 10, 40]} />
              <meshBasicMaterial ref={ultHaloMatRef} color={ultSignal.glow} transparent opacity={0} depthWrite={false} toneMapped={false} side={DoubleSide} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.27, 0.08, 8, 40]} />
              <meshBasicMaterial color={ultSignal.glow} transparent opacity={0.22} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
            </mesh>
          </group>
        )}
        <group ref={stunRef} position={[0, 1.66, 0]} visible={false}>
          {[0, 1, 2, 3].map((i) => {
            const angle = (i / 4) * Math.PI * 2;
            return (
              <mesh
                key={i}
                position={[Math.cos(angle) * 0.4, (i % 2 === 0 ? 0.04 : -0.04), Math.sin(angle) * 0.4]}
                rotation={[0.45, angle, 0.35]}
              >
                <octahedronGeometry args={[0.09, 0]} />
                <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={2.0} />
              </mesh>
            );
          })}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.4, 0.02, 8, 36]} />
            <meshBasicMaterial color="#fde047" transparent opacity={0.92} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
          </mesh>
          <mesh rotation={[Math.PI / 2 + 0.24, 0, 0.24]}>
            <torusGeometry args={[0.37, 0.015, 8, 32]} />
            <meshBasicMaterial color="#e879f9" transparent opacity={0.85} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
          </mesh>
        </group>
        {allyStepAura && <QuickStepAuraFx handleRef={sosAllyStepAuraRef} />}
        <group ref={slowRef} position={[0, 1.56, 0]} visible={false}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.32, 0.014, 6, 32]} />
            <meshBasicMaterial color="#a78bfa" transparent opacity={0.55} depthWrite={false} />
          </mesh>
        </group>
        <group ref={burnRef} position={[0, 0.08, 0]} visible={false}>
          {[
            { x: 0, y: 0.52, z: 0, size: 0.24 },
            { x: -0.29, y: 0.36, z: 0.08, size: 0.18 },
            { x: 0.28, y: 0.42, z: -0.04, size: 0.2 },
          ].map((flame, i) => (
            <group key={i} position={[flame.x, flame.y, flame.z]}>
              <mesh>
                <coneGeometry args={[flame.size, flame.size * 2.4, 7]} />
                <meshBasicMaterial
                  color={i === 0 ? '#f97316' : '#dc2626'}
                  transparent
                  opacity={0.78}
                  depthWrite={false}
                  blending={AdditiveBlending}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[0, -0.08, 0.015]} scale={[0.52, 0.7, 0.52]}>
                <coneGeometry args={[flame.size * 0.64, flame.size * 1.55, 7]} />
                <meshBasicMaterial
                  color="#fef08a"
                  transparent
                  opacity={0.78}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
