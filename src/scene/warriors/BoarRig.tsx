import { useCallback, useRef } from 'react';
import type { Group, Mesh, MeshStandardMaterial } from 'three';
import { getTeamPalette } from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { HideState, Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, useRigRefs, type RigAnimContext } from './rigKit';
import { Blob, Capsule, Chain, Cloth, Cone, Cylinder, KoEye, SquintEye, Torus, Wrap } from './rigParts';

const FUR = '#a8703f';
const FUR_DARK = '#7a4b25';
const BELLY = '#f2d98a';
const SNOUT = '#b48cd0';
const HORN = '#86c98f';
const IRON = '#7c8594';
const IRON_DARK = '#4b5260';

/** Iron Hide shell centre (rig space) and the floor relative to it */
const SHELL_Y = 0.72;
const GROUND_Y = -SHELL_Y;
const PLATES: readonly { pos: [number, number, number]; rot: [number, number, number] }[] = [
  [0.5, 0.25, 0.4], [-0.5, 0.3, 0.4], [0.62, -0.2, 0.2], [-0.62, -0.25, 0.25],
  [0.2, 0.62, 0.35], [-0.25, 0.6, 0.38], [0.15, -0.58, 0.45], [-0.2, -0.55, 0.42],
  [0, 0.05, 0.62], [0.35, 0.05, -0.55], [-0.35, 0.1, -0.55],
].map(([x, y, z]) => ({
  pos: [x * 0.66, y * 0.78, z * 0.6] as [number, number, number],
  rot: [x * 2, y * 2, z] as [number, number, number],
}));

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutBack(u: number): number {
  const c = 1.70158;
  const x = u - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
}

/** Chunky armored boar-bear: green horns, purple snout, tusks, iron pauldrons & gauntlets */
export function BoarRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const cloth = getTeamPalette(team).primary;
  const clothDark = getTeamPalette(team).dark;

  // Iron Hide shell: plates fly up from the ground and lock on (on), slump into
  // the mud (off), or burst apart (break). Driven imperatively, zero re-renders.
  const shellRef = useRef<Group>(null);
  const domeRef = useRef<Mesh>(null);
  const domeMatRef = useRef<MeshStandardMaterial>(null);
  const plateRefs = useRef<(Mesh | null)[]>([]);
  const fx = useRef<{ prev: HideState | null; kind: 'on' | 'off' | 'shatter' | null; t: number }>({
    prev: null,
    kind: null,
    t: 0,
  });

  const animate = useCallback(
    (ctx: RigAnimContext) => {
      const shell = shellRef.current;
      const dome = domeRef.current;
      const domeMat = domeMatRef.current;
      if (!shell || !dome || !domeMat) return;

      const state = ctx.isKo ? 'off' : ctx.fighter.hideState;
      const f = fx.current;
      if (f.prev === null) {
        f.prev = state;
      } else if (state !== f.prev) {
        f.kind = state === 'up' ? 'on' : state === 'broken' ? 'shatter' : f.prev === 'up' ? 'off' : null;
        f.t = 0;
        f.prev = state;
      }
      f.t += ctx.dt;

      const dur = f.kind === 'on' ? 0.55 : f.kind === 'off' ? 0.45 : f.kind === 'shatter' ? 0.75 : 0;
      const animating = f.kind !== null && f.t < dur;
      if (!animating) f.kind = null;

      shell.visible = state === 'up' || animating;
      if (!shell.visible) return;

      // ---- Dome (translucent mud skin) ----
      let domeScale = 1;
      let domeOpacity = 0.38;
      if (f.kind === 'on') {
        const u = clamp01((f.t - 0.12) / 0.38);
        domeScale = easeOutBack(u);
        domeOpacity = 0.38 * u;
      } else if (f.kind === 'off') {
        const u = clamp01(f.t / 0.3);
        domeScale = 1 - u * 0.6;
        domeOpacity = 0.38 * (1 - u);
      } else if (f.kind === 'shatter') {
        const u = clamp01(f.t / 0.16);
        domeScale = 1 + u * 0.3;
        domeOpacity = 0.6 * (1 - u);
      }
      const breathe = 1 + Math.sin(ctx.t * 4.2) * 0.012;
      dome.visible = domeOpacity > 0.01;
      dome.scale.set(0.66 * domeScale * breathe, 0.78 * domeScale * breathe, 0.6 * domeScale * breathe);
      domeMat.opacity = domeOpacity;
      // Bright steel glint as the armor locks on
      domeMat.emissiveIntensity = f.kind === 'on' ? Math.max(0, 1 - Math.abs(f.t - 0.45) / 0.12) * 0.9 : 0;

      // ---- Plates ----
      for (let i = 0; i < PLATES.length; i++) {
        const m = plateRefs.current[i];
        if (!m) continue;
        const [px, py, pz] = PLATES[i].pos;
        const [rx, ry, rz] = PLATES[i].rot;
        if (f.kind === 'on') {
          // Rise out of the ground in a quick stagger and slam onto the body
          const u = clamp01((f.t - i * 0.025) / 0.32);
          const e = easeOutBack(u);
          m.visible = u > 0;
          m.position.set(px * (1.9 - 0.9 * e), GROUND_Y + (py - GROUND_Y) * e, pz * (1.9 - 0.9 * e));
          m.rotation.set(rx + (1 - u) * 5, ry + (1 - u) * 3, rz);
          m.scale.setScalar(0.3 + 0.7 * e);
        } else if (f.kind === 'off') {
          // Slump down and sink into the mud
          const u = clamp01((f.t - (PLATES.length - i) * 0.015) / 0.32);
          m.visible = u < 1;
          m.position.set(px * (1 + u * 0.25), py + (GROUND_Y - py) * u * u, pz * (1 + u * 0.25));
          m.rotation.set(rx + u * 1.2, ry, rz + u * 0.8);
          m.scale.setScalar(1 - u * 0.85);
        } else if (f.kind === 'shatter') {
          // Burst outward, tumble, bounce off the floor and shrink away
          const tt = f.t;
          const len = Math.hypot(px, py, pz) || 1;
          const vx = (px / len) * 3.2;
          const vz = (pz / len) * 3.2;
          const vy = 2.4 + (py / len) * 1.2;
          m.visible = true;
          m.position.set(px + vx * tt, Math.max(GROUND_Y + 0.06, py + vy * tt - 4.9 * 1.6 * tt * tt), pz + vz * tt);
          m.rotation.set(rx + tt * 14, ry + tt * 9, rz + tt * 6);
          m.scale.setScalar(1 - clamp01((tt - 0.4) / 0.35));
        } else {
          m.visible = true;
          m.position.set(px, py + Math.sin(ctx.t * 4.2 + i) * 0.006, pz);
          m.rotation.set(rx, ry, rz);
          m.scale.setScalar(1);
        }
      }

      // ---- Body reaction (offsets on top of the shared rig pose) ----
      const armL = refs.armL.current;
      const armR = refs.armR.current;
      const head = refs.head.current;
      if (f.kind === 'on') {
        // Flex: arms up and out, head thrown back in a roar
        const k = Math.sin(Math.PI * clamp01(f.t / 0.55));
        if (armL) { armL.rotation.z -= 1.0 * k; armL.rotation.x -= 0.5 * k; }
        if (armR) { armR.rotation.z += 1.0 * k; armR.rotation.x -= 0.5 * k; }
        if (head) head.rotation.x -= 0.3 * k;
      } else if (f.kind === 'shatter') {
        // Stagger: arms flail, head snaps back
        const k = Math.sin(Math.PI * clamp01(f.t / 0.45));
        if (armL) armL.rotation.z -= 0.7 * k;
        if (armR) armR.rotation.z += 0.7 * k;
        if (head) head.rotation.x += 0.35 * k;
      } else if (f.kind === 'off') {
        // Shrug the armor off
        const k = Math.sin(Math.PI * clamp01(f.t / 0.45));
        if (armL) { armL.rotation.z += 0.35 * k; armL.rotation.x += 0.3 * k; }
        if (armR) { armR.rotation.z -= 0.35 * k; armR.rotation.x += 0.3 * k; }
        if (head) head.rotation.z += Math.sin(f.t * 30) * 0.08 * k;
      }
    },
    [refs],
  );

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} shadowRadius={0.62} animate={animate}>
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.17, 0.32, 0]}>
          <Capsule radius={0.12} length={0.08} position={[0, -0.09, 0]} color={FUR} castShadow />
          <Cylinder radiusTop={0.11} radiusBottom={0.12} height={0.09} position={[0, -0.2, 0.01]} color={IRON} metalness={0.3} roughness={0.35} />
          <Blob radius={1} position={[0, -0.27, 0.05]} scale={[0.13, 0.07, 0.17]} color={FUR_DARK} castShadow />
        </group>
      ))}

      {/* Barrel torso, yellow belly, iron chest plate */}
      <Blob radius={1} position={[0, 0.56, 0]} scale={[0.36, 0.34, 0.3]} color={FUR} castShadow />
      <Blob radius={1.01} position={[0, 0.56, 0]} scale={[0.36, 0.34, 0.3]} phi={[0.95, 1.25]} theta={[0.9, 1.5]} color={BELLY} />
      <Blob radius={1.04} position={[0, 0.56, 0]} scale={[0.36, 0.34, 0.3]} phi={[0.75, 1.65]} theta={[0.35, 0.65]} color={IRON} metalness={0.3} roughness={0.35} />
      {[-1, 1].map((s) => (
        <Blob key={s} radius={0.022} position={[s * 0.12, 0.74, 0.25]} color={IRON_DARK} metalness={0.3} />
      ))}
      <group position={[0, 0.36, 0]} scale={[0.31, 1, 0.27]}>
        <Torus radius={1} tube={0.05} rotation={[Math.PI / 2, 0, 0]}>
          <Cloth color={cloth} />
        </Torus>
      </group>
      <Blob radius={0.055} position={[0.16, 0.36, 0.22]}>
        <Cloth color={clothDark} />
      </Blob>

      {/* Team scarf */}
      <Torus radius={0.22} tube={0.07} position={[0, 0.86, 0]} rotation={[Math.PI / 2 - 0.12, 0, 0]}>
        <Cloth color={cloth} />
      </Torus>

      {/* Stubby tail */}
      <group ref={refs.tail} position={[0, 0.4, -0.28]} rotation={[-0.6, 0, 0]}>
        <Torus radius={0.05} tube={0.02} arc={Math.PI * 1.6} position={[0, 0.05, 0]} rotation={[0, Math.PI / 2, 0]} color={FUR_DARK} />
      </group>

      {/* Arms with iron pauldrons + heavy gauntlets */}
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === 1 ? refs.armR : refs.armL} position={[side * 0.36, 0.76, 0]} rotation={[-0.15, 0, side * 0.25]}>
          <Blob radius={0.15} position={[side * 0.02, 0.04, 0]} scale={[1, 0.7, 1]} theta={[0, 1.7]} color={IRON} metalness={0.3} roughness={0.3} castShadow />
          <Cone radius={0.035} height={0.09} position={[side * 0.04, 0.12, 0]} color={IRON_DARK} metalness={0.3} />
          <Capsule radius={0.1} length={0.1} position={[0, -0.11, 0]} color={FUR} castShadow />
          <Cylinder radiusTop={0.105} radiusBottom={0.12} height={0.12} position={[0, -0.24, 0]} color={IRON} metalness={0.3} roughness={0.3} />
          <Wrap radius={0.123} length={0.03} color={cloth} position={[0, -0.3, 0]} />
          <Blob radius={0.115} position={[0, -0.36, 0.02]} color={IRON_DARK} metalness={0.6} roughness={0.4} castShadow />
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.04, -0.42, 0.17]} scale={0.45}>
              <ProjectileCore visualType="boar_boulder" team={team} />
            </group>
          )}
        </group>
      ))}


      {/* Iron Hide: hardened mud/armor shell (plates animate on / off / shatter) */}
      <group ref={shellRef} position={[0, SHELL_Y, 0]} visible={false}>
        <mesh ref={domeRef} scale={[0.66, 0.78, 0.6]}>
          <sphereGeometry args={[1, 28, 20]} />
          <meshStandardMaterial
            ref={domeMatRef}
            color="#8b6a45"
            emissive="#e2e8f0"
            emissiveIntensity={0}
            roughness={0.9}
            transparent
            opacity={0.38}
            depthWrite={false}
          />
        </mesh>
        {PLATES.map((plate, i) => (
          <mesh
            key={i}
            ref={(el) => {
              plateRefs.current[i] = el;
            }}
            position={plate.pos}
            rotation={plate.rot}
            castShadow
          >
            <dodecahedronGeometry args={[0.1 + (i % 3) * 0.025, 0]} />
            <meshStandardMaterial color={i % 2 ? '#6b4c33' : '#7c8594'} roughness={0.85} metalness={i % 2 ? 0 : 0.3} flatShading />
          </mesh>
        ))}
      </group>

      {/* Head */}
      <group ref={refs.head} position={[0, 1.12, 0.03]}>
        <Blob radius={0.36} segments={30} scale={[1.12, 0.92, 1]} color={FUR} castShadow />
        {/* Shaggy brow tufts */}
        {[-0.16, 0, 0.16].map((x, i) => (
          <Cone key={i} radius={0.07} height={0.16} position={[x, 0.28, 0.12]} rotation={[0.5, 0, -x * 2]} color={FUR_DARK} />
        ))}
        {/* Green curved horns */}
        {([-1, 1] as const).map((side) => (
          <Chain
            key={side}
            position={[side * 0.27, 0.2, 0]}
            rotation={[0, 0, -side * 1.0]}
            count={3}
            joint={(i) => ({ position: [0, i === 0 ? 0 : 0.07, 0], rotation: [0, 0, i === 0 ? 0 : side * 0.6] })}
            render={(i) => (
              <Cylinder radiusTop={0.05 - i * 0.017} radiusBottom={0.062 - i * 0.017} height={0.08} position={[0, 0.04, 0]} color={HORN} roughness={0.45} />
            )}
          />
        ))}
        {/* Round ears */}
        {([-1, 1] as const).map((side) => (
          <group key={side} ref={side === -1 ? refs.earL : refs.earR} position={[side * 0.3, 0.2, -0.08]}>
            <Blob radius={0.08} scale={[1, 1, 0.5]} color={FUR} />
            <Blob radius={0.045} position={[0, 0, 0.03]} scale={[1, 1, 0.4]} color={SNOUT} />
          </group>
        ))}
        {/* Purple pig snout + nostrils */}
        <Blob radius={0.13} position={[0, -0.07, 0.31]} scale={[1.15, 0.8, 0.7]} color={SNOUT} roughness={0.5} castShadow />
        {([-1, 1] as const).map((side) => (
          <Blob key={side} radius={0.03} position={[side * 0.05, -0.06, 0.4]} scale={[0.8, 1.2, 0.5]} color="#4c1d65" />
        ))}
        {/* Tusks */}
        {([-1, 1] as const).map((side) => (
          <Cone key={side} radius={0.025} height={0.09} position={[side * 0.12, -0.15, 0.3]} rotation={[0.2, 0, -side * 0.25]} color="#fffbeb" roughness={0.3} />
        ))}

        <group ref={refs.face}>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 0.15, 0.09, 0.31]}>
              <Blob radius={0.045} scale={[1, 1.1, 0.5]} color="#fffdf5" />
              <Blob radius={0.025} position={[side * -0.008, -0.005, 0.02]} color="#1a0f08" />
              <Capsule radius={0.016} length={0.08} position={[0, 0.06, 0.01]} rotation={[0, 0, Math.PI / 2 - side * 0.35]} color={FUR_DARK} />
            </group>
          ))}
          <Torus radius={0.07} tube={0.012} arc={Math.PI} position={[0, -0.18, 0.29]} rotation={[0.3, 0, Math.PI]} color="#2a1206" />
        </group>
        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.15, 0.09, 0.34]} size={0.06} />
          <SquintEye side={-1} position={[0.15, 0.09, 0.34]} size={0.06} />
        </group>
        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.15, 0.09, 0.34]} size={0.06} />
          <KoEye position={[0.15, 0.09, 0.34]} size={0.06} />
        </group>
      </group>
    </WarriorShell>
  );
}
