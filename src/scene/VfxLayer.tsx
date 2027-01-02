import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, type Mesh, type MeshStandardMaterial } from 'three';
import { getTeamPalette } from '../engine/constants';
import type { Team } from '../engine/types';
import { BOAR_MUD_PUDDLE_RADIUS } from '../engine/warriors/constants/boar_skills';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { DeathmatchQuakeVfx } from './DeathmatchQuakeVfx';
import { InkSplatterVfx } from './InkSplatterVfx';
import { clearInkHits, inkSplatterBurstMetrics } from './inkVisuals';
import { matchRestarted } from './matchRestart';
import { QuickStepBlinks } from './QuickStepBlinks';
import { QuickStepWaves } from './QuickStepWaves';
import { REQUIEM_BOOST_COLOR, REQUIEM_BOOST_HOT_COLOR } from './requiemBoostVisuals';

const RING_POOL_SIZE = 18;
const SPARK_POOL_SIZE = 64;
const PUFF_POOL_SIZE = 32;

const FLOOR_RING_Y = 0.08;
const HIT_FLASH_Y = 0.9;
const FLAT_RING_ROTATION_X = -Math.PI / 2;

/** 'hit' rings billboard toward the camera at chest height; others lie flat on the court */
type RingKind = 'hit' | 'dust' | 'dodge' | 'ko';

interface RingSlot {
  active: boolean;
  kind: RingKind;
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  color: Color;
}

interface SparkSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpeedX: number;
  rotSpeedY: number;
  age: number;
  maxAge: number;
  baseScale: number;
  color: Color;
}

interface PuffSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseScale: number;
}

/**
 * Pre-allocated 3D combat VFX pools (hit sparks & impact flash rings,
 * takeoff/landing dust rings & puffs, airborne dodge halos, and KO bursts).
 * Animates smoothly through hitstop with zero runtime mesh allocations or
 * React re-renders; all motion happens in useFrame against refs.
 */
export function VfxLayer({ session }: { session: GameSession }) {
  const ringMeshRefs = useRef<(Mesh | null)[]>([]);
  const ringMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);

  const sparkMeshRefs = useRef<(Mesh | null)[]>([]);
  const sparkMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);

  const puffMeshRefs = useRef<(Mesh | null)[]>([]);
  const puffMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);

  const ringCursorRef = useRef(0);
  const sparkCursorRef = useRef(0);
  const puffCursorRef = useRef(0);
  const lastTickRef = useRef(0);

  const ringsRef = useRef<RingSlot[]>(
    Array.from({ length: RING_POOL_SIZE }, () => ({
      active: false,
      kind: 'dust' as RingKind,
      x: 0,
      y: FLOOR_RING_Y,
      z: 0,
      age: 0,
      maxAge: 0.3,
      startScale: 0.4,
      endScale: 1.8,
      color: new Color('#ffffff'),
    })),
  );

  const sparksRef = useRef<SparkSlot[]>(
    Array.from({ length: SPARK_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotSpeedX: 0,
      rotSpeedY: 0,
      age: 0,
      maxAge: 0.4,
      baseScale: 0.14,
      color: new Color('#fde047'),
    })),
  );

  const puffsRef = useRef<PuffSlot[]>(
    Array.from({ length: PUFF_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: FLOOR_RING_Y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      maxAge: 0.32,
      baseScale: 0.16,
    })),
  );

  useEffect(() => {
    const spawnRing = (
      kind: RingKind,
      x: number,
      y: number,
      z: number,
      startScale: number,
      endScale: number,
      maxAge: number,
      colorHex: string,
    ) => {
      const idx = ringCursorRef.current % RING_POOL_SIZE;
      ringCursorRef.current += 1;
      const slot = ringsRef.current[idx];
      slot.active = true;
      slot.kind = kind;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.age = 0;
      slot.maxAge = maxAge;
      slot.startScale = startScale;
      slot.endScale = endScale;
      slot.color.set(colorHex);
    };

    const spawnSparks = (
      x: number,
      y: number,
      z: number,
      count: number,
      speedMin: number,
      speedMax: number,
      upwardBoost: number,
      baseScale: number,
      maxAge: number,
      paletteHexes: readonly string[],
    ) => {
      for (let i = 0; i < count; i++) {
        const idx = sparkCursorRef.current % SPARK_POOL_SIZE;
        sparkCursorRef.current += 1;
        const slot = sparksRef.current[idx];

        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = speedMin + Math.random() * (speedMax - speedMin);

        slot.active = true;
        slot.x = x;
        slot.y = y;
        slot.z = z;
        slot.vx = Math.cos(angle) * speed;
        slot.vy = upwardBoost * (0.75 + Math.random() * 0.55);
        slot.vz = Math.sin(angle) * speed;
        slot.rotSpeedX = (Math.random() - 0.5) * 18;
        slot.rotSpeedY = (Math.random() - 0.5) * 18;
        slot.age = 0;
        slot.maxAge = maxAge * (0.85 + Math.random() * 0.3);
        slot.baseScale = baseScale * (0.85 + Math.random() * 0.35);
        slot.color.set(paletteHexes[i % paletteHexes.length]);
      }
    };

    const spawnDustPuffs = (
      x: number,
      z: number,
      count: number,
      radiusSpeed: number,
    ) => {
      for (let i = 0; i < count; i++) {
        const idx = puffCursorRef.current % PUFF_POOL_SIZE;
        puffCursorRef.current += 1;
        const slot = puffsRef.current[idx];

        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = radiusSpeed * (0.8 + Math.random() * 0.4);

        slot.active = true;
        slot.x = x + Math.cos(angle) * 0.22;
        slot.y = FLOOR_RING_Y;
        slot.z = z + Math.sin(angle) * 0.22;
        slot.vx = Math.cos(angle) * speed;
        slot.vy = 0.65 + Math.random() * 0.45;
        slot.vz = Math.sin(angle) * speed;
        slot.age = 0;
        slot.maxAge = 0.32;
        slot.baseScale = 0.14 + Math.random() * 0.05;
      }
    };

    const teamColorHex = (team: Team) => getTeamPalette(team).light;

    return session.subscribeEvents((events) => {
      const lessAnim = gameSettings.getSnapshot().lessAnimation;
      let matchEnds = false;
      for (let i = 0; i < events.length; i++) {
        if (events[i].type === 'ko') {
          matchEnds = true;
          break;
        }
      }
      let heavenBursts = 0;
      let zapBursts = 0;
      let boneBreakBursts = 0;
      let skelDeathBursts = 0;
      let winionDeathBursts = 0;
      const maxHeavenBursts = matchEnds ? 2 : 3;

      for (const ev of events) {
        switch (ev.type) {
          case 'hit': {
            const atkColor = teamColorHex(ev.attacker);
            if (ev.damageType === 'burn') {
              // Hellfire scorch
              spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.25, 1.2, 0.2, '#dc2626');
              if (!lessAnim) {
                spawnSparks(ev.x, 0.5, ev.z, 7, 1.4, 3.0, 4.6, 0.12, 0.42, ['#ff6a00', '#7f1d1d', '#ffb347']);
              }
              break;
            }
            if (ev.damageType === 'lingering') {
              // Sunray tick: small scorching flash
              spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.2, 0.9, 0.16, '#ffd23f');
              if (!lessAnim) {
                spawnSparks(ev.x, HIT_FLASH_Y, ev.z, 4, 1.6, 3.2, 3.4, 0.1, 0.3, ['#fff1a8', '#ffb400']);
              }
              break;
            }
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.3, 1.45, 0.24, '#fff7cc');
            if (!lessAnim) {
              spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.2, 1.05, 0.2, atkColor);
              spawnSparks(
                ev.x,
                HIT_FLASH_Y,
                ev.z,
                9,
                2.8,
                5.4,
                4.4,
                0.14,
                0.38,
                [atkColor, '#fde047', '#ffffff'],
              );
            }
            break;
          }

          case 'jump_start': {
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.45, 1.55, 0.28, '#fff6e5');
            if (!lessAnim) {
              spawnDustPuffs(ev.x, ev.z, 5, 2.3);
            }
            break;
          }

          case 'jump_land': {
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.5, 1.75, 0.3, '#fff1d6');
            if (!lessAnim) {
              spawnDustPuffs(ev.x, ev.z, 6, 2.7);
            }
            break;
          }

          case 'yarn_lob': {
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.012, ev.z, 0.45, 1.8, 0.28, '#fde047');
            if (!lessAnim) spawnSparks(ev.x, 0.55, ev.z, 6, 0.45, 1.1, 1.6, 0.08, 0.42, ['#fef08a', '#facc15', '#eab308']);
            break;
          }

          case 'mud_puddle': {
            // The boulder bursts into its Mud Puddle (MudPuddleLayer draws the puddle and the broken mud)
            spawnRing('dust', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.35, BOAR_MUD_PUDDLE_RADIUS, 0.22, '#ffd2a8');
            spawnRing('hit', ev.x, 0.6, ev.z, 0.3, 1.1, 0.16, '#ffe6c9');
            if (!lessAnim) spawnDustPuffs(ev.x, ev.z, 5, 2.2);
            break;
          }

          case 'burnt_orb_shatter': {
            if (ev.fused) {
              // Fused Orb: a white-gold burst through a wider molten ring, more and faster splinters
              spawnRing('hit', ev.x, 0.62, ev.z, 0.24, 1.6, 0.2, '#fff3c4');
              spawnRing('hit', ev.x, 0.6, ev.z, 0.3, 1.25, 0.26, '#ff8a1f');
              spawnRing('dust', ev.x, FLOOR_RING_Y + 0.012, ev.z, 0.22, 1.05, 0.2, '#24131f');
              if (!lessAnim) {
                spawnSparks(ev.x, 0.62, ev.z, 15, 2.2, 5.0, 2.6, 0.09, 0.38, ['#ffffff', '#ffdf85', '#ff8a1f', '#24131f']);
                spawnDustPuffs(ev.x + ev.dirX * 0.2, ev.z + ev.dirZ * 0.2, 4, 1.8);
              }
              break;
            }
            // Burnt Solar Orb cracks apart on impact into molten volcanic shards (NO floor puddle)
            spawnRing('hit', ev.x, 0.62, ev.z, 0.24, 1.25, 0.18, '#ff7a1a');
            spawnRing('dust', ev.x, FLOOR_RING_Y + 0.012, ev.z, 0.22, 0.95, 0.2, '#4a3832');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.62, ev.z, 10, 1.8, 4.2, 2.4, 0.08, 0.34, ['#ffb347', '#ff5a14', '#dc2626', '#2b1814']);
              spawnDustPuffs(ev.x + ev.dirX * 0.2, ev.z + ev.dirZ * 0.2, 4, 1.8);
            }
            break;
          }

          case 'yarn_patch': {
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.016, ev.z, 0.45, 2.2, 0.34, '#facc15');
            spawnRing('dust', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.35, 1.6, 0.28, '#f59e0b');
            if (!lessAnim) spawnSparks(ev.x, 0.35, ev.z, 10, 0.8, 1.8, 2.1, 0.09, 0.5, ['#fef08a', '#facc15', '#eab308', '#f59e0b']);
            break;
          }

          case 'dodge': {
            // Quick Step's blink is drawn off its own 'quick_step' event (and QuickStepBlinks)
            if (ev.by === 'quick_step') break;
            // Golden + cyan halo flash around the airborne fighter's floor shadow
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.005, ev.z, 0.65, 2.15, 0.34, '#fde047');
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.5, 1.7, 0.26, '#38bdf8');
            break;
          }

          case 'quick_step': {
            // Quick Step: a blue-white scorch where he vanished, a white-gold flash where he lands
            // (the lightning streak between and his afterimage are QuickStepBlinks', the shockwave rolling
            // out from there QuickStepWaves': no other ring on the floor to mistake for its reach)
            spawnRing('dodge', ev.fromX, FLOOR_RING_Y + 0.01, ev.z, 0.45, 1.6, 0.3, '#7dd3fc');
            spawnRing('hit', ev.toX, HIT_FLASH_Y, ev.z, 0.3, 1.5, 0.22, '#ffffff');
            if (!lessAnim) {
              spawnSparks(ev.fromX, HIT_FLASH_Y, ev.z, 6, 1.2, 2.6, 0.6, 0.07, 0.3, ['#ffffff', '#bae6fd']);
              spawnSparks(ev.toX, HIT_FLASH_Y, ev.z, 9, 2.0, 4.0, 1.2, 0.08, 0.3, ['#ffffff', '#fde047', '#bae6fd']);
            }
            break;
          }

          case 'quick_step_zap': {
            // His landing shockwave fried a skeleton: a pop of white-blue where it stood (QuickStepWaves
            // draws the arcs)
            if (zapBursts >= 3) break;
            zapBursts++;
            spawnRing('hit', ev.x, 0.55, ev.z, 0.2, 1.15, 0.2, '#bae6fd');
            if (!lessAnim) spawnSparks(ev.x, 0.5, ev.z, 8, 1.6, 3.4, 2.6, 0.08, 0.32, ['#ffffff', '#7dd3fc', '#fde047']);
            break;
          }

          case 'hide': {
            // Mud splash as the armor forms (on) or slumps off (off)
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.4, ev.on ? 1.9 : 1.3, 0.32, ev.on ? '#cbd5e1' : '#a8906f');
            if (!lessAnim) {
              spawnDustPuffs(ev.x, ev.z, ev.on ? 7 : 5, ev.on ? 2.6 : 1.8);
            }
            break;
          }

          case 'block': {
            // Iron Hide shatters: steel flash + mud/metal chips
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.3, 1.6, 0.26, '#e2e8f0');
            if (!lessAnim) {
              spawnSparks(ev.x, HIT_FLASH_Y, ev.z, 14, 3.0, 5.6, 4.6, 0.16, 0.5, ['#a8906f', '#7c8594', '#e2e8f0', '#6b4c33']);
            }
            break;
          }

          case 'skill': {
            if (ev.skillId === 'quick_step') {
              // Quick Step armed: a faint blue-white crackle settles around Fastboy
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.45, 1.5, 0.3, '#bae6fd');
            } else if (ev.skillId === 'solar_wind') {
              // Solar Wind armed: a soft golden swirl settles around Sun
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.5, 1.9, 0.36, '#ffe9a3');
              if (!lessAnim) {
                spawnSparks(ev.x, 0.9, ev.z, 8, 1.6, 2.8, 2.2, 0.1, 0.4, ['#fff7cc', '#ffe066', '#ffffff']);
              }
            } else if (ev.skillId === 'witch_ritual') {
              // The Cursed Ritual Circle flares into place.
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.4, 1.8, 0.4, '#4ade80');
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.015, ev.z, 0.3, 1.4, 0.34, '#a855f7');
              if (!lessAnim) spawnSparks(ev.x, 0.7, ev.z, 8, 0.8, 1.8, 2.6, 0.1, 0.5, ['#86efac', '#c084fc', '#f0abfc']);
            } else if (ev.skillId === 'flick_armed') {
              // Flick armed: a coiled cyan ink ring settles around Hentopius
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.4, 1.3, 0.3, '#22d3ee');
              if (!lessAnim) spawnSparks(ev.x, 0.8, ev.z, 5, 1.0, 2.0, 2.2, 0.08, 0.32, ['#67e8f9', '#1e293b']);
            } else if (ev.skillId === 'soul_siphon_armed') {
              // Soul Siphon armed: a hungry rose ring licks out around Demzo
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.4, 1.4, 0.3, '#fb7185');
              if (!lessAnim) spawnSparks(ev.x, 0.8, ev.z, 5, 1.0, 2.0, 2.2, 0.08, 0.32, ['#fda4af', '#4c0519']);
            } else if (ev.skillId === 'divine_aegis') {
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.4, 1.6, 0.3, '#ffd54a');
              if (!lessAnim) spawnSparks(ev.x, 0.9, ev.z, 6, 1.4, 2.6, 2.4, 0.1, 0.36, ['#ffe066', '#ffffff']);
            } else if (ev.skillId === 'skelly_requiem') {
              // Aura farming starts: a violet & gold shockwave and sparks blown upward
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.45, 2.1, 0.42, '#a855f7');
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.015, ev.z, 0.3, 1.5, 0.34, '#fbbf24');
              if (!lessAnim) {
                spawnSparks(ev.x, 0.85, ev.z, 12, 0.7, 1.8, 4.2, 0.1, 0.55, ['#fde68a', '#c084fc', '#fbbf24', '#7c3aed']);
              }
            } else if (ev.skillId === 'skelly_requiem_empty') {
              // ...for nobody: a sad little grey puff
              if (!lessAnim) spawnSparks(ev.x, 1.55, ev.z, 5, 0.2, 0.6, 0.4, 0.09, 0.7, ['#94a3b8', '#cbd5e1', '#64748b']);
            }
            break;
          }

          case 'solar_wind': {
            // Solar Wind set off: a gust rolls out to the edge of the field
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.012, ev.z, 0.6, 2.4, 0.4, '#fff1b8');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.8, ev.z, 12, 2.6, 4.4, 1.6, 0.1, 0.45, ['#fff7cc', '#ffe066', '#ffffff']);
            }
            break;
          }

          case 'ink_stack': {
            const metrics = inkSplatterBurstMetrics(ev.stacks, lessAnim);
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.22, metrics.flashEndScale, 0.18, '#d946ef');
            break;
          }

          case 'sunray_start': {
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.5, 2.2, 0.4, '#ffd23f');
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.4, 1.6, 0.32, '#fff1a8');
            if (!lessAnim) spawnDustPuffs(ev.x, ev.z, 6, 2.4);
            break;
          }

          case 'sunray_end': {
            // Imploding golden ring + sunset sparks at Sun's mouth as the beam shrinks back in
            const mouthZ = ev.z + (ev.team === 0 ? -0.35 : 0.35);
            spawnRing('hit', ev.x, 1.0, mouthZ, 0.75, 0.12, 0.26, '#ffd23f');
            if (!lessAnim) {
              spawnSparks(ev.x, 1.0, mouthZ, 7, 0.8, 2.2, 2.2, 0.08, 0.32, ['#fff6c4', '#ffd23f', '#ff9d1c']);
            }
            break;
          }

          case 'speed_of_sound': {
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.4, 2.6, 0.34, '#22d3ee');
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.015, ev.z, 0.3, 1.9, 0.28, '#fde047');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.7, ev.z, 12, 3.4, 6.0, 2.4, 0.12, 0.36, ['#67e8f9', '#fde047', '#ffffff']);
              spawnDustPuffs(ev.x, ev.z, 6, 3.0);
            }
            break;
          }

          case 'soul_eat': {
            // Gulp at the grab point + a soul swirl at Demzo
            spawnRing('hit', ev.grabX, HIT_FLASH_Y, ev.grabZ, 0.2, 1.1, 0.2, '#f43f5e');
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.5, ev.grew ? 2.2 : 1.6, 0.36, '#e11d48');
            if (!lessAnim) {
              spawnSparks(ev.grabX, HIT_FLASH_Y, ev.grabZ, 8, 1.4, 2.8, 2.2, 0.12, 0.36, ['#fb7185', '#a78bfa', '#ffffff']);
              spawnSparks(ev.x, 1.3, ev.z, 6, 0.8, 1.8, 3.0, 0.1, 0.5, ['#c4b5fd', '#fda4af']);
            }
            break;
          }

          case 'sunray_gulp_start': {
            spawnRing('hit', ev.grabX, HIT_FLASH_Y, ev.grabZ, 0.25, 1.45, 0.24, '#ffd23f');
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.5, 2.1, 0.36, '#f59e0b');
            if (!lessAnim) {
              spawnSparks(ev.grabX, HIT_FLASH_Y, ev.grabZ, 10, 1.8, 3.6, 2.8, 0.12, 0.38, ['#fff1a8', '#fb7185', '#ffd23f']);
            }
            break;
          }

          case 'sunray_gulp_tick': {
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.45, ev.grew ? 2.1 : 1.5, 0.3, '#f59e0b');
            if (!lessAnim) {
              spawnSparks(ev.x, 1.25, ev.z, 5, 0.9, 2.0, 3.0, 0.1, 0.42, ['#fde047', '#fb7185', '#fffbeb']);
            }
            break;
          }

          case 'hellfire_start': {
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.5, 2.8, 0.42, '#dc2626');
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.4, 2.0, 0.36, '#7f1d1d');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.6, ev.z, 16, 2.4, 5.2, 4.2, 0.14, 0.5, ['#ff6a00', '#dc2626', '#1c0a0a', '#ffb347']);
              spawnDustPuffs(ev.x, ev.z, 6, 2.6);
            }
            break;
          }

          case 'tentacle_slap': {
            // Water-impact burst where the tentacle slams the far baseline
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.4, ev.hit ? 2.2 : 1.6, 0.34, '#67e8f9');
            spawnRing('hit', ev.x, HIT_FLASH_Y * 0.7, ev.z, 0.3, ev.hit ? 1.7 : 1.1, 0.22, '#a5f3fc');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.35, ev.z, ev.hit ? 14 : 9, 1.8, 4.4, 5.2, 0.12, 0.45, ['#22d3ee', '#a5f3fc', '#ffffff', '#0e7490']);
              spawnDustPuffs(ev.x, ev.z, 4, 2.0);
            }
            break;
          }

          case 'regen': {
            // Gentle green sparkle as Boar knits himself back together
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.35, 1.2, 0.4, '#4ade80');
            if (!lessAnim) spawnSparks(ev.x, 0.9, ev.z, 5, 0.6, 1.4, 2.4, 0.09, 0.5, ['#86efac', '#bbf7d0', '#4ade80']);
            break;
          }

          case 'witch_heal': {
            // Green-violet motes rise off Witch when a Winion eyeball heals her.
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.012, ev.z, 0.3, 1.0, 0.34, ev.team === 0 ? '#4ade80' : '#c084fc');
            if (!lessAnim) spawnSparks(ev.x, 0.8, ev.z, 4, 0.35, 0.9, 2.8, 0.08, 0.55, ['#86efac', '#c084fc', '#bbf7d0']);
            break;
          }

          case 'winion_summon': {
            // Pops out of a burst of witchy smoke
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.25, 1.3, 0.32, '#a855f7');
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.2, 1.0, 0.3, '#4ade80');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.6, ev.z, 8, 1.0, 2.4, 3.0, 0.1, 0.4, ['#c084fc', '#4ade80', '#f97316']);
              spawnDustPuffs(ev.x, ev.z, 5, 1.6);
            }
            break;
          }

          case 'wind_burn': {
            // Shrunk to nothing by the Solar Wind: it flashes, flares up and crumbles to
            // embers and ash that drift up and away (bigger things burn bigger)
            const big = ev.kind === 'tentacle' ? 1.6 : Math.min(2, 0.7 + ev.size * 3);
            const y = ev.kind === 'tentacle' ? 0.35 : 0.65;
            spawnRing('hit', ev.x, y, ev.z, 0.15, 0.9 * big, 0.18, '#fff7cc');
            spawnRing('hit', ev.x, y, ev.z, 0.2, 1.3 * big, 0.32, '#ff7a1a');
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.2, 0.9 * big, 0.36, '#3f1d0b');
            if (!lessAnim) {
              const n = Math.round(8 * big);
              // Embers flare up...
              spawnSparks(ev.x, y, ev.z, n, 0.6, 1.8, 3.4, 0.08, 0.55, ['#fff1a8', '#ffb020', '#ff6a00', '#e63b0a']);
              // ...and the ash drifts off slower
              spawnSparks(ev.x, y, ev.z, Math.max(3, Math.round(n * 0.6)), 0.3, 1.0, 1.6, 0.07, 0.75, ['#3a2a22', '#57534e', '#1c1917']);
            }
            break;
          }

          case 'winion_death': {
            if (winionDeathBursts >= 3) break;
            winionDeathBursts++;
            // Took the hit for Witch: poof (the purple smoke column is drawn by WinionLayer)
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.25, 1.4, 0.24, '#a855f7');
            if (!lessAnim) spawnSparks(ev.x, 0.7, ev.z, 10, 1.6, 3.4, 3.2, 0.12, 0.4, ['#4c1d95', '#a855f7', '#f97316', '#1c1917']);
            break;
          }

          case 'wall_bounce': {
            // Ricochet off a side wall
            spawnRing('hit', ev.x, HIT_FLASH_Y * 0.8, ev.z, 0.2, 1.1, 0.2, '#67e8f9');
            if (!lessAnim) spawnSparks(ev.x, 0.7, ev.z, 6, 1.6, 3.4, 2.6, 0.1, 0.32, ['#a5f3fc', '#ffffff', '#22d3ee']);
            break;
          }

          case 'tentacle_guard': {
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.4, 1.7, 0.3, '#22d3ee');
            if (!lessAnim) spawnSparks(ev.x, 0.8, ev.z, 6, 1.2, 2.4, 2.2, 0.1, 0.32, ['#a5f3fc', '#5ccf6a']);
            break;
          }

          case 'tentacle_deflect': {
            // Splashy inky purple/magenta flash at the exact contact point on Flick's C
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.35, 1.9, 0.26, '#d946ef');
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.2, 1.3, 0.2, ev.kind === 'sunray' ? '#ffd23f' : '#f5d0fe');
            if (!lessAnim) {
              spawnSparks(ev.x, HIT_FLASH_Y, ev.z, 14, 3.0, 6.0, 3.6, 0.13, 0.42, ['#d946ef', '#9333ea', '#f0abfc', '#ffffff']);
              if (ev.segment) spawnSparks(ev.x, HIT_FLASH_Y, ev.z, 5, 1.2, 2.6, 2.2, 0.08, 0.5, ['#3b0764', '#581c87', '#1e0533']);
            }
            break;
          }

          case 'shield_deflect': {
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.35, 1.9, 0.26, '#ffd54a');
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.2, 1.3, 0.2, ev.kind === 'sunray' ? '#ff9d1c' : '#ffffff');
            if (!lessAnim) {
              spawnSparks(ev.x, HIT_FLASH_Y, ev.z, 14, 3.2, 6.4, 3.6, 0.14, 0.42, ['#ffe066', '#ffd54a', '#ffffff', '#f59e0b']);
            }
            break;
          }

          case 'sword_stuck': {
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.3, 1.4, 0.3, '#ffe9a8');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.2, ev.z, 8, 1.6, 3.2, 3.6, 0.1, 0.36, ['#ffd54a', '#ffffff', '#a8906f']);
              spawnDustPuffs(ev.x, ev.z, 4, 1.8);
            }
            break;
          }

          case 'gods_hand_impact': {
            // Dust shockwaves where the fist lands (the fist itself lives in GodsHandLayer)
            spawnRing('ko', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.5, 3.0, 0.5, '#ffd54a');
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.6, 2.6, 0.42, '#fff1d6');
            if (!lessAnim) {
              spawnDustPuffs(ev.x, ev.z, 10, 3.6);
              spawnSparks(ev.x, 0.5, ev.z, ev.hit ? 16 : 8, 2.6, 6.0, 5.0, 0.15, 0.5, ['#ffe066', '#ffffff', '#c9a227', '#a8906f']);
            }
            break;
          }

          case 'wall_slam': {
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.4, 2.2, 0.3, '#ffffff');
            spawnRing('hit', ev.x, HIT_FLASH_Y, ev.z, 0.3, 1.6, 0.26, '#ffd54a');
            if (!lessAnim) {
              spawnSparks(ev.x, HIT_FLASH_Y, ev.z, 18, 2.6, 6.2, 4.2, 0.16, 0.5, ['#e2e8f0', '#94a3b8', '#ffd54a', '#ffffff']);
              spawnDustPuffs(ev.x, ev.z, 8, 3.0);
            }
            break;
          }

          case 'stun': {
            if (ev.stunned) {
              spawnRing('hit', ev.x, 1.6, ev.z, 0.2, 1.35, 0.28, '#fde047');
              spawnRing('hit', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.35, 1.4, 0.26, '#e879f9');
              if (!lessAnim) {
                spawnSparks(ev.x, 1.5, ev.z, 10, 1.6, 3.8, 3.2, 0.14, 0.34, ['#fde047', '#facc15', '#f0abfc', '#ffffff']);
              }
            } else {
              spawnRing('hit', ev.x, 1.6, ev.z, 0.2, 1.0, 0.22, '#c4b5fd');
            }
            break;
          }

          case 'skelly_ball_land': {
            if (ev.requiem) {
              // A Requiem-boosted shot's spectral skeleton taking solid form where it lands: a teal flash,
              // ivory bone glints and a little dust (no ball to burst)
              spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.25, 1.3, 0.3, REQUIEM_BOOST_COLOR);
              spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.2, 1.0, 0.26, '#faf4e6');
              if (!lessAnim) {
                spawnSparks(ev.x, 0.35, ev.z, 7, 1.0, 2.6, 3.0, 0.1, 0.38, ['#faf4e6', REQUIEM_BOOST_HOT_COLOR, REQUIEM_BOOST_COLOR]);
                spawnDustPuffs(ev.x, ev.z, 4, 1.6);
              }
              break;
            }
            // Skeleton Ball bursts open where its knock-back lands (on the spot in a Soul Siphon, and where
            // a Solar Wind burns it up, right after that burn's embers): golden flash + ivory bone shards + dust puffs
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.3, 1.55, 0.32, '#fde047');
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.25, 1.25, 0.3, '#faf4e6');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.35, ev.z, 9, 1.4, 3.2, 3.6, 0.12, 0.42, ['#faf4e6', '#fde047', '#dfd1b5']);
              spawnDustPuffs(ev.x, ev.z, 6, 2.0);
            }
            break;
          }

          case 'requiem_shot_end': {
            // A shot Requiem was speeding up ended: its spectral skeleton breaks free in a teal flash and
            // a few rising wisps (a Skull Marker bounces in off a wall; a Skeleton hops back off a hit)
            const skull = ev.outcome === 'skull';
            spawnRing('hit', ev.x, HIT_FLASH_Y * 0.7, ev.z, 0.2, skull ? 0.9 : 1.15, 0.2, REQUIEM_BOOST_HOT_COLOR);
            if (!lessAnim) {
              spawnSparks(ev.x, 0.6, ev.z, skull ? 5 : 7, 0.4, 1.4, 2.6, 0.08, 0.45, [REQUIEM_BOOST_COLOR, REQUIEM_BOOST_HOT_COLOR]);
            }
            break;
          }

          case 'skelly_ball_shatter': {
            // Skeleton Ball smashed on a back or side wall: a dull crack of bone splinters, no golden burst (no Skeleton)
            spawnRing('hit', ev.x, HIT_FLASH_Y * 0.8, ev.z, 0.25, 1.2, 0.2, '#e7dcc4');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.6, ev.z, 12, 2.0, 4.4, 4.0, 0.1, 0.36, ['#faf4e6', '#dfd1b5', '#a8906f']);
              spawnDustPuffs(ev.x, ev.z, 4, 1.6);
            }
            break;
          }

          case 'bone_wall_up': {
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.45, 2.05, 0.32, '#f3ead7');
            if (!lessAnim) {
              spawnDustPuffs(ev.x, ev.z, 7, 2.5);
              spawnSparks(ev.x, 0.4, ev.z, 8, 1.2, 2.8, 3.2, 0.11, 0.38, ['#faf4e6', '#a8906f', '#fde68a']);
            }
            break;
          }

          case 'bone_wall_hit': {
            spawnRing('hit', ev.x, HIT_FLASH_Y * 0.85, ev.z, 0.3, 1.65, 0.24, '#fef3c7');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.8, ev.z, 11, 2.2, 4.8, 3.8, 0.13, 0.42, ['#faf4e6', '#dfd1b5', '#fbbf24']);
              spawnDustPuffs(ev.x, ev.z, 4, 1.8);
            }
            break;
          }

          case 'bone_wall_break': {
            if (boneBreakBursts >= 2) break;
            boneBreakBursts++;
            spawnRing('hit', ev.x, HIT_FLASH_Y * 0.8, ev.z, 0.35, 1.9, 0.28, '#fde68a');
            spawnRing('dust', ev.x, FLOOR_RING_Y, ev.z, 0.4, 1.8, 0.34, '#e5d8be');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.7, ev.z, 14, 2.4, 5.2, 4.2, 0.14, 0.48, ['#faf4e6', '#dfd1b5', '#a8906f', '#fde047']);
              spawnDustPuffs(ev.x, ev.z, 6, 2.4);
            }
            break;
          }

          case 'skeleton_death': {
            if (skelDeathBursts >= 3) break;
            skelDeathBursts++;
            spawnRing('dust', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.2, 0.95, 0.34, '#a8906f');
            if (!lessAnim) {
              spawnDustPuffs(ev.x, ev.z, 5, 1.55);
              spawnSparks(ev.x, 0.4, ev.z, 5, 1.0, 2.3, 2.4, 0.09, 0.34, ['#faf4e6', '#a8906f', '#dfd1b5']);
            }
            break;
          }

          case 'skull_cremated': {
            spawnRing('hit', ev.x, 0.35, ev.z, 0.18, 1.15, 0.28, '#f97316');
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.012, ev.z, 0.22, 1.25, 0.38, '#dc2626');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.35, ev.z, 9, 0.8, 2.2, 3.4, 0.09, 0.5, ['#dc2626', '#f97316', '#fb923c', '#3f3a36']);
            }
            break;
          }

          case 'requiem_revive': {
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.012, ev.z, 0.25, 1.45, 0.36, '#c084fc');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.5, ev.z, 9, 0.9, 2.2, 3.4, 0.11, 0.45, ['#e879f9', '#c084fc', '#fde047']);
            }
            break;
          }

          case 'heaven_ascension': {
            if (heavenBursts >= maxHeavenBursts) break;
            heavenBursts++;
            spawnRing('dodge', ev.x, FLOOR_RING_Y + 0.012, ev.z, 0.28, 1.35, 0.45, '#fef08a');
            if (!lessAnim) {
              spawnSparks(ev.x, 0.75, ev.z, 8, 0.5, 1.4, 3.6, 0.1, 0.6, ['#fef9c3', '#fde047', '#ffffff']);
            }
            break;
          }

          case 'ko': {
            const winHex =
              ev.winner === 'draw' ? '#fde047' : teamColorHex(ev.winner);
            spawnRing('ko', ev.x, FLOOR_RING_Y + 0.01, ev.z, 0.6, 3.4, 0.55, '#fde047');
            spawnRing('ko', ev.x, FLOOR_RING_Y + 0.02, ev.z, 0.4, 2.6, 0.45, winHex);
            if (!lessAnim) {
              spawnSparks(
                ev.x,
                1.0,
                ev.z,
                22,
                3.4,
                7.6,
                6.8,
                0.19,
                0.8,
                ['#fde047', winHex, '#ffffff', '#fb923c', '#f472b6'],
              );
            }
            break;
          }

          default:
            break;
        }
      }
    });
  }, [session]);

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05);
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    const tick = session.simulation.getState().tick;
    const restarted = matchRestarted(lastTickRef.current, tick) || (tick === 0 && lastTickRef.current > 0);
    lastTickRef.current = tick;
    if (restarted) {
      for (let i = 0; i < RING_POOL_SIZE; i++) {
        ringsRef.current[i].active = false;
        const m = ringMeshRefs.current[i];
        if (m) m.visible = false;
      }
      for (let i = 0; i < SPARK_POOL_SIZE; i++) {
        sparksRef.current[i].active = false;
        const m = sparkMeshRefs.current[i];
        if (m) m.visible = false;
      }
      for (let i = 0; i < PUFF_POOL_SIZE; i++) {
        puffsRef.current[i].active = false;
        const m = puffMeshRefs.current[i];
        if (m) m.visible = false;
      }
      clearInkHits(session.simulation);
    }

    // 1. Expanding impact flashes (billboarded) and floor rings
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const slot = ringsRef.current[i];
      const mesh = ringMeshRefs.current[i];
      const mat = ringMatRefs.current[i];
      if (!mesh || !mat) continue;

      if (!slot.active) {
        mesh.visible = false;
        continue;
      }

      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        mesh.visible = false;
        continue;
      }

      const p = slot.age / slot.maxAge;
      const easeOut = 1 - (1 - p) * (1 - p);
      const scale = slot.startScale + (slot.endScale - slot.startScale) * easeOut;

      mesh.visible = true;
      mesh.position.set(slot.x, slot.y, slot.z);
      mesh.scale.set(scale, scale, 1);
      if (slot.kind === 'hit') {
        mesh.quaternion.copy(camera.quaternion);
      } else {
        mesh.rotation.set(FLAT_RING_ROTATION_X, 0, 0);
      }

      mat.color.copy(slot.color);
      mat.emissive.copy(slot.color);
      mat.emissiveIntensity = slot.kind === 'dust' ? 0.45 : 1.7;
      mat.opacity = Math.max(0, (1 - p) * (slot.kind === 'dust' ? 0.65 : 0.9));
    }

    // 2. Stylized burst sparks / confetti
    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      const slot = sparksRef.current[i];
      const mesh = sparkMeshRefs.current[i];
      const mat = sparkMatRefs.current[i];
      if (!mesh || !mat) continue;

      if (!slot.active || lessAnim) {
        slot.active = false;
        mesh.visible = false;
        continue;
      }

      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        mesh.visible = false;
        continue;
      }

      slot.vy -= 14.5 * dt;
      slot.x += slot.vx * dt;
      slot.y = Math.max(0.06, slot.y + slot.vy * dt);
      slot.z += slot.vz * dt;

      const p = slot.age / slot.maxAge;
      const scale = slot.baseScale * (1 - p * 0.85);

      mesh.visible = true;
      mesh.position.set(slot.x, slot.y, slot.z);
      mesh.scale.setScalar(Math.max(0.01, scale));
      mesh.rotation.x += slot.rotSpeedX * dt;
      mesh.rotation.y += slot.rotSpeedY * dt;

      mat.color.copy(slot.color);
      mat.emissive.copy(slot.color);
    }

    // 3. Floor dust puff spheres
    for (let i = 0; i < PUFF_POOL_SIZE; i++) {
      const slot = puffsRef.current[i];
      const mesh = puffMeshRefs.current[i];
      const mat = puffMatRefs.current[i];
      if (!mesh || !mat) continue;

      if (!slot.active || lessAnim) {
        slot.active = false;
        mesh.visible = false;
        continue;
      }

      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        mesh.visible = false;
        continue;
      }

      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.z += slot.vz * dt;
      slot.vx *= 0.92;
      slot.vz *= 0.92;

      const p = slot.age / slot.maxAge;
      const scale = slot.baseScale * (1 + p * 0.6) * (1 - p * 0.7);

      mesh.visible = true;
      mesh.position.set(slot.x, slot.y, slot.z);
      mesh.scale.setScalar(Math.max(0.01, scale));
      mat.opacity = Math.max(0, (1 - p) * 0.68);
    }
  });

  const roster = useSyncExternalStore(session.subscribeRoster, session.getMatchRoster);
  const hasFastboy = roster.includes('fastboy');
  const hasHentopius = roster.includes('hentopius');

  return (
    <group name="pooled-vfx-layer">
      <DeathmatchQuakeVfx session={session} />
      {hasFastboy && <QuickStepBlinks session={session} />}
      {hasHentopius && <InkSplatterVfx session={session} />}
      <QuickStepWaves session={session} />
      {Array.from({ length: RING_POOL_SIZE }).map((_, idx) => (
        <mesh
          key={`vfx-ring-${idx}`}
          ref={(el) => {
            ringMeshRefs.current[idx] = el;
          }}
          rotation={[FLAT_RING_ROTATION_X, 0, 0]}
          visible={false}
          renderOrder={2}
        >
          <ringGeometry args={[0.62, 0.88, 32]} />
          <meshStandardMaterial
            ref={(el) => {
              ringMatRefs.current[idx] = el;
            }}
            transparent
            depthWrite={false}
            opacity={0.85}
            roughness={0.25}
          />
        </mesh>
      ))}

      {Array.from({ length: SPARK_POOL_SIZE }).map((_, idx) => (
        <mesh
          key={`vfx-spark-${idx}`}
          ref={(el) => {
            sparkMeshRefs.current[idx] = el;
          }}
          visible={false}
        >
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              sparkMatRefs.current[idx] = el;
            }}
            emissiveIntensity={1.45}
            roughness={0.25}
          />
        </mesh>
      ))}

      {Array.from({ length: PUFF_POOL_SIZE }).map((_, idx) => (
        <mesh
          key={`vfx-puff-${idx}`}
          ref={(el) => {
            puffMeshRefs.current[idx] = el;
          }}
          visible={false}
          renderOrder={1}
        >
          <sphereGeometry args={[1, 10, 10]} />
          <meshStandardMaterial
            ref={(el) => {
              puffMatRefs.current[idx] = el;
            }}
            color="#fff8eb"
            emissive="#f5e6cc"
            emissiveIntensity={0.3}
            transparent
            depthWrite={false}
            opacity={0.65}
            roughness={0.85}
          />
        </mesh>
      ))}
    </group>
  );
}
