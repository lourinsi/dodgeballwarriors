import { createRef, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Color,
  Euler,
  MeshStandardMaterial,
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
import type { FighterState, Team } from '../../engine/types';
import { STANDARD_TAUNT_DURATION_SEC } from '../../engine/warriors/standardKit';
import { turntable } from '../turntable';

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

interface BaseTransform {
  position: Vector3;
  rotation: Euler;
}

interface FlashEntry {
  material: MeshStandardMaterial;
  baseEmissive: Color;
  baseIntensity: number;
}

const FLASH_COLOR = new Color('#ffffff');
const LANDING_SQUASH_SEC = 0.18;

export interface WarriorShellProps {
  simulation: GameSimulation;
  team: Team;
  refs: RigRefs;
  /** Custom per-warrior animation (blinks, tentacles, wings, rays...) */
  animate?: (ctx: RigAnimContext) => void;
  shadowRadius?: number;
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
  refs,
  animate,
  shadowRadius = 0.56,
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

  const baseRef = useRef(new Map<Object3D, BaseTransform>());
  const flashRef = useRef<FlashEntry[]>([]);
  const flashingRef = useRef(false);
  // Per-team phase offset so mirror-match idles don't move in lockstep
  const elapsedRef = useRef(team * 1.7);
  const wasAirborneRef = useRef(false);
  const landingSquashRef = useRef(0);
  const animateRef = useRef(animate);
  useEffect(() => {
    animateRef.current = animate;
  }, [animate]);

  const ctxRef = useRef<RigAnimContext>({
    t: 0,
    dt: 0,
    fighter: simulation.getState().fighters[team],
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
    bodyPivotRef.current?.traverse((obj) => {
      const mat = (obj as Mesh).material;
      const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
      for (const m of mats) {
        if (m instanceof MeshStandardMaterial && !seen.has(m)) {
          seen.add(m);
          entries.push({
            material: m,
            baseEmissive: m.emissive.clone(),
            baseIntensity: m.emissiveIntensity,
          });
        }
      }
    });
    flashRef.current = entries;
  }, [refs, team]);

  const baseRotationY = team === 0 ? Math.PI : 0;

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    elapsedRef.current += delta;
    const t = elapsedRef.current;

    const state = simulation.getState();
    const fighter = state.fighters[team];
    const root = rootRef.current;
    if (!root) return;

    root.position.set(fighter.x, 0, fighter.z);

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

    // ---- Dizzy stars while slowed (Homing Ball / God's Hand / blocked slap) ----
    const stun = stunRef.current;
    if (stun) {
      const slowed = fighter.statuses.slowed > 0 && fighter.hp > 0;
      stun.visible = slowed;
      if (slowed) {
        stun.rotation.y = t * 5.5;
        stun.position.y = 1.62 * (fighter.warriorId === 'demzo' ? 1 + fighter.siphonStacks * 0.08 : 1) + Math.sin(t * 7) * 0.04;
      }
    }

    // ---- Shared state ----
    const isKo = fighter.hp <= 0;
    const speedNorm = Math.min(1, Math.abs(fighter.vx) / fighter.moveSpeed);
    // Rig faces +Z locally; team 0 is rotated by PI so its local +X is world -X
    const strafe = (fighter.vx / fighter.moveSpeed) * (team === 0 ? -1 : 1);
    const taunting = fighter.tauntTimer > 0 && !isKo;
    const tauntProgress = taunting
      ? Math.min(1, Math.max(0, 1 - fighter.tauntTimer / STANDARD_TAUNT_DURATION_SEC))
      : 0;
    const hurt = fighter.hitFlashTimer > 0 && !isKo;
    const throwProg =
      fighter.throwAnimTimer > 0 ? fighter.throwAnimTimer / THROW_ANIM_DURATION_SEC : 0;
    const throwPunch = Math.sin(throwProg * Math.PI);
    const jumpProg =
      airborne && fighter.jumpDuration > 0
        ? 1 - fighter.jumpTimer / fighter.jumpDuration
        : 0;

    // ---- Elevation: jump height + stride bob + taunt hop ----
    const strideBob =
      !airborne && !isKo
        ? speedNorm > 0.06
          ? Math.abs(Math.sin(t * 16)) * 0.09 * speedNorm
          : Math.sin(t * 3.1 + team) * 0.022
        : 0;
    const tauntHop = taunting && !airborne ? Math.abs(Math.sin(t * 13)) * 0.14 : 0;
    if (elevatedRef.current) {
      elevatedRef.current.position.y = fighter.y + strideBob + tauntHop;
    }

    // ---- Body pivot: squash/stretch, bank, throw lean, leap flip, taunt twirl ----
    const body = bodyPivotRef.current;
    if (body) {
      if (isKo) {
        body.position.y = 0.2;
        body.rotation.set(-Math.PI * 0.44, baseRotationY, 0);
        body.scale.set(1, 1, 1);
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

        const showcaseYaw = turntable.team === team ? turntable.yaw : 0;
        body.position.y = 0;
        body.rotation.set(
          throwPunch * 0.28 + jumpPitch + hitWobble,
          baseRotationY + tauntSpin + showcaseYaw,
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
      const tilt = taunting ? Math.sin(t * 14) * 0.18 : Math.sin(t * 2.5 + team) * 0.04;
      head.rotation.set(
        headBase.rotation.x + (airborne ? -0.18 : 0) + (isKo ? 0.25 : 0),
        headBase.rotation.y,
        headBase.rotation.z + tilt,
      );
    }

    // ---- Ears ----
    const earWiggle = taunting ? Math.sin(t * 24) * 0.24 : Math.sin(t * 3.8) * 0.05;
    const earBack = airborne ? -0.22 : hurt ? -0.3 : 0;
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
    const punchAngle = throwPunch * 1.35;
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
        dx = isThrowArm && throwPunch > 0.01 ? -punchAngle : runSwing;
        out = hurt ? 0.35 : 0;
      }
      arm.rotation.set(b.rotation.x + dx, b.rotation.y, b.rotation.z + out * side);
    }

    // ---- Legs / feet: walk cycle, mid-air tuck ----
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

    // ---- Held ball when a throw is ready ----
    const held = refs.heldBall.current;
    if (held) {
      const ready = fighter.throwAnimTimer <= 0.02;
      held.visible = !isKo && state.status === 'playing' && ready;
    }

    // ---- Expression swaps ----
    if (refs.face.current) refs.face.current.visible = !isKo && !(hurt && refs.faceHurt.current);
    if (refs.faceHurt.current) refs.faceHurt.current.visible = hurt;
    if (refs.faceKo.current) refs.faceKo.current.visible = isKo;

    // ---- Hit flash across every lit material ----
    if (hurt) {
      const k = Math.min(1, fighter.hitFlashTimer / 0.12);
      for (const e of flashRef.current) {
        e.material.emissive.copy(FLASH_COLOR);
        e.material.emissiveIntensity = 0.85 * k;
      }
      flashingRef.current = true;
    } else if (flashingRef.current) {
      for (const e of flashRef.current) {
        e.material.emissive.copy(e.baseEmissive);
        e.material.emissiveIntensity = e.baseIntensity;
      }
      flashingRef.current = false;
    }

    // ---- Per-warrior flourishes ----
    const fn = animateRef.current;
    if (fn) {
      const ctx = ctxRef.current;
      ctx.t = t;
      ctx.dt = delta;
      ctx.fighter = fighter;
      ctx.airborne = airborne;
      ctx.isKo = isKo;
      ctx.taunting = taunting;
      ctx.tauntProgress = tauntProgress;
      ctx.hurt = hurt;
      ctx.speedNorm = speedNorm;
      ctx.strafe = strafe;
      ctx.throwPunch = throwPunch;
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

      <group ref={elevatedRef}>
        <group ref={bodyPivotRef} rotation={[0, baseRotationY, 0]}>
          {children}
        </group>
        <group ref={stunRef} position={[0, 1.62, 0]} visible={false}>
          {[0, 1, 2].map((i) => (
            <mesh
              key={i}
              position={[Math.cos((i / 3) * Math.PI * 2) * 0.36, 0, Math.sin((i / 3) * Math.PI * 2) * 0.36]}
              rotation={[0.4, (i / 3) * Math.PI * 2, 0]}
            >
              <octahedronGeometry args={[0.075, 0]} />
              <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.4} />
            </mesh>
          ))}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.36, 0.012, 6, 32]} />
            <meshBasicMaterial color="#c4b5fd" transparent opacity={0.6} depthWrite={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
