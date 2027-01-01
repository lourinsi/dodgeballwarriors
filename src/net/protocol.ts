import type {
  FighterState,
  GameplayMode,
  NetMatchSnapshot,
  PlayerInput,
  SimEvent,
} from '../engine/types';
import { isWarriorId } from '../engine/warriors/registry';

/**
 * Wire protocol for live 1v1 online matches. Every message travels as one
 * Realtime Broadcast payload on the room channel and carries its sender's peerId.
 */

/**
 * Bumped whenever messages or snapshots change shape: mismatched peers never pair
 * (31: Sun Fused Orbs (`'fused'` in `sunOrbs`, `SunCounterOrbLaunch.origin` and `counterOrbOrigin`, visuals
 * `sun_orb_fused` / `sun_fused_shrapnel`, `fused` on 'burnt_orb_shatter'), formed as soon as both kinds orbit and
 * SUN_FUSED_ORB_SIZE_MULT big, counter-orbs firing Fused, then
 * Burnt, then Sunray first, and fighters gained `sunOrbSlots`, the place each orb keeps on the ring; God's Knight's Sacred Sword shrinks on
 * guards and in a Solar Wind (same shape, but older peers would play it full size), and
 * shots that survive a Mr. Eyeball fly straight on (older peers would bend them 25deg), and a raging boulder breaks
 * through a Bone Wall, which counts as one of the 2 guards that absorb it or a Sacred Sword;
 * 32: the Witch's Ritual drains WITCH_RITUAL_FIRST_TICK_SEC after every step into the circle (same shape, but older
 * peers would wait a full WITCH_RITUAL_DRAIN_SEC);
 * 34: a Flicked Hellfire column flies home live, burning whoever threw it (projectiles dropped flickedHellfire);
 * 35: W Bone Wall break/expiry spawns are now regular 1st-life skeletons (`noSkull: false`) that drop a Skull Marker when killed or crumbled (Requiem spawner pops stay 2nd-life `noSkull: true` hunters), and skull cap overflow evicts the oldest / soonest-expiring skull;
 * 38: a Skelly Belly starts the match with SKELLY_START_SKULLS Skull Markers buried on his Bone Wall's line (same
 * shape, but older peers would start him with none);
 * 37: Ritual speeds up allied Mr. Eyeballs when either the caster or the guard is inside.
 * 36: W Bone Wall break/expiry launches its spawned skeleton(s) forward using dedicated BONE_WALL_POP_FORWARD_MIN..MAX, BONE_WALL_POP_LATERAL_HOP & BONE_WALL_POP_SPEED constants via `SkeletonBallBounce.boneWall` (invulnerable while airborne);
 * 30: 2-warrior mechanics & balance pass — Skelly Belly Direct-Hit Hunter (direct enemy fighter Q
 * hits hop ~0.7u off-lane and spawn a hunting 1st-life Q skeleton: `Skeleton.hunter`,
 * `SkeletonBallBounce.hunter`); Sun `SUNRAY_STEER_SPEED` reverted to 5.0, split counter-orb damage
 * (12 for `'sunray_q'`, 8 for `'solar_wind_w'` Burnt Solar Orbs), and Burnt Solar Orb physical
 * on-impact shrapnel (`sun_burnt_shrapnel`, `isBurntShrapnel`, `shrapnelRemainingRange`,
 * `shrapnelImmuneSlot`, `'burnt_orb_shatter'` event);
 * 29: 3-warrior balance pass — Skelly Belly steering 24deg/0.22, speed 4.0 / Requiem 1.25x, Bone Wall 1 vs 2
 * break/expire spawns; Sun fixed curveball slingshot counter-orbs at 0.8x size / 10 dmg / 1.25x speed with
 * Burnt Solar Orb visuals (`sun_orb_burnt`, `curveRate`/`curveRemaining`/`curveTargetX`, `targetSlot`);
 * Demzo 0.90x Hellfire base + +3%/soul attack-size scaling (`attackScale`);
 * 28: Sun Solar Wind projectile burns create `'solar_wind_w'` orbiting counter-orbs up to cap 8,
 * true slingshot straight-ahead release from the spin-tangent shoulder (`sunOrbs` on fighters,
 * ring-whip `SunCounterOrbLaunch` with `origin`/`startAngle`/`sweepAngle`/`spinDir`,
 * `counterOrbOrigin` on projectiles), and live skeletons burnt by Solar Wind ascend to heaven;
 * 27: Sunray ramp softened to 3, 3, 4, 4, 5, 5... and Sun gained orbiting counter-orbs charged during
 * Sunray: fighters gained `sunOrbCount` / `sunOrbIcdTimer` / `sunOrbAngle`, snapshots gained
 * `sunOrbLaunches`, projectiles gained `isCounterOrb` / `windInterceptedBy`, skeletons `windInterceptedBy`;
 * 26: snapshots gained `catLeapDodged` and delta frames `cleared`; `input`, `select_update`, the post-match
 * votes and `return_select` carry their `matchNo`, and 'ack' / 'keyframe_request' make up for lost messages;
 * 25: Sunray's length follows the court (getSunrayLength; 12.0 in a 1v1, it was 12.2) and fighters gained
 * `sunrayLength`, the one a cast locked in;
 * 24: Fastboy Quick Step Active-SOS 1.0s CD / entry clamp / 2-dmg Volt Ball / cramp lockout, plus
 * 2v2 Active-SOS ally borrowed Quick Step (`sosAllyQuickStepCooldown`, `quickSteppedBy2`, `sos_ally_quick_step`);
 * 23: snapshots gained quickStepWaves and event 'quick_step_zap', Quick Step's landing shockwave;
 * 22: God's Hand locks onto the closest enemy on the cast (it struck at its caster's own x), its raise and fall
 * take longer and its cooldown runs from the cast, its entity dropping `cooldownStarted`;
 * 21: Boar's extra armor is 2v2 only, no longer in a 1v1 Classic (same shape, but older peers would play him
 * with it);
 * 20: fighters dropped hellfireBurnKind, a Flicked Hellfire column lighting the same linger burn as any other;
 * 19: a Boar with Iron Hide on stands a step ahead of his baseline (same shape, but older peers would play him
 * on it);
 * 18: Boar fighters gained boarArmorBonus, his extra armor in a 2v2 or in Classic;
 * 17: fighters dropped rageHeldSlow / rageHeldStagger, a Rage or Cat Leap ending temporary slows for good;
 * 16: fighters gained inHellfire and hellfireBurnKind, Hellfire burning on for a while after a fighter leaves it;
 * 33: every E starts a match on START_ULT_COOLDOWN_SEC
 * 15: snapshots gained mudPuddles, fighters inMudPuddle, inkSlowHeld, rageHeldSlow and rageHeldStagger, projectiles leavesMud and events 'mud_puddle' and
 * 'shield_deflect' `by`, Boar's Mud Puddles and his Rage dashes parrying;
 * 14: Requiem's one spawner, fighters swapping yarnPatchRequiemTimer / yarnPatchRequiemSide for
 * skellyRequiemPopTimer / PopSide / Spawner / SpawnerId / SpawnerX / SpawnerZ / SpawnerHalfWidth and
 * projectiles and Bone Walls dropping requiemSpawnTimer / requiemSpawnSide, Skeleton Ball bounces gaining
 * `fizzledAt` and 'requiem_revive' events `spawner` / `spawnerId` / `cast`, with Requiem lingering for
 * REQUIEM_QW_UNLOCK_SEC after it ends and steering a teammate's Sunray faster;
 * 13: projectiles gained requiemSpawnTimer / requiemSpawnSide and fighters yarnPatchRequiemTimer /
 * yarnPatchRequiemSide, a Requiem popping Skeletons off his side's planted attacks, and God's Hand
 * entities `lead` / `pace` / `requiemPaid` data, a Requiem hurrying its fall and paying out as it lands;
 * 12: projectiles gained requiemSpawnUsed and spreadDriftVx, Skeleton Ball bounces `requiem`, and
 * events 'requiem_shot_end', a Requiem-boosted shot ending into a Skull Marker or a Skeleton, with a
 * Hellfire column fanning on in a Solar Wind, a parry or Flick stripping the boost and an Aegis-parried
 * Skeleton Ball ricocheting off the side walls; 11: projectiles gained requiemMult / requiemBoostedAt,
 * Skelly Belly's Requiem speeding up his side's shots; 10: fighters swapped vibrateArmed / vibrateTimer
 * for quickStepArmed and projectiles gained quickStepped, Fastboy's W Quick Step; 9 was his W Vibrate)
 */
export const NET_PROTOCOL_VERSION = 38;

// ------------------------------------------------------------------ timing

/** Host -> guest snapshot rate during the countdown and live combat */
export const SNAPSHOT_HZ = 25;
/** Snapshot rate on the post-match screen (fighters only idle) */
export const SNAPSHOT_ENDED_HZ = 4;
/** Stop streaming this long after the match ended */
export const SNAPSHOT_ENDED_SEC = 3;
/** One full keyframe every N snapshots; the frames between carry fighter deltas only */
export const SNAPSHOT_KEYFRAME_EVERY = SNAPSHOT_HZ;
/** Guest -> host input: sent on change, at most at 30Hz... */
export const INPUT_MIN_INTERVAL_MS = 1000 / 30;
/** ...and re-sent unchanged this often as a keepalive */
export const INPUT_KEEPALIVE_MS = 500;
export const PING_INTERVAL_MS = 1500;
/** Host: a screen change (match start, back to Warrior Select) goes out again this often until the guest acks it */
export const CONTROL_RESEND_MS = 400;
/** Guest: at most one keyframe request per this long while its snapshots have a gap */
export const KEYFRAME_REQUEST_MS = 250;
/** The heartbeat slept longer than this (a hidden or suspended tab): its silence says nothing about the rival */
export const HEARTBEAT_GAP_MS = 2000;
/** No packet from the rival for this long = disconnected */
export const DISCONNECT_TIMEOUT_MS = 5000;
/** Guest stops predicting if snapshots stop for this long (never runs away on a stall) */
export const PREDICTION_STALL_MS = 300;
/** Guest flags the link as unstable after this long without a snapshot */
export const UNSTABLE_LINK_MS = 700;
/** Rival vanished from presence: grace before calling it a disconnect (socket blips) */
export const PRESENCE_GRACE_MS = 2500;
/** Guest: how long to keep asking to join a private room before "Room not found" */
export const JOIN_TIMEOUT_MS = 4500;
/** Quick Match: how long a proposed pairing may take to connect before re-queueing */
export const QUICKMATCH_HANDSHAKE_MS = 5000;
export const JOIN_RETRY_MS = 600;

// ------------------------------------------------------------------ channels

export const QUICKMATCH_TOPIC = 'dbw:quickmatch';
export const ONLINE_PRESENCE_TOPIC = 'dbw:online';

export function roomTopic(roomId: string): string {
  return `dbw:room:${roomId}`;
}

/** Room codes skip look-alikes (0/O, 1/I) so they read cleanly aloud */
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 4;

function randomInts(count: number): Uint32Array {
  const values = new Uint32Array(count);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(values);
  } else {
    for (let i = 0; i < count; i++) values[i] = Math.floor(Math.random() * 0xffffffff);
  }
  return values;
}

export function generateRoomCode(): string {
  let code = '';
  for (const n of randomInts(ROOM_CODE_LENGTH)) code += ROOM_CODE_ALPHABET[n % ROOM_CODE_ALPHABET.length];
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{4}$/.test(code);
}

/** Random per-tab peer id (getRandomValues works outside secure contexts too) */
export function generatePeerId(): string {
  return Array.from(randomInts(4), (n) => n.toString(16).padStart(8, '0')).join('');
}

// ------------------------------------------------------------------ presence

export type PresenceStatus = 'online' | 'searching' | 'matched' | 'host' | 'guest';

export interface PresenceMeta {
  peerId: string;
  /** Wall-clock ms when this peer started searching / joined (Quick Match queue order) */
  joinedAt: number;
  status: PresenceStatus;
  /** Quick Match: the peer this one is shaking hands with */
  partner?: string;
  v: number;
}

// ------------------------------------------------------------------ messages

export type NetRole = 'host' | 'guest';

export type LeaveReason = 'left' | 'forfeit';

export type JoinRejectReason = 'full' | 'version';

/** Fighter fields that changed since the previous snapshot */
export type FighterDelta = Partial<FighterState>;

export interface SnapshotKeyframe {
  seq: number;
  key: true;
  snapshot: NetMatchSnapshot;
}

export interface SnapshotDeltaFrame {
  seq: number;
  key: false;
  /** seq of the frame this delta builds on (always the previous one) */
  base: number;
  snapshot: Omit<NetMatchSnapshot, 'fighters'> & { fighters: [FighterDelta, FighterDelta] };
  /** Per fighter, the optional fields that went away since that frame; absent when none did */
  cleared?: [string[], string[]];
}

export type SnapshotFrame = SnapshotKeyframe | SnapshotDeltaFrame;

/** Host messages that change the guest's screen: sent again until acknowledged */
export type ControlKind = 'match_start' | 'return_select';

export type NetMessage =
  | { type: 'join_request'; from: string; v: number }
  | { type: 'join_accept'; from: string; to: string }
  | { type: 'join_reject'; from: string; to: string; reason: JoinRejectReason }
  /**
   * Warrior Select: pick, Ready toggle, and the room's Standard / Classic (the host's pick; from the guest,
   * the one it has seen). `matchNo` here and below: the match the sender is in (or just left), so a late
   * message never counts in the next one
   */
  | { type: 'select_update'; from: string; matchNo: number; warriorId: string; ready: boolean; combatMode: GameplayMode }
  | {
      type: 'match_start';
      from: string;
      matchNo: number;
      hostWarrior: string;
      guestWarrior: string;
      combatMode: GameplayMode;
    }
  /** Guest: the control message of this kind and match arrived */
  | { type: 'ack'; from: string; kind: ControlKind; matchNo: number }
  | { type: 'input'; from: string; matchNo: number; seq: number; input: PlayerInput }
  | { type: 'snapshot'; from: string; matchNo: number; snapshot: SnapshotFrame }
  /** Guest: a snapshot went missing, send a full one now */
  | { type: 'keyframe_request'; from: string; matchNo: number }
  | { type: 'events'; from: string; matchNo: number; events: SimEvent[] }
  | { type: 'ping'; from: string; t: number }
  | { type: 'pong'; from: string; t: number }
  | { type: 'rematch_vote'; from: string; matchNo: number; ready: boolean }
  | { type: 'select_vote'; from: string; matchNo: number; ready: boolean }
  | { type: 'return_select'; from: string; matchNo: number }
  | { type: 'leave'; from: string; reason: LeaveReason };

// ------------------------------------------------------------------ encoding

const QUANTUM = 1000;

function quantize(value: number): number {
  return Number.isInteger(value) ? value : Math.round(value * QUANTUM) / QUANTUM;
}

/**
 * Rounds every number in a JSON-like tree to 1/1000 in place: millimetre /
 * millisecond precision, a far shorter payload than full float noise.
 */
export function quantizeInPlace(value: unknown): void {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const v: unknown = value[i];
      if (typeof v === 'number') value[i] = quantize(v);
      else if (v !== null && typeof v === 'object') quantizeInPlace(v);
    }
    return;
  }
  if (value === null || typeof value !== 'object') return;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const v = record[key];
    if (typeof v === 'number') record[key] = quantize(v);
    else if (v !== null && typeof v === 'object') quantizeInPlace(v);
  }
}

/** A quantized copy of a batch of events (the originals stay with local listeners) */
export function encodeEvents(events: readonly SimEvent[]): SimEvent[] {
  return events.map((ev) => {
    const copy = { ...ev };
    quantizeInPlace(copy);
    return copy;
  });
}

/** JSON-like values compared by content: every snapshot carries fresh copies of its nested ones */
function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const keys = Object.keys(ra);
  return keys.length === Object.keys(rb).length && keys.every((key) => key in rb && sameValue(ra[key], rb[key]));
}

/** What changed in a fighter, and which optional fields it no longer has (JSON drops an undefined one) */
function diffFighter(prev: FighterState, next: FighterState): { delta: FighterDelta; cleared: string[] } {
  const a = prev as unknown as Record<string, unknown>;
  const b = next as unknown as Record<string, unknown>;
  const delta: Record<string, unknown> = {};
  for (const key of Object.keys(b)) {
    if (b[key] !== undefined && !sameValue(a[key], b[key])) delta[key] = b[key];
  }
  const cleared = Object.keys(a).filter((key) => a[key] !== undefined && b[key] === undefined);
  return { delta: delta as FighterDelta, cleared };
}

function mergeFighter(prev: FighterState, delta: FighterDelta, cleared: readonly string[] | undefined): FighterState {
  const next = { ...prev, ...delta };
  if (Array.isArray(cleared)) for (const key of cleared) delete (next as unknown as Record<string, unknown>)[key];
  return next;
}

/**
 * Host side: quantizes snapshots and sends a full keyframe once a second with
 * per-field fighter deltas in between (the fighters are most of the payload, and
 * most of their ~100 fields sit still from one frame to the next). Each delta builds
 * on the frame before it; a guest that misses one asks for a keyframe (forceKeyframe).
 */
export class SnapshotEncoder {
  private seq = 0;
  private last: NetMatchSnapshot | null = null;
  private sinceKeyframe = 0;

  public reset(): void {
    this.seq = 0;
    this.last = null;
    this.sinceKeyframe = 0;
  }

  /** The next frame is a full one, whatever the cadence */
  public forceKeyframe(): void {
    this.sinceKeyframe = SNAPSHOT_KEYFRAME_EVERY;
  }

  /** Takes ownership of `snapshot` (quantized in place) */
  public encode(snapshot: NetMatchSnapshot): SnapshotFrame {
    quantizeInPlace(snapshot);
    this.seq += 1;
    const prev = this.last;
    this.last = snapshot;
    if (!prev || this.sinceKeyframe >= SNAPSHOT_KEYFRAME_EVERY - 1) {
      this.sinceKeyframe = 0;
      return { seq: this.seq, key: true, snapshot };
    }
    this.sinceKeyframe += 1;
    const d0 = diffFighter(prev.fighters[0], snapshot.fighters[0]);
    const d1 = diffFighter(prev.fighters[1], snapshot.fighters[1]);
    const frame: SnapshotDeltaFrame = {
      seq: this.seq,
      key: false,
      base: this.seq - 1,
      snapshot: { ...snapshot, fighters: [d0.delta, d1.delta] },
    };
    if (d0.cleared.length > 0 || d1.cleared.length > 0) frame.cleared = [d0.cleared, d1.cleared];
    return frame;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const NUMBER_FIELDS = ['tick', 'countdownTimer', 'hitstopTimer', 'timeRemaining', 'nextEntityId'] as const;
const LIST_FIELDS = ['projectiles', 'winions', 'impacts'] as const;
const OPTIONAL_LIST_FIELDS = [
  'skillEntities',
  'skeletons',
  'skulls',
  'boneWalls',
  'skellyBounces',
  'mudPuddles',
  'quickStepWaves',
  'sunOrbLaunches',
  'catLeapDodged',
] as const;
const PHASES: readonly unknown[] = ['menu', 'lobby', 'select', 'countdown', 'playing', 'ended'];

function isPlausibleFighter(f: unknown): boolean {
  return (
    isRecord(f) &&
    typeof f.warriorId === 'string' &&
    isWarriorId(f.warriorId) &&
    Number.isFinite(f.x) &&
    Number.isFinite(f.z) &&
    Number.isFinite(f.hp) &&
    isRecord(f.statuses)
  );
}

/** The shape applySnapshot relies on: anything else from the wire is dropped */
export function isPlausibleSnapshot(s: unknown): s is NetMatchSnapshot {
  return (
    isRecord(s) &&
    PHASES.includes(s.phase) &&
    (s.combatMode === 'standard' || s.combatMode === 'classic') &&
    NUMBER_FIELDS.every((key) => Number.isFinite(s[key])) &&
    Array.isArray(s.fighters) &&
    s.fighters.length === 2 &&
    s.fighters.every(isPlausibleFighter) &&
    Array.isArray(s.lastInputs) &&
    s.lastInputs.length === 2 &&
    s.lastInputs.every(isRecord) &&
    LIST_FIELDS.every((key) => Array.isArray(s[key])) &&
    OPTIONAL_LIST_FIELDS.every((key) => s[key] === undefined || Array.isArray(s[key]))
  );
}

/**
 * Guest side: rebuilds full snapshots from keyframes + deltas. After a gap (a lost
 * frame) deltas are skipped until the next keyframe, which `needsKeyframe` asks for.
 */
export class SnapshotDecoder {
  private lastSeq = -1;
  private last: NetMatchSnapshot | null = null;
  private gap = false;

  public reset(): void {
    this.lastSeq = -1;
    this.last = null;
    this.gap = false;
  }

  /** A frame went missing: nothing decodes until a full one arrives */
  public get needsKeyframe(): boolean {
    return this.gap;
  }

  /** The full snapshot of `frame`; null for a late, malformed or (after a gap) unusable one */
  public decode(frame: SnapshotFrame): NetMatchSnapshot | null {
    if (!isRecord(frame) || !Number.isSafeInteger(frame.seq) || frame.seq <= this.lastSeq) return null;
    if (frame.key) return this.accept(frame.seq, frame.snapshot);
    const prev = this.last;
    if (!prev || frame.base !== this.lastSeq) {
      this.gap = true;
      return null;
    }
    const deltas: unknown = isRecord(frame.snapshot) ? frame.snapshot.fighters : null;
    if (!Array.isArray(deltas) || deltas.length !== 2 || !deltas.every(isRecord)) {
      this.gap = true;
      return null;
    }
    const [d0, d1] = deltas as [FighterDelta, FighterDelta];
    return this.accept(frame.seq, {
      ...frame.snapshot,
      fighters: [
        mergeFighter(prev.fighters[0], d0, frame.cleared?.[0]),
        mergeFighter(prev.fighters[1], d1, frame.cleared?.[1]),
      ],
    });
  }

  private accept(seq: number, snapshot: NetMatchSnapshot): NetMatchSnapshot | null {
    if (!isPlausibleSnapshot(snapshot)) {
      this.gap = true;
      return null;
    }
    this.last = snapshot;
    this.lastSeq = seq;
    this.gap = false;
    return snapshot;
  }
}
