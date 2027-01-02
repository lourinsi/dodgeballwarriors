import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  // BackSide, (only the Homing Ball "!" warning used it: Homing Ball was retired, archived in skillBank.ts)
  CanvasTexture,
  Color,
  SRGBColorSpace,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  type Sprite,
  type SpriteMaterial,
} from 'three';
import {
  FIGHTER_RADIUS,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
  getTeamPalette,
} from '../engine/constants';
import {
  CAT_YARN_PATCH_DEPTH,
  CAT_YARN_PATCH_DURATION_SEC,
  CAT_YARN_PATCH_HALF_WIDTH,
  CAT_YARN_PATCH_LOB_DURATION_SEC,
} from '../engine/warriors/constants/cat_skills';
// Homing Ball retired (archived in skillBank.ts): its "!" warning and flare are kept commented below, not deleted
// import { HOMING_ALERT_DIST } from '../engine/warriors/constants/fastboy_skills';
import { sunCounterOrbSizeMult } from '../engine/warriors/sun';
import { INK_GLOB_RADIUS } from '../engine/warriors/constants/hentopius_skills';
import { GK_SWORD_GROUND_SEC } from '../engine/warriors/constants/gods_knight_skills';
import { WINION_EYEBALL_STEALTH_SEC } from '../engine/warriors/constants/witch_skills';
import type { GameSimulation } from '../engine/simulation';
import { ownerSlotOf, teamOfSlot } from '../engine/teams';
import type { FighterId, Projectile, Team } from '../engine/types';
import { getWarriorDefinition } from '../engine/warriors/registry';
import { gameSettings } from '../game/settings';
import {
  EYEBALL_MODEL_RADIUS,
  HELLFIRE_MODEL_HALF_DEPTH,
  HELLFIRE_MODEL_HALF_WIDTH,
  NON_SPINNING_VISUALS,
  ProjectileAura,
  ProjectileCore,
} from './projectileVisuals';
import {
  applyReflectTint,
  createParrierBadgeTexture,
  isLargeReflectedHazard,
  paintReflectedSwordFade,
  REFLECT_PALETTES,
  shouldShowParrierBadge,
} from './reflectVisuals';
import {
  drawRequiemBoostFx,
  drawSpectralSkeleton,
  emptyRequiemBoostFxRefs,
  emptySpectralSkeletonRefs,
  REQUIEM_BOOST_GLOW,
  REQUIEM_BOOST_GLOW_HOT,
  storeRequiemBoostPart,
  storeSpectralPart,
} from './requiemBoostDraw';
import { RequiemBoostFx } from './RequiemBoostFx';
import {
  createRequiemGlow,
  createRequiemHopFrame,
  createRequiemPusherPose,
  RequiemFadeBook,
  requiemBoostPop,
  requiemHopFrame,
  requiemPusherCount,
  requiemPusherLayout,
  requiemPusherPose,
  requiemShotGlow,
  type RequiemPusherSpot,
} from './requiemBoostVisuals';
import { SpectralSkeleton } from './SpectralSkeleton';

// const FLARE_HOMING = new Color('#ff9a3c'); (Homing Ball retired (archived in skillBank.ts))
const FLARE_FLICK = new Color('#22d3ee');
const FLARE_VANISH = new Color('#c4b5fd');
const FLARE_REVEAL = new Color('#a21caf');
/** Solar Wind: a shrinking projectile heats from orange to white-hot as it burns away */
const FLARE_BURN = new Color('#ff6a00');
const FLARE_BURN_HOT = new Color('#fff1a8');
const SMOKE_LIGHT = new Color('#78716c');
const SMOKE_DARK = new Color('#3f3a36');
const INK_IMPACT_COLOR = new Color('#7e22ce');
const INK_IMPACT_EMISSIVE = new Color('#d946ef');
/** Fastboy's Volt Ball trails gold and white-hot instead of his team colors */
const VOLT_TRAIL_GOLD = new Color('#facc15');
const VOLT_TRAIL_HOT = new Color('#fef9c3');
/**
 * Sun's 0.8x counter-orbs: bright solar white-gold for 'sunray_q', scorched amber-crimson for Burnt Solar Orbs
 * ('solar_wind_w'), white-hot in a molten orange glow for Fused Orbs ('fused')
 */
const FLARE_COUNTER_ORB = new Color('#fff7b8');
const COUNTER_ORB_TRAIL_GOLD = new Color('#ffd447');
const COUNTER_ORB_TRAIL_HOT = new Color('#fffbe6');
const FLARE_BURNT_ORB = new Color('#ff5a14');
const BURNT_ORB_TRAIL_EMBER = new Color('#ff6a1a');
const BURNT_ORB_TRAIL_CRIMSON = new Color('#dc2626');
const BURNT_ORB_TRAIL_ASH = new Color('#4a3832');
const FLARE_FUSED_ORB = new Color('#ffa726');
const FUSED_ORB_TRAIL_HOT = new Color('#ffffff');
const FUSED_ORB_TRAIL_GOLD = new Color('#ffc53a');
const FUSED_ORB_TRAIL_MAGMA = new Color('#ff5a14');
const FUSED_ORB_TRAIL_OBSIDIAN = new Color('#24131f');
const MAX_SUN_ORB_LAUNCHES = 8;
/** Stealth eyeball: shimmer length when it vanishes, flash length when it pops back */
const VANISH_SHIMMER_SEC = 0.2;
const REVEAL_FLASH_SEC = 0.26;
/** Hitbox radius the Sacred Sword model is drawn for: a bigger GK_SWORD_RADIUS draws a bigger sword */
const SWORD_MODEL_RADIUS = 0.52;
/** Final expiration fade-out window for a planted GK Sword (opacity, scale, emissive dissolve) */
const SWORD_FADE_WINDOW_SEC = 0.45;
const SWORD_HAZARD_GOLD = new Color('#ffd54a');
// Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted):
// /** Homing Ball "!" warning: height above the ball's ground point, and how fast it pops in */
// const ALERT_Y = 1.55;
// const ALERT_POP_DIST = 0.45;
/**
 * Shots drawn at once, Skeleton Balls aside: AI matches peak at 16 in a 1v1 (Witch vs God's Knight) and 29
 * in a 2v2 (two Witches' eyeballs over planted swords)
 */
const DUEL_PROJECTILES = 24;
const MAX_RENDERED_PROJECTILES = 40;
const MAX_RENDERED_IMPACTS = 12;
/** Requiem's spectral skeletons, shared by every boosted shot (a Hellfire firestorm's three columns take nine) */
const REQUIEM_PUSHER_POOL = 16;
const REQUIEM_PUSHER_KEYS = Array.from({ length: REQUIEM_PUSHER_POOL }, (_, k) => k);
const TRAIL_GHOST_COUNT = 4;
const TEAMS = [0, 1] as const;
/** Fighter slots (2 in a 1v1, 4 in a 2v2): each one's Cat yarn lob gets its own meshes */
const MAX_FIGHTERS = 4;
const MAX_VARIANTS = 20;

const YARN_PATCH_MAX_OPACITY = 0.94;
const YARN_TRAIL_DOT_COUNT = 3;
const YARN_GUIDE_DOT_COUNT = 5;
const YARN_TOTAL_DOTS = YARN_TRAIL_DOT_COUNT + YARN_GUIDE_DOT_COUNT;
const YARN_TELEGRAPH_PARTS = 7;

const YARN_RIM_BALLS = [
  { x: -0.62, z: 0.24, rotY: 0.4, scale: 0.56 },
  { x: 0.66, z: 0.28, rotY: 2.1, scale: 0.52 },
  { x: -0.14, z: -0.38, rotY: 4.0, scale: 0.5 },
] as const;

const STICKY_YARN_RINGS: readonly [number, number, number][] = [
  [0.25, 0.15, 0],
  [1.25, 0.55, 0.4],
  [2.1, -0.5, 0.9],
  [0.85, 1.45, -0.6],
  [1.8, 2.15, 0.3],
  [-0.5, 0.95, 1.3],
];

const STICKY_GOO_BLOBS: readonly [number, number, number, number][] = [
  [0.72, 0.55, 0.35, 0.24],
  [-0.68, 0.42, -0.45, 0.21],
  [0.32, -0.74, 0.52, 0.22],
  [-0.4, -0.5, 0.68, 0.19],
  [0.12, 0.82, -0.48, 0.2],
];

const COURT_BASELINE_SPAN = Math.abs(P1_BASELINE_Z - P2_BASELINE_Z);
const NOMINAL_FLIGHT_SEC = COURT_BASELINE_SPAN / STANDARD_ATTACK_SPEED;

function makeGrid<T>(rows: number, cols: number, fill: T): T[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
}

/**
 * Procedural sticky yellow goo & tangled yarn puddle texture (transparent edges, zero box border).
 * Deterministic seed so the splash pattern stays crisp and consistent across matches.
 */
function createStickyYarnPatchTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let seed = 133791;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cx = size * 0.5;
  const cy = size * 0.5;

  // 1. Irregular organic goo splash base (no rectangular outline)
  const lobeCount = 28;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < lobeCount; i++) {
    const a = (i / lobeCount) * Math.PI * 2;
    const wave =
      Math.sin(a * 3 + 0.5) * 18 +
      Math.cos(a * 5 - 0.8) * 14 +
      (rand() - 0.5) * 26;
    const rx = 168 + wave;
    const ry = 152 + wave * 0.9;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < lobeCount; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % lobeCount];
    const mx = (curr.x + next.x) * 0.5;
    const my = (curr.y + next.y) * 0.5;
    if (i === 0) {
      const prev = pts[lobeCount - 1];
      ctx.moveTo((prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
    }
    ctx.quadraticCurveTo(curr.x, curr.y, mx, my);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 205);
  grad.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
  grad.addColorStop(0.58, 'rgba(250, 204, 21, 0.92)');
  grad.addColorStop(0.88, 'rgba(234, 179, 8, 0.84)');
  grad.addColorStop(1, 'rgba(202, 138, 4, 0.72)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Warm sticky edge rim
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(202, 138, 4, 0.55)';
  ctx.stroke();
  ctx.restore();

  // 2. Stretched sticky goo tendrils & detached droplets around the perimeter
  const tendrilCount = 11;
  for (let i = 0; i < tendrilCount; i++) {
    const a = (i / tendrilCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const startR = 135 + rand() * 20;
    const endR = 198 + rand() * 44;
    const sx = cx + Math.cos(a) * startR;
    const sy = cy + Math.sin(a) * startR * 0.9;
    const ex = cx + Math.cos(a) * endR;
    const ey = cy + Math.sin(a) * endR * 0.9;
    const perp = a + Math.PI * 0.5;
    const bend = (rand() - 0.5) * 28;
    const cpx = (sx + ex) * 0.5 + Math.cos(perp) * bend;
    const cpy = (sy + ey) * 0.5 + Math.sin(perp) * bend;

    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cpx, cpy, ex, ey);
    ctx.lineWidth = 10 + rand() * 7;
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.86)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cpx, cpy, ex, ey);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.stroke();

    // Rounded goo tip bulb
    const bulbR = 7 + rand() * 6;
    ctx.beginPath();
    ctx.arc(ex, ey, bulbR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ex - bulbR * 0.25, ey - bulbR * 0.25, bulbR * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 240, 0.8)';
    ctx.fill();
  }

  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 185 + rand() * 52;
    const dx = cx + Math.cos(a) * dist;
    const dy = cy + Math.sin(a) * dist * 0.9;
    const r = 3.5 + rand() * 6.5;
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.88)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dx - r * 0.25, dy - r * 0.25, r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 245, 0.78)';
    ctx.fill();
  }

  // 3. Messy tangled yellow yarn strands & coiled loops woven over the goo
  for (let i = 0; i < 34; i++) {
    const a1 = rand() * Math.PI * 2;
    const a2 = a1 + 0.9 + rand() * 3.4;
    const r1 = 30 + rand() * 155;
    const r2 = 30 + rand() * 155;
    const x1 = cx + Math.cos(a1) * r1;
    const y1 = cy + Math.sin(a1) * r1 * 0.88;
    const x2 = cx + Math.cos(a2) * r2;
    const y2 = cy + Math.sin(a2) * r2 * 0.88;
    const cp1x = cx + (rand() - 0.5) * 320;
    const cp1y = cy + (rand() - 0.5) * 290;
    const cp2x = cx + (rand() - 0.5) * 320;
    const cp2y = cy + (rand() - 0.5) * 290;
    const w = 3.5 + rand() * 3.2;

    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x2, y2);
    ctx.lineWidth = w + 2.4;
    ctx.strokeStyle = 'rgba(161, 98, 7, 0.62)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x2, y2);
    ctx.lineWidth = w;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.95)' : 'rgba(250, 204, 21, 0.95)';
    ctx.stroke();
  }

  // 4. Glossy wet honey/slime specular highlights
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 30 + rand() * 125;
    const hx = cx + Math.cos(a) * dist;
    const hy = cy + Math.sin(a) * dist * 0.86;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(rand() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12 + rand() * 16, 4 + rand() * 4.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 240, 0.62)';
    ctx.fill();
    ctx.restore();
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Glossy sticky yellow yarnball used for Cat's E lob and rim patch props */
function StickyYarnBall() {
  const r = STANDARD_ATTACK_RADIUS;
  return (
    <group>
      <mesh>
        <sphereGeometry args={[r * 0.9, 16, 14]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#ca8a04"
          emissiveIntensity={0.28}
          roughness={0.22}
          metalness={0.05}
        />
      </mesh>
      {STICKY_YARN_RINGS.map(([rx, ry, rz], idx) => (
        <mesh key={`sy-ring-${idx}`} rotation={[rx, ry, rz]}>
          <torusGeometry args={[r * 0.86, r * 0.16, 8, 22]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? '#fde047' : '#eab308'}
            emissive="#eab308"
            emissiveIntensity={0.2}
            roughness={0.24}
          />
        </mesh>
      ))}
      <mesh>
        <sphereGeometry args={[r * 1.05, 14, 12]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fde047"
          emissiveIntensity={0.22}
          roughness={0.08}
          metalness={0.05}
          transparent
          opacity={0.3}
          depthWrite={false}
        />
      </mesh>
      {STICKY_GOO_BLOBS.map(([bx, by, bz, br], idx) => (
        <mesh key={`sy-blob-${idx}`} position={[bx * r, by * r, bz * r]}>
          <sphereGeometry args={[br * r, 8, 8]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#facc15"
            emissiveIntensity={0.3}
            roughness={0.1}
          />
        </mesh>
      ))}
    </group>
  );
}

/** One pre-tinted look a pooled projectile can wear: a fighter slot's visual, in its team's colors */
interface ProjectileVariant {
  /** Fighter slot whose warrior throws it (in a 1v1 the slot is the team) */
  owner: FighterId;
  team: Team;
  visual: string;
}

/**
 * Which pre-mounted variant draws a projectile: the owner's own visual, else the
 * same visual from another fighter (a ball deflected by Divine Aegis keeps its
 * look), else the owner's main ball.
 */
function pickVariant(
  variants: readonly ProjectileVariant[],
  owner: FighterId,
  visual: string,
  fallback: string | undefined,
): number {
  let other = -1;
  let main = -1;
  for (let v = 0; v < variants.length; v++) {
    const cand = variants[v];
    if (cand.visual === visual) {
      if (cand.owner === owner) return v;
      if (other < 0) other = v;
    } else if (cand.owner === owner && cand.visual === fallback && main < 0) {
      main = v;
    }
  }
  return other >= 0 ? other : main;
}

/**
 * Pooled imperative renderer for every warrior's projectile visual plus
 * ghost trails and hit shockwaves. Each pool slot pre-mounts one pre-tinted
 * variant per fighter (from that fighter's warrior, in its team's colors) and
 * simply toggles visibility, so flight costs zero allocations or React re-renders.
 */
export function ProjectilesLayer({
  simulation,
  roster,
}: {
  simulation: GameSimulation;
  /** Warriors by fighter slot ([Team 0, Team 1] in a 1v1, [A0, B0, A1, B1] in a 2v2) */
  roster: readonly string[];
}) {
  // One pre-mounted variant per (fighter, visual): the warrior's main ball plus any extras
  const variants = useMemo(
    (): ProjectileVariant[] =>
      roster.flatMap((warriorId, owner) => {
        const def = getWarriorDefinition(warriorId);
        return [def.projectileVisual, ...(def.extraProjectileVisuals ?? [])].map((visual) => ({
          owner,
          team: teamOfSlot(owner),
          visual,
        }));
      }),
    [roster],
  );
  const fighterSlots = useMemo(() => roster.map((_, slot) => slot), [roster]);
  const poolSize = roster.length > 2 ? MAX_RENDERED_PROJECTILES : DUEL_PROJECTILES;
  /** This frame's shots, one per pool slot: a Skeleton Ball rolls on the turf with its rider (SkeletonBallLayer) */
  const shotsRef = useRef<Projectile[]>([]);

  const yarnPatchTexture = useMemo(() => createStickyYarnPatchTexture(), []);
  const aegisBadgeTex = useMemo(() => createParrierBadgeTexture('aegis'), []);
  const flickBadgeTex = useMemo(() => createParrierBadgeTexture('flick'), []);
  useEffect(() => () => {
    yarnPatchTexture?.dispose();
    aegisBadgeTex?.dispose();
    flickBadgeTex?.dispose();
  }, [yarnPatchTexture, aegisBadgeTex, flickBadgeTex]);

  const rootRefs = useRef<(Group | null)[]>([]);
  const shadowRefs = useRef<(Mesh | null)[]>([]);
  const shadowMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const reflectRingRefs = useRef<(Mesh | null)[]>([]);
  const reflectRingMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const reflectPadRefs = useRef<(Mesh | null)[]>([]);
  const reflectPadMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const parrierBadgeRefs = useRef<(Sprite | null)[]>([]);
  const parrierBadgeMatRefs = useRef<(SpriteMaterial | null)[]>([]);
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
  // const alertRefs = useRef<(Group | null)[]>([]); (Homing Ball's "!", retired, archived in skillBank.ts)
  const flareRefs = useRef<(Mesh | null)[]>([]);
  const flareMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const impactMeshRefs = useRef<(Mesh | null)[]>([]);
  const impactMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const sunLaunchGroupRefs = useRef<(Group | null)[]>([]);
  const sunLaunchGoldRefs = useRef<(Group | null)[]>([]);
  const sunLaunchBurntRefs = useRef<(Group | null)[]>([]);
  const sunLaunchFusedRefs = useRef<(Group | null)[]>([]);
  const sunLaunchHaloMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  /** Skelly Belly's Requiem speed glow per pool slot (a boosted shot of his side) */
  const requiemFxRefs = useRef(Array.from({ length: MAX_RENDERED_PROJECTILES }, emptyRequiemBoostFxRefs));
  const requiemGlow = useRef(createRequiemGlow());
  /** Each shot's spectral look fading in and out (by projectile id: pool slots shift, ids do not) */
  const requiemFades = useMemo(() => new RequiemFadeBook(), []);
  /** The spectral skeletons shoving boosted shots along, handed out to them in turn each frame */
  const requiemPusherRefs = useRef(Array.from({ length: REQUIEM_PUSHER_POOL }, emptySpectralSkeletonRefs));
  const requiemPusherSpots = useRef<RequiemPusherSpot[]>([]);
  const requiemPusherPoseRef = useRef(createRequiemPusherPose());
  const requiemHopRef = useRef(createRequiemHopFrame());
  const renderClock = useRef(0);

  const yarnLobRefs = useRef<(Group | null)[]>(new Array<Group | null>(MAX_FIGHTERS).fill(null));
  const yarnTrailRefs = useRef<(Mesh | null)[][]>(makeGrid(MAX_FIGHTERS, YARN_TOTAL_DOTS, null));
  const yarnTrailMatRefs = useRef<(MeshBasicMaterial | null)[][]>(makeGrid(MAX_FIGHTERS, YARN_TOTAL_DOTS, null));
  const yarnTelegraphRefs = useRef<(Group | null)[]>(new Array<Group | null>(MAX_FIGHTERS).fill(null));
  const yarnTelegraphMatRefs = useRef<(MeshBasicMaterial | null)[][]>(
    makeGrid(MAX_FIGHTERS, YARN_TELEGRAPH_PARTS, null),
  );
  const yarnPatchRefs = useRef<(Group | null)[]>(new Array<Group | null>(MAX_FIGHTERS).fill(null));
  const yarnPatchMatRefs = useRef<(MeshStandardMaterial | null)[]>(new Array<MeshStandardMaterial | null>(MAX_FIGHTERS).fill(null));
  const yarnRimBallRefs = useRef<(Group | null)[][]>(makeGrid(MAX_FIGHTERS, YARN_RIM_BALLS.length, null));

  const teamColors = useMemo(
    () =>
      TEAMS.map((team) => {
        const p = getTeamPalette(team);
        return { light: new Color(p.light), glow: new Color(p.glow) };
      }),
    [],
  );

  // Each fighter slot's main ball (the first variant it owns)
  const variantFallback = useMemo(
    () => roster.map((_, slot) => variants.find((v) => v.owner === slot)?.visual),
    [roster, variants],
  );

  useFrame((_, delta) => {
    const state = simulation.getState();
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    const frameDt = Math.min(delta, 0.05);
    renderClock.current += frameDt;
    requiemFades.begin();
    let pusherCursor = 0;
    const shots = shotsRef.current;
    shots.length = 0;
    for (const proj of state.projectiles) if (!proj.isSkeletonBall) shots.push(proj);

    for (let i = 0; i < poolSize; i++) {
      const root = rootRefs.current[i];
      if (!root) continue;

      const proj = shots[i];
      if (!proj) {
        root.visible = false;
        continue;
      }

      root.visible = true;
      root.position.set(proj.x, 0, proj.z);

      const stuck = proj.isStuckSword === true;
      const stuckWall = proj.stuckWallId !== undefined;
      const sword = proj.visualType === 'gk_sword';
      const swordFadeFrac =
        sword && stuck ? Math.max(0, Math.min(1, (proj.groundTimer ?? 0) / SWORD_FADE_WINDOW_SEC)) : 1;
      const swordFadeEased = swordFadeFrac * swordFadeFrac * (3 - 2 * swordFadeFrac);
      const catToy =
        proj.visualType === 'cat_hairball' || proj.visualType === 'cat_yarn' || proj.visualType === 'cat_jingle';
      // Subtle parabolic flight arc above the pinned ground shadow (every throw, Skeleton Ball included)
      const flightProgress = Math.min(1, proj.age / NOMINAL_FLIGHT_SEC);
      const shrapnel = proj.isBurntShrapnel === true;
      const shrapnelCrumble =
        shrapnel && proj.shrapnelRemainingRange !== undefined
          ? Math.max(0.45, Math.min(1, proj.shrapnelRemainingRange / 0.45))
          : 1;
      const arc = stuck || stuckWall ? 0 : shrapnel ? Math.sin(Math.min(1, proj.age * 4) * Math.PI) * 0.14 : Math.sin(flightProgress * Math.PI) * 0.36;
      const visualY = proj.y + arc;

      // Wide projectiles (Tentacle Slap, Hellfire) get a matching shadow / trail footprint
      const sizeRatio = proj.radius / STANDARD_ATTACK_RADIUS;
      const noSpin = NON_SPINNING_VISUALS.has(proj.visualType) || stuck || stuckWall;

      // Planted Sacred Sword: pulsing hazard ring for its time on the ground (flips palette if reflected)
      const reflectSource = proj.reflectedBy ?? null;
      const reflectPal = reflectSource ? REFLECT_PALETTES[reflectSource] : null;
      const hazard = hazardRefs.current[i];
      const hazardMat = hazardMatRefs.current[i];
      if (hazard && hazardMat) {
        hazard.visible = stuck;
        if (stuck) {
          const left = proj.groundTimer ?? 0;
          const pulse = 1 + Math.sin(proj.age * 9) * 0.06;
          const grow = Math.min(1, (GK_SWORD_GROUND_SEC - left) / 0.15);
          hazard.scale.setScalar((proj.radius + FIGHTER_RADIUS) * pulse * (0.4 + grow * 0.6) * (0.55 + 0.45 * swordFadeEased));
          hazardMat.color.copy(reflectPal ? reflectPal.ring : SWORD_HAZARD_GOLD);
          hazardMat.opacity = 0.75 * swordFadeEased;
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
        shadowMat.opacity = 0.38 * s * swordFadeEased;
      }

      // Reflected projectile/hazard ground ownership indicator (bold floor pad + thick ring on large hazards like Hellfire)
      const reflectRing = reflectRingRefs.current[i];
      const reflectRingMat = reflectRingMatRefs.current[i];
      const reflectPad = reflectPadRefs.current[i];
      const reflectPadMat = reflectPadMatRefs.current[i];
      const showGroundRing = reflectPal !== null && !hidden && !stuck && !stuckWall;
      if (reflectRing && reflectRingMat) {
        reflectRing.visible = showGroundRing;
        if (showGroundRing) {
          const largeHazard = isLargeReflectedHazard(proj);
          const pulse = lessAnim ? 1 : 1 + Math.sin(proj.age * 11 + i) * (largeHazard ? 0.06 : 0.04);
          const rx =
            proj.halfWidth !== undefined
              ? Math.max(proj.halfWidth * (largeHazard ? 1.38 : 1.18), proj.radius * 0.75) * pulse
              : Math.max(proj.radius * 1.42, STANDARD_ATTACK_RADIUS * 1.2) * pulse;
          const rz =
            proj.halfWidth !== undefined
              ? proj.radius * (largeHazard ? 1.16 : 1.25) * pulse
              : rx;
          reflectRing.scale.set(rx, rz, 1);
          reflectRingMat.color.copy(reflectPal.ring);
          reflectRingMat.opacity = largeHazard ? 0.92 : 0.78;
          if (reflectPad && reflectPadMat) {
            reflectPad.visible = largeHazard;
            if (largeHazard) {
              reflectPad.scale.set(rx * 0.96, rz * 0.96, 1);
              reflectPadMat.color.copy(reflectPal.floorWash);
              reflectPadMat.opacity = 0.34 + (lessAnim ? 0 : Math.sin(proj.age * 9 + i) * 0.06);
            }
          }
        } else if (reflectPad) {
          reflectPad.visible = false;
        }
      } else if (reflectPad) {
        reflectPad.visible = false;
      }

      // Flicked by Hentopius: a pop + frantic tumble + cyan flare right after the flick
      const flickAge = proj.flickedAt !== undefined ? proj.age - proj.flickedAt : -1;
      const flickedBall = proj.flickBounces !== undefined;
      const flickPop = flickAge >= 0 && flickAge < 0.3 ? 1 - flickAge / 0.3 : 0;
      const elevated = elevatedRefs.current[i];
      // Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted):
      // // Homing Ball flares while it hunts, then dims and shrinks as it slows
      // const homing = proj.homingPhase === 'homing' || proj.homingPhase === 'sideways';
      // const spent = proj.homingPhase === 'post_homing';
      // The slow stealth eyeball floats with an eerie bob instead of a thrown arc
      const elevatedY = stuck
        ? 0.5 - (1 - swordFadeEased) * 0.16
        : stuckWall
          ? 0.68
          : noSpin
            ? 0.22
            : proj.isStealthEyeball
              ? proj.y + 0.12 + Math.sin(proj.age * 5 + i) * 0.08
              : visualY;
      if (elevated) {
        elevated.position.y = elevatedY;
        // Every radius-driven visual scales directly with its live hitbox radius so 0.8x Sun
        // counter-orbs, Demzo's Soul Siphon scaled Ember Toss / Hellfire Firestorm, Boar's raging
        // boulder, and Solar Wind shrinks all match their collision hitboxes 1-to-1.
        const coreScale = proj.isStealthEyeball
          ? proj.radius / EYEBALL_MODEL_RADIUS
          : proj.visualType === 'demzo_hellfire'
            ? proj.radius / HELLFIRE_MODEL_HALF_DEPTH
            : proj.visualType === 'hentopius_ink'
              ? proj.radius / INK_GLOB_RADIUS
              : sword
                ? (proj.radius / SWORD_MODEL_RADIUS) * (0.45 + 0.55 * swordFadeEased)
                : sizeRatio;
        elevated.scale.setScalar(
          coreScale *
          // (homing ? 1.14 + Math.sin(proj.age * 42) * 0.1 : spent ? 0.8 : 1) * (Homing Ball, retired, archived in skillBank.ts)
            shrapnelCrumble *
            (1 + flickPop * 0.55) *
            (1 + revealPop * 0.45),
        );
      }
      // Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted):
      // // Homing Ball about to cross midcourt (and surge): a "!" pops up above it
      // const alert = alertRefs.current[i];
      // if (alert) {
      //   const toMid = Math.abs(proj.z);
      //   const warn = proj.homingPhase === 'pre_midline' && toMid < HOMING_ALERT_DIST;
      //   alert.visible = warn;
      //   if (warn) {
      //     const pop = Math.min(1, (HOMING_ALERT_DIST - toMid) / ALERT_POP_DIST);
      //     const overshoot = pop < 1 ? pop * (1 + Math.sin(pop * Math.PI) * 0.35) : 1;
      //     const pulse = lessAnim ? 1 : 1 + Math.sin(proj.age * 22) * 0.08;
      //     alert.scale.setScalar(overshoot * pulse);
      //     alert.position.y = ALERT_Y + (lessAnim ? 0 : Math.abs(Math.sin(proj.age * 11)) * 0.08);
      //   }
      // }

      // Caught and shrinking in a Solar Wind: it smoulders, hotter the smaller it gets, and
      // its trail turns to smoke (it burns up for good past the burn threshold)
      const burning = proj.windShrinkTimer !== undefined && (proj.sizeMult ?? 1) < 0.999;
      const heat = burning ? Math.min(1, (1 - (proj.sizeMult ?? 1)) / 0.6) : 0;

      // Floating parrier badge on reflected ultimates and lingering hazards only (never on fast Q balls)
      const badge = parrierBadgeRefs.current[i];
      const badgeMat = parrierBadgeMatRefs.current[i];
      if (badge && badgeMat) {
        const showBadge = reflectSource !== null && !hidden && shouldShowParrierBadge(proj);
        const tex = reflectSource === 'aegis' ? aegisBadgeTex : reflectSource === 'flick' ? flickBadgeTex : null;
        if (showBadge && tex) {
          if (badgeMat.map !== tex) {
            badgeMat.map = tex;
            badgeMat.needsUpdate = true;
          }
          const baseY =
            proj.visualType === 'demzo_hellfire'
              ? (proj.radius / HELLFIRE_MODEL_HALF_DEPTH) * 2.95 + 0.45
              : stuck
                ? 1.55
                : elevatedY + proj.radius * 1.6 + 0.55;
          const bob = lessAnim ? 0 : Math.sin(proj.age * 6.5 + i) * 0.08;
          const badgeSize = proj.visualType === 'demzo_hellfire' ? 0.88 : 0.68;
          badge.visible = true;
          badge.position.set(0, baseY + bob, 0);
          badge.scale.set(badgeSize, badgeSize, 1);
          badgeMat.opacity = stuck ? 0.95 * swordFadeEased : 0.96;
        } else {
          badge.visible = false;
        }
      }

      const flare = flareRefs.current[i];
      const flareMat = flareMatRefs.current[i];
      if (flare && flareMat) {
        const flickGlow = flickAge >= 0 && flickAge < 0.55;
        const shimmer = vanishAge >= 0 && vanishAge < VANISH_SHIMMER_SEC;
        const counterOrb = proj.isCounterOrb === true;
        // (Homing Ball, now retired, flared too: `homing || flickGlow || ...`)
        flare.visible = (flickGlow && (!catToy || reflectPal !== null)) || (!catToy && (shimmer || revealPop > 0 || burning || counterOrb));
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
        // Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted):
        // } else if (homing) {
        //   const k = 1.55 + Math.sin(proj.age * 42) * 0.25;
        //   flare.scale.setScalar(k);
        //   flareMat.color.copy(FLARE_HOMING);
        //   flareMat.opacity = 0.35 + Math.sin(proj.age * 42) * 0.12;
        } else if (flickGlow) {
          flare.scale.setScalar(1.5 + flickPop * 1.2);
          flareMat.color.copy(reflectPal ? reflectPal.flare : FLARE_FLICK);
          flareMat.opacity = 0.55 * (1 - flickAge / 0.55);
        } else if (counterOrb) {
          // Bright solar rim flash for 'sunray_q' orbs; scorched amber-crimson ember rim for Burnt Solar Orbs
          // ('solar_wind_w'); a wider molten one around a Fused Orb's rings
          const isFusedOrb = proj.counterOrbOrigin === 'fused';
          const isBurntOrb = proj.counterOrbOrigin === 'solar_wind_w' || proj.visualType === 'sun_orb_burnt';
          const snapBurst = proj.age < 0.28 ? 1 - proj.age / 0.28 : 0;
          const shimmerWave = lessAnim ? 0 : Math.sin(proj.age * 34 + i) * 0.08;
          flare.scale.setScalar((isFusedOrb ? 1.6 : 1.38) + snapBurst * 0.65 + shimmerWave);
          flareMat.color.copy(isFusedOrb ? FLARE_FUSED_ORB : isBurntOrb ? FLARE_BURNT_ORB : FLARE_COUNTER_ORB);
          flareMat.opacity = (isBurntOrb || isFusedOrb ? 0.4 : 0.34) + snapBurst * 0.42;
        }
      }

      // Sped up by Skelly Belly's Requiem (a shot of his side, his teammate's included): the shared teal
      // halo, a small pop as the boost reaches it mid-flight, teal streaks and motes behind it, spectral
      // skeletons shoving it along, and a teal trail below. Never on a hidden stealth eyeball, a planted
      // sword or one stuck in a Bone Wall (requiemShotGlow). It fades out quickly once the boost leaves a
      // shot still flying (Requiem over, parried or Flicked away); hitting something (planting, sticking
      // in a wall, vanishing into stealth) takes it away at once, as a landed shot takes it with it
      const glow = requiemShotGlow(proj, requiemGlow.current);
      const boosted = glow.boosted && !hidden;
      const level = requiemFades.level(proj.id, boosted, hidden || stuck || stuckWall ? Infinity : frameDt);
      const pop = requiemBoostPop(glow.since);
      const wideHalf = proj.halfWidth ?? proj.radius;
      const flightSpeed = Math.hypot(proj.vx, proj.vz);
      const headX = flightSpeed > 1e-6 ? proj.vx / flightSpeed : 0;
      const headZ = flightSpeed > 1e-6 ? proj.vz / flightSpeed : proj.ownerTeam === 0 ? -1 : 1;
      const heading = Math.atan2(headX, headZ);
      drawRequiemBoostFx(requiemFxRefs.current[i], {
        level,
        pop,
        // A wall of fire or a U-shaped splash stands on its box hitbox: wrap its body, not a ball
        y: proj.halfWidth !== undefined ? elevatedY + proj.radius * 0.6 : elevatedY,
        rx: wideHalf,
        ry: Math.max(proj.radius, STANDARD_ATTACK_RADIUS),
        rz: proj.radius,
        strength: 0.42,
        heading,
        speed: flightSpeed,
        t: renderClock.current,
        phase: i * 1.3,
        lessAnim,
      });
      // Its spectral skeletons: one on a ball, two on a heavy boulder or the Ink splash, a crew of three
      // on a Hellfire column (requiemPusherCount), shoving it along from behind and its flanks
      if (level > 0.003) {
        const count = requiemPusherCount(proj);
        const spots = requiemPusherSpots.current;
        requiemPusherLayout(count, wideHalf, proj.radius, proj.id * 1.37, spots);
        for (let k = 0; k < count && pusherCursor < REQUIEM_PUSHER_POOL; k++) {
          const spot = spots[k];
          const pose = requiemPusherPose(spot.role, renderClock.current, spot.phase, lessAnim, requiemPusherPoseRef.current);
          // Its right is (headZ, -headX); a column's crew stands on the ground, a ball's grips its center
          drawSpectralSkeleton(requiemPusherRefs.current[pusherCursor], {
            x: proj.x + headZ * spot.side - headX * spot.back,
            y: count === 3 ? spot.up : elevatedY + spot.up,
            z: proj.z - headX * spot.side - headZ * spot.back,
            heading,
            scale: spot.scale,
            level,
            pop,
            pose,
          });
          pusherCursor++;
        }
      }

      const dir = proj.vz > 0 ? 1 : -1;
      const ownerSlot = ownerSlotOf(proj);
      const chosen = pickVariant(variants, ownerSlot, proj.visualType, variantFallback[ownerSlot]);
      for (let v = 0; v < variants.length; v++) {
        const active = v === chosen;
        const variant = variantRefs.current[i][v];
        if (variant) {
          variant.visible = active && !hidden;
          // Variants are authored for their own team's travel direction; flip deflected balls
          if (active) {
            applyReflectTint(variant, reflectSource);
            const natural = variants[v].team === 0 ? -1 : 1;
            // The Volt Ball, Sun's curveball counter-orbs, and their shrapnel align along live velocity
            variant.rotation.y =
              proj.visualType === 'fastboy_volt' || proj.isCounterOrb || proj.isBurntShrapnel
                ? Math.atan2(natural * proj.vx, natural * proj.vz)
                : proj.vz !== 0 && dir !== natural
                  ? Math.PI
                  : 0;
          }
        }
        const spin = spinRefs.current[i][v];
        if (!active || !spin) continue;
        if (sword) {
          if (variant) paintReflectedSwordFade(variant, swordFadeFrac);
          if (stuck) {
            // Planted point-down, with a faint holy quiver and final expiration fade-out
            spin.rotation.set(Math.PI, Math.sin(proj.age * 30) * 0.03 * swordFadeEased, 0);
          } else if (stuckWall) {
            // Embedded horizontally into the Bone Wall with a faint quiver (duration paused)
            const embedDir = (proj.savedVz ?? (proj.ownerTeam === 0 ? -1 : 1)) < 0 ? -1 : 1;
            spin.rotation.set(embedDir * (Math.PI / 2), 0, Math.sin(proj.age * 30) * 0.03);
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
            const depthScale = proj.radius / HELLFIRE_MODEL_HALF_DEPTH;
            const wide = (proj.halfWidth ?? HELLFIRE_MODEL_HALF_WIDTH) / HELLFIRE_MODEL_HALF_WIDTH / depthScale;
            variant.scale.set(wide * (1 + flick * 0.3), 1 + flick, 1);
          }
        } else if (proj.visualType === 'hentopius_ink') {
          // The U-shaped splash flies curve first, lined up with its box hitbox, with a wobble
          if (variant) variant.rotation.y = 0;
          const wobble = lessAnim ? 0 : Math.sin(proj.age * 14 + i) * (flickedBall ? 0.3 : 0.12);
          spin.rotation.set(wobble * 0.5, proj.vz >= 0 ? 0 : Math.PI, wobble);
        } else if (proj.visualType === 'cat_yarn') {
          // Yarnball: turn the yarn (and its loose tail) along its flight so it rolls the way it
          // travels (a straight throw keeps the authored pose; a flicked or parried one angles off)
          const natural = variants[v].team === 0 ? -1 : 1;
          if (variant) variant.rotation.y = Math.atan2(natural * proj.vx, natural * proj.vz);
          spin.rotation.x += natural * delta * 11;
          spin.rotation.y = 0;
          spin.rotation.z = 0;
        } else if (catToy) {
          spin.rotation.x += dir * delta * 11;
          spin.rotation.y = 0;
          spin.rotation.z = 0;
        } else if (proj.isBurntShrapnel) {
          spin.rotation.x += delta * 24;
          spin.rotation.y += delta * 18;
          spin.rotation.z += delta * 14;
        } else if (!noSpin) {
          const tumble = flickedBall ? 2.6 : 1;
          spin.rotation.x += dir * delta * 15 * tumble;
          spin.rotation.y += delta * 8.5 * tumble;
          spin.rotation.z += dir * delta * 5 * tumble;
        }
      }

      // Shrinking, fading team-colored ghost trail spheres
      const tc = teamColors[proj.ownerTeam];
      const volt = proj.visualType === 'fastboy_volt';
      const counterOrb = proj.isCounterOrb === true;
      const fusedOrb = proj.counterOrbOrigin === 'fused' || proj.visualType === 'sun_fused_shrapnel';
      const burntOrb =
        (counterOrb && (proj.counterOrbOrigin === 'solar_wind_w' || proj.visualType === 'sun_orb_burnt')) ||
        proj.isBurntShrapnel === true;
      for (let g = 0; g < TRAIL_GHOST_COUNT; g++) {
        const gMesh = trailMeshRefs.current[i][g];
        const gMat = trailMatRefs.current[i][g];
        if (!gMesh || !gMat) continue;

        const lagSec = (g + 1) * 0.021;
        // Brief ember/ash trail on shrapnel (only 2 ghosts)
        if (proj.isBurntShrapnel && g >= 2) {
          gMesh.visible = false;
          continue;
        }
        // A cat toy draws no trail of its own, unless Requiem-boosted or reflected by Aegis/Flick
        if (lessAnim || noSpin || hidden || (catToy && !boosted && reflectPal === null) || proj.age < lagSec * 0.65) {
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
        gMesh.position.set(-proj.vx * lagSec, proj.y + Math.sin(lagProg * Math.PI) * 0.36, -proj.vz * lagSec);
        // Reflected shots shift trail into the parrier's palette (holy gold for Aegis, dark purple / magenta for Flick)
        gMat.color.copy(
          reflectPal
            ? g % 2 === 0
              ? reflectPal.trailHot
              : reflectPal.trailPrimary
            : boosted
              ? g % 2 === 0
                ? REQUIEM_BOOST_GLOW
                : REQUIEM_BOOST_GLOW_HOT
              : volt
                ? g % 2 === 0
                  ? VOLT_TRAIL_GOLD
                  : VOLT_TRAIL_HOT
                : fusedOrb
                  ? g === 0
                    ? FUSED_ORB_TRAIL_HOT
                    : g === 1
                      ? FUSED_ORB_TRAIL_GOLD
                      : g === 2
                        ? FUSED_ORB_TRAIL_MAGMA
                        : FUSED_ORB_TRAIL_OBSIDIAN
                  : burntOrb
                    ? g === 0
                      ? BURNT_ORB_TRAIL_EMBER
                      : g === 1
                        ? BURNT_ORB_TRAIL_CRIMSON
                        : BURNT_ORB_TRAIL_ASH
                    : counterOrb
                      ? g % 2 === 0
                        ? COUNTER_ORB_TRAIL_HOT
                        : COUNTER_ORB_TRAIL_GOLD
                      : g % 2 === 0
                        ? tc.glow
                        : tc.light,
        );
        gMesh.scale.setScalar(counterOrb ? sizeRatio * 1.15 : sizeRatio);
      }
    }
    // Shots gone since last frame take their fade and spectral skeletons with them
    // A boosted shot that ended on a hit or a guard: its spectral skeleton breaks free and leaps back off
    // it (the sim's Skeleton Ball knock-back, a bounce with `requiem`), fading into the Skeleton it lands as
    for (const hop of state.skellyBounces) {
      if (!hop.requiem || pusherCursor >= REQUIEM_PUSHER_POOL) continue;
      const f = requiemHopFrame(hop, requiemHopRef.current);
      if (f.level <= 0.003) continue;
      const pose = requiemPusherPose('surge', renderClock.current, hop.ballId * 0.7, lessAnim, requiemPusherPoseRef.current);
      drawSpectralSkeleton(requiemPusherRefs.current[pusherCursor], {
        x: f.x,
        y: f.y,
        z: f.z,
        heading: f.heading,
        scale: f.scale,
        level: f.level,
        pop: f.pop,
        pose,
      });
      pusherCursor++;
    }
    requiemFades.end();
    for (let k = pusherCursor; k < REQUIEM_PUSHER_POOL; k++) drawSpectralSkeleton(requiemPusherRefs.current[k], null);

    // Cat's E: sticky yellow airborne yarnball lob + dashed trajectory + crosshair + goo puddle
    for (let slot = 0; slot < state.fighters.length && slot < MAX_FIGHTERS; slot++) {
      const cat = state.fighters[slot];
      const lob = yarnLobRefs.current[slot];
      const trailDots = yarnTrailRefs.current[slot];
      const trailMats = yarnTrailMatRefs.current[slot];
      const telegraph = yarnTelegraphRefs.current[slot];
      const telegraphMats = yarnTelegraphMatRefs.current[slot];
      const patch = yarnPatchRefs.current[slot];
      const patchMat = yarnPatchMatRefs.current[slot];
      const rimBalls = yarnRimBallRefs.current[slot];
      if (!lob || !telegraph || !patch) continue;

      if (cat.warriorId !== 'cat') {
        lob.visible = false;
        telegraph.visible = false;
        patch.visible = false;
        for (let d = 0; d < YARN_TOTAL_DOTS; d++) {
          const dot = trailDots[d];
          if (dot) dot.visible = false;
        }
        continue;
      }

      const inFlight = cat.yarnLobTimer > 0;
      lob.visible = inFlight;
      telegraph.visible = inFlight;
      if (inFlight) {
        const progress = Math.min(1, Math.max(0, 1 - cat.yarnLobTimer / CAT_YARN_PATCH_LOB_DURATION_SEC));
        const arcX = (t: number) => cat.yarnLobFromX + (cat.yarnPatchX - cat.yarnLobFromX) * t;
        const arcY = (t: number) => cat.yarnLobFromY * (1 - t) + Math.sin(t * Math.PI) * 1.35 + 0.18 * t;
        const arcZ = (t: number) => cat.yarnLobFromZ + (cat.yarnPatchZ - cat.yarnLobFromZ) * t;

        lob.position.set(arcX(progress), arcY(progress), arcZ(progress));
        if (lessAnim) {
          lob.rotation.set(0, 0, 0);
        } else {
          lob.rotation.set(progress * Math.PI * 3, 0, progress * Math.PI * 4);
        }

        // Sticky goo droplets trailing behind the airborne lob
        for (let d = 0; d < YARN_TRAIL_DOT_COUNT; d++) {
          const dot = trailDots[d];
          const mat = trailMats[d];
          if (!dot || !mat) continue;
          const t = progress - (d + 1) * 0.065;
          if (lessAnim || t <= 0.02) {
            dot.visible = false;
            continue;
          }
          dot.visible = true;
          dot.position.set(arcX(t), arcY(t), arcZ(t));
          dot.scale.setScalar(0.14 - d * 0.028);
          mat.opacity = 0.85 - d * 0.22;
        }

        // Dashed yellow ground guide beads leading to the landing crosshair
        for (let g = 0; g < YARN_GUIDE_DOT_COUNT; g++) {
          const idx = YARN_TRAIL_DOT_COUNT + g;
          const dot = trailDots[idx];
          const mat = trailMats[idx];
          if (!dot || !mat) continue;
          const t = (g + 1) / (YARN_GUIDE_DOT_COUNT + 1);
          if (lessAnim || t <= progress + 0.04) {
            dot.visible = false;
            continue;
          }
          dot.visible = true;
          dot.position.set(arcX(t), 0.06, arcZ(t));
          dot.scale.setScalar(0.085);
          mat.opacity = 0.78;
        }

        telegraph.position.set(cat.yarnPatchX, 0.045, cat.yarnPatchZ);
        const pulse = lessAnim ? 0.82 : 0.72 + Math.sin(progress * Math.PI * 6) * 0.14;
        for (let k = 0; k < YARN_TELEGRAPH_PARTS; k++) {
          const tMat = telegraphMats[k];
          if (tMat) tMat.opacity = k === 0 ? pulse * 0.52 : pulse;
        }
      } else {
        for (let d = 0; d < YARN_TOTAL_DOTS; d++) {
          const dot = trailDots[d];
          if (dot) dot.visible = false;
        }
      }

      const patchActive = cat.yarnPatchTimer > 0 && !inFlight;
      patch.visible = patchActive;
      if (patchActive) {
        patch.position.set(cat.yarnPatchX, 0.04, cat.yarnPatchZ);
        const elapsed = Math.max(0, CAT_YARN_PATCH_DURATION_SEC - cat.yarnPatchTimer);
        const splatT = Math.min(1, elapsed / 0.12);
        const splat = lessAnim
          ? 1
          : splatT < 1
            ? 0.35 + 0.65 * (1 - (1 - splatT) * (1 - splatT) * (1 - splatT)) + Math.sin(splatT * Math.PI) * 0.14
            : 1;
        const fadeT = Math.min(1, Math.max(0, cat.yarnPatchTimer / 0.4));
        const fade = fadeT * fadeT * (3 - 2 * fadeT);

        patch.scale.set(splat, 1, splat);
        if (patchMat) {
          patchMat.opacity = YARN_PATCH_MAX_OPACITY * fade;
        }
        for (let r = 0; r < YARN_RIM_BALLS.length; r++) {
          const ball = rimBalls[r];
          if (!ball) continue;
          const s = YARN_RIM_BALLS[r].scale * fade;
          ball.scale.set(s, s * 0.76, s);
        }
      }
    }

    // Sun's triggered counter-orbs whipping rapidly along his orbit ring to the release shoulder (<= 0.15s)
    const launches = state.sunOrbLaunches;
    for (let i = 0; i < MAX_SUN_ORB_LAUNCHES; i++) {
      const grp = sunLaunchGroupRefs.current[i];
      if (!grp) continue;
      const launch = launches[i];
      if (!launch) {
        grp.visible = false;
        continue;
      }
      const u = Math.min(1, Math.max(0, launch.elapsed / Math.max(1e-6, launch.duration)));
      grp.visible = true;
      grp.position.set(launch.x, launch.y, launch.z);
      grp.scale.setScalar((0.46 + u * 0.54) * sunCounterOrbSizeMult(launch.origin));
      const goldMesh = sunLaunchGoldRefs.current[i];
      const burntMesh = sunLaunchBurntRefs.current[i];
      const fusedMesh = sunLaunchFusedRefs.current[i];
      if (goldMesh) goldMesh.visible = launch.origin === 'sunray_q';
      if (burntMesh) burntMesh.visible = launch.origin === 'solar_wind_w';
      if (fusedMesh) fusedMesh.visible = launch.origin === 'fused';
      if (!lessAnim) {
        grp.rotation.y += frameDt * 16;
        grp.rotation.x += frameDt * 8;
      }
      const haloMat = sunLaunchHaloMatRefs.current[i];
      if (haloMat) {
        haloMat.color.copy(
          launch.origin === 'fused' ? FLARE_FUSED_ORB : launch.origin === 'solar_wind_w' ? FLARE_BURNT_ORB : FLARE_COUNTER_ORB,
        );
        haloMat.opacity = 0.5 + u * 0.45;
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
      const scale = (0.45 + progress * 1.5) * (imp.isInk ? 1.2 : 1);
      mesh.visible = true;
      mesh.position.set(imp.x, 0.04, imp.z);
      mesh.scale.set(scale, scale, 1);
      if (imp.isInk) {
        mat.color.copy(INK_IMPACT_COLOR);
        mat.emissive.copy(INK_IMPACT_EMISSIVE);
      } else {
        const tc = teamColors[imp.team];
        mat.color.copy(tc.light);
        mat.emissive.copy(tc.glow);
      }
      mat.opacity = Math.max(0, (1 - progress) * 0.85);
    }
  });

  return (
    <group name="projectiles-and-impacts">
      {fighterSlots.map((slot) => (
        <group key={`cat-yarn-${slot}`}>
          {/* Airborne sticky yellow yarnball */}
          <group
            ref={(el) => {
              yarnLobRefs.current[slot] = el;
            }}
            visible={false}
          >
            <group scale={0.85}>
              <StickyYarnBall />
            </group>
          </group>

          {/* Sticky trail droplets + dashed guide beads */}
          {Array.from({ length: YARN_TOTAL_DOTS }).map((_, d) => (
            <mesh
              key={`yarn-dot-${slot}-${d}`}
              ref={(el) => {
                yarnTrailRefs.current[slot][d] = el;
              }}
              visible={false}
            >
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial
                ref={(el) => {
                  yarnTrailMatRefs.current[slot][d] = el;
                }}
                color={d < YARN_TRAIL_DOT_COUNT ? '#facc15' : '#fef08a'}
                transparent
                opacity={0.8}
                depthWrite={false}
              />
            </mesh>
          ))}

          {/* Landing yellow crosshair reticle + patch footprint outline */}
          <group
            ref={(el) => {
              yarnTelegraphRefs.current[slot] = el;
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
          >
            <mesh scale={[CAT_YARN_PATCH_HALF_WIDTH, CAT_YARN_PATCH_DEPTH / 2, 1]}>
              <ringGeometry args={[0.93, 1, 48]} />
              <meshBasicMaterial
                ref={(el) => {
                  yarnTelegraphMatRefs.current[slot][0] = el;
                }}
                color="#facc15"
                transparent
                opacity={0.42}
                depthWrite={false}
              />
            </mesh>
            <mesh>
              <ringGeometry args={[0.42, 0.54, 32]} />
              <meshBasicMaterial
                ref={(el) => {
                  yarnTelegraphMatRefs.current[slot][1] = el;
                }}
                color="#fde047"
                transparent
                opacity={0.82}
                depthWrite={false}
              />
            </mesh>
            <mesh>
              <circleGeometry args={[0.11, 16]} />
              <meshBasicMaterial
                ref={(el) => {
                  yarnTelegraphMatRefs.current[slot][2] = el;
                }}
                color="#fef9c3"
                transparent
                opacity={0.88}
                depthWrite={false}
              />
            </mesh>
            {(
              [
                [0.58, 0, 0],
                [-0.58, 0, 0],
                [0, 0.58, Math.PI / 2],
                [0, -0.58, Math.PI / 2],
              ] as const
            ).map(([tx, ty, rot], idx) => (
              <mesh key={`yarn-tick-${idx}`} position={[tx, ty, 0.002]} rotation={[0, 0, rot]}>
                <planeGeometry args={[0.28, 0.065]} />
                <meshBasicMaterial
                  ref={(el) => {
                    yarnTelegraphMatRefs.current[slot][3 + idx] = el;
                  }}
                  color="#fde047"
                  transparent
                  opacity={0.85}
                  depthWrite={false}
                />
              </mesh>
            ))}
          </group>

          {/* Landed sticky yellow goo & tangled yarn puddle + 3 small rim yarnballs */}
          <group
            ref={(el) => {
              yarnPatchRefs.current[slot] = el;
            }}
            visible={false}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
              <planeGeometry args={[CAT_YARN_PATCH_HALF_WIDTH * 2 * 1.14, CAT_YARN_PATCH_DEPTH * 1.2]} />
              <meshStandardMaterial
                ref={(el) => {
                  yarnPatchMatRefs.current[slot] = el;
                }}
                map={yarnPatchTexture ?? undefined}
                color="#ffffff"
                emissive="#facc15"
                emissiveIntensity={0.32}
                roughness={0.16}
                metalness={0.05}
                transparent
                opacity={YARN_PATCH_MAX_OPACITY}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-1}
              />
            </mesh>
            {YARN_RIM_BALLS.map((ball, idx) => (
              <group
                key={`yarn-rim-ball-${slot}-${idx}`}
                ref={(el) => {
                  yarnRimBallRefs.current[slot][idx] = el;
                }}
                position={[
                  ball.x * CAT_YARN_PATCH_HALF_WIDTH,
                  0.13,
                  ball.z * CAT_YARN_PATCH_DEPTH,
                ]}
                rotation={[0, ball.rotY, 0]}
                scale={[ball.scale, ball.scale * 0.76, ball.scale]}
              >
                <StickyYarnBall />
              </group>
            ))}
          </group>
        </group>
      ))}
      {Array.from({ length: poolSize }).map((_, idx) => (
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
          {/* Skelly Belly's Requiem speed glow (halo, pop ring, streaks and motes), sized per frame */}
          <RequiemBoostFx
            onPart={(part, el, index) => {
              storeRequiemBoostPart(requiemFxRefs.current[idx], part, el, index);
            }}
          />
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

          {/* Bold ground pad + ring indicating reflected ownership on the court floor */}
          <mesh
            ref={(el) => {
              reflectPadRefs.current[idx] = el;
            }}
            position={[0, 0.026, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
          >
            <circleGeometry args={[0.92, 36]} />
            <meshBasicMaterial
              ref={(el) => {
                reflectPadMatRefs.current[idx] = el;
              }}
              color="#f59e0b"
              transparent
              opacity={0.34}
              depthWrite={false}
            />
          </mesh>
          <mesh
            ref={(el) => {
              reflectRingRefs.current[idx] = el;
            }}
            position={[0, 0.032, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
          >
            <ringGeometry args={[0.78, 1, 40]} />
            <meshBasicMaterial
              ref={(el) => {
                reflectRingMatRefs.current[idx] = el;
              }}
              color="#ffd54a"
              transparent
              opacity={0.82}
              depthWrite={false}
            />
          </mesh>

          {/* Floating parrier badge for reflected ultimates and lingering hazards only */}
          <sprite
            ref={(el) => {
              parrierBadgeRefs.current[idx] = el;
            }}
            visible={false}
          >
            <spriteMaterial
              ref={(el) => {
                parrierBadgeMatRefs.current[idx] = el;
              }}
              transparent
              opacity={0.96}
              depthWrite={false}
            />
          </sprite>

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

          {/* Homing Ball warning "!" (upright, so it reads from the elevated camera). Homing Ball was
              retired, archived in skillBank.ts: kept commented, not deleted, so it can be restored:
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
            (Dark outline: back faces of a slightly bigger shell, so it reads on the bright court)
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.14, 0.085, 0.5, 10]} />
              <meshBasicMaterial color="#7f1d1d" side={BackSide} />
            </mesh>
            <mesh position={[0, -0.12, 0]}>
              <sphereGeometry args={[0.115, 12, 10]} />
              <meshBasicMaterial color="#7f1d1d" side={BackSide} />
            </mesh>
          </group>
          */}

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
            {variants.map(({ owner, team, visual }, v) => (
              <group
                key={`${owner}-${visual}`}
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

      {/* Requiem's spectral skeletons (world space), handed out to the boosted shots each frame */}
      {REQUIEM_PUSHER_KEYS.map((k) => (
        <SpectralSkeleton
          key={`requiem-pusher-${k}`}
          onPart={(part, el) => {
            storeSpectralPart(requiemPusherRefs.current[k], part, el);
          }}
        />
      ))}

      {Array.from({ length: MAX_SUN_ORB_LAUNCHES }).map((_, idx) => (
        <group
          key={`sun-orb-launch-${idx}`}
          ref={(el) => {
            sunLaunchGroupRefs.current[idx] = el;
          }}
          visible={false}
        >
          <group
            ref={(el) => {
              sunLaunchGoldRefs.current[idx] = el;
            }}
          >
            <ProjectileCore visualType="sun_orb" team={0} />
          </group>
          <group
            ref={(el) => {
              sunLaunchBurntRefs.current[idx] = el;
            }}
            visible={false}
          >
            <ProjectileCore visualType="sun_orb_burnt" team={0} />
          </group>
          <group
            ref={(el) => {
              sunLaunchFusedRefs.current[idx] = el;
            }}
            visible={false}
          >
            <ProjectileCore visualType="sun_orb_fused" team={0} />
          </group>
          <mesh scale={1.45}>
            <sphereGeometry args={[STANDARD_ATTACK_RADIUS, 14, 12]} />
            <meshBasicMaterial
              ref={(el) => {
                sunLaunchHaloMatRefs.current[idx] = el;
              }}
              color="#fff7b8"
              transparent
              opacity={0.65}
              depthWrite={false}
            />
          </mesh>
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