import { useCallback, useRef } from 'react';
import { DoubleSide, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { WITCH_CANCEL_SEC, WITCH_HEAL_TICK_SEC, getTeamPalette } from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, useRigRefs, type RigAnimContext } from './rigKit';
import { Blob, Box, Capsule, Chain, Cloth, Cone, Cylinder, KoEye, SquintEye, Torus } from './rigParts';

const SKIN = '#8fd16a';
const SKIN_DARK = '#5fa83f';
const HAT = '#3d4fb8';
const ROBE = '#5b3fa8';
const HAIR = '#eef2f7';
const GOLD_CHAIN = '#f2c14e';
const RUNE_GREEN = '#4ade80';
const RUNE_VIOLET = '#c084fc';

const RUNE_COUNT = 6;
const RUNE_RADIUS = 0.92;
/** Cancel-progress ring: thetaSegments of the ring geometry (6 indices per segment) */
const CANCEL_RING_SEGMENTS = 48;

/**
 * Hex-slinging witch: bent pointy hat, long nose, white hair, flared robe, glowing
 * amulet, broom on back and a floating spellbook.
 *  Witch Doctoring: floats cross-legged in a hand-seal inside a ring of green-violet
 *  runes. Cancel wind-down: sinks back, slumped and sweating, with a 2s progress ring
 *  filling at her feet.
 */
export function WitchRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const palette = getTeamPalette(team);
  const hatTipRef = useRef<(Group | null)[]>([]);
  const amuletRef = useRef<Group>(null);
  const floatRef = useRef<Group>(null);
  const bookRef = useRef<Group>(null);
  const bookCoverRefs = useRef<(Group | null)[]>([]);
  const runesRef = useRef<Group>(null);
  const runeTabletRefs = useRef<(Group | null)[]>([]);
  const runeMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const circleMatRef = useRef<MeshBasicMaterial>(null);
  const cancelRingRef = useRef<Mesh>(null);
  const cancelGroupRef = useRef<Group>(null);
  const sweatRefs = useRef<(Mesh | null)[]>([]);
  const auraRef = useRef<Mesh>(null);
  const auraMatRef = useRef<MeshBasicMaterial>(null);
  const channelAmt = useRef(0);
  const cancelAmt = useRef(0);

  const animate = useCallback((ctx: RigAnimContext) => {
    const f = ctx.fighter;
    const canceling = f.witchCancelTimer > 0 && !ctx.isKo;
    const channeling = f.witchChanneling && !canceling && !ctx.isKo;
    const ease = Math.min(1, ctx.dt * 7);
    channelAmt.current += ((channeling ? 1 : 0) - channelAmt.current) * ease;
    cancelAmt.current += ((canceling ? 1 : 0) - cancelAmt.current) * ease;
    const ch = channelAmt.current;
    const cc = cancelAmt.current;
    // 1 -> 0 over the 2s wind-down
    const cancelLeft = canceling ? Math.min(1, f.witchCancelTimer / WITCH_CANCEL_SEC) : 0;
    // Pops right after each +1 HP tick
    const healPulse = channeling
      ? Math.max(0, (f.witchHealTimer - WITCH_HEAL_TICK_SEC * 0.7) / (WITCH_HEAL_TICK_SEC * 0.3))
      : 0;

    hatTipRef.current.forEach((seg, i) => {
      if (seg) {
        seg.rotation.z =
          -0.45 -
          i * 0.1 +
          Math.sin(ctx.t * (channeling ? 6 : 3) + i) * (0.08 + ch * 0.06) -
          (ctx.airborne ? 0.3 : 0) +
          cc * 0.25;
      }
    });
    if (amuletRef.current) amuletRef.current.rotation.y += ctx.dt * (2 + ch * 8);

    // ---- Float (channel) / sinking slump (cancel) ----
    const float = floatRef.current;
    if (float) {
      float.position.y = ch * (0.24 + Math.sin(ctx.t * 2.2) * 0.04) + cc * 0.24 * cancelLeft;
      float.rotation.x = cc * (0.16 + Math.sin(ctx.t * 9) * 0.015);
      float.rotation.z = cc * Math.sin(ctx.t * 3.4) * 0.05;
    }

    // ---- Arms: hand-seal in front of the chest / hanging limp while winding down ----
    // (the shell re-poses limbs from their rest pose every frame, so these add on top)
    for (const [ref, side] of [
      [refs.armR, 1],
      [refs.armL, -1],
    ] as const) {
      const arm = ref.current;
      if (!arm) continue;
      arm.rotation.x += -1.3 * ch + 0.25 * cc + Math.sin(ctx.t * 5 + side) * 0.04 * ch;
      arm.rotation.z += -side * 0.62 * ch + side * 0.2 * cc;
    }
    // ---- Legs: tucked cross-legged while floating ----
    for (const [ref, side] of [
      [refs.footL, -1],
      [refs.footR, 1],
    ] as const) {
      const foot = ref.current;
      if (!foot) continue;
      const tuck = ch + cc * cancelLeft;
      foot.rotation.x += 1.25 * tuck;
      foot.rotation.z += -side * 0.5 * tuck;
      foot.position.x += -side * 0.04 * tuck;
      foot.position.y += 0.1 * tuck;
    }
    // ---- Head: serene up-tilt while channeling, drooping while winding down ----
    const head = refs.head.current;
    if (head) head.rotation.x += -0.12 * ch + 0.32 * cc;

    // ---- Floating spellbook: hovers at her side, flips open before her while channeling ----
    const book = bookRef.current;
    if (book) {
      book.visible = !ctx.isKo;
      // Idle: half-open at her side. Channeling: floats before her chest, pages up and spread
      book.position.set(-0.5 + ch * 0.5, 0.92 + ch * 0.06 + Math.sin(ctx.t * 2.6) * 0.04, 0.08 + ch * 0.36);
      book.rotation.set(-0.25 - ch * 0.95, 0.75 * (1 - ch), Math.sin(ctx.t * 1.9) * 0.08);
      // Hinge half-angle: ~closed (PI/2) -> wide open; it flutters on each heal tick
      const hinge = 0.85 - ch * 0.6 - healPulse * 0.12;
      bookCoverRefs.current.forEach((cover, i) => {
        if (cover) cover.rotation.y = (i === 0 ? 1 : -1) * hinge;
      });
    }

    // ---- Healing runes: orbiting tablets + ground circle ----
    const runes = runesRef.current;
    const runeAmt = Math.max(ch, cc * cancelLeft * 0.6);
    if (runes) {
      runes.visible = runeAmt > 0.02;
      if (runes.visible) {
        runes.rotation.y += ctx.dt * (1.4 + ch * 0.8);
        runes.scale.setScalar(0.6 + runeAmt * 0.4 + healPulse * 0.08);
        runeTabletRefs.current.forEach((tab, i) => {
          if (!tab) return;
          tab.position.y = 0.62 + Math.sin(ctx.t * 3 + i * 1.1) * 0.1;
          tab.rotation.y = -runes.rotation.y * 2 + i;
        });
        // A dying channel flickers out while she winds down
        const flicker = canceling ? 0.55 + Math.sin(ctx.t * 31) * 0.25 : 1;
        runeMatRefs.current.forEach((m) => {
          if (m) m.opacity = (0.55 + healPulse * 0.4) * runeAmt * flicker;
        });
        if (circleMatRef.current) {
          circleMatRef.current.opacity = (0.6 + healPulse * 0.35) * runeAmt * flicker;
        }
      }
    }

    // ---- Aura column: breathes with the heal ticks, gutters out during the wind-down ----
    if (auraRef.current && auraMatRef.current) {
      auraRef.current.visible = runeAmt > 0.02;
      auraRef.current.rotation.y = -ctx.t * 0.8;
      auraMatRef.current.opacity = runeAmt * (0.1 + healPulse * 0.12) * (canceling ? 0.6 : 1);
      auraMatRef.current.color.set(healPulse > 0.3 ? RUNE_VIOLET : RUNE_GREEN);
    }

    // ---- 2s cancel progress ring at her feet (fills as the wind-down completes) ----
    if (cancelGroupRef.current) cancelGroupRef.current.visible = canceling;
    const ring = cancelRingRef.current;
    if (ring && canceling) {
      const filled = Math.max(1, Math.round((1 - cancelLeft) * CANCEL_RING_SEGMENTS));
      ring.geometry.setDrawRange(0, filled * 6);
    }

    // ---- Sweat drops while winding down ----
    sweatRefs.current.forEach((drop, i) => {
      if (!drop) return;
      drop.visible = canceling;
      if (!canceling) return;
      const p = (ctx.t * 1.6 + i * 0.5) % 1;
      drop.position.set((i === 0 ? 1 : -1) * (0.24 + p * 0.03), 0.12 - p * 0.22, 0.12);
      drop.scale.set(1, 1.4, 1).multiplyScalar(0.9 + Math.sin(p * Math.PI) * 0.4);
    });
  }, [refs]);

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate}>
      {/* Ritual circle + orbiting rune tablets (ground level, does not float) */}
      <group ref={runesRef} visible={false}>
        <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[RUNE_RADIUS - 0.07, RUNE_RADIUS + 0.05, 6, 1]} />
          <meshBasicMaterial ref={circleMatRef} color={RUNE_GREEN} transparent opacity={0.4} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 6]}>
          <ringGeometry args={[RUNE_RADIUS - 0.2, RUNE_RADIUS - 0.14, 6, 1]} />
          <meshBasicMaterial
            ref={(el) => {
              runeMatRefs.current[RUNE_COUNT] = el;
            }}
            color={RUNE_VIOLET}
            transparent
            opacity={0.4}
            depthWrite={false}
          />
        </mesh>
        {Array.from({ length: RUNE_COUNT }).map((_, i) => {
          const a = (i / RUNE_COUNT) * Math.PI * 2;
          const color = i % 2 === 0 ? RUNE_GREEN : RUNE_VIOLET;
          return (
            <group
              key={i}
              ref={(el) => {
                runeTabletRefs.current[i] = el;
              }}
              position={[Math.cos(a) * RUNE_RADIUS, 0.62, Math.sin(a) * RUNE_RADIUS]}
            >
              {/* A floating glyph: diamond tablet with a bright stroke */}
              <mesh rotation={[0, 0, Math.PI / 4]}>
                <planeGeometry args={[0.17, 0.17]} />
                <meshBasicMaterial
                  ref={(el) => {
                    runeMatRefs.current[i] = el;
                  }}
                  color={color}
                  transparent
                  opacity={0.6}
                  depthWrite={false}
                  side={DoubleSide}
                />
              </mesh>
              <mesh position={[0, 0, 0.002]}>
                <planeGeometry args={[0.03, 0.18]} />
                <meshBasicMaterial color="#f0fdf4" transparent opacity={0.85} depthWrite={false} side={DoubleSide} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Soft green-violet healing aura column while channeling */}
      <mesh ref={auraRef} position={[0, 0.7, 0]} visible={false}>
        <cylinderGeometry args={[0.62, 0.7, 1.4, 24, 1, true]} />
        <meshBasicMaterial ref={auraMatRef} color={RUNE_GREEN} transparent opacity={0.14} depthWrite={false} side={DoubleSide} />
      </mesh>

      {/* 2s cancel progress: faint track + filling arc */}
      <group ref={cancelGroupRef} visible={false} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[0.76, 0.9, CANCEL_RING_SEGMENTS, 1]} />
          <meshBasicMaterial color="#1e1b4b" transparent opacity={0.6} depthWrite={false} />
        </mesh>
        <mesh ref={cancelRingRef} rotation={[0, 0, Math.PI / 2]} position={[0, 0, 0.002]}>
          <ringGeometry args={[0.77, 0.89, CANCEL_RING_SEGMENTS, 1]} />
          <meshBasicMaterial color="#f5d0fe" transparent opacity={0.95} depthWrite={false} />
        </mesh>
      </group>

      <group ref={floatRef}>
        {([-1, 1] as const).map((side) => (
          <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.12, 0.28, 0]}>
            <Capsule radius={0.05} length={0.12} position={[0, -0.1, 0]} color="#2e1f4f" />
            <Blob radius={1} position={[0, -0.23, 0.07]} scale={[0.08, 0.06, 0.17]} color="#2e1f4f" castShadow />
            <Cone radius={0.03} height={0.08} position={[0, -0.2, 0.24]} rotation={[1.2, 0, 0]} color="#2e1f4f" />
          </group>
        ))}

        {/* Flared robe */}
        <Cylinder radiusTop={0.2} radiusBottom={0.36} height={0.6} radialSegments={20} position={[0, 0.5, 0]} color={ROBE} roughness={0.75} castShadow />
        <Blob radius={0.22} position={[0, 0.78, 0]} scale={[1, 0.6, 0.9]} color={ROBE} roughness={0.75} />
        <Cylinder radiusTop={0.215} radiusBottom={0.22} height={0.06} position={[0, 0.6, 0]}>
          <Cloth color={palette.primary} />
        </Cylinder>
        {/* Team-colored hem trim */}
        <Cylinder radiusTop={0.355} radiusBottom={0.365} height={0.05} radialSegments={20} position={[0, 0.215, 0]}>
          <Cloth color={palette.primary} />
        </Cylinder>
        {/* Glowing amulet */}
        <group position={[0, 0.72, 0.21]}>
          <Torus radius={0.08} tube={0.006} position={[0, 0.07, -0.04]} rotation={[0.4, 0, 0]} color={GOLD_CHAIN} metalness={0.8} />
          <group ref={amuletRef}>
            <mesh>
              <octahedronGeometry args={[0.045, 0]} />
              <meshStandardMaterial color="#67e8f9" emissive="#06b6d4" emissiveIntensity={1.6} />
            </mesh>
          </group>
        </group>
        {/* Broom on the back */}
        <group position={[0, 0.62, -0.25]} rotation={[0.2, 0, 0.9]}>
          <Capsule radius={0.025} length={0.8} color="#8b5a2b" roughness={0.8} />
          <Cone radius={0.1} height={0.22} position={[0, -0.5, 0]} color="#e6b450" roughness={0.9} />
          <Torus radius={0.05} tube={0.012} position={[0, -0.4, 0]} rotation={[Math.PI / 2, 0, 0]} color="#7c2d12" />
        </group>

        {([-1, 1] as const).map((side) => (
          <group key={side} ref={side === 1 ? refs.armR : refs.armL} position={[side * 0.25, 0.76, 0]} rotation={[-0.15, 0, side * 0.3]}>
            <Cone radius={0.1} height={0.24} position={[0, -0.12, 0]} rotation={[Math.PI, 0, 0]} color={ROBE} roughness={0.75} castShadow />
            <Blob radius={0.07} position={[0, -0.28, 0.01]} color={SKIN} castShadow />
            {side === 1 && (
              <group ref={refs.heldBall} position={[0.03, -0.34, 0.13]} scale={0.42}>
                <ProjectileCore visualType="witch_hex" team={team} />
              </group>
            )}
          </group>
        ))}

        {/* Floating spellbook (team-colored cover, glowing rune on the spine) */}
        <group ref={bookRef} position={[-0.5, 0.92, 0.08]}>
          {/* Spine (vertical) with two covers hinged on it; pages face local +Z */}
          <Box size={[0.035, 0.27, 0.04]} radius={0.012} position={[0, 0, -0.012]} color="#3b2414" roughness={0.7} />
          {[0, 1].map((i) => {
            const dir = i === 0 ? -1 : 1;
            return (
              <group
                key={i}
                ref={(el) => {
                  bookCoverRefs.current[i] = el;
                }}
              >
                <Box size={[0.2, 0.27, 0.022]} radius={0.008} position={[dir * 0.1, 0, -0.012]} color={palette.dark} roughness={0.55} />
                <Box size={[0.185, 0.25, 0.022]} radius={0.006} position={[dir * 0.098, 0, 0.008]} color="#fef3c7" roughness={0.9} />
                {/* Glowing glyph on each page */}
                <mesh position={[dir * 0.1, 0.01, 0.021]}>
                  <ringGeometry args={[0.03, 0.045, 6]} />
                  <meshBasicMaterial color={i === 0 ? RUNE_GREEN : RUNE_VIOLET} />
                </mesh>
                <Box size={[0.13, 0.008, 0.004]} radius={0.002} position={[dir * 0.1, -0.075, 0.02]} color="#a8a29e" />
                <Box size={[0.11, 0.008, 0.004]} radius={0.002} position={[dir * 0.1, -0.095, 0.02]} color="#a8a29e" />
              </group>
            );
          })}
        </group>

        <group ref={refs.head} position={[0, 1.08, 0.03]}>
          <Blob radius={0.3} segments={28} scale={[1, 1.05, 0.95]} color={SKIN} castShadow />
          {/* White hair spilling from under the hat */}
          {[-1, 1].map((side) =>
            [0, 1, 2].map((i) => (
              <Capsule key={`${side}-${i}`} radius={0.05} length={0.2} position={[side * (0.26 + i * 0.02), 0.02 - i * 0.06, -0.05 - i * 0.06]} rotation={[0.2, 0, side * 0.25]} color={HAIR} roughness={0.8} />
            )),
          )}
          {/* Long hooked nose with a wart */}
          <Cone radius={0.06} height={0.24} position={[0, -0.02, 0.36]} rotation={[Math.PI / 2 + 0.35, 0, 0]} color={SKIN} castShadow />
          <Blob radius={0.018} position={[0.035, 0.0, 0.4]} color={SKIN_DARK} />
          {/* Pointy chin */}
          <Cone radius={0.08} height={0.14} position={[0, -0.3, 0.12]} rotation={[Math.PI + 0.5, 0, 0]} color={SKIN} />

          {/* Sweat drops (cancel wind-down) */}
          {[0, 1].map((i) => (
            <mesh
              key={i}
              ref={(el) => {
                sweatRefs.current[i] = el;
              }}
              visible={false}
            >
              <sphereGeometry args={[0.028, 10, 8]} />
              <meshBasicMaterial color="#7dd3fc" transparent opacity={0.9} />
            </mesh>
          ))}

          <group ref={refs.face}>
            {([-1, 1] as const).map((side) => (
              <group key={side} position={[side * 0.12, 0.07, 0.26]}>
                <Blob radius={0.055} scale={[1, 0.8, 0.5]} color="#fef08a" emissive="#facc15" emissiveIntensity={0.4} />
                <Capsule radius={0.012} length={0.03} position={[0, 0, 0.025]} color="#1b1420" />
                <Capsule radius={0.014} length={0.09} position={[0, 0.06, 0.01]} rotation={[0, 0, Math.PI / 2 + side * 0.4]} color="#3f3f46" />
              </group>
            ))}
            <Torus radius={0.08} tube={0.012} arc={Math.PI} position={[0, -0.12, 0.25]} rotation={[0.2, 0, Math.PI]} color="#2a1a35" />
            <Box size={[0.03, 0.035, 0.02]} radius={0.006} position={[0.03, -0.19, 0.28]} color="#fffbeb" />
          </group>
          <group ref={refs.faceHurt} visible={false}>
            <SquintEye side={1} position={[-0.12, 0.07, 0.29]} size={0.06} />
            <SquintEye side={-1} position={[0.12, 0.07, 0.29]} size={0.06} />
          </group>
          <group ref={refs.faceKo} visible={false}>
            <KoEye position={[-0.12, 0.07, 0.29]} size={0.06} />
            <KoEye position={[0.12, 0.07, 0.29]} size={0.06} />
          </group>

          {/* Pointy hat: brim, team band + buckle, cone, bent tip */}
          <group position={[0, 0.2, -0.02]} rotation={[-0.12, 0, 0.08]}>
            <Cylinder radiusTop={0.5} radiusBottom={0.5} height={0.03} radialSegments={28} color={HAT} roughness={0.7} castShadow />
            <Cylinder radiusTop={0.25} radiusBottom={0.3} height={0.3} position={[0, 0.16, 0]} color={HAT} roughness={0.7} castShadow />
            <Cylinder radiusTop={0.255} radiusBottom={0.305} height={0.07} position={[0, 0.05, 0]}>
              <Cloth color={palette.primary} />
            </Cylinder>
            <Box size={[0.1, 0.08, 0.02]} radius={0.01} position={[0, 0.05, 0.3]} color={GOLD_CHAIN} metalness={0.7} />
            <Chain
              count={3}
              chainRef={hatTipRef}
              position={[0, 0.3, 0]}
              joint={(i) => ({ position: [0, i === 0 ? 0 : 0.14, 0], rotation: [0, 0, -0.45 - i * 0.1] })}
              render={(i) => (
                <Cylinder radiusTop={0.2 - (i + 1) * 0.065} radiusBottom={0.25 - i * 0.065} height={0.15} position={[0, 0.07, 0]} color={HAT} roughness={0.7} />
              )}
            />
          </group>
        </group>
      </group>
    </WarriorShell>
  );
}
