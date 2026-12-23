import { useCallback, useRef, type ReactNode, type RefObject } from 'react';
import { AdditiveBlending, DoubleSide, type Group, type MeshBasicMaterial } from 'three';
import { getTeamPalette } from '../../engine/constants';
import { FLICK_ACTIVE_SEC, INK_BURST_COUNT, INK_BURST_DELAY_SEC } from '../../engine/warriors/constants/hentopius_skills';
import type { GameSimulation } from '../../engine/simulation';
import type { SkillEntitySnapshot, Team } from '../../engine/types';
import { WarriorShell, ultPart, useRigRefs, useUltParts, type RigAnimContext, type UltSignalStyle } from './rigKit';
import {
  Blob,
  Box,
  Capsule,
  Chain,
  Cloth,
  Cylinder,
  KoEye,
  SquintEye,
  Torus,
  Wrap,
} from './rigParts';

const GREEN = '#5ccf6a';
const GREEN_DARK = '#2f9a45';
const SPOT = '#43b358';
const SUCKER = '#dfffd2';
const INK = '#16301c';

const LEG_SEGMENTS = 5;
const LEG_CURL = [0.05, 0.25, 0.35, 0.45, 0.55];
const ARM_SEGMENTS = 4;
/** Whip window of an Ink burst (Q): the whole burst plus a short recoil */
const SPIT_WHIP_SEC = (INK_BURST_COUNT - 1) * INK_BURST_DELAY_SEC + 0.12;
/** Armed Flick (W) wheel: radius of the giant spinning tentacle ring, its arc and spin speed */
const PARRY_RADIUS = 0.95;
const PARRY_ARC = Math.PI * 1.4;
const PARRY_SPIN = 15;
/** Rest curl of the arm tentacle joints (the throwing arm coils tighter while cocking a Flick) */
const ARM_CURL = [0, 0.12, 0.18, 0.28];

/** 0..1..0 whip curve for `since` seconds into a `window`-second flourish */
function whipCurve(since: number, window: number): number {
  if (since < 0 || since > window) return 0;
  const p = since / window;
  // fast snap forward, slower recoil
  return p < 0.3 ? Math.sin((p / 0.3) * Math.PI * 0.5) : Math.cos(((p - 0.3) / 0.7) * Math.PI * 0.5);
}

/** One curling tentacle extending down from its pivot and curling toward local +X */
function Tentacle({
  chainRef,
  segments,
  curl,
  baseRadius,
  segLen,
  tip,
}: {
  chainRef: RefObject<(Group | null)[]>;
  segments: number;
  curl: readonly number[];
  baseRadius: number;
  segLen: number;
  tip?: ReactNode;
}) {
  return (
    <Chain
      count={segments}
      chainRef={chainRef}
      joint={(i) => ({ position: [0, i === 0 ? 0 : -segLen, 0], rotation: [0, 0, curl[i] ?? 0] })}
      render={(i) => {
        const r = baseRadius * (1 - (i / segments) * 0.6);
        return (
          <>
            <Capsule radius={r} length={segLen * 1.05} position={[0, -segLen / 2, 0]} color={GREEN} castShadow={i < 2} />
            {/* Suckers on the curling (+X) side */}
            <Blob radius={r * 0.38} position={[r * 0.82, -segLen / 2, 0]} scale={[0.5, 1, 1]} color={SUCKER} roughness={0.5} />
            {i === segments - 1 && tip}
          </>
        );
      }}
    />
  );
}

/** E ready: tentacle tips and mantle markings pulse bioluminescent cyan-violet */
const HENTOPIUS_ULT: UltSignalStyle = { glow: '#5eead4', tint: '#a78bfa', tintMix: 0.4, glowIntensity: 1.5, ring: '#22d3ee', spark: '#c4b5fd', motion: 'orbit', height: 1.4 };

/**
 * Smug octopus brawler: bulbous spotted mantle, half-lidded "¬ Ü ¬" side-eye,
 * sailor cap and team neckerchief, curling sucker tentacles (arms + legs),
 * team tentacle wraps, and an ink-vortex dodgeball.
 */

export function HentopiusRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const ultParts = useUltParts();
  const palette = getTeamPalette(team);
  const cloth = palette.primary;
  const clothDark = palette.dark;

  const mantleRef = useRef<Group>(null);
  const legChains = useRef(
    Array.from({ length: 4 }, () => ({ current: [] as (Group | null)[] })),
  );
  const armChainL = useRef<(Group | null)[]>([]);
  const armChainR = useRef<(Group | null)[]>([]);
  const pupilsRef = useRef<Group>(null);
  const whipRefs = useRef<(Group | null)[]>([]);
  /** Arm cock unfurl amount (0..1), eased in / out around active Flick SkillEntity */
  const parryAmtRef = useRef(0);
  /** Armed-Flick wheel unfurl amount (0..1): unfurls in 0.15s when armed, curls away over 0.2s */
  const wheelAmtRef = useRef(0);
  const parryRef = useRef<Group>(null);
  const parryGlowRef = useRef<MeshBasicMaterial>(null);
  const parryZoneRef = useRef<MeshBasicMaterial>(null);
  const flickRef = useRef<Group>(null);
  const flickMatRef = useRef<MeshBasicMaterial>(null);

  const animate = useCallback((ctx: RigAnimContext) => {
    const { t, dt, state, speedNorm, airborne, taunting, isKo, fighter: f } = ctx;

    // Inspect owned SkillEntities (the world Flick wheel/swoosh & Tentacle Slap whip are drawn by SkillEntityLayer)
    const hooks = state.fighterHooks[f.team];
    let activeFlick: SkillEntitySnapshot | null = null;
    let flickArmed = false;
    let slapEntity: SkillEntitySnapshot | null = null;
    for (const e of state.skillEntities) {
      if (e.ownerId !== f.team || e.state === 'expired') continue;
      if (e.skillId === 'flick') {
        if (e.state === 'active') activeFlick = e;
      } else if (e.skillId === 'flick_armed') {
        if (e.state === 'active') flickArmed = true;
      } else if (e.skillId === 'tentacle_slap') {
        slapEntity = e;
      }
    }

    // Skill flourishes: an Ink burst (Q) whips the front tentacles, Tentacle Slap (E) whips everything
    const spitSince =
      f.inkBurstRemaining > 0
        ? (INK_BURST_COUNT - 1 - f.inkBurstRemaining) * INK_BURST_DELAY_SEC + (INK_BURST_DELAY_SEC - f.inkBurstTimer)
        : -1;
    const spit = isKo ? 0 : whipCurve(spitSince, SPIT_WHIP_SEC);
    const slap =
      isKo || !slapEntity || slapEntity.duration <= 0
        ? 0
        : Math.sin(Math.min(1, slapEntity.elapsed / slapEntity.duration) * Math.PI);
    const lash = Math.max(spit, slap);

    // Flick: the throwing arm whips around the C for the live window (SkillEntityLayer draws the
    // sweep itself), then relaxes while the ink smear fades; the arm stays cocked while Flick is armed
    const armed = (hooks.pose === 'block' || activeFlick !== null || flickArmed) && !isKo;
    parryAmtRef.current = armed
      ? Math.min(1, parryAmtRef.current + dt / 0.06)
      : Math.max(0, parryAmtRef.current - dt / 0.2);
    const guard = isKo ? 0 : parryAmtRef.current;
    const liveSince = activeFlick && !isKo ? activeFlick.elapsed : -1;
    const snap = liveSince >= 0 ? whipCurve(liveSince, FLICK_ACTIVE_SEC) : 0;
    const cock = armed ? guard * (1 - snap) : 0;
    const rawFlickDir = activeFlick ? (Number(activeFlick.data.flickDir ?? 1) >= 0 ? 1 : -1) : 1;
    const flickDir = rawFlickDir * (f.team === 0 ? -1 : 1); // rig-local x

    // Armed Flick (cosmetic only): a giant glowing tentacle whirls around him while it waits for
    // its trigger; it kicks wider and curls away as the live C-curve casts
    const wheelOn = flickArmed && !isKo;
    wheelAmtRef.current = wheelOn
      ? Math.min(1, wheelAmtRef.current + dt / 0.15)
      : Math.max(0, wheelAmtRef.current - dt / 0.2);
    const wheel = isKo ? 0 : wheelAmtRef.current;
    if (parryRef.current) {
      parryRef.current.visible = wheel > 0;
      if (wheel > 0) {
        parryRef.current.scale.setScalar(Math.max(0.05, wheel) * (1 + snap * 0.18));
        parryRef.current.rotation.y = -t * PARRY_SPIN;
        parryRef.current.position.y = 0.72 + Math.sin(t * 7) * 0.04;
        if (parryGlowRef.current) parryGlowRef.current.opacity = 0.3 + Math.sin(t * 22) * 0.08 + snap * 0.35;
        if (parryZoneRef.current) parryZoneRef.current.opacity = 0.1 + snap * 0.2;
      }
    }
    // Snap swoosh: a cyan crescent sweeping the way the flick went, over the live window
    const snapP = liveSince >= 0 ? Math.min(1, liveSince / FLICK_ACTIVE_SEC) : -1;
    if (flickRef.current) {
      flickRef.current.visible = snapP >= 0 && snapP < 0.85;
      if (flickRef.current.visible) {
        flickRef.current.position.x = flickDir * 0.12;
        flickRef.current.rotation.set(0, flickDir * 0.5, flickDir * (1.5 - snapP * 2.6));
        flickRef.current.scale.setScalar(0.7 + snapP * 0.8);
        if (flickMatRef.current) flickMatRef.current.opacity = (1 - snapP) * 0.9;
      }
    }
    if (cock > 0 || snap > 0) {
      if (refs.armR.current) {
        refs.armR.current.rotation.set(
          -0.7 * cock - 1.1 * snap,
          -flickDir * 0.9 * snap,
          0.35 + 1.0 * cock - 1.5 * snap,
        );
      }
      if (refs.armL.current && cock > 0) refs.armL.current.rotation.set(-0.5 * cock, 0, -0.35 - 0.3 * cock);
    }
    const coil = 1 + 3.4 * cock * (1 - snap) - snap * 1.6;

    // Mantle breathing / squish (puffs up to spit ink)
    if (mantleRef.current) {
      const breath =
        (isKo ? 0 : Math.sin(t * 2.6) * 0.025 + (taunting ? Math.sin(t * 14) * 0.04 : 0)) +
        spit * 0.09 * (1 + Math.sin(t * 46) * 0.25);
      mantleRef.current.scale.set(1 - breath * 0.6, 1 + breath, 1 - breath * 0.6 + spit * 0.05);
    }

    // Leg tentacles lash forward (front pair hardest) on W / E
    whipRefs.current.forEach((whip, legIdx) => {
      if (!whip) return;
      const front = legIdx < 2;
      const wiggle = Math.sin(t * 30 + legIdx) * 0.08 * lash;
      whip.rotation.x = front ? -(spit * 1.05 + slap * 1.5) + wiggle : slap * 0.45 + spit * 0.2;
      whip.rotation.z = front ? (legIdx === 0 ? -1 : 1) * slap * 0.35 : 0;
    });

    // Slap: the throwing arm tentacle cracks forward like a whip
    if (slap > 0.01 && refs.armR.current) {
      refs.armR.current.rotation.x = -0.1 - slap * 1.9;
    }

    // Leg tentacles ripple; tuck up when airborne
    legChains.current.forEach((chain, legIdx) => {
      const segs = chain.current;
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (!seg) continue;
        const wave = Math.sin(t * (5 + speedNorm * 7) - i * 0.8 + legIdx * 1.7) * (0.08 + speedNorm * 0.12);
        seg.rotation.z = (LEG_CURL[i] ?? 0) * (airborne ? 1.6 : 1) + wave;
      }
    });

    // Arm tentacles sway softly with a curl at the tip
    for (const [segs, phase] of [
      [armChainL.current, 0],
      [armChainR.current, 1.3],
    ] as const) {
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (!seg) continue;
        seg.rotation.x = -0.1 * i + Math.sin(t * 3.5 - i * 0.7 + phase) * 0.08;
        // The throwing tentacle coils up while cocking a Flick, then whips open on the snap
        if (segs === armChainR.current) seg.rotation.z = (ARM_CURL[i] ?? 0) * coil;
      }
    }

    // Smug side-eye drifts left and right
    if (pupilsRef.current) {
      pupilsRef.current.position.x = 0.022 + Math.sin(t * 0.9) * 0.012;
    }
  }, [refs]);

  const legs = [
    { y: -Math.PI * 0.25, x: 0.12, z: 0.1, ref: refs.footR },
    { y: -Math.PI * 0.75, x: -0.12, z: 0.1, ref: refs.footL },
    { y: Math.PI * 0.25, x: 0.14, z: -0.1, ref: null },
    { y: Math.PI * 0.75, x: -0.14, z: -0.1, ref: null },
  ];

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate} ultSignal={HENTOPIUS_ULT} ultParts={ultParts} shadowRadius={0.6}>
      {/* ===================== LEG TENTACLES ===================== */}
      {legs.map((leg, i) => (
        <group key={i} ref={leg.ref ?? undefined} position={[leg.x, 0.42, leg.z]}>
          <group
            ref={(el) => {
              whipRefs.current[i] = el;
            }}
          >
            <group rotation={[0, leg.y, 0.2]}>
              <Tentacle chainRef={legChains.current[i]} segments={LEG_SEGMENTS} curl={LEG_CURL} baseRadius={0.075} segLen={0.095} />
            </group>
          </group>
        </group>
      ))}

      {/* ===================== BODY SKIRT ===================== */}
      <Blob radius={1} position={[0, 0.52, 0]} scale={[0.3, 0.17, 0.28]} color={GREEN} castShadow />
      <Blob radius={1.01} position={[0, 0.52, 0]} scale={[0.3, 0.17, 0.28]} theta={[1.6, 1.0]} color={GREEN_DARK} />

      {/* Team neckerchief */}
      <group position={[0, 0.66, 0.24]} rotation={[0.35, 0, 0]}>
        <Torus radius={0.17} tube={0.04} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.17]} scale={[1.3, 1, 1]}>
          <Cloth color={cloth} />
        </Torus>
        <Blob radius={0.05} position={[0, 0, 0]}>
          <Cloth color={clothDark} />
        </Blob>
        <mesh position={[0, -0.09, 0.0]} rotation={[0, 0, Math.PI]} scale={[1, 1, 0.25]}>
          <coneGeometry args={[0.11, 0.17, 3]} />
          <Cloth color={cloth} />
        </mesh>
      </group>

      {/* ===================== ARM TENTACLES ===================== */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={side === 1 ? refs.armR : refs.armL}
          position={[side * 0.3, 0.64, 0.06]}
          rotation={[-0.1, 0, side * 0.35]}
        >
          <group rotation={[0, side === 1 ? Math.PI : 0, 0]}>
            <Tentacle
              chainRef={side === 1 ? armChainR : armChainL}
              segments={ARM_SEGMENTS}
              curl={[0, 0.12, 0.18, 0.28]}
              baseRadius={0.07}
              segLen={0.09}
              tip={
                <group position={[0, -0.09, 0]}>
                  <Wrap radius={0.042} length={0.06} color={cloth} />
                  <group ref={ultPart(ultParts, side === -1 ? 0 : 1)}>
                    <Blob radius={0.06} position={[0, -0.06, 0]} scale={[1, 0.8, 1]} color={GREEN} />
                  </group>
                </group>
              }
            />
          </group>
        </group>
      ))}

      {/* ===================== FLICK (W) ===================== */}
      {/* Armed wheel: a giant, thick tentacle whirling flat around him in a glowing ring */}
      <group ref={parryRef} position={[0, 0.72, 0]} visible={false}>
        {/* Faint bioluminescent disc marking the parry zone */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[PARRY_RADIUS * 0.55, PARRY_RADIUS * 1.3, 40]} />
          <meshBasicMaterial ref={parryZoneRef} color="#2dd4bf" transparent opacity={0.1} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
        </mesh>
        <group rotation={[Math.PI / 2, 0, 0]}>
          {/* The tentacle itself: thick, glossy and tapering toward its curled tip */}
          <Torus radius={PARRY_RADIUS} tube={0.13} arc={PARRY_ARC} radialSegments={14} tubularSegments={48}>
            <meshStandardMaterial color={GREEN} emissive="#0e7490" emissiveIntensity={0.45} roughness={0.2} />
          </Torus>
          <Torus radius={PARRY_RADIUS} tube={0.09} arc={PARRY_ARC * 0.25} rotation={[0, 0, PARRY_ARC]} radialSegments={10} tubularSegments={16}>
            <meshStandardMaterial color={GREEN} emissive="#0e7490" emissiveIntensity={0.45} roughness={0.2} />
          </Torus>
          {/* Curled tip */}
          <Blob radius={0.1} position={[Math.cos(PARRY_ARC * 1.25) * PARRY_RADIUS, Math.sin(PARRY_ARC * 1.25) * PARRY_RADIUS, 0]} color={GREEN_DARK} />
          {/* Suckers on the inner rim */}
          {Array.from({ length: 9 }, (_, k) => {
            const a = (k + 0.5) * (PARRY_ARC / 9);
            const r = PARRY_RADIUS - 0.11;
            return <Blob key={k} radius={0.045} position={[Math.cos(a) * r, Math.sin(a) * r, 0]} scale={[1, 1, 0.6]} color={SUCKER} roughness={0.5} />;
          })}
          {/* Bioluminescent glow sheath (pulses, flares on the flick) */}
          <Torus radius={PARRY_RADIUS} tube={0.27} arc={PARRY_ARC * 1.25} radialSegments={10} tubularSegments={48}>
            <meshBasicMaterial ref={parryGlowRef} color="#5eead4" transparent opacity={0.3} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </Torus>
        </group>
      </group>
      {/* Snap swoosh: a cyan crescent that sweeps the way the ball was flicked */}
      <group ref={flickRef} position={[0, 0.82, 0.5]} visible={false}>
        <Torus radius={0.5} tube={0.035} arc={Math.PI * 0.75} rotation={[0, 0, Math.PI * 0.125]}>
          <meshBasicMaterial ref={flickMatRef} color="#a5f3fc" transparent opacity={0.9} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </Torus>
      </group>

      {/* ===================== MANTLE HEAD ===================== */}
      <group ref={refs.head} position={[0, 0.95, 0]}>
        <group ref={mantleRef}>
          <Blob radius={0.4} segments={32} position={[0, 0.06, -0.02]} scale={[1, 1.12, 0.96]} color={GREEN} castShadow />
          {[
            [-0.2, 0.32, -0.15, 0.07],
            [0.18, 0.38, -0.2, 0.06],
            [0.05, 0.22, -0.34, 0.08],
            [-0.3, 0.1, -0.2, 0.05],
            [0.32, 0.16, -0.12, 0.05],
          ].map(([x, y, z, r], i) => (
            // Mantle markings pulse when E is ready
            <group key={i} ref={ultPart(ultParts, 2 + i)}>
              <Blob radius={r} position={[x, y, z]} scale={[1, 1, 0.4]} rotation={[0, Math.atan2(x, z), 0]} color={SPOT} />
            </group>
          ))}
        </group>

        {/* Tilted sailor cap */}
        <group position={[0.1, 0.49, 0.0]} rotation={[0.1, 0, -0.28]}>
          <Cylinder radiusTop={0.16} radiusBottom={0.15} height={0.08} color="#f8fafc" roughness={0.55} castShadow />
          <Cylinder radiusTop={0.155} height={0.03} position={[0, -0.02, 0]}>
            <Cloth color={cloth} />
          </Cylinder>
          <Box size={[0.2, 0.02, 0.1]} radius={0.008} position={[0, -0.035, 0.16]} rotation={[0.2, 0, 0]} color="#111827" roughness={0.3} />
          <Blob radius={0.025} position={[0, 0.045, 0]} color={clothDark} />
        </group>

        {/* Shared mouth "Ü" dots */}
        {([-1, 1] as const).map((side) => (
          <Blob key={side} radius={0.012} position={[side * 0.025, -0.12, 0.345]} color={INK} />
        ))}

        {/* Normal: smug half-lidded side-eye with "¬" brows and a little U mouth */}
        <group ref={refs.face}>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 0.14, 0.0, 0.33]} rotation={[0, side * 0.32, 0]}>
              <Blob radius={0.08} scale={[1, 1, 0.6]} color="#fbfff8" roughness={0.25} />
              <Blob radius={0.083} scale={[1, 1, 0.62]} theta={[0, 1.55]} rotation={[0.15, 0, 0]} color={GREEN} />
              <Torus radius={0.07} tube={0.008} arc={Math.PI} rotation={[0.15, 0, 0]} position={[0, -0.005, 0.02]} color={GREEN_DARK} />
              <Capsule radius={0.013} length={0.1} position={[0, 0.11, 0.02]} rotation={[0, 0, Math.PI / 2]} color={INK} />
              <Capsule radius={0.013} length={0.05} position={[side * 0.062, 0.085, 0.02]} color={INK} />
            </group>
          ))}
          <group ref={pupilsRef} position={[0.022, -0.035, 0.375]}>
            {([-1, 1] as const).map((side) => (
              <Blob key={side} radius={0.03} position={[side * 0.14, 0, 0]} scale={[1, 0.8, 0.5]} color="#0b1210" roughness={0.15} />
            ))}
          </group>
          <Torus radius={0.03} tube={0.009} arc={Math.PI} position={[0.005, -0.17, 0.335]} rotation={[0.25, 0, Math.PI + 0.15]} color={INK} />
        </group>

        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.14, 0.0, 0.37]} />
          <SquintEye side={-1} position={[0.14, 0.0, 0.37]} />
          <Blob radius={0.035} position={[0, -0.17, 0.34]} scale={[1, 1.2, 0.4]} color={INK} />
        </group>

        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.14, 0.0, 0.37]} />
          <KoEye position={[0.14, 0.0, 0.37]} />
          <Blob radius={0.03} position={[0, -0.17, 0.34]} scale={[1.4, 0.6, 0.4]} color={INK} />
        </group>

        {/* Smug blush */}
        {([-1, 1] as const).map((side) => (
          <Blob key={side} radius={0.045} position={[side * 0.25, -0.1, 0.285]} scale={[1.3, 0.65, 0.4]} rotation={[0, side * 0.6, 0]} color="#ff9fb2" roughness={0.7} />
        ))}
      </group>
    </WarriorShell>
  );
}
