/**
 * Skill Bank: retired skills and prototypes, kept as reference data.
 *
 * Nothing in the game imports this file (scripts/verify-skill-entity.ts checks it), so it costs
 * nothing at runtime: no skill here is registered, ticked, drawn or heard, and the bundler drops it.
 * Each entry keeps the exact numbers from the archived version, its kit text and flags, how it
 * worked, and what to wire back to restore it.
 *
 * Pure data only: no imports, no functions, no side effects.
 */

/** One archived version of a skill */
export interface BankedSkill {
  /** Canonical skill id (as the loadout / SkillEntity knew it) */
  readonly skillId: string;
  readonly warriorId: string;
  readonly slot: 'Q' | 'W' | 'E';
  readonly name: string;
  readonly shortLabel: string;
  readonly icon: string;
  /** What replaced it, and when */
  readonly retired: string;
  /** WarriorDefinition slot fields from that version */
  readonly definition: Readonly<{
    attackType: string;
    extraTags?: readonly string[];
    instant?: boolean;
    repeatWhileHeld?: boolean;
    castWhileChanneling?: boolean;
    cooldownOnEnd?: boolean;
    toggle?: boolean;
  }>;
  /** SkillEntity tags (Pass 1 registry), if it was a SkillEntity */
  readonly skillEntityTags?: readonly string[];
  /** Every tuning constant, by its old name, at its last value */
  readonly constants: Readonly<Record<string, number | boolean>>;
  /** Earlier values the constants had (newest last), for tuning history */
  readonly tuningHistory?: readonly string[];
  /** The tooltip text from that version (numbers filled in) */
  readonly description: string;
  /** Character card blurb and innate line from that version */
  readonly blurb: string;
  readonly innate: string;
  /** How it played, rule by rule */
  readonly mechanics: readonly string[];
  /** Its row in the skill report (README excerpt) when it was live */
  readonly lastReport?: string;
  /** What has to be wired back to restore it, and where the full code is */
  readonly restore: readonly string[];
}

/**
 * Fastboy W, first version: Homing Ball. Replaced by Fartboy; its flight, AI read and art are
 * still kept commented (not deleted) where they lived, marked "Homing Ball retired".
 */
export const HOMING_BALL: BankedSkill = {
  skillId: 'homing_ball',
  warriorId: 'fastboy',
  slot: 'W',
  name: 'Homing Ball',
  shortLabel: 'HOME',
  icon: '🎯',
  retired: 'Replaced by W Fartboy after commit 6bfc4aa (its last committed home); Vibrate replaced Fartboy on 2026-12-23',
  definition: { attackType: 'projectile' },
  constants: {
    FASTBOY_HOMING_COOLDOWN_SEC: 5.0,
    /** On hit: locks the target's abilities and slows them (85%) for this long, when enabled */
    HOMING_STUN_SEC: 2.0,
    FASTBOY_HOMING_STUN_ENABLED: false,
    /** Drift speed before the midline */
    HOMING_PRE_SPEED: 7,
    /** Surge speed past the midline */
    HOMING_SPEED: 29,
    /** Seconds it homes after the surge */
    HOMING_WINDOW_SEC: 0.5,
    HOMING_MAX_STEER_SPEED: 12,
    HOMING_STEER_ACCEL: 60,
    /** Speed once the homing window is over */
    HOMING_SLOW_SPEED: 7,
    /** Against a raging Boar holding the midline: runs along the line at this speed */
    HOMING_SIDEWAYS_SPEED: 14,
    /** Closer than this to the midline (before the surge) it shows a "!" warning above it */
    HOMING_ALERT_DIST: 2.5,
    DAMAGE: 15,
  },
  description:
    'A slow ball that surges to 4x speed past midcourt and curves at the enemy for 0.5s. Against a raging Boar holding the midline it turns sideways there and chases him along the line until it hits him or the wall. 15 dmg + 2s stun and 85% slow. It plows through one Mr. Eyeball (halving its damage and size) and is stopped by a second.',
  blurb: 'Dawdles to midcourt, then remembers where you live. Slows on hit.',
  innate:
    'Auto-throws a Dash Ball every 1s and a Homing Ball every 5s that surges at you past midcourt and slows.',
  mechanics: [
    "Spawned as a projectile (visualType 'fastboy_homing', homing: true, winionTough: true) at HOMING_PRE_SPEED.",
    "Flight (GameSimulation.steerHoming): 'pre_midline' drift, then past the midline a surge to HOMING_SPEED that steers at the target for HOMING_WINDOW_SEC (lateral speed capped at HOMING_MAX_STEER_SPEED, HOMING_STEER_ACCEL), then 'post_homing' straight at HOMING_SLOW_SPEED.",
    "A raging Boar holding the midline: on reaching the line it turns 'sideways' and runs along it at HOMING_SIDEWAYS_SPEED until it hits him or the side wall.",
    'Winion-tough: the first Mr. Eyeball it kills halves it, the second stops it (ULT_WINION_ABSORB).',
    'Stun on hit only while FASTBOY_HOMING_STUN_ENABLED (it shipped disabled).',
    'AI: enemies ran from it (tactics.homingRun, observation slots W_HOMRISK / W_HOMDIR and the two network inputs they fed, all in use for other reads since).',
    "Render: a '!' warning within HOMING_ALERT_DIST of the midline and an orange flare (ProjectilesLayer); launch cue 'homing_launch' (/sfx/FastBoy_BallBoost.wav).",
  ],
  lastReport: 'Fastboy  Homing Ball  POINTS +36 ±3  WIN% 48% → 12%  USES/G 4.5  DMG/G 32.8  DMG/USE 7.4  HIT% 59%  CC S/G 5.0',
  restore: [
    'Constants back into src/engine/warriors/constants/fastboy_skills.ts; the W definition (fireHomingBall) back into src/engine/warriors/fastboy.ts.',
    "Uncomment the blocks marked 'Homing Ball replaced by Fartboy' in simulation.ts (steerHoming + its imports), ai.ts / ai/tactics.ts / ai/observation.ts / ai/policyNet.ts (homingRun, homingRead), ProjectilesLayer.tsx / projectileVisuals.tsx (model, '!' alert, flare), sfxManifest.ts (homing_launch) and scripts/skill-sim.ts (slotOfShot).",
    "Restore extraProjectileVisuals: ['fastboy_homing'] on FASTBOY_WARRIOR.",
    'Its two network inputs now carry the way out of a hazard and the Aegis timing (ai/observation.ts): give it two new world slots and two new inputs (OBS_SIZE + 2), then npm run train and npm run train:2v2.',
  ],
};

/**
 * Fastboy W, second version: Fartboy. Its full implementation (the `fartboy` SkillEntity, the sim
 * bridges, FartboyCloudLayer.tsx, the HUD STINK badge, the stink cues and its test suites) is in
 * the git stash entry "pre-Vibrate backup: Fastboy W = Fartboy (full staged implementation,
 * 2026-12-23)", commit c97425fc849ee60514e7648f3b908ac1cce50fbd.
 */
export const FARTBOY: BankedSkill = {
  skillId: 'fartboy',
  warriorId: 'fastboy',
  slot: 'W',
  name: 'Fartboy',
  shortLabel: 'FART',
  icon: '💨',
  retired: 'Replaced by W Vibrate on 2026-12-23',
  definition: {
    attackType: 'dps',
    extraTags: ['strike'],
    instant: true,
    repeatWhileHeld: true,
    castWhileChanneling: true,
  },
  skillEntityTags: ['aura', 'unblockable', 'undodgeable'],
  constants: {
    /** Cooldown from the cast */
    FARTBOY_COOLDOWN_SEC: 6.0,
    /** Enemy warriors, projectiles and moving abilities inside the cloud move at this share of their speed */
    FARTBOY_ENEMY_SLOW_MULT: 0.5,
    /** Stink damage per second, only while a target is inside the cloud (nothing lingers after) */
    FARTBOY_DOT_DPS: 1.0,
    /** A stink tick lands every this many seconds a target spends inside */
    FARTBOY_DOT_TICK_SEC: 1.0,
    /** He shows his back (Dash Balls fly out of it) this long after the release: visual only */
    FARTBOY_TURN_AROUND_SEC: 0.5,
    /** Drift speed toward the enemy baseline, never slowed or stopped */
    FARTBOY_SPEED: 2.0,
    /** Depth along the court, apex (at his body on release) to base (leading) */
    FARTBOY_DEPTH: 2.8,
    /** Base half-width on release, and once fully spread (when its leading edge reaches the far baseline fighter) */
    FARTBOY_START_HALF_WIDTH: 1.25,
    FARTBOY_END_HALF_WIDTH: 2.0,
    /** A cloud never outlives this (long gone off the far end by then) */
    FARTBOY_MAX_LIFE_SEC: 30,
  },
  tuningHistory: [
    'First tuning: FARTBOY_START_HALF_WIDTH 0.75, FARTBOY_END_HALF_WIDTH 1.25, FARTBOY_ENEMY_SLOW_MULT 0.65.',
    'Hand-tuned to 1.25 / 2.0 / 0.5 (the values above) before it was retired.',
  ],
  description:
    'Turns around and lets rip: an expanding stink cloud drifts straight down your lane toward the enemy baseline (slowly, widening as it goes) and pierces EVERYTHING: warriors, Bone Walls, Mr. Eyeballs, Skeletons. Nothing blocks, parries, reflects or dodges it (Divine Aegis, Flick, Soul Siphon, Solar Wind, Cat Leap...). Inside it, enemy warriors, their projectiles and their moving abilities are 50% slower (full speed again the moment they are out). Enemies and Bone Walls take 1 dmg a second only while they are in it (none once they are out). Enemy Mr. Eyeballs and Skeletons it touches die instantly. No lockout: keep running, throwing (Dash Balls fly straight out of your backside while you are turned around) and casting, even mid Speed of Sound charge (the charge carries on). 6s cooldown.',
  blurb: 'Turns around and lets one rip. Everything in it slows down and stinks.',
  innate:
    'Auto-throws a Dash Ball every 1s and lets rip a Fartboy stink cloud every 6s that creeps down the court, slowing (50%) and stinking everything of yours it touches.',
  mechanics: [
    "A `detached` SkillEntity with a 'triangle' hitbox (FARTBOY_DEPTH long, apex at his body, base toward the enemy), spawned straight down his lane at FARTBOY_SPEED; never steered, stopped, shrunk or slowed.",
    'Widens linearly from FARTBOY_START_HALF_WIDTH to FARTBOY_END_HALF_WIDTH, fully spread once its leading edge reaches a fighter on the far baseline; expires once its trailing apex passes the far back wall.',
    "Slow field: data.slowFieldMult = FARTBOY_ENEMY_SLOW_MULT slows enemy projectiles (per step, velocity untouched) and moving enemy SkillEntities it overlaps; enemy warriors get a scoped speed modifier only on ticks they overlap it (STINK badge while inside).",
    'Active damage only: contact is banked per target, FARTBOY_DOT_DPS * FARTBOY_DOT_TICK_SEC per full FARTBOY_DOT_TICK_SEC inside (damage type stink, straight to dealDamage: no dodge, block or invulnerability applies); nothing lingers after exit or dissipation. Bone Walls take the same ticks.',
    'Insta-kills enemy summons it overlaps (Mr. Eyeballs via killWinion, Skeletons via killSkeleton) without being weakened.',
    "Bypass: tagged 'unblockable' + 'undodgeable' (God's Hand's bypass, no 'canceler'): Divine Aegis, Flick, Soul Siphon, Solar Wind, Cat Leap and Boar's Rage dash never stop, reflect, shrink or dodge it.",
    "Cast: instant (no throw lockout or queue), repeats while W is held (Classic), castable mid Speed of Sound charge (the charge carries on), no move / cast lock; a 0.5s 'turnAround' pose; cooldown starts on the cast.",
    'endsWithRound: gone at KO / time-up with its slows; cleared on reset.',
    "Audio: 'fartboy_release' (Boar_Flummery clips) on the cast; hurt voice only on stink ticks.",
    'AI: let it rip when the lane had work (enemy shots to slow, summons to wipe, a Bone Wall to stink) or in neutral off a skill roll.',
  ],
  lastReport:
    'Fastboy  Fartboy  POINTS +4 ±3  WIN% 33% → 30%  USES/G 6.1  DMG/G 1.9  DMG/USE 0.3  HIT% 31%  CC S/G 4.0 (README). Last run before retiring (npm run skills, seed 1, trained net, 2026-12-23): POINTS Auto +15 / Classic +15; Fastboy WIN% Auto 44% / Classic 43%.',
  restore: [
    'Full code: git stash entry "pre-Vibrate backup: Fastboy W = Fartboy (full staged implementation, 2026-12-23)" (commit c97425fc849ee60514e7648f3b908ac1cce50fbd). `git stash show -p` on it lists every file.',
    "Still in the engine, generic: the 'triangle' SkillHitbox, SkillDefinition.endsWithRound, slow fields (SkillEntityManager.enemySlowFieldMultiplier / entitySlowFieldMultiplier via data.slowFieldMult), hasModifier / removeModifiers, the 'turnAround' rig pose, and the repeatWhileHeld / castWhileChanneling W flags.",
    "To restore: FARTBOY_SKILL + helpers back into src/engine/skills/pass1Skills.ts (registered), releaseFartboy / fartboyCloudTouch / fartboyStinkTick / fartboyStinkWallTick and the legacy bridge back into simulation.ts, 'fartboy' back in the registry's Pass 1 sets, the 'stink' DamageType and FighterHud.fartboyStink, FartboyCloudLayer.tsx mounted in SkillEntityLayer, and the AI's fartboyLaneHasWork.",
  ],
};

/**
 * Fastboy W, third version: Vibrate. Its full implementation (the vibrate phasing in simulation.ts,
 * the rig's afterimages and sonic ripples, the VIBE / 📳 HUD badges, the PHASED! popup, the cues and
 * its test suites) is in the git stash entry "pre-QuickStep backup: Fastboy W = Vibrate (working
 * tree; skillBank.ts untracked, kept in tree), 2026-12-23", commit
 * 45bfa4cb7440f8120525c1dab89776aad1436c7a. Its armed electricity lives on as Quick Step's.
 */
export const VIBRATE: BankedSkill = {
  skillId: 'vibrate',
  warriorId: 'fastboy',
  slot: 'W',
  name: 'Vibrate',
  shortLabel: 'VIBE',
  icon: '📳',
  retired: 'Replaced by W Quick Step on 2026-12-23',
  definition: {
    attackType: 'defense',
    instant: true,
    castWhileChanneling: true,
    cooldownOnEnd: true,
  },
  constants: {
    /** Cooldown, from the end of the vibration (none while it waits armed) */
    VIBRATE_COOLDOWN_SEC: 6.0,
    /** How long the vibration lasts once an attack sets it off */
    VIBRATE_DURATION_SEC: 2.0,
    /** Armed, it goes off when an enemy ball will reach his body within this lead (any other attack sets it off on contact) */
    VIBRATE_AUTO_TRIGGER_LEAD_SEC: 0.12,
  },
  tuningHistory: [
    'Benchmarked at VIBRATE_COOLDOWN_SEC 5.0 (duration 2.0, lead 0.12): the seed-1 skill report in lastReport.',
    'Hand-tuned to a 6.0 cooldown (the value above) before it was retired; not re-benchmarked at 6.0.',
  ],
  description:
    "Arm it: it waits on you, armed, for an incoming attack (no time limit), while you keep moving, throwing and casting, even charging Speed of Sound. The instant an enemy attack reaches you, you vibrate at hyper-speed for 2s and phase through it: that attack and every other dodgeable one until the vibration ends (balls, Hellfire columns, Tentacle Slaps, Sunray ticks, Skeletons, Tangled Yarn) pass harmlessly through you, with no damage, knockback, slow or stun. Unblockable attacks (God's Hand) still hit. 6s cooldown once the vibration ends (none while it waits armed).",
  blurb: 'Arms and waits. The instant a hit reaches him, he vibrates so fast it phases right through.',
  innate:
    'Auto-throws a Dash Ball every 1s. Vibrate arms whenever it is ready; the first enemy attack to reach him sets off 2s of hyper-speed vibration that every dodgeable attack passes straight through.',
  mechanics: [
    'Armed like Divine Aegis / Solar Wind / Flick (secondary.armed hooks on fighter.vibrateArmed): no timer while armed, W cooldown held; instant (a fresh Classic press arms it, another after ARM_TOGGLE_COOLDOWN_SEC unarms it); castWhileChanneling, with no move, throw or cast lockout.',
    'Trigger: a Step 4 look-ahead (predictVibrateContactSec) set it off once a dodgeable enemy ball would reach his body within VIBRATE_AUTO_TRIGGER_LEAD_SEC; every other dodgeable attack set it off on contact (phasesThrough, inside dodgesHit: projectile contact, Tentacle Slap, Sunray ticks, Skeleton engage and swings, Tangled Yarn).',
    "Vibration: fighter.vibrateTimer = VIBRATE_DURATION_SEC; while it ran (isPhasing / isUntouchable) every dodgeable attack passed straight through him (no damage, knockback, slow or stun) and balls flew on; dodges were announced with by: 'vibrate'. Unblockable attacks (God's Hand's direct damage, unblockableByShield shots) were never phased through and never set it off.",
    'Cooldown: cooldownOnEnd; endVibrate started VIBRATE_COOLDOWN_SEC when the vibration ran out. Counted as the W cast when it went off.',
    'Cleanup: disarmed on KO / time-up / reset (disarmArmedSkills), and emitKo zeroed vibrateTimer.',
    "Render: the armed electricity (FastBoyRig writeArcs bolts + sparks, kept for Quick Step); once set off a hyper-speed jitter, 4 overlapping afterimages and 3 sonic ripples; VfxLayer 'vibrate_start' shock rings + sparks; '📳 PHASED!' popup; HUD '📳 ARMED' / '📳 n.ns' badges and 'VIBE n.ns' slot text; camera shake 0.05.",
    "Audio: 'vibrate_arm' (/sfx/FastBoy_DodgePreparation.wav) and 'vibrate_start' (/sfx/FastBoy_Dodging.wav), the same clips Quick Step's 'quick_step_arm' / 'quick_step' cues now play.",
    "AI: vibrateArmPress, arm whenever W is off cooldown and it is not armed or vibrating (scripted AI and the trained net's Classic W override); ownWArmedOrUp counted it.",
    'Net: NET_PROTOCOL_VERSION 9 (fighters carried vibrateArmed / vibrateTimer).',
  ],
  lastReport:
    'Fastboy  Vibrate  POINTS +47 ±3  WIN% 77% → 30%  USES/G 4.2  BLKS/G 4.3 (README, Auto, all difficulties). Run before retiring (npm run skills, seed 1, trained net, cooldown 5.0, 2026-12-23): POINTS Auto +47 / Classic +44; Fastboy WIN% Auto 77% (chill 71, normal 88, sweaty 80, perfect 69) / Classic 72%.',
  restore: [
    'Full code: git stash entry "pre-QuickStep backup: Fastboy W = Vibrate (working tree; skillBank.ts untracked, kept in tree), 2026-12-23" (commit 45bfa4cb7440f8120525c1dab89776aad1436c7a). `git stash show -p` on it lists every file.',
    "To restore: the VIBRATE_* constants back into fastboy_skills.ts; armVibrate / predictVibrateContactSec and the W definition back into fastboy.ts; FighterState.vibrateArmed / vibrateTimer, FighterHud.vibrateArmed / vibrateLeft, the vibrate_start event and dodge by: 'vibrate' back into types.ts; isPhasing / isUntouchable / phasesThrough / triggerVibrate / endVibrate / updateVibrate in simulation.ts; vibrateArmPress in ai.ts; the rig's afterimages, ripples and jitter; and NET_PROTOCOL_VERSION bumped again.",
  ],
};

/**
 * Skelly Belly W, first version: Old Bone Wall (multi-HP pool with floating HP bar, overkill
 * pierce-through when damage > remaining HP, Ink amplification, Hellfire linger burn, and 2v2 HP bonus).
 * Replaced by the 1-hit Bone Wall (1 hit = 1 full absorb, no HP bar) on 2026-12-28.
 */
export const OLD_BONE_WALL: BankedSkill = {
  skillId: 'old_bone_wall',
  warriorId: 'skelly_belly',
  slot: 'W',
  name: 'Old Bone Wall',
  shortLabel: 'WALL',
  icon: '🦴',
  retired: 'Replaced by hit-based Bone Wall (BONE_WALL_MAX_HITS = 1, 1 full absorb per hit, no HP bar) on 2026-12-28',
  definition: {
    attackType: 'defense',
    extraTags: ['summon'],
  },
  constants: {
    BONE_WALL_COOLDOWN_SEC: 7.0,
    BONE_WALL_MAX_HP: 15,
    /** Extra Bone Wall HP in a 2v2 (Auto or Classic); none in a 1v1 */
    BONE_WALL_HP_BONUS: 3,
    BONE_WALL_SPAWN_SKELETONS: 1,
    BONE_WALL_DURATION_SEC: 3.0,
    BONE_WALL_ALLY_BOAR_OFFSET: 1.0,
    BONE_WALL_HALF_WIDTH: 1.25,
    BONE_WALL_HALF_DEPTH: 0.34,
    BONE_WALL_SURVIVING_HIT_DEFLECT_DISTANCE: 0.5,
    BONE_WALL_SURVIVING_HIT_DEFLECT_DEG: 35,
    BONE_WALL_MAX_PER_TEAM: 4,
  },
  tuningHistory: [
    '6.0s cooldown, 18 HP (+2 in 2v2), 2 skeletons spawned on break/expiry (commit 8369dd8).',
    '7.0s cooldown, 15 HP (+3 in 2v2), 1 skeleton spawned on break/expiry (commit 07dec9b, last shipped values above).',
  ],
  description:
    'Raises a row of femur bones with 15 HP (18 in 2v2) for up to 3s, always on the same line, 1 in front of where a raging Boar of your team would hold (1 units short of the center, on your side), in your lane. Standard projectiles with damage < wall HP are absorbed; damage > wall HP breaks it and continues unreduced; exact depletion breaks it and consumes non-DPS shots. Ink splashed on it adds +1 dmg per stack to every hit it takes. Hellfire ticks and shrinks against it (flaming out after 3 ticks) and leaves it burning once the column has passed (2 dmg every 1s for 3s), Sacred Sword sticks for DPS if impact < wall HP (pausing its duration until detached), and Sunray applies DPS until broken. Enemy skeletons can\'t walk through it: they latch on and hack at it for 5 dmg a swing. On break or expiration it releases a Skeleton; while Requiem plays it also pops one every 1s. A Bone Wall\'s skeletons leave no Skull Marker: however they end, they go to heaven. 7s cooldown.',
  blurb: 'A fence of femurs with 15 HP (18 in 2v2). When it breaks or expires, a skeleton pops out.',
  innate:
    'Raises a multi-HP Bone Wall on the Boar hold line that soaks up to 15 HP (18 in 2v2), tracks Ink stacks and Hellfire linger burn, displays a floating billboarded HP bar, and spawns skeletons on break or expiry.',
  mechanics: [
    'HP pool: boneWallFullHp returned BONE_WALL_MAX_HP (15) in 1v1 and BONE_WALL_MAX_HP + BONE_WALL_HP_BONUS (18) in 2v2.',
    'Non-exempt projectiles: damage < wall.hp absorbed and subtracted HP; damage === wall.hp broke the wall and consumed the shot; damage > wall.hp (e.g. 18-dmg raging Boar mud boulder in 1v1) broke the wall and continued unreduced (proj.boneWallPassedId = blockingWall.id).',
    'Ink stacks splashed onto a surviving wall amplified every subsequent hit on it (+1 per stack).',
    'Hellfire columns ticked and shrank against it (3 ticks to flame out) and ignited a lingering burn once past (HELLFIRE_LINGER_TICK_DAMAGE every HELLFIRE_WALL_TICK_SEC for HELLFIRE_WALL_BURN_SEC).',
    'Sacred Sword stuck to the wall for DPS when impact damage < wall.hp (pausing its groundTimer until detached); Tentacle Slap stunned Hentopius when wallHpBefore > TENTACLE_SLAP_DAMAGE.',
    'Sunray applied ramped ticks (3, 3, 4, 4...) against wall.hp until broken; enemy skeletons latched on and hacked for SKELETON_DAMAGE per swing.',
    'Render: SkellyLayer.tsx drew a world-space billboarded HP bar above the wall (WALL_HP_BAR_WIDTH = 0.9, WALL_HP_BAR_HEIGHT = 0.055, segment ticks every 5 HP, white hit-flash, burn glow) and GameHud.tsx showed `🦴 WALL hp/maxHp` and `WALL hp`.',
  ],
  restore: [
    'Restore BONE_WALL_COOLDOWN_SEC (7.0), BONE_WALL_MAX_HP (15), BONE_WALL_HP_BONUS (3), and BONE_WALL_SPAWN_SKELETONS (1) in src/engine/warriors/constants/skelly_belly_skills.ts (replacing BONE_WALL_MAX_HITS / BONE_WALL_HITS_BONUS).',
    'Restore hp/maxHp on BoneWall and boneWallHp/boneWallMaxHp on FighterHud (src/engine/types.ts), damageBoneWall + boneWallHitDamage + the `if (dealt <= wallHpBefore)` overkill pierce-through check in GameSimulation (src/engine/simulation.ts), and inkedWallHit + HP-based boneWallGuarded in src/engine/ai/tactics.ts.',
    'Restore the world-space billboarded HP bar in src/scene/SkellyLayer.tsx (commit 07dec9b) and the `hp/maxHp` HUD badge in src/ui/GameHud.tsx.',
  ],
};

/**
 * Unreleased Witch W and E from the experiment after e1e8033. The live kit uses the same
 * button names, so the bank gives these variants distinct names and IDs.
 */
const EYEBALL_GUARD =
  'Each Mr. Eyeball stands where it was summoned until the opponent kills it or it expires, so they stack up. Each one spits a visible eyeball the moment it appears and another every 4s (every 1s while that Winion is inside an allied Ritual). Each Winion blocks one basic shot, even inside Ritual.';

/** W gave each shot a limited amount of steering. A late sidestep could still dodge it. */
export const HOMING_MR_EYEBALL: BankedSkill = {
  skillId: 'homing_mr_eyeball',
  warriorId: 'witch',
  slot: 'W',
  name: 'Homing Mr. Eyeball',
  shortLabel: 'EYEBALL',
  icon: '👁️',
  retired: 'Unreleased Summon Mr. Eyeball variant. Restored the stealth version from e1e8033.',
  definition: { attackType: 'summon' },
  constants: {
    WITCH_WINION_COOLDOWN_SEC: 5,
    WINION_HP: 1,
    WINION_RADIUS: 0.46,
    WINION_FORWARD_OFFSET: 1.15,
    WINION_LIFESPAN_SEC: 12,
    WINION_MAX_PER_TEAM: 16,
    WINION_EYEBALL_HEAL: 0,
    WINION_EYEBALL_COOLDOWN_SEC: 4,
    WINION_EYEBALL_DAMAGE: 5,
    WINION_EYEBALL_SPEED: 3,
    WINION_EYEBALL_RADIUS: 0.15,
    WINION_EYEBALL_STEALTH: false,
    WINION_EYEBALL_STEALTH_SEC: 1,
    WINION_EYEBALL_REVEAL_DIST: 2.5,
    WINION_EYEBALL_TURN_RAD_PER_SEC: 0.65,
    WINION_EYEBALL_MAX_CURVE_DEG: 30,
    WINION_EYEBALL_HOMING_STOP_DIST: 2,
    WINION_SPACING: 0.98,
  },
  description:
    "Summon a 1 HP Mr. Eyeball for free, even at 1 HP. Earlier Mr. Eyeballs stay, lining up side by side. Each cannot move and expires after 12s if nobody kills it. It fires a visible eyeball for 5 damage. Each eyeball is a slow homing missile: it launches straight, then bends toward the closest warrior for up to 30 degrees total. Dodge late: it flies straight for the last 2 units. It fires one final eyeball when destroyed or when its lifespan runs out. The first basic attack it blocks destroys it; a Skelly Belly skeleton that reaches it (with you out of its reach) latches on and hacks at it, while its eyeballs still kill skeletons. Hellfire and Sacred Sword are immune to damage reduction (Sacred Sword is also immune to size reduction); other tough shots halve damage and size on the 1st Mr. Eyeball and are stopped by a 2nd. Sunray stops at a Winion and destroys it on the next damage tick (God's Hand ignores Mr. Eyeballs). 5s cooldown.",
  blurb: 'Free stationary guards fire visible homing shots and spit one last eyeball on death or expiry.',
  innate: EYEBALL_GUARD,
  mechanics: [
    'W costs no HP. Guards stack, fire immediately and live for 12s. Inside Ritual, placement tries the front row center, left, then right at 0.98-unit intervals.',
    'Each shot launches straight at constant speed. Every tick it turns toward the nearest living enemy warrior, ignoring summons. Both turn directions spend the same 30-degree allowance, even after switching targets.',
    'Steering ends permanently when the allowance runs out, the target is lost or its Z line is within 2 units. The shot keeps its final heading. Reflection and Solar Wind cancel steering.',
    'A kill or timeout releases exactly one final shot. Clearing guards when their owner is knocked out releases none. Ritual speeds the firing clock only, leaving HP and lifespan unchanged.',
  ],
  restore: [
    'In witch.ts and simulation.ts, restore planEyeballCurve, the projectile eyeballTurnRemaining field and the final shot in Winion cleanup. Use Sun’s curve integrator and reset steering when recycling projectiles.',
    'Update AI arrival predictions and visibility, the Witch projectile render pool, network protocol and regression tests together.',
  ],
};

/** E checked every ally and summon separately. Witch could leave her guards firing at full speed. */
export const SUMMON_RITUAL: BankedSkill = {
  skillId: 'summon_ritual',
  warriorId: 'witch',
  slot: 'E',
  name: 'Summon Ritual',
  shortLabel: 'RITUAL',
  icon: '🕯️',
  retired: 'Unreleased Ritual variant. Restored the 2x cooldown and aimed attack version from e1e8033.',
  definition: { attackType: 'buff' },
  constants: {
    WITCH_RITUAL_COOLDOWN_SEC: 7,
    WITCH_RITUAL_DURATION_SEC: 4,
    WITCH_RITUAL_CIRCLE_WIDTH_FRAC: 0.4,
    WITCH_RITUAL_COOLDOWN_MULT: 0.25,
    WITCH_RITUAL_CD_SPEED_MULT: 4,
    WITCH_RITUAL_FIRST_TICK_SEC: 0.25,
    WITCH_RITUAL_DRAIN_SEC: 1,
    WITCH_RITUAL_DRAIN_HP: 2,
  },
  description:
    'Place a glowing Cursed Ritual Circle under you for 4s (7s cooldown, starts on cast). It is 3.36 units wide on every court. Allied warriors inside gain 75% cooldown reduction on Q and W. Their cooldowns recover 4x as fast. Warriors lose 2 HP after 0.25s on entry, then every 1s (minimum 1 HP). Allied summons inside attack 4x as fast, even when Witch steps out. Allied skeletons cannot die inside. Mr. Eyeball stays at 1 HP and can be destroyed.',
  blurb: '4s circle that speeds allied attacks and cooldowns at a blood cost to warriors inside.',
  innate: EYEBALL_GUARD,
  mechanics: [
    'The circle stays at the cast point for 4s. Its diameter is 40% of the standard duel lane on every court. The 7s E cooldown starts on cast and ticks at normal speed.',
    'Allied warriors inside recover Q and W four times as fast. Hex Bolt always fires straight. Each warrior pays 2 HP after 0.25s and every second thereafter, down to 1 HP.',
    'Leaving stops the boost and drain. Re-entry schedules the next drain within 0.25s or preserves an earlier pending tick, so crossing the edge cannot postpone payment.',
    'Each allied summon inside a living Witch’s circle attacks four times as fast regardless of where its owner stands. Skeletons cannot die inside. Mr. Eyeball still dies to one basic hit and fires every second while buffed.',
  ],
  restore: [
    'Restore ritualBuffsSummon and openRitualSpot in witch_skills.ts. In simulation.ts check summon positions for spit and swing timers and skeleton protection. Remove Ritual auto-aim from Hex Bolt.',
    'Share occupancy checks with CursedRitualLayer.tsx and AI. Predict the fire rate of each guard separately and let bots hold W when the front row is full.',
  ],
};

/** Sun E before fixed damage and a cast-start cooldown. */
export const RAMPING_SUNRAY: BankedSkill = {
  skillId: 'ramping_sunray',
  warriorId: 'sun',
  slot: 'E',
  name: 'Ramping Sunray',
  shortLabel: 'RAY',
  icon: '☀️',
  retired: 'Replaced by fixed-damage Sunray on 2027-01-01.',
  definition: { attackType: 'channeling', extraTags: ['dps'], toggle: true, cooldownOnEnd: true },
  constants: {
    SUN_COUNTER_ORB_MAX: 4,
    SUNRAY_COOLDOWN_SEC: 7.0,
    SUNRAY_DURATION_SEC: 3.0,
    SUNRAY_CANCEL_DELAY_SEC: 0.5,
    SUNRAY_END_ANIM_SEC: 0.28,
    SUNRAY_END_CAPTION_SEC: 1.5,
    SUNRAY_TICK_SEC: 0.25,
    SUNRAY_TICK_DAMAGE: 3,
    SUNRAY_TICK_DAMAGE_INCREMENT: 1,
    SUNRAY_TICK_RAMP_STEP: 2,
    SUNRAY_STEER_SPEED: 6.0,
    SUNRAY_HALF_WIDTH: 0.65,
    SUNRAY_MUZZLE_OFFSET: 0.42,
    BASE_SUNRAY_LENGTH: 12.0,
    SUNRAY_COURT_SCALE_FACTOR: 0,
    SUNRAY_PUSH_LOCK_SEC: 0.35,
    SUNRAY_BLOCK_SLIDE_SEC: 0.14,
    SUNRAY_BLOCK_CLEARANCE: 1.0,
  },
  description:
    "Root yourself and fire a beam for 3s that ticks every 0.25s: 3 dmg on the first 2 ticks on a target, then +1 every 2 landed ticks on that same target (3, 3, 4, 4, 5, 5...; each enemy fighter, Mr. Eyeball and Bone Wall ramps on its own; misses pause progression, and every ramp resets when the beam ends). While channeling, Solar Orb's cooldown charges orbiting counter-orbs (up to 4 total) that arm when Sunray ends. Move to steer it. Bone Walls stop the beam and take its ramping DPS until broken. Press again after 0.5s to cancel early (disabled once tethered by Demzo's Soul Siphon). The beam is a little shorter than the court diagonal, so from mid-court it cannot reach the far left or right edge: hide there. 7s cooldown once the beam ends.",
  blurb: 'Lasers the whole court. Wiggle to steer.',
  innate:
    'Auto-throws a straight Solar Orb every 1s. Solar Wind arms whenever it is ready; the first enemy ball to come within 3 units sets it off.',
  mechanics: [
    'Sunray rooted Sun for up to 3s. Each target counted its landed ticks separately. Misses left those counts unchanged.',
    'Before incrementing sunrayStacks, sunrayTickDamage(stacks) returned SUNRAY_TICK_DAMAGE + Math.floor(Math.max(0, stacks) / SUNRAY_TICK_RAMP_STEP) * SUNRAY_TICK_DAMAGE_INCREMENT.',
    'Bone Walls tracked ticks but lost one hit per tick. Ink added damage to fighters separately. Counts cleared on target removal, beam end or KO.',
    "E could cancel after 0.5s unless Demzo had grabbed the beam. Ending, cancelling or interrupting the beam started the 7s cooldown, so an early exit shortened the 10s cycle.",
  ],
  restore: [
    'Restore these E constants in sun_skills.ts and the formula in sunray.ts. Pass fighter or Winion sunrayStacks into sunrayTickDamage in simulation.ts and use those counts for AI damage estimates in tactics.ts.',
    'In sun.ts set maxCooldown to SUNRAY_COOLDOWN_SEC and cooldownOnEnd to true. In simulation.ts restore fighter.ultCooldown = fighter.ultMaxCooldown in endSunray. See 61759fa for the implementation, with the local 7s cooldown preserved here.',
  ],
};

/** Every archived version, oldest first */
export const SKILL_BANK: readonly BankedSkill[] = [
  HOMING_BALL, FARTBOY, VIBRATE, OLD_BONE_WALL, HOMING_MR_EYEBALL, SUMMON_RITUAL, RAMPING_SUNRAY,
];
