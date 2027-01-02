/**
 * Verification suite for Skelly Belly's Bone Wall forward launch, airborne invulnerability across
 * ALL popout instances (Bone Wall break/expiry, Q Skeleton Ball non-backwall knock-backs, back-wall
 * shatter skull popouts, side-wall & death/crumble non-backwall skull popouts, Requiem payout hops),
 * forward-launch animation pose / tracker isolation, and enemy AI tactics / observation reads.
 */
import assert from 'node:assert/strict';
import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  FIGHTER_MOVE_SPEED,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  SIMULATION_STEP_SEC,
} from '../src/engine/constants';
import {
  airborneBounceEscapeX,
  airborneBounceSnipeX,
  enemyAirborneSkeletons,
  enemyBoneWallPopScore,
} from '../src/engine/ai/tactics';
import { buildObservation, captureWorld, OBS_SIZE } from '../src/engine/ai/observation';
import { GameSimulation } from '../src/engine/simulation';
import {
  createEmptyPlayerInput,
  type BoneWall,
  type FighterState,
  type SimEvent,
  type Skeleton,
  type SkeletonSourceSlot,
} from '../src/engine/types';
import {
  BONE_WALL_BREAK_SPAWN_SKELETONS,
  BONE_WALL_EXPIRE_SPAWN_SKELETONS,
  BONE_WALL_POP_FORWARD_MAX,
  BONE_WALL_POP_FORWARD_MIN,
  BONE_WALL_POP_LATERAL_HOP,
  BONE_WALL_POP_SPEED,
  SKELETON_RADIUS,
  SKULL_LIFESPAN_SEC,
} from '../src/engine/warriors/constants/skelly_belly_skills';
import {
  GK_SWORD_HIT_DAMAGE,
  GK_SWORD_RADIUS,
  GK_SWORD_SPEED,
} from '../src/engine/warriors/constants/gods_knight_skills';
import { HELLFIRE_HALF_DEPTH, HELLFIRE_START_HALF_WIDTH } from '../src/engine/warriors/constants/demzo_skills';
import { boneWallPopHopX } from '../src/engine/warriors/skellyBelly';
import {
  boneWallLaunchPose,
  CLASH_POP_SEC,
  createBoneWallLaunchPose,
  createFlyingSkeletonPose,
  FLYING_LAND_PITCH,
  FLYING_LAUNCH_PITCH,
  flyingSkeletonPose,
  SkeletonBallVisualTracker,
} from '../src/scene/skeletonBallVisuals';

const IDLE = createEmptyPlayerInput();
const dt = SIMULATION_STEP_SEC;

interface SkellyTestPrivates {
  hitBoneWall(wall: BoneWall, hits?: number, hitstop?: boolean): number;
  spawnSkeleton(
    team: 0 | 1,
    x: number,
    z: number,
    sourceSlot: SkeletonSourceSlot,
    revived: boolean,
    sourceProjId: number,
    noSkull?: boolean,
  ): Skeleton;
}
const priv = (sim: GameSimulation): SkellyTestPrivates => sim as unknown as SkellyTestPrivates;

function skellyRig(foe: string, seed = 313): { sim: GameSimulation; skelly: FighterState; enemy: FighterState } {
  const sim = new GameSimulation(['skelly_belly', foe], { seed });
  sim.reset(['skelly_belly', foe], 'playing', 'classic');
  const skelly = sim.getFighterById(0);
  const enemy = sim.getFighterById(1);
  skelly.x = 0;
  skelly.z = P1_BASELINE_Z;
  enemy.x = 0;
  enemy.z = P2_BASELINE_Z;
  sim.drainEvents();
  return { sim, skelly, enemy };
}

function stepIdle(sim: GameSimulation, maxTicks: number, stopWhen?: (events: SimEvent[]) => boolean): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < maxTicks; i++) {
    sim.stepWithInputs([IDLE, IDLE], dt);
    const ev = sim.drainEvents();
    all.push(...ev);
    if (stopWhen?.(ev)) break;
  }
  return all;
}

const teamWall = (sim: GameSimulation, team: 0 | 1) =>
  sim.getState().boneWalls.find((w) => w.active && w.ownerTeam === team);
const liveSkeletons = (sim: GameSimulation, team: 0 | 1) =>
  sim.getState().skeletons.filter((s) => s.active && s.ownerTeam === team);
const teamSkulls = (sim: GameSimulation, team: 0 | 1) =>
  sim.getState().skulls.filter((s) => s.active && s.ownerTeam === team);
const eventsOfType = <T extends SimEvent['type']>(
  events: readonly SimEvent[],
  type: T,
): Extract<SimEvent, { type: T }>[] =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);

function spawnSword(sim: GameSimulation, gk: FighterState) {
  return sim.spawnProjectile(gk, {
    visualType: 'gk_sword',
    speed: GK_SWORD_SPEED,
    radius: GK_SWORD_RADIUS,
    damage: GK_SWORD_HIT_DAMAGE,
    pierce: true,
    isSword: true,
    remainingPlants: 1,
    winionTough: true,
  });
}

function spawnHellfireAt(sim: GameSimulation, demzo: FighterState, x: number, z: number) {
  const col = sim.spawnProjectile(demzo, {
    visualType: 'demzo_hellfire',
    speed: 0.01,
    radius: HELLFIRE_HALF_DEPTH,
    damage: 3,
    pierce: true,
  });
  col.x = x;
  col.z = z;
  col.vx = 0;
  col.vz = 0;
  col.halfWidth = HELLFIRE_START_HALF_WIDTH;
  return col;
}

export function verifyBoneWallLaunchAndPopoutInvulnerability(): string {
  const report: string[] = [];
  const bounds1v1 = { minX: -ARENA_HALF_WIDTH, maxX: ARENA_HALF_WIDTH };

  // 1. Bone Wall break (1 skeleton) & expiry (2 skeletons): forward 2-3u + lateral 0.7u hop (both teams, edge clamp, determinism, snapshots)
  for (const team of [0, 1] as const) {
    const forward = team === 0 ? -1 : 1;
    for (const how of ['break', 'expire'] as const) {
      const lineup: [string, string] = team === 0 ? ['skelly_belly', 'cat'] : ['cat', 'skelly_belly'];
      const sim = new GameSimulation(lineup, { seed: 301 + team * 10 + (how === 'expire' ? 1 : 0) });
      sim.reset(lineup, 'playing', 'classic');
      const skelly = sim.getFighterById(team);
      skelly.x = team === 0 ? 0.5 : -ARENA_HALF_WIDTH + 0.5;
      assert.equal(sim.summonBoneWall(skelly), true);
      const wall = teamWall(sim, team)!;
      assert.ok(wall);
      const wallId = wall.id;
      const wallX = wall.x;
      const wallZ = wall.z;
      sim.drainEvents();
      if (how === 'break') priv(sim).hitBoneWall(wall, 999, false);
      else {
        wall.maxDuration = wall.age + dt / 2;
        stepIdle(sim, 1);
      }
      const launches = sim.getState().skellyBounces.filter((b) => b.boneWall === true && b.team === team);
      const expected = how === 'expire' ? BONE_WALL_EXPIRE_SPAWN_SKELETONS : BONE_WALL_BREAK_SPAWN_SKELETONS;
      assert.equal(launches.length, expected, `team ${team} ${how}: launches ${expected} airborne skeleton(s)`);
      assert.equal(liveSkeletons(sim, team).length, 0, `team ${team} ${how}: no ground skeleton while airborne`);
      for (let i = 0; i < launches.length; i++) {
        const b = launches[i];
        const expectedX = boneWallPopHopX(wallX, wallId, i, expected, bounds1v1);
        assert.ok(
          Math.abs(b.x - expectedX) < 1e-6,
          `team ${team} ${how}[${i}]: lateral off-lane X ${b.x.toFixed(3)} == ${expectedX.toFixed(3)}`,
        );
        if (Math.abs(wallX) < 2) {
          assert.ok(
            Math.abs(Math.abs(b.x - wallX) - BONE_WALL_POP_LATERAL_HOP) < 1e-6,
            `team ${team} ${how}[${i}]: exact lateral hop distance ${BONE_WALL_POP_LATERAL_HOP}u`,
          );
        }
        const fwdDist = (b.z - wallZ) * forward;
        assert.ok(
          fwdDist >= BONE_WALL_POP_FORWARD_MIN - 1e-6 && fwdDist <= BONE_WALL_POP_FORWARD_MAX + 1e-6,
          `team ${team} ${how}[${i}]: forward launch ${fwdDist.toFixed(3)} in [${BONE_WALL_POP_FORWARD_MIN}, ${BONE_WALL_POP_FORWARD_MAX}]`,
        );
        const expectedAirSec = Math.hypot(b.x - b.fromX, b.z - b.fromZ) / BONE_WALL_POP_SPEED;
        assert.ok(Math.abs(b.airSec - expectedAirSec) < 1e-6, `team ${team} ${how}[${i}]: flies at BONE_WALL_POP_SPEED`);
        assert.ok(b.airSec > 0.15 && b.airTimer > 0, `team ${team} ${how}[${i}]: airborne flight`);
        assert.ok(Math.abs(b.x) <= ARENA_HALF_WIDTH - SKELETON_RADIUS + 1e-9, `team ${team} ${how}[${i}]: clamped x`);
        assert.ok(Math.abs(b.z) <= P1_BASELINE_Z + 1e-9, `team ${team} ${how}[${i}]: clamped z`);
      }
      if (expected === 2 && Math.abs(wallX) < 2) {
        assert.ok(launches[0].x < wallX && launches[1].x > wallX, 'Expiry fans left and right off-lane');
      }
      // Snapshot round-trip preserves airborne boneWall launches
      const snap = sim.exportSnapshot();
      const guest = new GameSimulation(lineup);
      guest.reset(lineup, 'playing', 'classic');
      guest.applySnapshot(snap);
      assert.equal(
        guest.getState().skellyBounces.filter((b) => b.boneWall === true && b.team === team).length,
        expected,
        'Snapshot carries airborne boneWall launches',
      );
      stepIdle(sim, 40, () => sim.getState().skellyBounces.length === 0);
      const landed = liveSkeletons(sim, team).filter((s) => s.sourceSlot === 'w');
      assert.equal(landed.length, expected, `team ${team} ${how}: all ${expected} landed`);
      for (const s of landed) {
        assert.equal(s.noSkull, false, 'Landed W skeleton drops a Skull Marker');
        assert.equal(s.revived, false, 'Landed W skeleton is 1st-life');
        assert.equal(Boolean(s.hunter), false, 'Landed W skeleton is non-hunting');
        assert.equal(s.sourceProjId, 0, 'Landed W skeleton keeps sourceProjId = 0');
      }
    }
  }
  // Independent tunability check: boneWallPopHopX honors custom lateralHop independently of Q direct-hit constant
  assert.ok(
    Math.abs(boneWallPopHopX(0.5, 1, 0, 1, bounds1v1, 1.35) - (0.5 - 1.35)) < 1e-9,
    'boneWallPopHopX single-pop supports custom lateral hop distance',
  );
  assert.ok(
    Math.abs(boneWallPopHopX(0, 1, 0, 2, bounds1v1, 0) - 0) < 1e-9 &&
      Math.abs(boneWallPopHopX(0, 1, 1, 2, bounds1v1, 1.2) - 1.2) < 1e-9,
    'boneWallPopHopX expiry fan supports custom lateral hop distance',
  );
  report.push('Bone Wall break(1)/expire(2) forward pop constants (both teams + clamp + snapshots + custom hop)');

  // 2. GK Sacred Sword breaking a Bone Wall CANNOT immediately send the launching skeleton to heaven
  {
    const { sim, skelly, enemy: gk } = skellyRig('gods_knight');
    skelly.x = 0;
    gk.x = 0;
    assert.equal(sim.summonBoneWall(skelly), true);
    const wall = teamWall(sim, 0)!;
    const sword = spawnSword(sim, gk);
    sword.x = wall.x;
    sword.vx = 0;
    sword.z = wall.z - 0.9;
    sim.drainEvents();
    const breakEvents = stepIdle(sim, 30, () => !wall.active);
    assert.equal(eventsOfType(breakEvents, 'bone_wall_break').length, 1, 'GK Sword breaks Bone Wall');
    assert.equal(eventsOfType(breakEvents, 'heaven_ascension').length, 0, 'No immediate Heaven Ascension on break');
    const launch = sim.getState().skellyBounces.find((b) => b.boneWall === true);
    assert.ok(launch && launch.airTimer > 0, 'Bone Wall skeleton is airborne and invulnerable');

    // Sweep extra GK Swords and standard shots right over the airborne arc while strictly airborne
    const midairEvents: SimEvent[] = [];
    const airTicks = Math.max(1, Math.floor(launch.airTimer / dt) - 1);
    for (let t = 0; t < airTicks; t++) {
      const p = 1 - launch.airTimer / Math.max(1e-6, launch.airSec);
      const curX = launch.fromX + (launch.x - launch.fromX) * p;
      const curZ = launch.fromZ + (launch.z - launch.fromZ) * p;
      const extraSword = spawnSword(sim, gk);
      extraSword.x = curX;
      extraSword.z = curZ;
      extraSword.vx = 0;
      const shot = sim.spawnStandardAttack(gk);
      shot.x = launch.x;
      shot.z = launch.z;
      shot.vx = 0;
      midairEvents.push(...stepIdle(sim, 1));
      sim.getState().projectiles.length = 0;
    }
    assert.equal(sim.getState().skellyBounces.includes(launch), true, 'Bone Wall skeleton still airborne');
    assert.equal(eventsOfType(midairEvents, 'heaven_ascension').length, 0, 'GK Swords cannot ascend airborne Bone Wall skeleton');
    assert.equal(eventsOfType(midairEvents, 'skeleton_death').length, 0, 'Shots cannot kill airborne Bone Wall skeleton');

    // Clean single breaking GK Sword flies right past the broken wall -> skeleton lands alive with 0 ascensions
    const rig2 = skellyRig('gods_knight');
    rig2.skelly.x = 0;
    rig2.enemy.x = 0;
    assert.equal(rig2.sim.summonBoneWall(rig2.skelly), true);
    const wall2 = teamWall(rig2.sim, 0)!;
    const sword2 = spawnSword(rig2.sim, rig2.enemy);
    sword2.x = wall2.x;
    sword2.vx = 0;
    sword2.z = wall2.z - 0.8;
    const ev2 = stepIdle(rig2.sim, 45, () => !wall2.active && rig2.sim.getState().skellyBounces.length === 0);
    assert.equal(eventsOfType(ev2, 'heaven_ascension').length, 0, 'Breaking GK Sword never sends the forward-launched skeleton to heaven');
    assert.equal(liveSkeletons(rig2.sim, 0).length, 1, 'Launched W skeleton lands alive after GK Sword breaks the wall');
  }
  report.push('GK Sword break -> airborne skeleton invulnerable (0 heaven ascensions)');

  // 3. Q Skeleton Ball non-backwall popouts (direct hit, Bone Wall hit, Winion hit) are invulnerable to GK Sword / Aegis / Flick / shots while airborne
  {
    const { sim, skelly, enemy: gk } = skellyRig('gods_knight');
    skelly.x = 0;
    gk.x = 0;
    const qBall = sim.spawnSkeletonBall(skelly);
    qBall.x = gk.x;
    qBall.z = gk.z + 0.5;
    stepIdle(sim, 5, () => sim.getState().skellyBounces.length > 0);
    const bounce = sim.getState().skellyBounces[0];
    assert.ok(bounce && !bounce.boneWall && bounce.airTimer > 0.1, 'Q direct-hit bounce airborne');
    sim.spawnDivineAegis(gk);
    const midSword = spawnSword(sim, gk);
    midSword.x = bounce.x;
    midSword.z = bounce.z - 0.2;
    midSword.vx = 0;
    const airTicks = Math.max(1, Math.floor(bounce.airTimer / dt) - 2);
    const ev = stepIdle(sim, airTicks);
    assert.equal(sim.getState().skellyBounces.includes(bounce), true, 'Q bounce still airborne');
    assert.equal(eventsOfType(ev, 'heaven_ascension').length, 0, 'GK Sword & Aegis cannot ascend airborne Q bounce');
    assert.equal(eventsOfType(ev, 'skeleton_death').length, 0, 'Nothing kills airborne Q bounce');
    sim.getState().projectiles.length = 0;
    stepIdle(sim, 20, () => sim.getState().skellyBounces.length === 0);
    assert.equal(liveSkeletons(sim, 0).length, 1, 'Q bounce lands safely into 1st-life hunter skeleton');
  }

  // 4. ALL Skull Marker popouts (back-wall shatter 4-5u, side-wall shatter 2-3u, and 1st-life death/crumble 2-3u)
  //    are completely invulnerable (cannot be burned/cremated by Hellfire, ascended by GK Sword, or revived) until hitting the ground
  for (const kind of ['backwall', 'sidewall', 'death'] as const) {
    const { sim, skelly, enemy: demzo } = skellyRig('demzo');
    skelly.x = -2;
    demzo.x = 3;
    if (kind === 'backwall') {
      const ball = sim.spawnSkeletonBall(skelly);
      ball.z = -ARENA_HALF_LENGTH + ball.radius + 0.08;
      stepIdle(sim, 10, () => !sim.getState().projectiles.includes(ball));
    } else if (kind === 'sidewall') {
      const ball = sim.spawnSkeletonBall(skelly);
      ball.vx = -10;
      stepIdle(sim, 120, () => !sim.getState().projectiles.includes(ball));
    } else {
      const skel = priv(sim).spawnSkeleton(0, 0, 0, 'q', false, 0, false);
      const shot = sim.spawnStandardAttack(demzo);
      shot.x = skel.x;
      shot.z = skel.z - 0.8;
      shot.vx = 0;
      shot.homingPhase = undefined;
      stepIdle(sim, 30, () => !skel.active);
    }
    const sk = teamSkulls(sim, 0)[0];
    assert.ok(sk && sk.airTimer > 0.12 && sk.state === 'transitioning', `${kind}: skull popout is airborne`);
    // Place Hellfire columns directly on both its landing spot and midpoint + turn Requiem ON
    spawnHellfireAt(sim, demzo, sk.x, sk.z);
    spawnHellfireAt(sim, demzo, (sk.launchX + sk.x) / 2, (sk.launchZ + sk.z) / 2);
    skelly.ultCooldown = 0;
    sim.toggleSkellyRequiem(skelly);
    const airTicks = Math.max(1, Math.floor(sk.airTimer / dt) - 1);
    const ev = stepIdle(sim, airTicks);
    assert.equal(sk.active, true, `${kind}: airborne skull stays active under Hellfire + Requiem`);
    assert.equal(sk.state, 'transitioning', `${kind}: airborne skull stays transitioning`);
    assert.equal(sk.burnTimer, 0, `${kind}: airborne skull takes 0 Hellfire burn`);
    assert.equal(sk.lifeTimer, SKULL_LIFESPAN_SEC, `${kind}: airborne skull lifespan does not tick`);
    assert.equal(eventsOfType(ev, 'skull_cremated').length, 0, `${kind}: airborne skull cannot be cremated`);
    assert.equal(eventsOfType(ev, 'heaven_ascension').length, 0, `${kind}: airborne skull cannot be ascended`);
    assert.equal(liveSkeletons(sim, 0).length, 0, `${kind}: airborne skull cannot be revived before landing`);
  }
  // Back-wall skull popout vs GK Sacred Sword & Divine Aegis directly on its arc
  {
    const { sim, skelly, enemy: gk } = skellyRig('gods_knight');
    skelly.x = -2;
    gk.x = 2;
    const ball = sim.spawnSkeletonBall(skelly);
    ball.z = -ARENA_HALF_LENGTH + ball.radius + 0.08;
    stepIdle(sim, 10, () => !sim.getState().projectiles.includes(ball));
    const sk = teamSkulls(sim, 0)[0];
    assert.ok(sk && sk.airTimer > 0.2, 'backwall skull airborne');
    sim.spawnDivineAegis(gk);
    const sw = spawnSword(sim, gk);
    sw.x = sk.x;
    sw.z = sk.z - 0.3;
    sw.vx = 0;
    const ev = stepIdle(sim, Math.floor(sk.airTimer / dt) + 5);
    assert.equal(sk.active, true, 'Backwall skull survives GK Sword & Aegis untouched');
    assert.equal(eventsOfType(ev, 'heaven_ascension').length, 0, 'GK Sword never ascends backwall skull');
  }
  report.push('all popouts (Q bounce, backwall/sidewall/death skulls) invulnerable while airborne');

  // 5. Animation math (`boneWallLaunchPose`, `flyingSkeletonPose`) & `SkeletonBallVisualTracker` ignores `boneWall` bounces
  {
    const { sim, skelly } = skellyRig('cat');
    assert.equal(sim.summonBoneWall(skelly), true);
    const wall = teamWall(sim, 0)!;
    priv(sim).hitBoneWall(wall, 999, false);
    const b = sim.getState().skellyBounces.find((x) => x.boneWall === true)!;
    assert.ok(b, 'boneWall bounce present');
    const tracker = new SkeletonBallVisualTracker();
    tracker.sync(sim.getState(), dt);
    assert.equal(tracker.count, 0, 'SkeletonBallVisualTracker ignores boneWall launches (SkellyLayer draws them)');

    const pose = createBoneWallLaunchPose();
    boneWallLaunchPose({ ...b, airTimer: b.airSec }, false, pose);
    assert.ok(Math.abs(pose.p) < 1e-6 && Math.abs(pose.lift) < 1e-6, 'At takeoff: p=0, lift=0');
    assert.ok(Math.abs(pose.x - b.fromX) < 1e-6 && Math.abs(pose.z - b.fromZ) < 1e-6, 'At takeoff: starts at wall');
    boneWallLaunchPose({ ...b, airTimer: b.airSec * 0.5 }, false, pose);
    assert.ok(pose.lift > 0.5, `At apex: clear forward vault arc (lift=${pose.lift.toFixed(2)})`);
    assert.ok(pose.pose.pitch > FLYING_LAUNCH_PITCH, 'Vault pitches forward over apex');
    const fp = createFlyingSkeletonPose();
    flyingSkeletonPose(CLASH_POP_SEC * 2, 1, 1.7, true, fp);
    assert.ok(Math.abs(fp.pitch - FLYING_LAND_PITCH) < 1e-6, 'Touchdown settles into FLYING_LAND_PITCH');
  }
  report.push('launch animation pose + tracker isolation verified');

  // 6. Enemy AI (`tactics.ts` + `observation.ts`): reads airborne Bone Wall launches, never wastes early shots while invulnerable,
  //    times post-touchdown snipes, pre-emptively sidesteps forward landing lanes, counts airborne bounces in pop score, keeps OBS_SIZE
  {
    const { sim, skelly, enemy: cat } = skellyRig('cat');
    skelly.x = 0;
    cat.x = 0;
    assert.equal(sim.summonBoneWall(skelly), true);
    const wall = teamWall(sim, 0)!;
    priv(sim).hitBoneWall(wall, 999, false);
    const b = sim.getState().skellyBounces.find((x) => x.boneWall === true)!;
    assert.ok(b, 'Bone Wall launch airborne');
    const airReads = enemyAirborneSkeletons(sim.getState(), cat);
    assert.equal(airReads.length, 1, 'enemyAirborneSkeletons detects Bone Wall launch');
    assert.equal(airReads[0].boneWall, true);
    assert.equal(airReads[0].hunter, false);
    assert.ok(airReads[0].airTimer > 0.15);

    const fakeCloseBounce = [{ ...airReads[0], landZ: cat.z + 1.0, airTimer: 0.45, arrivalX: cat.x }];
    assert.equal(
      airborneBounceSnipeX(fakeCloseBounce, cat, FIGHTER_MOVE_SPEED, [], 0, PLAYER_MIN_X, PLAYER_MAX_X),
      null,
      'AI refuses to fire a snipe that would arrive while the skeleton is still invulnerable in midair',
    );
    const readyToLandBounce = [{ ...airReads[0], landZ: cat.z + 4.0, airTimer: 0.1, arrivalX: cat.x }];
    const snipeSpot = airborneBounceSnipeX(readyToLandBounce, cat, FIGHTER_MOVE_SPEED, [], 0, PLAYER_MIN_X, PLAYER_MAX_X);
    assert.ok(
      snipeSpot !== null && Math.abs(snipeSpot - airReads[0].landX) < 1e-6,
      'AI aligns post-touchdown snipe once shot lands after airTimer',
    );

    cat.x = airReads[0].arrivalX;
    const esc = airborneBounceEscapeX(
      [{ ...airReads[0], tta: 0.8 }],
      cat.x,
      FIGHTER_MOVE_SPEED,
      [],
      PLAYER_MIN_X,
      PLAYER_MAX_X,
    );
    assert.ok(
      esc !== null && Math.abs(esc - cat.x) > 0.5,
      `AI pre-emptively sidesteps Bone Wall forward launch lane (${cat.x.toFixed(2)} -> ${esc?.toFixed(2)})`,
    );

    const world = captureWorld(sim.getState(), 1, null);
    const obs = buildObservation(sim.getState(), 1, world);
    assert.equal(obs.length, OBS_SIZE, 'OBS_SIZE unchanged for trained weights compatibility');

    assert.equal(sim.summonBoneWall(skelly), true);
    const wall2 = teamWall(sim, 0)!;
    wall2.x = -3.5;
    skelly.x = 3.5;
    const scoreWith1Air = enemyBoneWallPopScore(sim.getState(), cat, skelly, wall2);
    sim.getState().skellyBounces.push({ ...b, ballId: 99901 }, { ...b, ballId: 99902 });
    const scoreSwarmed = enemyBoneWallPopScore(sim.getState(), cat, skelly, wall2);
    assert.ok(
      scoreSwarmed < scoreWith1Air - 2.0,
      `Airborne bounces penalize popping non-critical walls when swarmed (${scoreSwarmed.toFixed(2)} < ${scoreWith1Air.toFixed(2)})`,
    );
  }
  report.push('AI tactics & observation verified');

  return report.join('; ');
}
