/**
 * Skelly Belly's rolling Q Skeleton Ball, render side only: the roll, the tiny skeleton balancing on
 * top of it, the arc it flies when an unblocked hit knocks it back (the sim's SkeletonBallBounce), and
 * that rider's drop-off into the Skeleton the ball bursts into where it lands. A Soul Siphon (cause
 * 'siphon') plays differently: Demzo grabs the ball and it cracks open right there (the Round 9 crack:
 * shards, shell halves, flare, flecks), its mini skeleton popping out on the turf (clashLandingFrame),
 * no rider dropping off a ball top. A Solar Wind (cause 'solar_wind') slows and shrinks the ball like
 * any other, smouldering hotter the smaller it gets (skeletonBallHeat) while its rider keeps its full
 * size; once the wind burns it away it cracks open the same way where it burned, its full-size skeleton
 * popping out on the turf. (Projectile clashing, which first used the crack and flew its
 * skeleton on a forward hop, flyingSkeletonPose, is disabled: that code is commented out.) Also
 * the arc every dropped Skull Marker flies to where it lands (skullArcPose, played by SkellyLayer).
 * Every one of those arcs peaks in proportion to the ground it covers (bounceArcPeak).
 *
 * Everything here READS the simulation and never writes it. The roll orientation, the rider's balance
 * sway and pedaling, the cracks (a Siphon's, a Solar Wind's burn), and the drop-off live in renderer state keyed by
 * projectile / skeleton id, so they can never move a sim coordinate or change a collision
 * (scripts/verify-skill-entity.ts checks that the sim runs bit-identical with and without this
 * tracker). Three.js-free on purpose, so it runs headless: SkeletonBallLayer copies the numbers onto
 * meshes, SkellyLayer plays the drop-off and the cracked ball's touchdown.
 */
import type { FighterState, MatchStatus, Projectile, ReflectSource, Skeleton, SkeletonBallBounce, SkullMarker, Team } from '../engine/types';
import { SKELLY_BALL_RADIUS } from '../engine/warriors/constants/skelly_belly_skills';
import { createRequiemGlow, requiemShotGlow, stepRequiemFade, type RequiemGlow } from './requiemBoostVisuals';

/** The ball is drawn just inside its hitbox and rolls on the turf at that radius */
export const SKELETON_BALL_DRAW_SCALE = 0.86;
/** Rider pedal cycles per radian rolled: about 1.6 strides a ball turn, a furious scurry at full speed */
export const RIDER_STRIDE_PER_ROLL = 1.6;
/** How fast the rider swings round to face where the ball goes (rad/s): a reflected ball spins it about */
export const RIDER_TURN_RAD_PER_SEC = 17;
/** A ball that left the court is remembered this long, for its rider's drop-off or its dissolve */
export const DEPARTED_KEEP_SEC = 1.0;
/** Drop-off: the rider steps off the bursting ball and lands as the spawned Skeleton, this long */
export const RIDER_DROP_SEC = 0.28;
/** Wall shatter (a back or side wall): the ball and its rider dissolve into bone shards over this long */
export const BALL_DISSOLVE_SEC = 0.42;
/**
 * Every render-only bounce arc (a knocked-back ball, a bouncing Skull Marker; the sim flies them all
 * flat) peaks at this share of the ground it covers: a 2-3 unit hop about 0.6-0.9 up, a 4-5 unit
 * back-wall ricochet about 1.2-1.5 (bounceArcPeak)...
 */
export const BOUNCE_ARC_PEAK_PER_UNIT = 0.3;
/** ...never lower than this for a hop long enough to arc at all... */
export const BOUNCE_ARC_MIN_PEAK = 0.35;
/** ...never higher than this... */
export const BOUNCE_ARC_MAX_PEAK = 1.5;
/** ...and never above this share of its own length (a short, baseline-held hop scales down, no pop-up) */
export const BOUNCE_ARC_MAX_RISE = 0.5;
/** A cracked-open ball (a Soul Siphon's, or a Solar Wind's burn): its shards, shell halves and team flecks fade out in place over this long */
export const CLASH_CRACK_SEC = 0.45;
/** A Bone Wall forward-launched skeleton pops out of the crumbling bones to full size this fast */
export const CLASH_POP_SEC = 0.07;
/** A cracked-open ball's or Bone Wall-launched skeleton touching down on the turf: squash-stretch into its run */
export const CLASH_LAND_SEC = 0.18;
/**
 * How near a Skeleton must stand to an enemy Demzo's live grab (demzoGrabX, demzoGrabZ while
 * demzoGrabTimer runs) to be the one his Soul Siphon just cracked out of its ball: it spawns right on
 * the grab and walks only a little before a frame sees it (DEMZO_GRAB_SEC at most)
 */
export const SIPHON_GRAB_MATCH_DIST = 1.0;
/**
 * How near a Skeleton must stand to where its wind-caught ball was last drawn to be the one a Solar
 * Wind just burned out of it (it pops out right there; a knock-back off a hit lands 2-3 away)
 */
export const WIND_BURN_MATCH_DIST = 1.0;
/** A wind-caught ball's smoulder reaches full heat once it has shrunk this share of its size (as every other ball's does) */
export const BURN_HEAT_SPAN = 0.6;
/** Unleash: the ball leaves Skelly Belly's hands this far behind where the sim put it... */
export const SPAWN_EASE_BACK = 0.45;
/** ...and catches up to its sim position over this long */
export const SPAWN_EASE_SEC = 0.09;

/** Drawn radius of a ball with this hitbox radius */
export function skeletonBallDrawRadius(hitRadius: number): number {
  return hitRadius * SKELETON_BALL_DRAW_SCALE;
}

/**
 * How burnt a Skeleton Ball a Solar Wind has caught looks, 0 (untouched) .. 1: nothing before its
 * first shrink, then hotter the smaller the wind has shrunk it (the smoulder ProjectilesLayer gives
 * every other ball). Only the ball burns: its rider never shrinks.
 */
export function skeletonBallHeat(proj: Readonly<Pick<Projectile, 'windShrinkTimer' | 'sizeMult'>>): number {
  const size = proj.sizeMult ?? 1;
  if (proj.windShrinkTimer === undefined || size >= 0.999) return 0;
  return Math.min(1, (1 - size) / BURN_HEAT_SPAN);
}

/** The rider stands on the topmost curve, a hair sunk in so its feet sit on the bones */
export function riderStandHeight(drawRadius: number): number {
  return drawRadius * 2 - 0.02;
}

/**
 * rolling: on the court · bouncing: knocked back off a hit, on its arc to where it lands · burst: broke
 * open into its Skeleton (a Soul Siphon's or a Solar Wind's burn: cracked open) · shatter: gone with no Skeleton (a back or side
 * wall, or the match ended mid-bounce)
 */
export type SkeletonBallOutcome = 'rolling' | 'bouncing' | 'burst' | 'shatter';

/** What the renderer knows about one Skeleton Ball (all of it renderer state) */
export interface SkeletonBallVisual {
  id: number;
  /** Skelly Belly's team (the ball's allegiance): the colors never follow a reflect */
  team: Team;
  /** True while a reflect (Flick) has it flying for the other side */
  reflected: boolean;
  /** Latest parrier that reflected this ball (`'aegis'` or `'flick'`), or `null` when unreflected */
  reflectedBy: ReflectSource | null;
  /** Sim position at the last sync (on its knock-back arc: where along it, over the ground) */
  x: number;
  z: number;
  /** Height of the ball's underside above the turf: its knock-back arc (0 on the ground) */
  lift: number;
  drawRadius: number;
  /** Ground speed and unit travel direction at the last sync */
  speed: number;
  dirX: number;
  dirZ: number;
  /** Rider yaw (atan2 convention of the rigs: 0 faces +Z), turned smoothly toward the travel direction */
  heading: number;
  /** Rolling orientation as a world-space quaternion: rolled without slipping by distance / radius */
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  /** Distance rolled (world units) */
  rolled: number;
  /** Rider pedal phase (rad), advanced with the roll */
  stride: number;
  /** Seconds in flight (the sim's own projectile age, then the renderer's clock through a bounce) */
  age: number;
  /** Seconds since its last Flick (Infinity if never flicked) */
  flickAgo: number;
  /**
   * Sped up by Skelly Belly's Requiem at the last sync it rolled (requiemShotGlow: never on its
   * knock-back arc, which the boost does not touch), and seconds since the boost reached it rolling
   * (Infinity: from its first step, or not at all)
   */
  requiemBoosted: boolean;
  requiemSince: number;
  /**
   * 0..1 its spectral look (halo, streaks, its spectral pusher) fading in while boosted and out once
   * not (stepRequiemFade, on the renderer's clock); 0 at once off its knock-back, which is a hit
   */
  requiemLevel: number;
  outcome: SkeletonBallOutcome;
  /** Seconds since it left the court (0 while rolling) */
  goneAge: number;
  /** Last sync that saw it on the court */
  seenSync: number;
  // (projectile clashing disabled) Knocked back off a clash (its bounce's cause 'clash'): cracked open,
  // only its mini skeleton flies
  // clash: boolean;
  /**
   * Eaten by a Soul Siphon (cracked open where Demzo grabbed it) or burnt away by a Solar Wind (cracked
   * open where it burned): its Skeleton popping out on the turf
   */
  cracked: boolean;
  /** Where it cracked open: the Siphon's grab (Demzo's demzoGrabX, demzoGrabZ), or where it burned */
  crackX: number;
  crackZ: number;
  /** Caught in a blowing Solar Wind at the last sync (the sim's windBaseSpeed is set) */
  inWind: boolean;
  /** How burnt the wind has left it, 0..1 (skeletonBallHeat, at the last sync it rolled) */
  heat: number;
  /** Cracked open because a Solar Wind burned it away (not a Soul Siphon's) */
  burned: boolean;
  /** Seconds since it cracked open */
  crackAge: number;
  /** How far through its knock-back flight (0 just stopped .. 1 down), and that arc's ground length */
  airP: number;
  arcDist: number;
}

/** The slice of the game state the tracker reads */
export interface SkeletonBallSource {
  readonly tick: number;
  readonly projectiles: readonly Readonly<Projectile>[];
  readonly skeletons: readonly Readonly<Skeleton>[];
  readonly skellyBounces: readonly Readonly<SkeletonBallBounce>[];
  /** The match's status: once it is over (KO, time up) no cracked ball is kept */
  readonly status?: MatchStatus;
  /** The fighters, read for a Soul Siphon's grab (a Demzo's demzoGrabTimer / demzoGrabX / demzoGrabZ) */
  readonly fighters?: readonly Readonly<Pick<FighterState, 'team' | 'demzoGrabTimer' | 'demzoGrabX' | 'demzoGrabZ'>>[];
}

const TAU = Math.PI * 2;

/** Shortest signed angle from a to b, in (-PI, PI] */
function angleDelta(a: number, b: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d <= -Math.PI) d += TAU;
  return d;
}

/** Turns `from` toward `to` by at most `maxStep` radians */
export function turnToward(from: number, to: number, maxStep: number): number {
  const d = angleDelta(from, to);
  if (Math.abs(d) <= maxStep) return to;
  return from + Math.sign(d) * maxStep;
}

/**
 * Rolls the ball without slipping over a ground displacement of `dist` along the unit direction
 * (ux, uz): a turn of dist / radius about up x travel, applied in world space (pre-multiplied), so
 * the top of the ball always runs ahead in the direction of travel, and travel reversed unrolls it.
 */
export function rollSkeletonBall(v: SkeletonBallVisual, ux: number, uz: number, dist: number): void {
  const half = dist / v.drawRadius / 2;
  const s = Math.sin(half);
  const ax = uz * s;
  const az = -ux * s;
  const aw = Math.cos(half);
  const { qx, qy, qz, qw } = v;
  let x = aw * qx + ax * qw - az * qy;
  let y = aw * qy - ax * qz + az * qx;
  let z = aw * qz + ax * qy + az * qw;
  let w = aw * qw - ax * qx - az * qz;
  const len = Math.hypot(x, y, z, w) || 1;
  x /= len;
  y /= len;
  z /= len;
  w /= len;
  v.qx = x;
  v.qy = y;
  v.qz = z;
  v.qw = w;
}

/**
 * The top of a render-only bounce arc covering `dist` over the ground: BOUNCE_ARC_PEAK_PER_UNIT of it,
 * within BOUNCE_ARC_MIN_PEAK..BOUNCE_ARC_MAX_PEAK, but never above BOUNCE_ARC_MAX_RISE of `dist` itself
 * (so a short hop held by a baseline scales down to nothing instead of popping up)
 */
export function bounceArcPeak(dist: number): number {
  const d = Math.max(0, dist);
  const floor = Math.min(BOUNCE_ARC_MIN_PEAK, BOUNCE_ARC_MAX_RISE * d);
  return Math.min(BOUNCE_ARC_MAX_PEAK, Math.max(BOUNCE_ARC_PEAK_PER_UNIT * d, floor));
}

/**
 * Height `p` (0..1) of the way along a bounce arc covering `dist` over the ground (a knocked-back
 * ball's underside, a clash's flying skeleton's feet): a parabola peaking at bounceArcPeak(dist), 0 at
 * both ends
 */
export function bounceArcLift(p: number, dist: number): number {
  const k = Math.max(0, Math.min(1, p));
  return 4 * bounceArcPeak(dist) * k * (1 - k);
}

/** How far behind its sim position the ball is drawn while it leaves Skelly Belly's hands */
export function spawnEaseBack(age: number): number {
  if (age >= SPAWN_EASE_SEC) return 0;
  const k = 1 - Math.max(0, age) / SPAWN_EASE_SEC;
  return SPAWN_EASE_BACK * k * k;
}

/**
 * Follows every Skeleton Ball on the court by id (pool slots shift as projectiles come and go, ids
 * do not): accumulates its roll, turns its rider, follows it along its knock-back arc while the sim
 * holds it as a bounce, and remembers how it left (burst into a Skeleton, cracked open by a Soul
 * Siphon, or shattered) for DEPARTED_KEEP_SEC. A cracked ball is dropped at once once the match is
 * over (KO, time up). Read-only on the state it syncs from.
 */
export class SkeletonBallVisualTracker {
  private readonly byId = new Map<number, SkeletonBallVisual>();
  private readonly list: SkeletonBallVisual[] = [];
  private readonly spare: SkeletonBallVisual[] = [];
  private lastTick = -1;
  private syncs = 0;
  private clears = 0;
  /** Scratch for requiemShotGlow */
  private readonly glow: RequiemGlow = createRequiemGlow();

  /** Bumped by every clear (a reset rewinding the tick): the layer drops its clash effects with it */
  get epoch(): number {
    return this.clears;
  }

  /** Balls known now: rolling, or recently gone (see outcome) */
  get count(): number {
    return this.list.length;
  }

  at(i: number): Readonly<SkeletonBallVisual> {
    return this.list[i];
  }

  get(id: number): Readonly<SkeletonBallVisual> | undefined {
    return this.byId.get(id);
  }

  clear(): void {
    for (const v of this.list) this.spare.push(v);
    this.list.length = 0;
    this.byId.clear();
    this.clears += 1;
  }

  /** Once per rendered frame: `dt` is the frame time (renderer clock), the state is only read */
  sync(state: SkeletonBallSource, dt: number): void {
    // A reset (rematch, replay) rewinds the tick: forget everything, no dissolves for balls that vanished
    if (state.tick < this.lastTick) this.clear();
    this.lastTick = state.tick;
    const sync = ++this.syncs;

    for (const proj of state.projectiles) {
      if (!proj.isSkeletonBall) continue;
      const v = this.byId.get(proj.id);
      if (!v) this.add(proj, sync);
      else if (v.outcome === 'rolling') this.advance(v, proj, dt, sync);
    }
    // A ball knocked back before any frame saw it roll (it hit on its first tick): met on its arc
    const over = state.status !== undefined && state.status !== 'playing';
    for (const b of state.skellyBounces) {
      // (a Requiem-boosted shot's Skeleton is drawn by ProjectilesLayer; a Bone Wall forward launch by SkellyLayer)
      if (!b.requiem && !b.boneWall && !this.byId.has(b.ballId)) this.addBounce(b, sync);
      // (projectile clashing disabled) A clash's was never picked up once the match was over:
      // if (!this.byId.has(b.ballId) && !(over && b.cause === 'clash')) this.addBounce(b, sync);
    }

    for (let i = this.list.length - 1; i >= 0; i--) {
      const v = this.list[i];
      if (v.outcome === 'rolling' || v.outcome === 'bouncing') {
        if (v.seenSync === sync) continue;
        // Knocked back off a hit: on its arc until it lands (the sim holds it as a bounce, same id)
        const bounce = bounceOf(state.skellyBounces, v.id);
        if (bounce) {
          // (projectile clashing disabled) A clash's crack aged on the renderer's clock from the moment
          // it was stopped, and its skeleton in the air was dropped once the match was over:
          // if (v.outcome === 'rolling') this.startBounce(v, bounce);
          // else if (v.clash) v.crackAge += Math.max(0, dt);
          v.outcome = 'bouncing';
          this.advanceBounce(v, bounce, dt, sync);
          // if (over && v.clash) this.removeAt(i);
          continue;
        }
        // Left the court since the last frame: bursting open (on the spot, or where its bounce landed)
        // spawned its Skeleton (same tick, same id)
        const skel = skeletonFromBall(state.skeletons, v.id);
        // Rolling into an enemy Demzo's live grab with its Skeleton standing right there: his Soul Siphon
        // ate it. It cracks open on his grab, its skeleton popping out on the turf (never a rider
        // dropping off a ball top). Caught in a Solar Wind with its Skeleton standing right where it
        // was drawn (no knock-back): the wind burned it away. It cracks open there the same way, its
        // full-size skeleton popping out on the turf
        if (skel && v.outcome === 'rolling') {
          const grab = siphonGrabOf(state.fighters, skel, v.team);
          if (grab) this.crackOpen(v, grab.x, grab.z);
          else if (v.inWind && Math.hypot(skel.x - v.x, skel.z - v.z) <= WIND_BURN_MATCH_DIST) {
            this.crackOpen(v, v.x, v.z);
            v.burned = true;
          }
        }
        // (projectile clashing disabled) A clash whose pop no frame saw in the air cracked open where
        // the ball was last drawn (its Skeleton sparing the shot it clashed with):
        // if (skel && v.outcome === 'rolling' && !v.clash && skel.sparedProjId > 0) this.crackUnseen(v);
        v.outcome = skel ? 'burst' : 'shatter';
        if (v.outcome === 'burst') v.lift = 0;
        v.goneAge = 0;
        // (projectile clashing disabled) A clash's skeleton that never landed was dropped at once; one
        // that touched down kept its crack clock running:
        // if (v.clash) {
        //   if (v.outcome === 'shatter') this.removeAt(i);
        //   else v.crackAge += Math.max(0, dt);
        // }
        // A cracked ball the match ended on: nothing of it outlives the round
        if (over && v.cracked) this.removeAt(i);
        continue;
      }
      // A cracked ball the match ended on (KO, time up): gone at once
      if (over && v.cracked) {
        this.removeAt(i);
        continue;
      }
      v.goneAge += dt;
      if (v.cracked) v.crackAge += Math.max(0, dt);
      // if (v.clash) v.crackAge += Math.max(0, dt); (projectile clashing disabled)
      if (v.goneAge > DEPARTED_KEEP_SEC) this.removeAt(i);
    }
  }

  /**
   * A rolling ball a Soul Siphon just ate, or a Solar Wind just burned away (see sync): cracked open at
   * (x, z) (his grab, or where it burned), its skeleton on the turf
   */
  private crackOpen(v: SkeletonBallVisual, x: number, z: number): void {
    v.cracked = true;
    v.crackX = x;
    v.crackZ = z;
    v.crackAge = 0;
    v.lift = 0;
  }

  // (projectile clashing disabled) A rolling ball found already landed off a clash: cracked open where
  // it was drawn, its skeleton down
  // private crackUnseen(v: SkeletonBallVisual): void {
  //   v.clash = true;
  //   v.crackX = v.x;
  //   v.crackZ = v.z;
  //   v.crackAge = 0;
  //   v.lift = 0;
  //   v.airP = 1;
  //   v.arcDist = 0;
  // }

  /** Its Requiem glow, from the sim's record of the ball's boost, and its fade stepped by `dt` */
  private readRequiem(v: SkeletonBallVisual, proj: Readonly<Projectile>, dt: number): void {
    requiemShotGlow(proj, this.glow);
    v.requiemBoosted = this.glow.boosted;
    v.requiemSince = this.glow.since;
    v.requiemLevel = stepRequiemFade(v.requiemLevel, v.requiemBoosted, dt);
  }

  private removeAt(i: number): void {
    const v = this.list[i];
    this.byId.delete(v.id);
    this.list[i] = this.list[this.list.length - 1];
    this.list.pop();
    this.spare.push(v);
  }

  private add(proj: Readonly<Projectile>, sync: number): void {
    const v = this.spare.pop() ?? ({} as SkeletonBallVisual);
    const speed = Math.hypot(proj.vx, proj.vz);
    v.id = proj.id;
    v.team = proj.skeletonTeam ?? proj.ownerTeam;
    v.reflected = proj.ownerTeam !== v.team;
    v.reflectedBy = proj.reflectedBy ?? null;
    v.x = proj.x;
    v.z = proj.z;
    v.lift = 0;
    v.drawRadius = skeletonBallDrawRadius(proj.radius);
    v.speed = speed;
    v.dirX = speed > 1e-6 ? proj.vx / speed : 0;
    v.dirZ = speed > 1e-6 ? proj.vz / speed : 1;
    v.heading = Math.atan2(v.dirX, v.dirZ);
    v.qx = 0;
    v.qy = 0;
    v.qz = 0;
    v.qw = 1;
    v.rolled = 0;
    // Riders start out of step with each other
    v.stride = (proj.id * 2.399) % TAU;
    v.age = proj.age;
    v.flickAgo = proj.flickedAt !== undefined ? Math.max(0, proj.age - proj.flickedAt) : Infinity;
    // First seen: its look starts unlit and fades in from the next frame
    v.requiemLevel = 0;
    this.readRequiem(v, proj, 0);
    v.outcome = 'rolling';
    v.goneAge = 0;
    v.seenSync = sync;
    v.cracked = false;
    // v.clash = false; (projectile clashing disabled)
    v.crackX = proj.x;
    v.crackZ = proj.z;
    v.crackAge = 0;
    v.inWind = proj.windBaseSpeed !== undefined;
    v.heat = skeletonBallHeat(proj);
    v.burned = false;
    v.airP = 0;
    v.arcDist = 0;
    this.byId.set(v.id, v);
    this.list.push(v);
  }

  private advance(v: SkeletonBallVisual, proj: Readonly<Projectile>, dt: number, sync: number): void {
    v.drawRadius = skeletonBallDrawRadius(proj.radius);
    const dx = proj.x - v.x;
    const dz = proj.z - v.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-7) {
      rollSkeletonBall(v, dx / dist, dz / dist, dist);
      v.rolled += dist;
      v.stride = (v.stride + (dist / v.drawRadius) * RIDER_STRIDE_PER_ROLL) % (TAU * 1000);
    }
    v.x = proj.x;
    v.z = proj.z;
    const speed = Math.hypot(proj.vx, proj.vz);
    v.speed = speed;
    if (speed > 1e-6) {
      v.dirX = proj.vx / speed;
      v.dirZ = proj.vz / speed;
    }
    v.heading = turnToward(v.heading, Math.atan2(v.dirX, v.dirZ), RIDER_TURN_RAD_PER_SEC * Math.max(0, dt));
    v.team = proj.skeletonTeam ?? proj.ownerTeam;
    v.reflected = proj.ownerTeam !== v.team;
    v.reflectedBy = proj.reflectedBy ?? null;
    v.age = proj.age;
    v.flickAgo = proj.flickedAt !== undefined ? Math.max(0, proj.age - proj.flickedAt) : Infinity;
    this.readRequiem(v, proj, dt);
    // Shrinking in a Solar Wind: the ball smoulders (its drawRadius already follows the shrunk hitbox;
    // its rider is drawn at full size whatever the ball's)
    v.inWind = proj.windBaseSpeed !== undefined;
    v.heat = skeletonBallHeat(proj);
    v.seenSync = sync;
  }

  // (projectile clashing disabled: no bounce is ever a clash's now)
  // /**
  //  * A rolling ball the sim just knocked back: what stopped it. A clash cracks it open right there (its
  //  * bounce's start), its skeleton flying the arc from that moment on (the crack as old as any of the
  //  * flight already flown, as when one is met mid-flight).
  //  */
  // private startBounce(v: SkeletonBallVisual, b: Readonly<SkeletonBallBounce>): void {
  //   v.clash = b.cause === 'clash';
  //   v.crackX = b.fromX;
  //   v.crackZ = b.fromZ;
  //   v.crackAge = Math.max(0, b.airSec - b.airTimer);
  // }

  /**
   * Along its knock-back arc: over the ground from where it was stopped to where it lands as the sim's
   * flight time runs, up on bounceArcLift (peaking in proportion to the arc's length), tumbling by the
   * ground it covers (rolled backward, against its old travel), its rider still on top and still facing
   * the way it was going. A 0-length arc (airSec 0) is simply down (p 1, no lift).
   */
  private advanceBounce(v: SkeletonBallVisual, b: Readonly<SkeletonBallBounce>, dt: number, sync: number): void {
    const p = b.airSec > 1e-9 ? Math.max(0, Math.min(1, 1 - b.airTimer / b.airSec)) : 1;
    const arcDist = Math.hypot(b.x - b.fromX, b.z - b.fromZ);
    const x = b.fromX + (b.x - b.fromX) * p;
    const z = b.fromZ + (b.z - b.fromZ) * p;
    const dx = x - v.x;
    const dz = z - v.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-7) {
      rollSkeletonBall(v, dx / dist, dz / dist, dist);
      v.rolled += dist;
      v.stride = (v.stride + (dist / v.drawRadius) * RIDER_STRIDE_PER_ROLL) % (TAU * 1000);
      v.dirX = dx / dist;
      v.dirZ = dz / dist;
    }
    v.x = x;
    v.z = z;
    v.airP = p;
    v.arcDist = arcDist;
    v.lift = bounceArcLift(p, arcDist);
    v.speed = b.airSec > 1e-9 ? arcDist / b.airSec : 0;
    // Its knock-back is no shot in flight: Requiem never speeds it up, so it never glows (a hit: its
    // spectral look is gone at once, nothing of it lingers)
    v.requiemBoosted = false;
    v.requiemSince = Infinity;
    v.requiemLevel = 0;
    v.age += Math.max(0, dt);
    v.seenSync = sync;
  }

  /**
   * A knocked-back ball no frame saw roll: picked up where its arc is now, its rider on top (past its
   * hop-on), facing back along the arc the way it was going. (While projectile clashing ran, a clash's
   * was met already cracked open, its skeleton flying its forward pop: that is commented out.)
   */
  private addBounce(b: Readonly<SkeletonBallBounce>, sync: number): void {
    const v = this.spare.pop() ?? ({} as SkeletonBallVisual);
    const dx = b.x - b.fromX;
    const dz = b.z - b.fromZ;
    const d = Math.hypot(dx, dz);
    v.id = b.ballId;
    v.team = b.team;
    v.reflected = false;
    v.reflectedBy = null;
    v.x = b.fromX;
    v.z = b.fromZ;
    v.lift = 0;
    v.drawRadius = skeletonBallDrawRadius(SKELLY_BALL_RADIUS);
    v.speed = 0;
    // (no arc to go by: a knock-back rebounds toward its own side)
    const homeward = b.team === 0 ? 1 : -1;
    v.dirX = d > 1e-6 ? dx / d : 0;
    v.dirZ = d > 1e-6 ? dz / d : homeward;
    // A knock-back flies backward under its rider
    v.heading = Math.atan2(-v.dirX, -v.dirZ);
    // (projectile clashing disabled) A clash's skeleton vaulted forward, facing its pop:
    // const clash = b.cause === 'clash';
    // v.dirZ = d > 1e-6 ? dz / d : clash ? -homeward : homeward;
    // v.heading = clash ? Math.atan2(v.dirX, v.dirZ) : Math.atan2(-v.dirX, -v.dirZ);
    v.qx = 0;
    v.qy = 0;
    v.qz = 0;
    v.qw = 1;
    v.rolled = 0;
    v.stride = (b.ballId * 2.399) % TAU;
    // Nominal: well past the unleash ease and the hop-on
    v.age = 1;
    v.flickAgo = Infinity;
    v.requiemBoosted = false;
    v.requiemSince = Infinity;
    v.requiemLevel = 0;
    v.outcome = 'bouncing';
    v.goneAge = 0;
    v.cracked = false;
    // v.clash = clash; (projectile clashing disabled)
    v.crackX = b.fromX;
    v.crackZ = b.fromZ;
    v.crackAge = 0;
    v.inWind = false;
    v.heat = 0;
    v.burned = false;
    // v.crackAge = Math.max(0, b.airSec - b.airTimer); (a clash's, met mid-flight)
    v.airP = 0;
    v.arcDist = 0;
    this.byId.set(v.id, v);
    this.list.push(v);
    this.advanceBounce(v, b, 0, sync);
  }
}

/** Where a bouncing Skull Marker is drawn, as an offset from its landing spot (the sim's x, z) */
export interface SkullArcPose {
  /** How far through its flight: 0 just took off, 1 down */
  p: number;
  /** Over the ground from its landing spot: (launchX - x, launchZ - z) at take-off, 0 once down */
  dx: number;
  dz: number;
  /** Up on its parabola: bounceArcPeak of its flight's ground length at the top, 0 at either end */
  lift: number;
}

/**
 * A dropped Skull Marker on its bounce (every drop: a skeleton killed or crumbled, a back- or side-wall
 * shatter): straight over the ground from where it took off (launchX, launchZ) to where it lands (x, z),
 * its sideways scatter included, as the sim's flight time runs, up on a parabola peaking in proportion
 * to that ground (a 2-3 unit hop lower than a 4-5 unit back-wall ricochet, a short baseline-held hop
 * barely leaving the turf). Reads the skull and never writes it; fills and returns `out`.
 */
export function skullArcPose(
  sk: Readonly<Pick<SkullMarker, 'x' | 'z' | 'launchX' | 'launchZ' | 'airTimer' | 'airSec'>>,
  out: SkullArcPose,
): SkullArcPose {
  const p = sk.airSec > 1e-9 ? Math.min(1, Math.max(0, 1 - sk.airTimer / sk.airSec)) : 1;
  out.p = p;
  out.dx = (sk.launchX - sk.x) * (1 - p);
  out.dz = (sk.launchZ - sk.z) * (1 - p);
  out.lift = bounceArcLift(p, Math.hypot(sk.launchX - sk.x, sk.launchZ - sk.z));
  return out;
}

/** The bounce the sim holds for a knocked-back ball, if it is still in the air */
function bounceOf(bounces: readonly Readonly<SkeletonBallBounce>[], ballId: number): Readonly<SkeletonBallBounce> | undefined {
  for (const b of bounces) if (b.ballId === ballId && !b.requiem && !b.boneWall) return b;
  return undefined;
}

/**
 * The Soul Siphon grab a Skeleton Ball's fresh Skeleton (of side `team`) stands at, if any: an enemy
 * Demzo still holding his grab (demzoGrabTimer > 0) within SIPHON_GRAB_MATCH_DIST of it (it spawns
 * right on the grab). A Solar Wind's burst has no grab; a knock-back's landing was seen in the air.
 */
function siphonGrabOf(
  fighters: SkeletonBallSource['fighters'],
  skel: Readonly<Skeleton>,
  team: Team,
): { x: number; z: number } | undefined {
  if (!fighters) return undefined;
  for (const f of fighters) {
    if (f.team === team || !(f.demzoGrabTimer > 0)) continue;
    if (Math.hypot(f.demzoGrabX - skel.x, f.demzoGrabZ - skel.z) <= SIPHON_GRAB_MATCH_DIST) return { x: f.demzoGrabX, z: f.demzoGrabZ };
  }
  return undefined;
}

/** The Q Skeleton a Skeleton Ball burst into (spawned the tick it left the court), if it is still up */
function skeletonFromBall(skeletons: readonly Readonly<Skeleton>[], ballId: number): Readonly<Skeleton> | undefined {
  for (const s of skeletons) if (s.active && s.sourceSlot === 'q' && s.sourceProjId === ballId) return s;
  return undefined;
}

const trackers = new WeakMap<object, SkeletonBallVisualTracker>();

/**
 * The one tracker per simulation: SkeletonBallLayer syncs it every frame, SkellyLayer reads it to
 * start a burst Skeleton's drop-off where its rider was.
 */
export function skeletonBallTracker(simulation: object): SkeletonBallVisualTracker {
  let tracker = trackers.get(simulation);
  if (!tracker) {
    tracker = new SkeletonBallVisualTracker();
    trackers.set(simulation, tracker);
  }
  return tracker;
}

// =====================================================================================
// What the layers draw of a ball (SkeletonBallLayer) and how its Skeleton lands (SkellyLayer)
// =====================================================================================

// (projectile clashing disabled) A ball the renderer holds is always drawn as the intact Skeleton Ball
// with its rider on top (rolling, on a knock-back arc, dissolving on a back wall); a clash's was drawn
// as its mini skeleton flying the arc alone:
// /**
//  * What a ball the renderer still holds is drawn as: 'ball', the intact Skeleton Ball with its rider on
//  * top (rolling, on a knock-back arc, dissolving on a back wall), or 'flying' (a clash's): only its mini
//  * skeleton flying the arc, the ball already cracked open where it was stopped
//  */
// export type SkeletonBallLook = 'ball' | 'flying';
//
// export function skeletonBallLook(v: Readonly<Pick<SkeletonBallVisual, 'clash'>>): SkeletonBallLook {
//   return v.clash ? 'flying' : 'ball';
// }

/**
 * What a drawn ball throws the frame it is seen leaving the court: 'bones' (burst open into its Skeleton:
 * its rider drops off), 'bones_rider' (smashed on a back or side wall: its rider comes apart too, then the
 * dissolve), 'crack_open' (eaten by a Soul Siphon, or burnt away by a Solar Wind: the crack-open burst where Demzo grabbed it, or where it burned, its
 * shards, shell halves, flare and flecks, and a puff of dust as its skeleton pops out on the turf) or
 * 'none' (still on the court). (While projectile clashing ran, 'landing_dust' was a clash's flying
 * skeleton touching down; disabled with it.)
 */
export type SkeletonBallExitFx = 'none' | 'bones' | 'bones_rider' | 'crack_open';

export function skeletonBallExitFx(v: Readonly<Pick<SkeletonBallVisual, 'cracked' | 'outcome'>>): SkeletonBallExitFx {
  if (v.outcome === 'rolling' || v.outcome === 'bouncing') return 'none';
  if (v.cracked) return v.outcome === 'burst' ? 'crack_open' : 'none';
  // if (v.clash) return v.outcome === 'burst' ? 'landing_dust' : 'none'; (projectile clashing disabled)
  return v.outcome === 'shatter' ? 'bones_rider' : 'bones';
}

/**
 * Whether the layer keeps drawing a ball: on the court or its arc, or a wall shatter still
 * dissolving. A burst ball's rider is its Skeleton now (SkellyLayer lands it); a cracked-open ball
 * never dissolves (its crack plays on its own).
 */
export function keepSkeletonBallDrawn(v: Readonly<Pick<SkeletonBallVisual, 'cracked' | 'outcome' | 'goneAge'>>): boolean {
  if (v.outcome === 'rolling' || v.outcome === 'bouncing') return true;
  return v.outcome === 'shatter' && !v.cracked && v.goneAge <= BALL_DISSOLVE_SEC;
}

/** How a fresh Q Skeleton the renderer last drew as its ball lands */
export interface SkeletonLandingStart {
  /**
   * Popped out of a cracked-open ball (a Soul Siphon's, or a Solar Wind's burn) on the turf (clashLandingFrame), or a rider
   * stepping off its ball (dropOffFrame)
   */
  clash: boolean;
  /** Where it starts, over the ground (world x, z): the crack (the Siphon's grab, or where the wind burned it), or where the rider was drawn */
  x: number;
  z: number;
  /** The height it lands from: a rider's, on its ball's top (riderStandHeight: about 0.75 up); a cracked ball's, 0 (on the turf) */
  lift: number;
  // (projectile clashing disabled) A clash's: seconds since the crack, its airborne pose carrying on
  // from there (0 for a rider)
  // flyAge: number;
  /** How long the landing plays: CLASH_LAND_SEC, or RIDER_DROP_SEC */
  sec: number;
}

export function createSkeletonLandingStart(): SkeletonLandingStart {
  return { clash: false, x: 0, z: 0, lift: 0, sec: 0 };
}

/** Where and how the Skeleton a ball burst into starts its landing (read-only on `v`; fills and returns `out`) */
export function skeletonLandingStart(v: Readonly<SkeletonBallVisual>, out: SkeletonLandingStart): SkeletonLandingStart {
  out.clash = v.cracked;
  if (v.cracked) {
    // Out of the crack on the turf: no ball top to drop off
    out.x = v.crackX;
    out.z = v.crackZ;
    out.lift = 0;
    out.sec = CLASH_LAND_SEC;
    return out;
  }
  // (projectile clashing disabled) A clash's flying skeleton touched down from what was left of its arc:
  // if (v.clash) {
  //   out.x = v.x;
  //   out.z = v.z;
  //   out.lift = Math.max(0, v.lift);
  //   out.flyAge = v.crackAge;
  //   out.sec = CLASH_LAND_SEC;
  //   return out;
  // }
  const back = spawnEaseBack(v.age);
  out.x = v.x - v.dirX * back;
  out.z = v.z - v.dirZ * back;
  out.lift = riderStandHeight(v.drawRadius) + v.lift;
  out.sec = RIDER_DROP_SEC;
  return out;
}

// =====================================================================================
// The rider: a tiny skeleton balancing on the ball (no bike, no seat: feet on the bones)
// =====================================================================================

/** One frame of the rider's balancing act, in the mini skeleton's joint space (radians unless noted) */
export interface RiderPose {
  /** Arms flung out sideways (about z; the left arm is negated by the renderer), seesawing for balance */
  armSpreadL: number;
  armSpreadR: number;
  /** Arms reaching a little forward (about x) */
  armForwardL: number;
  armForwardR: number;
  /** Finger curl 0 (wide open) .. 1: the open hands twitch as it steadies itself */
  curlL: number;
  curlR: number;
  /** Legs pedaling against the top of the ball (about x, opposite phases) */
  legL: number;
  legR: number;
  /** Leaning eagerly forward, and the balance wobble side to side */
  lean: number;
  tilt: number;
  /** Bob per stride (world units at rider scale) */
  bob: number;
  headTilt: number;
}

export function createRiderPose(): RiderPose {
  return {
    armSpreadL: 0,
    armSpreadR: 0,
    armForwardL: 0,
    armForwardR: 0,
    curlL: 0,
    curlR: 0,
    legL: 0,
    legR: 0,
    lean: 0,
    tilt: 0,
    bob: 0,
    headTilt: 0,
  };
}

/** Arms straight out, just under shoulder height */
export const RIDER_ARM_SPREAD = 1.32;
/** Forward lean while it scurries */
export const RIDER_LEAN = 0.3;

/**
 * The rider's pose at renderer time `time`, its pedal phase `stride` (the roll drives it) and a per-ball
 * `seed`. `calm` (Less Animation) holds a still balancing pose.
 */
export function riderPose(time: number, stride: number, seed: number, calm: boolean, out: RiderPose): RiderPose {
  if (calm) {
    out.armSpreadL = RIDER_ARM_SPREAD;
    out.armSpreadR = RIDER_ARM_SPREAD;
    out.armForwardL = -0.15;
    out.armForwardR = -0.15;
    out.curlL = 0.15;
    out.curlR = 0.15;
    out.legL = 0.3;
    out.legR = -0.3;
    out.lean = RIDER_LEAN;
    out.tilt = 0;
    out.bob = 0;
    out.headTilt = 0;
    return out;
  }
  // Seesaw balance: one arm dips as the other rises, with a nervous overcorrection on top
  const sway = Math.sin(time * 6.3 + seed) * 0.24 + Math.sin(time * 11.7 + seed * 2.1) * 0.07;
  out.armSpreadL = RIDER_ARM_SPREAD + sway;
  out.armSpreadR = RIDER_ARM_SPREAD - sway;
  out.armForwardL = -0.16 + Math.sin(time * 4.1 + seed) * 0.09;
  out.armForwardR = -0.16 + Math.sin(time * 4.6 + seed + 1.3) * 0.09;
  // Open hands twitching: quick irregular finger flicks
  out.curlL = 0.12 + 0.38 * Math.max(0, Math.sin(time * 29 + seed) * Math.sin(time * 13.3 + seed * 0.7));
  out.curlR = 0.12 + 0.38 * Math.max(0, Math.sin(time * 31 + seed * 1.9) * Math.sin(time * 11.1 + seed));
  // Feet scurrying on the bones: a fast pedal tied to the roll
  const pedal = Math.sin(stride) * 0.95;
  out.legL = pedal;
  out.legR = -pedal;
  out.lean = RIDER_LEAN + Math.sin(time * 3.1 + seed) * 0.05;
  out.tilt = -sway * 0.22;
  out.bob = Math.abs(Math.sin(stride)) * 0.035;
  out.headTilt = sway * 0.3;
  return out;
}

// =====================================================================================
// Drop-off: the rider becomes the spawned Skeleton
// =====================================================================================

/** One frame of the drop-off, layered on the Skeleton's own (already moving) sim position */
export interface DropOffFrame {
  /** Height above the turf (world units) */
  lift: number;
  /** Share of the starting gap (ball top -> the Skeleton's sim spot) still drawn: 1 -> 0 */
  offset: number;
  /** Weight of the rider's balancing pose over the Skeleton's own run: 1 -> 0 */
  ride: number;
  /** Landing squash (y scale) */
  squash: number;
  /** Its sword drawn: 0 -> 1 */
  sword: number;
  done: boolean;
}

export function createDropOffFrame(): DropOffFrame {
  return { lift: 0, offset: 0, ride: 0, squash: 1, sword: 1, done: true };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const k = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return k * k * (3 - 2 * k);
}

/**
 * The drop-off `age` seconds in, from `startLift` above the turf: it steps off the top and falls in
 * a smooth curve (no speed at the start, none at the landing), the gap to its sim spot closing early
 * (it keeps running the whole time: the sim never waits), the balancing pose easing into its run,
 * a little squash as it lands and its sword drawn on the way down. Ends exactly on the Skeleton's
 * own pose: no lift, no gap, no rider weight, full size, sword out.
 */
export function dropOffFrame(age: number, startLift: number, out: DropOffFrame): DropOffFrame {
  const p = Math.max(0, Math.min(1, age / RIDER_DROP_SEC));
  const fall = p * p * p * (p * (p * 6 - 15) + 10);
  out.lift = startLift * (1 - fall);
  out.offset = (1 - p) * (1 - p) * (1 - p);
  out.ride = 1 - smoothstep(0, 0.7, p);
  const land = p > 0.8 ? (p - 0.8) / 0.2 : 0;
  out.squash = 1 - Math.sin(land * Math.PI) * 0.16;
  out.sword = smoothstep(0.45, 1, p);
  out.done = age >= RIDER_DROP_SEC;
  return out;
}

// =====================================================================================
// Bone Wall forward launch: a mini skeleton vaults forward out of the breaking/expiring wall
// =====================================================================================

/**
 * One frame of a Bone Wall's forward-launching mini skeleton, in the mini skeleton's joint space
 * (radians unless noted), layered on its spot along the parabolic arc (boneWallLaunchPose).
 */
export interface FlyingSkeletonPose {
  /** Pop out of the crumbling wall: its scale, a quick overshoot up to 1 */
  pop: number;
  /** Body pitch about x (+ tips forward): springing out leaning forward, tucked over at the top, leaning into the landing */
  pitch: number;
  /** A little tumble about its facing (z) and a twist about y that unwinds before it lands */
  roll: number;
  spin: number;
  /** Arms out to its sides (about z; the left arm is negated by the renderer)... */
  armSpreadL: number;
  armSpreadR: number;
  /** ...and swung forward ahead of it (about x; - reaches forward), beating a little */
  armForwardL: number;
  armForwardR: number;
  /** Open hands, finger curl 0 .. 1 */
  curlL: number;
  curlR: number;
  /** Legs (about x; - swings a foot forward): trailing off the push, swung forward under it to land */
  legL: number;
  legR: number;
  /** Skull up toward where it goes on the push, chin tucked over the top, and a wobble */
  headPitch: number;
  headTilt: number;
}

export function createFlyingSkeletonPose(): FlyingSkeletonPose {
  return {
    pop: 1,
    pitch: 0,
    roll: 0,
    spin: 0,
    armSpreadL: 0,
    armSpreadR: 0,
    armForwardL: 0,
    armForwardR: 0,
    curlL: 0,
    curlR: 0,
    legL: 0,
    legR: 0,
    headPitch: 0,
    headTilt: 0,
  };
}

/** Its pitch springing out of the Bone Wall (already leaning forward, the way it pops) and on the way down */
export const FLYING_LAUNCH_PITCH = 0.34;
export const FLYING_LAND_PITCH = 0.42;
/** The forward vault's extra tuck over the top of the hop (added on a sine over the flight, 0 at both ends) */
export const FLYING_VAULT_PITCH = 0.58;

/**
 * A Bone Wall's forward-launched mini skeleton `age` seconds after launch, `p` (0..1) of the way
 * through its flight, with a per-launch `seed`. It springs out of the crumbling wall leaning forward,
 * arms flung ahead and legs trailing off the push, vaults over tucked (pitch peaking at the apex, chin
 * in, feet swinging forward under it), twisting a hair and unwinding, and comes down leaning into the
 * landing facing its charge (`FLYING_LAND_PITCH`, where `clashLandingFrame` takes it). `calm` (Less
 * Animation) keeps the same vault without beating arms, kicks or wobble. Fills and returns `out`.
 */
export function flyingSkeletonPose(
  age: number,
  p: number,
  seed: number,
  calm: boolean,
  out: FlyingSkeletonPose,
): FlyingSkeletonPose {
  const a = Math.max(0, age);
  const k = Math.max(0, Math.min(1, p));
  // Pop: a quick overshoot out of the bones
  const pk = Math.min(1, a / CLASH_POP_SEC);
  const back = pk - 1;
  out.pop = a >= CLASH_POP_SEC ? 1 : 0.55 + 0.45 * (1 + 2.4 * back * back * back + 1.4 * back * back);
  // The vault: leaning forward off the push, tucked over the top, leaning into the landing
  const level = smoothstep(0.1, 0.95, k);
  const top = Math.sin(k * Math.PI);
  out.pitch = FLYING_LAUNCH_PITCH + (FLYING_LAND_PITCH - FLYING_LAUNCH_PITCH) * level + FLYING_VAULT_PITCH * top;
  // Arms reach out ahead on the push and open out for balance by the landing
  const reach = -1.08 + 0.52 * level;
  // Legs trail off the push, then swing forward under it to land
  const legs = 0.48 * (1 - level) - 0.52 * top;
  if (calm) {
    out.roll = 0;
    out.spin = 0;
    out.armSpreadL = 1.2;
    out.armSpreadR = 1.2;
    out.armForwardL = reach;
    out.armForwardR = reach;
    out.curlL = 0.1;
    out.curlR = 0.1;
    out.legL = legs - 0.1;
    out.legR = legs + 0.1;
    out.headPitch = -0.2 * (1 - level) + 0.2 * top;
    out.headTilt = 0;
    return out;
  }
  // A small tumble and a twist that unwinds by the landing (it touches down facing its charge)
  const twistSide = Math.sin(seed * 12.9898) >= 0 ? 1 : -1;
  out.roll = Math.sin(a * 23 + seed) * 0.12 * (1 - k);
  out.spin = twistSide * 0.35 * top;
  // Arms out ahead, beating a little out of step
  out.armSpreadL = 1.2 + Math.sin(a * 42 + seed) * 0.22;
  out.armSpreadR = 1.2 + Math.sin(a * 42 + seed + 2.1) * 0.22;
  out.armForwardL = reach + Math.sin(a * 31 + seed) * 0.25;
  out.armForwardR = reach + Math.sin(a * 31 + seed + Math.PI) * 0.25;
  out.curlL = 0.1 + 0.3 * Math.max(0, Math.sin(a * 37 + seed));
  out.curlR = 0.1 + 0.3 * Math.max(0, Math.sin(a * 33 + seed * 1.7));
  // A scissor kick over the trail-then-tuck
  const kick = Math.sin(a * 36 + seed) * 0.35 * (1 - level);
  out.legL = legs + kick - 0.1;
  out.legR = legs - kick + 0.1;
  out.headPitch = -0.2 * (1 - level) + 0.2 * top + Math.sin(a * 27 + seed) * 0.05;
  out.headTilt = Math.sin(a * 19 + seed) * 0.15;
  return out;
}

/** Full render-only frame for an airborne Bone Wall forward-launched skeleton */
export interface BoneWallLaunchPose {
  /** Flight progress 0 (just launched from wall) .. 1 (touchdown) */
  p: number;
  /** World ground position along the arc */
  x: number;
  z: number;
  /** Parabolic height above the turf (world units) */
  lift: number;
  /** Yaw facing forward along the launch direction */
  heading: number;
  /** Joint pose along the forward vault */
  pose: FlyingSkeletonPose;
}

export function createBoneWallLaunchPose(): BoneWallLaunchPose {
  return { p: 0, x: 0, z: 0, lift: 0, heading: 0, pose: createFlyingSkeletonPose() };
}

/**
 * Pure read-only arc & vault pose for a Bone Wall's forward-launched Skeleton (`SkeletonBallBounce`
 * with `boneWall: true`). Reads `b` and never writes it; fills and returns `out`.
 */
export function boneWallLaunchPose(
  b: Readonly<Pick<SkeletonBallBounce, 'ballId' | 'team' | 'fromX' | 'fromZ' | 'x' | 'z' | 'airSec' | 'airTimer'>>,
  calm: boolean,
  out: BoneWallLaunchPose = createBoneWallLaunchPose(),
): BoneWallLaunchPose {
  const p = b.airSec > 1e-9 ? Math.max(0, Math.min(1, 1 - b.airTimer / b.airSec)) : 1;
  const elapsed = Math.max(0, b.airSec - b.airTimer);
  const dx = b.x - b.fromX;
  const dz = b.z - b.fromZ;
  const arcDist = Math.hypot(dx, dz);
  out.p = p;
  out.x = b.fromX + dx * p;
  out.z = b.fromZ + dz * p;
  out.lift = bounceArcLift(p, arcDist);
  out.heading = arcDist > 1e-6 ? Math.atan2(dx, dz) : b.team === 0 ? Math.PI : 0;
  flyingSkeletonPose(elapsed, p, b.ballId * 1.7, calm, out.pose);
  return out;
}

/**
 * One frame of a cracked-open ball's skeleton (a Soul Siphon's, or a Solar Wind's burn) popping out on the turf, layered on the
 * Skeleton's own (running) pose (a clash's flying skeleton touched down the same way, while clashing ran)
 */
export interface ClashLandingFrame {
  /** Height above the turf (world units): 0 for a cracked ball's (whatever is left falls away at once: no drop off a ball) */
  lift: number;
  /** Share of the gap (the crack -> the Skeleton's sim spot) still drawn: 1 -> 0 */
  offset: number;
  /** Weight of its pop out of the ball (its heading, easing into its run): 1 -> 0 */
  air: number;
  /** Squash-stretch: y scale dips on touchdown and rebounds a hair; x / z bulge the other way */
  squashY: number;
  squashXZ: number;
  /** Its sword drawn: 0 -> 1 */
  sword: number;
  done: boolean;
}

export function createClashLandingFrame(): ClashLandingFrame {
  return { lift: 0, offset: 0, air: 0, squashY: 1, squashXZ: 1, sword: 1, done: true };
}

/**
 * A cracked-open ball's skeleton (a Soul Siphon's, or a Solar Wind's burn) popping out `age` seconds after its Skeleton spawned,
 * `startLift` above the turf (0): no RIDER_DROP_SEC drop off a ball top. It squashes on the turf and
 * rebounds, the gap to its sim spot closes, its pop blends into its charging run and its sword comes
 * out, all over CLASH_LAND_SEC; it ends exactly on the Skeleton's own pose: no lift, no gap, no pop
 * weight, full size, sword out.
 */
export function clashLandingFrame(age: number, startLift: number, out: ClashLandingFrame): ClashLandingFrame {
  const k = Math.max(0, Math.min(1, age / CLASH_LAND_SEC));
  out.lift = Math.max(0, startLift) * (1 - smoothstep(0, 0.3, k));
  out.offset = (1 - k) * (1 - k) * (1 - k);
  out.air = 1 - smoothstep(0, 0.85, k);
  out.squashY = k < 0.45 ? 1 - 0.26 * Math.sin((Math.PI * k) / 0.45) : 1 + 0.07 * Math.sin((Math.PI * (k - 0.45)) / 0.55);
  out.squashXZ = 1 + (1 - out.squashY) * 0.5;
  out.sword = smoothstep(0.2, 0.8, k);
  out.done = age >= CLASH_LAND_SEC;
  return out;
}
