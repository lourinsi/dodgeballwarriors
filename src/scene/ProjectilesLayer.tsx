import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BackSide,
  Color,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three';
import {
  FIGHTER_RADIUS,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
  getTeamPalette,
} from '../engine/constants';
import { HOMING_ALERT_DIST } from '../engine/warriors/constants/fastboy_skills';
import { HELLFIRE_HALF_DEPTH } from '../engine/warriors/constants/demzo_skills';
import { INK_GLOB_RADIUS } from '../engine/warriors/constants/hentopius_skills';
import { GK_SWORD_GROUND_SEC } from '../engine/warriors/constants/gods_knight_skills';
import { WINION_EYEBALL_STEALTH_SEC } from '../engine/warriors/constants/witch_skills';
import type { GameSimulation } from '../engine/simulation';
import { getWarriorDefinition } from '../engine/warriors/registry';
import { gameSettings } from '../game/settings';
import {
  EYEBALL_MODEL_RADIUS,
  HELLFIRE_MODEL_HALF_WIDTH,
  NON_SPINNING_VISUALS,
  ProjectileAura,
  ProjectileCore,
} from './projectileVisuals';

const FLARE_HOMING = new Color('#ff9a3c');
const FLARE_FLICK = new Color('#22d3ee');
const FLARE_VANISH = new Color('#c4b5fd');
const FLARE_REVEAL = new Color('#a21caf');
/** Solar Wind: a shrinking projectile heats from orange to white-hot as it burns away */
const FLARE_BURN = new Color('#ff6a00');
const FLARE_BURN_HOT = new Color('#fff1a8');
const SMOKE_LIGHT = new Color('#78716c');
const SMOKE_DARK = new Color('#3f3a36');
/** Stealth eyeball: shimmer length when it vanishes, flash length when it pops back */
const VANISH_SHIMMER_SEC = 0.2;
const REVEAL_FLASH_SEC = 0.26;
/** Hitbox radius the Sacred Sword model is drawn for: a bigger GK_SWORD_RADIUS draws a bigger sword */
const SWORD_MODEL_RADIUS = 0.52;
/** Homing Ball "!" warning: height above the ball's ground point, and how fast it pops in */
const ALERT_Y = 1.55;
const ALERT_POP_DIST = 0.45;
const MAX_RENDERED_PROJECTILES = 16;
const MAX_RENDERED_IMPACTS = 12;
const TRAIL_GHOST_COUNT = 4;
const TEAMS = [0, 1] as const;
const MAX_VARIANTS = 8;

const COURT_BASELINE_SPAN = Math.abs(P1_BASELINE_Z - P2_BASELINE_Z);
const NOMINAL_FLIGHT_SEC = COURT_BASELINE_SPAN / STANDARD_ATTACK_SPEED;

function makeGrid<T>(rows: number, cols: number, fill: T): T[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
}

/**
 * Which pre-mounted variant draws a projectile: the owner's own visual, else the
 * same visual from the other team (a ball deflected by Divine Aegis keeps its
 * look), else the owner's main ball.
 */
function pickVariant(
  variants: readonly { team: number; visual: string }[],
  owner: number,
  visual: string,
  fallback: string | undefined,
): number {
  let other = -1;
  let main = -1;
  for (let v = 0; v < variants.length; v++) {
    const cand = variants[v];
    if (cand.visual === visual) {
      if (cand.team === owner) return v;
      if (other < 0) other = v;
    } else if (cand.team === owner && cand.visual === fallback && main < 0) {
      main = v;
    }
  }
  return other >= 0 ? other : main;
}

/**
 * Pooled imperative renderer for every warrior's projectile visual plus
 * ghost trails and hit shockwaves. Each pool slot pre-mounts one pre-tinted
 * variant per team (from that team's warrior) and simply toggles visibility,
 * so flight costs zero allocations or React re-renders.
 */
export function ProjectilesLayer({
  simulation,
  roster,
}: {
  simulation: GameSimulation;
  roster: readonly [string, string];
}) {
  // One pre-mounted variant per (team, visual): the warrior's main ball plus any extras
  const variants = useMemo(
    () =>
      TEAMS.flatMap((team) => {
        const def = getWarriorDefinition(roster[team]);
        return [def.projectileVisual, ...(def.extraProjectileVisuals ?? [])].map((visual) => ({
          team,
          visual,
        }));
      }),
    [roster],
  );

  const rootRefs = useRef<(Group | null)[]>([]);
  const shadowRefs = useRef<(Mesh | null)[]>([]);
  const shadowMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const elevatedRefs = useRef<(Group | null)[]>([]);
  const variantRefs = useRef<(Group | null)[][]>(makeGrid(MAX_RENDERED_PROJECTILES, MAX_VARIANTS, null));
  const spinRefs = useRef<(Group | null)[][]>(makeGrid(MAX_RENDERED_PROJECTILES, MAX_VARIANTS, null));
  const trailMeshRefs = useRef<(Mesh | null)[][]>(
    makeGrid(MAX_RENDERED_PROJECTILES, TRAIL_GHOST_COUNT, null),
  );
  const trailMatRefs = useRef<(MeshBasicMaterial | null)[][]>(
    makeGrid(MAX_RENDERED_PROJECTILES, TRAIL_GHOST_COUNT, null),
  );
  const hazardRefs = useRef<(Mesh | null)[]>([]);
  const hazardMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const alertRefs = useRef<(Group | null)[]>([]);
  const flareRefs = useRef<(Mesh | null)[]>([]);
  const flareMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const impactMeshRefs = useRef<(Mesh | null)[]>([]);
  const impactMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);

  const teamColors = useMemo(
    () =>
      TEAMS.map((team) => {
        const p = getTeamPalette(team);
        return { light: new Color(p.light), glow: new Color(p.glow) };
      }),
    [],
  );

  const variantFallback = useMemo(
    () => [variants.find((v) => v.team === 0)?.visual, variants.find((v) => v.team === 1)?.visual],
    [variants],
  );

  useFrame((_, delta) => {
    const state = simulation.getState();
    const lessAnim = gameSettings.getSnapshot().lessAnimation;

    for (let i = 0; i < MAX_RENDERED_PROJECTILES; i++) {
      const root = rootRefs.current[i];
      if (!root) continue;

      const proj = state.projectiles[i];
      if (!proj) {
        root.visible = false;
        continue;
      }

      root.visible = true;
      root.position.set(proj.x, 0, proj.z);

      const stuck = proj.isStuckSword === true;
      const sword = proj.visualType === 'gk_sword';
      // Subtle parabolic flight arc above the pinned ground shadow
      const flightProgress = Math.min(1, proj.age / NOMINAL_FLIGHT_SEC);
      const arc = stuck ? 0 : Math.sin(flightProgress * Math.PI) * 0.36;
      const visualY = proj.y + arc;

      // Wide projectiles (Tentacle Slap, Hellfire) get a matching shadow / trail footprint
      const sizeRatio = proj.radius / STANDARD_ATTACK_RADIUS;
      const noSpin = NON_SPINNING_VISUALS.has(proj.visualType) || stuck;

      // Planted Sacred Sword: pulsing golden hazard ring for its 2.5s on the ground
      const hazard = hazardRefs.current[i];
      const hazardMat = hazardMatRefs.current[i];
      if (hazard && hazardMat) {
        hazard.visible = stuck;
        if (stuck) {
          const left = proj.groundTimer ?? 0;
          const pulse = 1 + Math.sin(proj.age * 9) * 0.06;
          const grow = Math.min(1, (GK_SWORD_GROUND_SEC - left) / 0.15);
          hazard.scale.setScalar((proj.radius + FIGHTER_RADIUS) * pulse * (0.4 + grow * 0.6));
          hazardMat.opacity = 0.75 * Math.min(1, left / 0.45);
        }
      }

      // Winion stealth eyeball: mesh, trail and shadow vanish mid-flight
      const hidden = proj.isInvisible === true;
      const flight = proj.flightElapsed ?? 0;
      const vanishAge = hidden ? flight - WINION_EYEBALL_STEALTH_SEC : -1;
      const revealAge = proj.revealedAt !== undefined ? flight - proj.revealedAt : -1;
      const revealPop = revealAge >= 0 && revealAge < REVEAL_FLASH_SEC ? 1 - revealAge / REVEAL_FLASH_SEC : 0;

      const shadow = shadowRefs.current[i];
      const shadowMat = shadowMatRefs.current[i];
      if (shadow) shadow.visible = !hidden;
      if (shadow && shadowMat && !hidden) {
        const s = Math.max(0.62, 1 - arc * 0.42) * (noSpin ? sizeRatio * 1.15 : sizeRatio);
        // Box-hitbox walls (Hellfire) stretch their shadow to the full width
        const wide = proj.halfWidth !== undefined ? proj.halfWidth / proj.radius : 1;
        shadow.scale.set(s * wide, s, 1);
        shadowMat.opacity = 0.38 * s;
      }

      // Flicked by Hentopius: a pop + frantic tumble + cyan flare right after the flick
      const flickAge = proj.flickedAt !== undefined ? proj.age - proj.flickedAt : -1;
      const flickedBall = proj.flickBounces !== undefined;
      const flickPop = flickAge >= 0 && flickAge < 0.3 ? 1 - flickAge / 0.3 : 0;
      const elevated = elevatedRefs.current[i];
      // Homing Ball flares while it hunts, then dims and shrinks as it slows
      const homing = proj.homingPhase === 'homing' || proj.homingPhase === 'sideways';
      const spent = proj.homingPhase === 'post_homing';
      if (elevated) {
        // The slow stealth eyeball floats with an eerie bob instead of a thrown arc
        elevated.position.y = stuck
          ? 0.5
          : noSpin
            ? 0.22
            : proj.isStealthEyeball
              ? proj.y + 0.12 + Math.sin(proj.age * 5 + i) * 0.08
              : visualY;
        // The eyeball model is drawn at its hitbox size (WINION_EYEBALL_RADIUS); Boar's
        // mud boulder grows with its hitbox (2x while he rages); Hellfire's depth / height
        // follow its hitbox depth (its width is stretched below)
        const coreScale = proj.isStealthEyeball
          ? proj.radius / EYEBALL_MODEL_RADIUS
          : proj.visualType === 'boar_boulder'
            ? sizeRatio
            : proj.visualType === 'demzo_hellfire'
              ? proj.radius / HELLFIRE_HALF_DEPTH
              : // The Ink splash is drawn at its hitbox (it grows when flicked, shrinks in a Solar Wind)
                proj.visualType === 'hentopius_ink'
                ? proj.radius / INK_GLOB_RADIUS
                : sword
                ? proj.radius / SWORD_MODEL_RADIUS
                : // Shrunk by Solar Wind (the radius-driven models above shrink with their hitbox)
                  (proj.sizeMult ?? 1);
        elevated.scale.setScalar(
          coreScale *
          (homing ? 1.14 + Math.sin(proj.age * 42) * 0.1 : spent ? 0.8 : 1) *
            (1 + flickPop * 0.55) *
            (1 + revealPop * 0.45),
        );
      }
      // Homing Ball about to cross midcourt (and surge): a "!" pops up above it
      const alert = alertRefs.current[i];
      if (alert) {
        const toMid = Math.abs(proj.z);
        const warn = proj.homingPhase === 'pre_midline' && toMid < HOMING_ALERT_DIST;
        alert.visible = warn;
        if (warn) {
          const pop = Math.min(1, (HOMING_ALERT_DIST - toMid) / ALERT_POP_DIST);
          const overshoot = pop < 1 ? pop * (1 + Math.sin(pop * Math.PI) * 0.35) : 1;
          const pulse = lessAnim ? 1 : 1 + Math.sin(proj.age * 22) * 0.08;
          alert.scale.setScalar(overshoot * pulse);
          alert.position.y = ALERT_Y + (lessAnim ? 0 : Math.abs(Math.sin(proj.age * 11)) * 0.08);
        }
      }

      // Caught and shrinking in a Solar Wind: it smoulders, hotter the smaller it gets, and
      // its trail turns to smoke (it burns up for good past the burn threshold)
      const burning = proj.windShrinkTimer !== undefined && (proj.sizeMult ?? 1) < 0.999;
      const heat = burning ? Math.min(1, (1 - (proj.sizeMult ?? 1)) / 0.6) : 0;

      const flare = flareRefs.current[i];
      const flareMat = flareMatRefs.current[i];
      if (flare && flareMat) {
        const flickGlow = flickAge >= 0 && flickAge < 0.55;
        const shimmer = vanishAge >= 0 && vanishAge < VANISH_SHIMMER_SEC;
        flare.visible = homing || flickGlow || shimmer || revealPop > 0 || burning;
        if (burning) {
          const flicker = lessAnim ? 0 : Math.sin(proj.age * 37 + i) * 0.5 + Math.sin(proj.age * 61) * 0.5;
          flare.scale.setScalar(1.25 + heat * 0.45 + flicker * 0.08);
          flareMat.color.copy(FLARE_BURN).lerp(FLARE_BURN_HOT, heat * 0.7);
          flareMat.opacity = 0.3 + heat * 0.45 + flicker * 0.08;
        } else if (revealPop > 0) {
          // Sharp purple flash as the eyeball pops back into view right before impact
          flare.scale.setScalar(1.1 + revealPop * 1.4);
          flareMat.color.copy(FLARE_REVEAL);
          flareMat.opacity = 0.85 * revealPop;
        } else if (shimmer) {
          // Faint shimmer where the eyeball just vanished
          const k = vanishAge / VANISH_SHIMMER_SEC;
          flare.scale.setScalar(1 + k * 1.3);
          flareMat.color.copy(FLARE_VANISH);
          flareMat.opacity = 0.28 * (1 - k);
        } else if (homing) {
          const k = 1.55 + Math.sin(proj.age * 42) * 0.25;
          flare.scale.setScalar(k);
          flareMat.color.copy(FLARE_HOMING);
          flareMat.opacity = 0.35 + Math.sin(proj.age * 42) * 0.12;
        } else if (flickGlow) {
          flare.scale.setScalar(1.5 + flickPop * 1.2);
          flareMat.color.copy(FLARE_FLICK);
          flareMat.opacity = 0.55 * (1 - flickAge / 0.55);
        }
      }

      const dir = proj.vz > 0 ? 1 : -1;
      const chosen = pickVariant(variants, proj.ownerTeam, proj.visualType, variantFallback[proj.ownerTeam]);
      for (let v = 0; v < variants.length; v++) {
        const active = v === chosen;
        const variant = variantRefs.current[i][v];
        if (variant) {
          variant.visible = active && !hidden;
          // Variants are authored for their own team's travel direction; flip deflected balls
          if (active) {
            const natural = variants[v].team === 0 ? -1 : 1;
            variant.rotation.y = proj.vz !== 0 && dir !== natural ? Math.PI : 0;
          }
        }
        const spin = spinRefs.current[i][v];
        if (!active || !spin) continue;
        if (sword) {
          if (stuck) {
            // Planted point-down, with a faint holy quiver
            spin.rotation.set(Math.PI, Math.sin(proj.age * 30) * 0.03, 0);
          } else {
            // End over end around the lateral axis
            spin.rotation.set(spin.rotation.x + dir * delta * (flickedBall ? 34 : 22), 0, 0);
          }
        } else if (proj.visualType === 'winion_eyeball') {
          // The eyeball stares where it flies (authored pupil-forward on +Z), with a nervous wobble
          if (variant) variant.rotation.y = 0;
          spin.rotation.set(
            Math.sin(proj.age * 13 + i) * 0.14,
            Math.atan2(proj.vx, proj.vz),
            Math.sin(proj.age * 9 + i) * 0.2,
          );
        } else if (proj.visualType === 'demzo_hellfire') {
          // Flames lick and roll instead of spinning, stretched across to the column's
          // live hitbox width (the firestorm fans out and widens as it creeps)
          spin.scale.set(1, 1, 1);
          if (variant) {
            const flick = Math.sin(proj.age * 17 + i) * 0.1 + Math.sin(proj.age * 29 + i * 2) * 0.05;
            // The parent is already scaled by the depth ratio (coreScale): undo it on x
            const depthScale = proj.radius / HELLFIRE_HALF_DEPTH;
            const wide = (proj.halfWidth ?? HELLFIRE_MODEL_HALF_WIDTH) / HELLFIRE_MODEL_HALF_WIDTH / depthScale;
            variant.scale.set(wide * (1 + flick * 0.3), 1 + flick, 1);
          }
        } else if (proj.visualType === 'hentopius_ink') {
          // The U-shaped splash flies curve first, lined up with its box hitbox, with a wobble
          if (variant) variant.rotation.y = 0;
          const wobble = lessAnim ? 0 : Math.sin(proj.age * 14 + i) * (flickedBall ? 0.3 : 0.12);
          spin.rotation.set(wobble * 0.5, proj.vz >= 0 ? 0 : Math.PI, wobble);
        } else if (!noSpin) {
          const tumble = flickedBall ? 2.6 : 1;
          spin.rotation.x += dir * delta * 15 * tumble;
          spin.rotation.y += delta * 8.5 * tumble;
          spin.rotation.z += dir * delta * 5 * tumble;
        }
      }

      // Shrinking, fading team-colored ghost trail spheres
      const tc = teamColors[proj.ownerTeam];
      for (let g = 0; g < TRAIL_GHOST_COUNT; g++) {
        const gMesh = trailMeshRefs.current[i][g];
        const gMat = trailMatRefs.current[i][g];
        if (!gMesh || !gMat) continue;

        const lagSec = (g + 1) * 0.021;
        if (lessAnim || noSpin || hidden || proj.age < lagSec * 0.65) {
          gMesh.visible = false;
          continue;
        }
        if (burning) {
          // Smoke trail: an ember right behind, then grey puffs curling up and away (the
          // ball is crawling, so they trail further back than its speed alone would put them)
          const back = (g + 1) * 0.16;
          const speed = Math.max(1e-3, Math.hypot(proj.vx, proj.vz));
          gMesh.visible = true;
          gMesh.position.set(
            (-proj.vx / speed) * back + Math.sin(proj.age * 7 + g * 1.9) * 0.05 * g,
            proj.y + 0.08 + g * (0.1 + heat * 0.08),
            (-proj.vz / speed) * back,
          );
          gMat.color.copy(g === 0 ? FLARE_BURN : g === 1 ? SMOKE_LIGHT : SMOKE_DARK);
          gMesh.scale.setScalar(sizeRatio * (g === 0 ? 0.9 : 1 + g * 0.25 + heat * 0.3));
          continue;
        }
        const lagProg = Math.min(1, Math.max(0, proj.age - lagSec) / NOMINAL_FLIGHT_SEC);
        gMesh.visible = true;
        gMesh.position.set(
          -proj.vx * lagSec,
          proj.y + Math.sin(lagProg * Math.PI) * 0.36,
          -proj.vz * lagSec,
        );
        gMat.color.copy(g % 2 === 0 ? tc.glow : tc.light);
        gMesh.scale.setScalar(sizeRatio);
      }
    }

    for (let i = 0; i < MAX_RENDERED_IMPACTS; i++) {
      const mesh = impactMeshRefs.current[i];
      const mat = impactMatRefs.current[i];
      if (!mesh || !mat) continue;

      const imp = state.impacts[i];
      if (!imp) {
        mesh.visible = false;
        continue;
      }
      const progress = 1 - imp.timer / imp.maxTimer;
      const scale = 0.45 + progress * 1.5;
      mesh.visible = true;
      mesh.position.set(imp.x, 0.04, imp.z);
      mesh.scale.set(scale, scale, 1);
      const tc = teamColors[imp.team];
      mat.color.copy(tc.light);
      mat.emissive.copy(tc.glow);
      mat.opacity = Math.max(0, (1 - progress) * 0.85);
    }
  });

  return (
    <group name="projectiles-and-impacts">
      {Array.from({ length: MAX_RENDERED_PROJECTILES }).map((_, idx) => (
        <group
          key={`proj-pool-${idx}`}
          ref={(el) => {
            rootRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh
            ref={(el) => {
              hazardRefs.current[idx] = el;
            }}
            position={[0, 0.03, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
          >
            <ringGeometry args={[0.86, 1, 40]} />
            <meshBasicMaterial
              ref={(el) => {
                hazardMatRefs.current[idx] = el;
              }}
              color="#ffd54a"
              transparent
              opacity={0.75}
              depthWrite={false}
            />
          </mesh>
          <mesh
            ref={(el) => {
              shadowRefs.current[idx] = el;
            }}
            position={[0, 0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[STANDARD_ATTACK_RADIUS * 0.96, 24]} />
            <meshBasicMaterial
              ref={(el) => {
                shadowMatRefs.current[idx] = el;
              }}
              color="#0a121c"
              transparent
              opacity={0.38}
              depthWrite={false}
            />
          </mesh>

          {Array.from({ length: TRAIL_GHOST_COUNT }).map((__, gIdx) => (
            <mesh
              key={`trail-${gIdx}`}
              ref={(el) => {
                trailMeshRefs.current[idx][gIdx] = el;
              }}
              visible={false}
            >
              <sphereGeometry args={[STANDARD_ATTACK_RADIUS * (0.72 - gIdx * 0.14), 12, 12]} />
              <meshBasicMaterial
                ref={(el) => {
                  trailMatRefs.current[idx][gIdx] = el;
                }}
                transparent
                depthWrite={false}
                opacity={0.44 - gIdx * 0.095}
              />
            </mesh>
          ))}

          {/* Homing Ball warning "!" (upright, so it reads from the elevated camera) */}
          <group
            ref={(el) => {
              alertRefs.current[idx] = el;
            }}
            position={[0, ALERT_Y, 0]}
            visible={false}
          >
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.1, 0.05, 0.42, 10]} />
              <meshBasicMaterial color="#ffd60a" toneMapped={false} />
            </mesh>
            <mesh position={[0, -0.12, 0]}>
              <sphereGeometry args={[0.08, 12, 10]} />
              <meshBasicMaterial color="#ffd60a" toneMapped={false} />
            </mesh>
            {/* Dark outline (back faces of a slightly bigger shell) so it reads on the bright court */}
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.14, 0.085, 0.5, 10]} />
              <meshBasicMaterial color="#7f1d1d" side={BackSide} />
            </mesh>
            <mesh position={[0, -0.12, 0]}>
              <sphereGeometry args={[0.115, 12, 10]} />
              <meshBasicMaterial color="#7f1d1d" side={BackSide} />
            </mesh>
          </group>

          <group
            ref={(el) => {
              elevatedRefs.current[idx] = el;
            }}
            position={[0, 0.65, 0]}
          >
            <mesh
              ref={(el) => {
                flareRefs.current[idx] = el;
              }}
              visible={false}
            >
              <sphereGeometry args={[STANDARD_ATTACK_RADIUS, 16, 12]} />
              <meshBasicMaterial
                ref={(el) => {
                  flareMatRefs.current[idx] = el;
                }}
                color="#ff9a3c"
                transparent
                opacity={0.35}
                depthWrite={false}
              />
            </mesh>
            {variants.map(({ team, visual }, v) => (
              <group
                key={`${team}-${visual}`}
                ref={(el) => {
                  variantRefs.current[idx][v] = el;
                }}
                visible={false}
              >
                {/* Aura stays aligned with travel: team 0 flies toward -Z */}
                <group rotation={[0, team === 0 ? Math.PI : 0, 0]}>
                  <ProjectileAura visualType={visual} team={team} />
                </group>
                <group
                  ref={(el) => {
                    spinRefs.current[idx][v] = el;
                  }}
                >
                  <ProjectileCore visualType={visual} team={team} />
                </group>
              </group>
            ))}
          </group>
        </group>
      ))}

      {Array.from({ length: MAX_RENDERED_IMPACTS }).map((_, idx) => (
        <mesh
          key={`impact-pool-${idx}`}
          ref={(el) => {
            impactMeshRefs.current[idx] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.55, 0.88, 32]} />
          <meshStandardMaterial
            ref={(el) => {
              impactMatRefs.current[idx] = el;
            }}
            emissiveIntensity={1.8}
            transparent
            opacity={0.8}
            roughness={0.2}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
