/**
 * Skelly Belly tuning: passive Skull Markers & Heaven Ascension · Q Skeleton Ball · W Bone Wall · E Requiem.
 * Passive / shared pools, then Q, then W, then E; every skill lists its cooldown first, then its numbers
 * (damage, duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */
import { FIGHTER_MOVE_SPEED, STANDARD_ATTACK_RADIUS } from '../../constants';

/** Base movement speed: the roster-wide FIGHTER_MOVE_SPEED (8.0); nothing in his kit slows him */
export const SKELLY_BASE_MOVE_SPEED = FIGHTER_MOVE_SPEED;

/**
 * Passive — Skull Markers & Heaven Ascension + pre-allocated per-team entity pool capacities.
 * A 1st-life skeleton (from Q Skeleton Ball, W Bone Wall break/expiry, or a Requiem-boosted shot payout)
 * gets one second life: the first time it dies, killed by an enemy attack or crumbling once it has landed
 * its last sword hit (SKELETON_MAX_HITS, on a fighter, a Mr. Eyeball or a Bone Wall), it leaves a
 * persistent Skull Marker for Requiem to raise, popped back SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX toward his
 * own side and up to SKULL_BOUNCE_LATERAL_SPREAD to either side of where it fell (every skull drop bounces;
 * a back-wall shatter's further). Requiem spawner pops never leave one (Skeleton.noSkull, revived: true):
 * the ones a standing Bone Wall (or 2v2 spawner) pops under Requiem are hunters taken to heaven however
 * they end. A raised skeleton (revived from a skull, or
 * popped by a Bone Wall under Requiem) hunts: it walks straight at its target, never walks off, and lets
 * go only to chase again; when it dies or crumbles it is taken to heaven (no skull). Straight to heaven
 * with NO skull marker, whatever its life: a Q / W skeleton walking past SKELETON_ASCEND_Z unlatched, any
 * live skeleton burnt away by Sun's Solar Wind (shrunk below SKELETON_SOLAR_WIND_MIN_RADIUS; grants 0
 * Solar Orbs to Sun), and the Sacred Sword, a Flick or a Divine Aegis it touches. Losing a latched target
 * (e.g. Cat Leap, escaping
 * SKELETON_LATCH_BREAK_DIST, or the Mr. Eyeball or Bone Wall it hacked at going down) only makes it let go:
 * it marches on, latching on again whoever it reaches (the enemy fighter first), its sword hits kept.
 */
export const SKELETON_MAX_PER_TEAM = 20;
/**
 * At most this many Skull Markers (dead skeletons) lie on the field per team: one more and the oldest
 * skull (closest to its lifespan timer) flies to heaven to make room
 */
export const SKULL_MAX_PER_TEAM = 10;
/**
 * E Requiem's head start: this many Skull Markers of his lie on the field as a match starts, buried and
 * ready to raise at once, spread evenly across the court on his Bone Wall's line (skellyStartSkullSpots in
 * skellyBelly.ts). Ordinary skulls from then on: the full SKULL_LIFESPAN_SEC from the match's first moment,
 * counted in SKULL_MAX_PER_TEAM. They belong to Requiem: with E switched off there are none.
 */
export const SKELLY_START_SKULLS = 3;
/** Skull lifecycle: 0.5s burying transition (blocks revive & Hellfire burn), then SKULL_BURN_SEC of continuous Hellfire burn to Cremated */
export const SKULL_TRANSITION_SEC = 0.5;
export const SKULL_BURN_SEC = 0.75;
export const SKULL_RADIUS = 0.25;
/**
 * A Skull Marker stays revivable this long once its burying transition ends; unrevived by then it is
 * taken to heaven (Heaven Ascension, not Cremated). Hellfire burning it first still cremates it.
 */
export const SKULL_LIFESPAN_SEC = 10.0;
/** The last this-many seconds of a skull's lifespan: it crackles and shakes as a warning (render only) */
export const SKULL_WARNING_SEC = 3.0;
/** One crackle-and-shake pulse this often through the warning (at 3s, 2s and 1s left) */
export const SKULL_WARNING_PULSE_INTERVAL_SEC = 1.0;
export const BONE_WALL_MAX_PER_TEAM = 4;
/** Past the opponent's 6.2 baseline without latching: a Q / W skeleton ascends to heaven (no skull) */
export const SKELETON_ASCEND_Z = 6.75;

/**
 * Q Skeleton Ball: a regular straight throw down Skelly Belly's lane that ends in 1 Skeleton (always on
 * Skelly Belly's side, even after a reflect, even when it hits him). It passes straight through enemy
 * projectiles like any other shot (projectile clashing is disabled: see SKELLY_BALL_CLASH_BOUNCE_MIN
 * below). Stopped unblocked (hitting a fighter, for SKELLY_BALL_DAMAGE; a Bone Wall or a Mr. Eyeball
 * taking the hit), it lands that impact at once, then is knocked back
 * SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX (seeded) against its travel, in its lane, kept between the
 * baselines, flying there at SKELLY_BALL_SPEED. Inert in the air (it deals no damage; nothing blocks,
 * parries, flicks or destroys it; it holds no skeleton slot), it bursts open into its Skeleton where it
 * lands. A Solar Wind slows, bends and shrinks it like any ball (the ball alone: its rider keeps its
 * size) and, once it has shrunk past SOLAR_WIND_BURN_SIZE, burns the ball away: its Skeleton pops out
 * right there, full size. A Soul Siphon stops it where it is: it bursts there. Both crack it open
 * (render only). A returning block (Flick, Divine Aegis) sends it back intact: the ball is theirs now,
 * its Skeleton still his. One a Divine Aegis parried ricochets off the side walls like any parried ball
 * (FLICK_MAX_BOUNCES). A back wall (the far one, or his own once sent back) shatters it with no
 * Skeleton, but one Skull Marker for his side bounces out of the bones back into the court
 * (SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX), scattered to either side (see below). A side wall it
 * does not ricochet off shatters it the same way, its skull hopping the shorter
 * SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back along the court against its travel.
 */
export const SKELLY_BALL_COOLDOWN_SEC = 1.0;
export const SKELLY_BALL_SPEED = 10;
/** The standard ball's size (STANDARD_ATTACK_RADIUS), hitbox and drawn ball alike */
export const SKELLY_BALL_RADIUS = STANDARD_ATTACK_RADIUS;
export const SKELLY_BALL_DAMAGE = 15;
/**
 * Every Skull Marker drop bounces (seeded, never a skull dropped flat where it fell). This range is the
 * back-wall shatter's alone: its skull pops this far inward from the wall the ball broke on, along the
 * court's length (uniform between MIN and MAX, from the simulation's seeded RNG; kept between the
 * baselines), scattered up to SKULL_BOUNCE_LATERAL_SPREAD to either side of its lane. It flies there at
 * SKELLY_BALL_SPEED, then buries (SKULL_TRANSITION_SEC): unrevivable and unburnable until it has landed
 * and buried, its SKULL_LIFESPAN_SEC only starting after that. Every other bounce is a shorter hop
 * (SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back, below). The ranges: 4-5 back-wall skull · 2-3 back
 * everything else (the 0-1 forward clash pop is disabled with projectile clashing, below).
 */
export const SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN = 4.0;
export const SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX = 5.0;
/**
 * Every bounce but the back-wall shatter's, drawn the same way (uniform between MIN and
 * MAX, seeded): a Skeleton Ball knocked back off an unblocked hit before its Skeleton (a fighter, a
 * Bone Wall, a Mr. Eyeball; see above), straight back down its lane against its travel with no
 * scatter; a first-life skeleton's Skull Marker (Q, W Bone Wall break/expiry, or Requiem-boosted shot),
 * killed or crumbling, popped this far back toward his own side from where it stood; and a side-wall
 * shatter's Skull Marker, popped this far back along the court against the ball's travel from where it
 * broke (both skulls scattered up to SKULL_BOUNCE_LATERAL_SPREAD, flying and burying as above). All are
 * kept between the baselines, flying there at SKELLY_BALL_SPEED.
 */
export const SKELLY_NON_BACKWALL_BOUNCE_MIN = 2.0;
export const SKELLY_NON_BACKWALL_BOUNCE_MAX = 3.0;
/**
 * Direct enemy fighter hits ONLY: lateral off-lane hop distance (u) applied to the bounced Skeleton
 * Ball (clamped inside the playable lane, keeping the SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX backward
 * knockback) so it lands outside the target's straight auto-fire lane and spawns a hunting 1st-life
 * Q skeleton (still dropping its 1st-life Skull Marker on death/crumble). Guard/blocker hits keep
 * straight-line knockback and standard 24-deg forward-charge behavior.
 */
export const SKELLY_DIRECT_HIT_LATERAL_HOP = 0.7;
// PROJECTILE CLASHING DISABLED (kept commented, not deleted, in case it returns). In Standard's auto-fire
// an enemy shot intercepted nearly every Q mid-court: the ball was spent for 0 hero damage while the
// enemy shot flew on unimpeded, so the Skeleton Ball now passes straight through enemy projectiles like
// every other shot. With it go the clash's forward pop below, the sim's clash pass
// (GameSimulation.resolveSkeletonBallClashes), its spared shot (sparedProjId, always 0 now) and the
// airborne clash flight (skeletonBallVisuals' flyingSkeletonPose). The crack-open VFX it used now plays
// when a Soul Siphon eats the ball.
// /**
//  * A Skeleton Ball clashing with an enemy projectile (cause 'clash'; the enemy shot flies on unharmed
//  * and spares the Skeleton) cracks open where it was stopped and its Skeleton pops this far FORWARD,
//  * the way the ball was travelling at the clash (a reflected ball's new way included; two clashing
//  * Skeleton Balls pop past each other), uniform between MIN and MAX (seeded, one draw), straight down
//  * its lane, kept between the baselines, flying there at SKELLY_BALL_SPEED (0 lands it on the spot).
//  */
// export const SKELLY_BALL_CLASH_BOUNCE_MIN = 0.0;
// export const SKELLY_BALL_CLASH_BOUNCE_MAX = 1.0;
/**
 * A Skull Marker bounce's sideways scatter: uniform within this either side of the lane it took off in
 * (a second seeded draw, after its distance, which it never changes), a landing past a side wall's
 * limit (SKELETON_RADIUS inside it) reflected back in off that limit. Not the Skeleton Ball's knock-back.
 */
export const SKULL_BOUNCE_LATERAL_SPREAD = 2.0;

/**
 * Summoned Skeleton minion (shared by Q Skeleton Ball, W Bone Wall destruction/expiry, and E Requiem revive).
 * Dies in 1 hit to any enemy attack WITHOUT blocking, stopping, or deflecting that attack (a Mr. Eyeball's
 * eyeball included), and crumbles right after its SKELETON_MAX_HITS-th sword hit. It latches onto the enemy
 * fighter, or an enemy Mr. Eyeball or Bone Wall it walks into: the fighter always first when in reach (on
 * the first engage and every re-latch), else the nearest of the others by surface gap (a tie to the lower
 * entity id). It survives the contact and hacks at it with the same swings (each one counts toward
 * SKELETON_MAX_HITS); a Bone Wall never lets it through (with its front slots all taken it waits there).
 */
export const SKELETON_HP = 1;
export const SKELETON_DAMAGE = 3;
export const SKELETON_SWING_SEC = 0.75;
/**
 * Sword hits a skeleton lands before it crumbles (it dies the moment its last swing connects). On a 1st-life
 * skeleton (Q, W Bone Wall break/expiry, or Requiem-boosted shot) its Skull Marker bounces
 * SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back along the court toward his own side, as when it is killed
 * (seeded, up to SKULL_BOUNCE_LATERAL_SPREAD to either side, kept between the baselines; flying at
 * SKELLY_BALL_SPEED, then burying where it lands); on its second life (`revived`) or a Requiem spawner
 * pop (`noSkull`), it is taken to heaven
 */
export const SKELETON_MAX_HITS = 3;
export const SKELETON_FIRST_SWING_SEC = 0.25;
export const SKELETON_SWING_ANIM_SEC = 0.32;
export const SKELETON_SPEED = 4.0;
export const SKELETON_RADIUS = 0.36;
/**
 * Live skeletons caught by Sun's Solar Wind shrink over time and burn below this radius, going straight
 * to heaven (Heaven Ascension, no Skull Marker even on a 1st-life Q skeleton) and granting 0 Solar Orbs
 * to Sun.
 */
export const SKELETON_SOLAR_WIND_MIN_RADIUS = 0.22;
/** Bowling-swarm / frontal pocket: at most 3 active skeletons may latch on one victim (a fighter, a Mr. Eyeball or a Bone Wall) */
export const SKELETON_MAX_FRONT_SLOTS = 3;
export const SKELETON_FRONT_DEPTH = 0.88;
export const SKELETON_FRONT_X_SPREAD = 0.50;
export const SKELETON_QUEUE_DEPTH = 0.48;
/**
 * Forward charge trajectory: aims gently toward the opponent's lane up to MAX_CHARGE_DEG off straight
 * ahead (never homing sharply and never turning backward), locking straight ahead once within LOCK_AHEAD_Z
 * of the enemy line so the opponent can cleanly sidestep it.
 */
export const SKELETON_MAX_CHARGE_DEG = 24;
export const SKELETON_TURN_RAD_PER_SEC = 0.22;
export const SKELETON_LOCK_AHEAD_Z = 2.0;
/** Extra reach beyond (skel.radius + target.radius) at which a charging skeleton latches into melee */
export const SKELETON_ENGAGE_RANGE = 0.18;
/**
 * Center-to-center leash: if the target sprints beyond this distance (or goes airborne), the latch breaks:
 * a Q / W skeleton lets go and marches on toward the far baseline (re-latching whoever it reaches, its
 * windup back to SKELETON_FIRST_SWING_SEC), a raised skeleton chases again
 */
export const SKELETON_LATCH_BREAK_DIST = 2.15;

/**
 * W Bone Wall: a hit-based barrier (BONE_WALL_MAX_HITS = 2, no HP bar) lasting up to BONE_WALL_DURATION_SEC.
 * Ordinary projectiles, enemy skeleton swings, Tentacle Slap, Hellfire ticks and Sunray ticks each remove
 * 1 hit regardless of damage or Ink: ordinary projectiles are completely absorbed (2 to break); heavy /
 * guard-piercing shots worth 2 hits (a Sacred Sword, a raging boulder, a Fused Orb) break a 2-hit wall on
 * contact and punch through worn down (shrunk, and non-immune shots at half damage — counted toward
 * ULT_WINION_ABSORB / fusedGuardPierced; if hits remain a sword sticks); Hellfire ticks it twice (1 hit/tick),
 * getting shrunk twice and creeping very slowly while stuck against the wall until the wall breaks or the
 * column extinguishes itself; Sunray takes 2 ticks with no damage or size reduction; Tentacle Slap deals
 * 1 hit on thrust (halting at its face) and 1 hit on sweep (destroying a 2-hit wall in one cast); and
 * enemy skeletons deal 1 hit/swing. Spawns BONE_WALL_BREAK_SPAWN_SKELETONS
 * on early break or BONE_WALL_EXPIRE_SPAWN_SKELETONS on expiration. The old multi-HP Bone Wall is archived
 * in src/engine/skillBank.ts (OLD_BONE_WALL).
 */
export const BONE_WALL_COOLDOWN_SEC = 6.0;
export const BONE_WALL_MAX_HITS = 2;
/** Extra Bone Wall hits in a 2v2 (Auto or Classic); none in a 1v1 */
export const BONE_WALL_HITS_BONUS = 0;
/**
 * Skeletons a breaking or expiring Bone Wall spawns: popped out and launched FORWARD
 * BONE_WALL_POP_FORWARD_MIN..MAX (seeded) and laterally off-lane by BONE_WALL_POP_LATERAL_HOP
 * (clamped inside the playable lane, flying at BONE_WALL_POP_SPEED). Tuned independently of Q
 * Skeleton Ball's SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX and SKELLY_DIRECT_HIT_LATERAL_HOP. While
 * airborne they are invulnerable (GK Swords, Flick, Divine Aegis, Hellfire, Sunray, etc. cannot hit
 * or send them to heaven until they hit the ground). On landing they become W-credited regular
 * 1st-life skeletons marching forward like a Q one (its HP and SKELETON_MAX_HITS, counted toward the
 * cap, latching the enemy fighter first), dropping a Skull Marker when killed or crumbled
 * (`noSkull: false`); once landed, touched by a Divine Aegis / Flick / Sacred Sword / Quick Step,
 * burnt by Solar Wind, or walking past the far baseline unlatched, they still go to heaven as usual.
 * - Destroyed early by enemy damage before expiration: launches BONE_WALL_BREAK_SPAWN_SKELETONS (1).
 * - Completes full duration and expires naturally: launches BONE_WALL_EXPIRE_SPAWN_SKELETONS (2),
 *   fanning left and right by BONE_WALL_POP_LATERAL_HOP.
 */
export const BONE_WALL_BREAK_SPAWN_SKELETONS = 1;
export const BONE_WALL_EXPIRE_SPAWN_SKELETONS = 2;
export const BONE_WALL_SPAWN_SKELETONS = BONE_WALL_EXPIRE_SPAWN_SKELETONS;
/** Forward launch distance range (u) for broken/expiring Bone Wall skeleton pops (independent of Q bounces) */
export const BONE_WALL_POP_FORWARD_MIN = 2.0;
export const BONE_WALL_POP_FORWARD_MAX = 3.0;
/** Lateral off-lane hop distance (u) for broken/expiring Bone Wall skeleton pops (independent of Q direct hits) */
export const BONE_WALL_POP_LATERAL_HOP = 0.7;
/** Airborne travel speed (u/s) for broken/expiring Bone Wall skeleton pops */
export const BONE_WALL_POP_SPEED = 10;
export const BONE_WALL_DURATION_SEC = 3.5;
/**
 * It always rises on one fixed line across the court, wherever he stands: this far in front of where a
 * raging Boar of his own team would hold its line (BOAR_RAGE_HOLD_Z from the center line, on his own
 * side), toward the enemy. Every cast, Boar ally or not; boneWallLineZ (skellyBelly.ts) mirrors it per
 * team and keeps it between the baselines. In his lane (x kept inside the playable lane).
 */
export const BONE_WALL_ALLY_BOAR_OFFSET = 1.0;
/**
 * How WIDE the wall is, left to right, measured from its middle to one end. Full width = this x 2
 * (1.5 = 3.0 wide, 2.0 = 4.0 wide). Bigger = wider. Changes both the hitbox and the drawn wall.
 */
export const BONE_WALL_HALF_WIDTH = 1.25;
/**
 * How THICK the wall is, front to back, measured from its middle to one face. Full thickness = this x 2
 * (0.34 = 0.68 thick). Bigger = shots hit it a little sooner. Changes the hitbox only, not the drawn wall.
 */
export const BONE_WALL_HALF_DEPTH = 0.34;

/**
 * E Requiem (toggle, "aura farming"): REQUIEM_COOLDOWN_SEC cooldown on end; ON he moves at
 * REQUIEM_SPEED_MULT of his speed and OFF at full speed. While ON his arms are spread wide, so he cannot
 * cast Q or W. He revives 1 dead skeleton every REQUIEM_REVIVE_INTERVAL_SEC (oldest / soonest-to-expire skull first), and
 * every allied skeleton moves REQUIEM_SKELETON_SPEED_MULT times as fast. So does every shot of his side
 * in flight (his own Skeleton Ball, and his teammate's balls and abilities in a 2v2; never an enemy's,
 * nor one a Flick or an Aegis has turned on him), boosted once however often Requiem is re-cast and back
 * to normal speed the step it ends. Travel speed only: no cooldown, attack cycle or cast rate changes,
 * his or his teammate's, and no flight, pierce or ricochet changes. A Flick or a Divine Aegis parry
 * strips it at once: the shot goes back at its unboosted speed, its return and ricochets as ever. One
 * his teammate's Divine Aegis or Flick turns onto his side (an enemy shot) is his side's shot from that
 * moment: boosted at once, its return and ricochets as ever, paying out as below where it ends. His
 * God's Knight teammate's God's Hand falls this many times as fast too (GODS_HAND_LAUNCH_SEC /
 * REQUIEM_SKELETON_SPEED_MULT while it is in effect; never its raise, linger or cooldown), and
 * landing with Requiem in effect pays out once: 1 Skeleton knocked back off a hit (the Skeleton Ball's
 * SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX), or 1 Skull Marker as off a back wall
 * (SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX) when it lands on nobody.
 * A boosted shot that ends while it still carries the boost pays out once (never his Skeleton Ball,
 * whose own rules stand): out through a back or side wall it leaves 1 Skull Marker (the Skeleton
 * Ball's wall-shatter skull); any other end (a hit, a Bone Wall or a Mr. Eyeball soaking it, a Solar
 * Wind burning it up, a Soul Siphon eating it) pops out 1 Skeleton for him (the Skeleton Ball's own:
 * knocked back SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX off a hit or a guard, on the spot otherwise),
 * credited to Requiem. A Hellfire column is three shots: each pays on its own end, never on its damage
 * ticks, and a ricochet off a side wall is no end. Nothing once it is parried or Flicked away (on a
 * ricochet or wherever it ends), Requiem has ended or he is down.
 * His Sun teammate's Sunray steers this many times as fast too (SUNRAY_STEER_SPEED x it while in effect;
 * never its damage, tick rate, duration or cooldown).
 * Toggled OFF or interrupted (e.g. God's Hand): Q and W stay locked another REQUIEM_QW_UNLOCK_SEC while
 * his arms come down. Their cooldowns keep ticking. Requiem Linger: through that same window every
 * Requiem effect stays in effect (skeleton and shot boosts, the Sunray / God's Hand pace, payouts,
 * revives, the spawner's beat and pops), then all of it stops as Q and W unlock. A KO ends it at once.
 * The revive countdown only runs while in effect and keeps its progress across toggles, but never starts
 * a Requiem ready: switching it on is never an instant revive, and flicking it never revives faster.
 */
export const REQUIEM_COOLDOWN_SEC = 1.0;
export const REQUIEM_REVIVE_INTERVAL_SEC = 0.65;
export const REQUIEM_SKELETON_SPEED_MULT = 1.35;
export const REQUIEM_QW_UNLOCK_SEC = 0.5;
export const REQUIEM_SPEED_MULT = 1.0;
/**
 * ...and his side's one Requiem spawner pops 1 Skeleton every this long while Requiem is in effect
 * (the Universal 1-Spawner Rule): just outside its left edge first (his left), then its right, strictly
 * alternating, kept inside the side walls and the baselines. Raised by the Requiem (`revived: true`,
 * `noSkull: true` — hunter, no skull however it ends), counted in the skeleton pool.
 * Eligible: his side's standing Bone Walls and, in a 2v2, his teammate's planted and lasting attacks: a
 * Sacred Sword planted past the far baseline (not one stuck in a Bone Wall; the plant itself pays
 * nothing), a Cat's Tangled Yarn Patch on the floor (not its lob in the air), a Winion, and the tip of a
 * Sunray while it fires. Of those, only the one closest to the enemy's baseline pops, re-picked every
 * step: the spawn point moves at once as another gets closer or it breaks or expires (ties: Bone Wall,
 * sword, patch, Sunray, Winion, then the oldest).
 * One countdown for all of them: it runs only while a spawner is there and Requiem is in effect, keeps
 * its progress across toggles, swaps and gaps, and never starts ready, so a swap never pops twice.
 */
export const REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC = 0.65;
