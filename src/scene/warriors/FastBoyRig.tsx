import { useCallback, useRef } from 'react';
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { getTeamPalette } from '../../engine/constants';
import { gameSettings } from '../../game/settings';
import { SOS_CHANNEL_MAX_SEC } from '../../engine/warriors/constants/fastboy_skills';
import { ProjectileCore } from '../projectileVisuals';
import { QuickStepAuraFx, type QuickStepAuraHandle } from './QuickStepAuraFx';
import { WarriorShell, ultPart, useRigRefs, useUltParts, type RigAnimContext, type RigProps, type UltSignalStyle } from './rigKit';
import { Blob, Box, Capsule, Chain, Cloth, Cylinder, KoEye, SquintEye, Torus, Wrap } from './rigParts';

const YELLOW = '#ffe11a';
const YELLOW_DARK = '#e0b800';
const ORANGE = '#ff8a2a';
const SNEAKER = '#36d16b';
const STREAKS = 10;
const GHOSTS = 2;
/** Sweat drops flying off his head while he cramps after Speed of Sound */
const SWEAT = 4;

/** E ready: goggles and swept crest crackle with electric cyan arcs */
const FASTBOY_ULT: UltSignalStyle = { glow: '#22d3ee', tint: '#a5f3fc', tintMix: 0.3, glowIntensity: 1.7, ring: '#06b6d4', spark: '#e0f2fe', motion: 'crackle', height: 1.3 };

/** Energetic wedge-shaped speedster: googly eyes, goggles, big green sneakers, streamlined scarf */

export function FastBoyRig({ simulation, team, slot = team }: RigProps) {
  const refs = useRigRefs();
  const ultParts = useUltParts();
  const palette = getTeamPalette(team);
  const scarfRef = useRef<(Group | null)[]>([]);
  const bounceRef = useRef<Group>(null);
  const sonicRef = useRef<Group>(null);
  const streakRefs = useRef<(Mesh | null)[]>([]);
  const streakMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const ghostRefs = useRef<(Group | null)[]>([]);
  const auraRef = useRef<Mesh>(null);
  const auraMatRef = useRef<MeshBasicMaterial>(null);
  const ringRef = useRef<Mesh>(null);
  const lastDirRef = useRef(1);
  const sonicAmtRef = useRef(0);
  const crampAmtRef = useRef(0);
  const sweatRefs = useRef<(Mesh | null)[]>([]);
  const sweatGroupRef = useRef<Group>(null);
  const stepAuraHandleRef = useRef<QuickStepAuraHandle | null>(null);

  const animate = useCallback((ctx: RigAnimContext) => {
    const f = ctx.fighter;
    const sonic = f.speedOfSoundTimer > 0 && !ctx.isKo;
    // Holding E: crouched, shaking and gathering lightning; stronger the longer it is held
    const charge = f.sosChanneling && !ctx.isKo ? Math.min(1, f.sosCharge / SOS_CHANNEL_MAX_SEC) : 0;
    const charging = charge > 0;
    const flutter = 0.15 + ctx.speedNorm * 0.45 + (ctx.airborne ? 0.3 : 0) + (sonic ? 0.5 : 0);
    scarfRef.current.forEach((seg, i) => {
      if (seg) seg.rotation.y = Math.sin(ctx.t * (sonic ? 24 : 12) - i * 0.9) * flutter * 0.6;
      if (seg) seg.rotation.x = 0.1 + ctx.speedNorm * 0.15;
    });

    // Restless idle: can't stand still - bouncy toe-hops (bigger when supersonic)
    if (bounceRef.current) {
      const idle = !ctx.isKo && !ctx.airborne && ctx.speedNorm < 0.15 && !charging;
      const hop = idle ? Math.abs(Math.sin(ctx.t * (sonic ? 16 : 8.5))) * (sonic ? 0.07 : 0.045) : 0;
      bounceRef.current.position.y = hop - charge * 0.05;
      bounceRef.current.scale.set(1 + charge * 0.08, 1 - charge * 0.12, 1 + charge * 0.08);
      bounceRef.current.rotation.z = charging
        ? Math.sin(ctx.t * 55) * 0.03 * (0.4 + charge)
        : idle
          ? Math.sin(ctx.t * 4.25) * 0.05
          : 0;
    }

    // ---- After Speed of Sound: leg cramp. Hunched, wobbling, clutching a twitching leg,
    // sweat flying off his head ----
    const cramped = f.sosCrampTimer > 0 && !ctx.isKo;
    crampAmtRef.current += ((cramped ? 1 : 0) - crampAmtRef.current) * Math.min(1, ctx.dt * 12);
    const cramp = crampAmtRef.current;
    if (sweatGroupRef.current) sweatGroupRef.current.visible = cramp > 0.05;
    if (cramp > 0.02) {
      const twitch = Math.sin(ctx.t * 38) * 0.12;
      if (bounceRef.current) {
        bounceRef.current.rotation.x = 0.32 * cramp;
        bounceRef.current.rotation.z = Math.sin(ctx.t * 9) * 0.09 * cramp;
        bounceRef.current.position.y = -0.06 * cramp + Math.abs(Math.sin(ctx.t * 9)) * 0.02 * cramp;
      }
      // The cramped leg is hiked up and twitching; the other one wobbles to keep balance
      if (refs.footR.current) {
        refs.footR.current.rotation.x = (-1.15 + twitch) * cramp;
        refs.footR.current.position.y = 0.3 + 0.14 * cramp;
      }
      if (refs.footL.current) refs.footL.current.rotation.z = Math.sin(ctx.t * 9) * 0.12 * cramp;
      // Both hands grab at the leg / flail for balance
      if (refs.armR.current) refs.armR.current.rotation.set(0.75 * cramp, 0, 0.15 + Math.sin(ctx.t * 20) * 0.1 * cramp);
      if (refs.armL.current) refs.armL.current.rotation.set(-0.3 * cramp, 0, -0.35 - (0.9 + Math.sin(ctx.t * 11) * 0.35) * cramp);
      for (let i = 0; i < SWEAT; i++) {
        const drop = sweatRefs.current[i];
        if (!drop) continue;
        const p = (ctx.t * 1.9 + i / SWEAT) % 1;
        const side = i % 2 ? 1 : -1;
        drop.position.set(side * (0.22 + p * 0.35), 1.35 + p * 0.25 - p * p * 0.75, 0.1 + (i % 3) * 0.05);
        drop.scale.setScalar((1 - p * 0.6) * cramp);
      }
    }

    // ---- W Quick Step armed: electricity surging round him (shared QuickStepAuraFx) ----
    const armedNow = f.quickStepArmed && !ctx.isKo;
    stepAuraHandleRef.current?.step(
      ctx.t,
      ctx.dt,
      armedNow ? 1 : 0,
      true,
      gameSettings.getSnapshot().lessAnimation,
    );

    // ---- Speed of Sound: electric streaks, afterimages, aura ----
    const amtTarget = sonic ? 1 : charging ? 0.3 + charge * 0.7 : 0;
    sonicAmtRef.current += (amtTarget - sonicAmtRef.current) * Math.min(1, ctx.dt * 10);
    const amt = sonicAmtRef.current;
    if (sonicRef.current) sonicRef.current.visible = amt > 0.02;
    if (amt <= 0.02) return;

    if (Math.abs(ctx.strafe) > 0.08) lastDirRef.current = Math.sign(ctx.strafe);
    const dir = lastDirRef.current;
    const moving = Math.min(1, ctx.speedNorm * 1.4);

    for (let i = 0; i < STREAKS; i++) {
      const mesh = streakRefs.current[i];
      const mat = streakMatRefs.current[i];
      if (!mesh || !mat) continue;
      const phase = (ctx.t * 2.6 + i / STREAKS) % 1;
      const yy = 0.15 + ((i * 0.37) % 1) * 1.05;
      const zz = -0.28 + ((i * 0.61) % 1) * 0.56;
      if (moving > 0.2) {
        // Trail behind the strafe direction
        mesh.position.set(-dir * (0.3 + phase * 1.1), yy, zz);
        mesh.rotation.set(0, 0, Math.PI / 2);
        mesh.scale.set(1, (0.35 + moving * 0.75) * (1 - phase * 0.4), 1);
      } else {
        // Standing: streaks race up and around the body
        const a = i * 2.4 + ctx.t * 7;
        mesh.position.set(Math.cos(a) * 0.48, 0.1 + phase * 1.3, Math.sin(a) * 0.48);
        mesh.rotation.set(0, 0, 0);
        mesh.scale.set(1, 0.45, 1);
      }
      mat.opacity = (1 - phase) * 0.85 * amt;
    }

    ghostRefs.current.forEach((ghost, i) => {
      if (!ghost) return;
      const lag = (i + 1) * (0.22 + moving * 0.25);
      ghost.position.set(-dir * lag * (0.35 + moving), Math.sin(ctx.t * 20 + i) * 0.02, -0.04 * (i + 1));
      ghost.visible = sonic && (moving > 0.15 || Math.sin(ctx.t * 30 + i * 2) > 0);
    });

    if (auraRef.current && auraMatRef.current) {
      const grow = 1 + charge * 0.7;
      auraRef.current.scale.set(grow * (1 + Math.sin(ctx.t * 26) * 0.05), grow * (1.05 + Math.sin(ctx.t * 19) * 0.05), grow);
      auraMatRef.current.opacity = (0.12 + charge * 0.2 + Math.sin(ctx.t * 33) * 0.04) * amt;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += ctx.dt * (14 + charge * 30);
      ringRef.current.scale.setScalar(1 + charge * 0.9);
    }
  }, []);

  return (
    <WarriorShell simulation={simulation} team={team} slot={slot} refs={refs} animate={animate} ultSignal={FASTBOY_ULT} ultParts={ultParts}>
      {/* ---- Speed of Sound FX (hidden until supersonic) ---- */}
      <group ref={sonicRef} visible={false}>
        {Array.from({ length: STREAKS }).map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              streakRefs.current[i] = el;
            }}
          >
            <capsuleGeometry args={[0.018, 0.5, 3, 6]} />
            <meshBasicMaterial
              ref={(el) => {
                streakMatRefs.current[i] = el;
              }}
              color={i % 3 === 0 ? '#fde047' : '#67e8f9'}
              transparent
              opacity={0}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
        {Array.from({ length: GHOSTS }).map((_, i) => (
          <group
            key={i}
            ref={(el) => {
              ghostRefs.current[i] = el;
            }}
          >
            <mesh position={[0, 0.82, 0]} rotation={[0.12, 0, 0]}>
              <boxGeometry args={[0.62, 0.95, 0.5]} />
              <meshBasicMaterial
                color={i === 0 ? '#22d3ee' : '#fde047'}
                transparent
                opacity={0.22 - i * 0.07}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          </group>
        ))}
        <mesh ref={auraRef} position={[0, 0.72, 0]}>
          <sphereGeometry args={[0.62, 20, 16]} />
          <meshBasicMaterial ref={auraMatRef} color="#67e8f9" transparent opacity={0.2} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh ref={ringRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.74, 6]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.8} blending={AdditiveBlending} depthWrite={false} side={2} />
        </mesh>
      </group>

      {/* ---- W Quick Step armed FX (hidden unless armed) ---- */}
      <QuickStepAuraFx handleRef={stepAuraHandleRef} />

      {/* Cramp sweat drops (hidden unless cramped) */}
      <group ref={sweatGroupRef} visible={false}>
        {Array.from({ length: SWEAT }).map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              sweatRefs.current[i] = el;
            }}
            scale={[0, 0, 0]}
          >
            <sphereGeometry args={[0.045, 10, 8]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.35} roughness={0.1} transparent opacity={0.9} />
          </mesh>
        ))}
      </group>

      <group ref={bounceRef}>
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.14, 0.3, 0]}>
          <Capsule radius={0.035} length={0.16} position={[0, -0.12, 0]} color="#1b1420" castShadow />
          {/* Chunky sneaker */}
          <Blob radius={1} position={[0, -0.24, 0.06]} scale={[0.12, 0.08, 0.19]} color={SNEAKER} roughness={0.45} castShadow />
          <Box size={[0.22, 0.04, 0.36]} radius={0.018} position={[0, -0.3, 0.06]} color="#f8fafc" />
          {[0, 1].map((l) => (
            <Capsule key={l} radius={0.008} length={0.08} position={[0, -0.18, 0.1 + l * 0.05]} rotation={[0, 0, Math.PI / 2]} color="#ffffff" />
          ))}
        </group>
      ))}

      {/* One-piece leaning wedge body/head */}
      <group ref={refs.head} position={[0, 0.82, 0]}>
        <Box size={[0.62, 0.95, 0.5]} radius={0.2} rotation={[0.12, 0, 0]} color={YELLOW} roughness={0.5} castShadow />
        {/* Swept crest: crackles when E is ready */}
        <group ref={ultPart(ultParts, 0)}>
          <Box size={[0.5, 0.22, 0.2]} radius={0.08} position={[0, 0.33, 0.24]} rotation={[0.5, 0, 0]} color={YELLOW} roughness={0.5} />
        </group>
        <Blob radius={0.2} position={[0, -0.25, 0.2]} scale={[1.2, 0.8, 0.4]} color={YELLOW_DARK} />

        {/* Goggles on the forehead */}
        <Torus radius={0.31} tube={0.03} position={[0, 0.32, 0]} rotation={[Math.PI / 2 + 0.1, 0, 0]} scale={[1, 0.8, 1]}>
          <Cloth color={palette.primary} />
        </Torus>
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * 0.11, 0.36, 0.28]} rotation={[Math.PI / 2 - 0.4, 0, 0]}>
            <Cylinder radiusTop={0.075} height={0.05} color="#334155" metalness={0.6} roughness={0.3} />
            <group ref={ultPart(ultParts, side === -1 ? 1 : 2)}>
              <Cylinder radiusTop={0.06} height={0.055} position={[0, 0.004, 0]} color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.4} roughness={0.1} />
            </group>
          </group>
        ))}

        {/* Streamlined scarf trailing back */}
        <Chain
          count={4}
          chainRef={scarfRef}
          position={[0.18, -0.05, -0.2]}
          rotation={[0, Math.PI, 0]}
          joint={(i) => ({ position: [0, 0, i === 0 ? 0 : 0.14] })}
          render={(i) => (
            <mesh position={[0, 0, 0.07]}>
              <boxGeometry args={[0.025, 0.11 - i * 0.015, 0.15]} />
              <Cloth color={i % 2 ? palette.dark : palette.primary} doubleSide />
            </mesh>
          )}
        />

        <group ref={refs.face}>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 0.12, 0.12, 0.25]}>
              <Blob radius={0.1} scale={[1, 1.1, 0.6]} color="#ffffff" roughness={0.2} />
              <Blob radius={0.045} position={[side * 0.02, -0.01, 0.055]} color="#0b0710" roughness={0.15} />
              <Blob radius={0.014} position={[0.02, 0.02, 0.085]} color="#ffffff" />
            </group>
          ))}
          <Torus radius={0.05} tube={0.012} arc={Math.PI * 0.8} position={[0.03, -0.06, 0.255]} rotation={[0, 0, Math.PI + 0.3]} color="#1b1420" />
        </group>
        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.12, 0.12, 0.3]} />
          <SquintEye side={-1} position={[0.12, 0.12, 0.3]} />
        </group>
        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.12, 0.12, 0.3]} />
          <KoEye position={[0.12, 0.12, 0.3]} />
        </group>
      </group>

      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === 1 ? refs.armR : refs.armL} position={[side * 0.32, 0.68, 0.05]} rotation={[-0.2, 0, side * 0.35]}>
          <Capsule radius={0.035} length={0.18} position={[0, -0.1, 0]} color="#1b1420" />
          <Wrap radius={0.05} length={0.05} color={palette.primary} position={[0, -0.2, 0]} />
          <Blob radius={0.075} position={[0, -0.27, 0.01]} color={ORANGE} castShadow />
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.03, -0.33, 0.13]} scale={0.42}>
              <ProjectileCore visualType="fastboy_bolt" team={team} />
            </group>
          )}
        </group>
      ))}
      </group>
    </WarriorShell>
  );
}
