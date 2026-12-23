# Skelly Belly Rework — Baseline & Verification

Q Skeleton Ball goes from a midcourt lob to a straight throw that bursts into a Skeleton when it
is stopped. Skull Markers get a 10 s lifespan with a 3 s crackle-and-shake warning.
[Round 2](#round-2--rolling-skeleton-ball-and-latch-break) draws the ball as a rolling bone ball with
a tiny rider and lets shaken-off Q / W Skeletons march on instead of going to heaven.

## Pre-Change Baseline — do not edit

Recorded **before** any rework code change, on branch `dev` at commit `59d8286` plus the working
tree as it stood (staged Pass 1 `SkillEntity` work, the Hentopius rework, and uncommitted tuning).
The skill-sim bundle was built from that tree before the first rework edit.

One repair was needed first: `src/engine/warriors/constants/skelly_belly_skills.ts` did not compile
(a half-finished edit had merged `SKELETON_LATCH_BREAK_DIST` into the Bone Wall comment and left
`BONE_WALL_SPAWN_SKELETONS =11`). It was restored to `SKELETON_LATCH_BREAK_DIST = 2.15` with the Bone
Wall comment, and `BONE_WALL_SPAWN_SKELETONS = 1` as chosen. **Every number below includes Bone Wall
releasing 1 Skeleton.** Other tuning in effect: `SKELETON_MAX_PER_TEAM 10`, `SKULL_BURN_SEC 0.8`,
`SKELETON_FIRST_SWING_SEC 0.4`, `SKELETON_SPEED 3.5`, `SKELETON_LOCK_AHEAD_Z 2.0`,
`BONE_WALL_FORWARD_OFFSET 5.5`.

### Commands

```
npm test          # node scripts/verify-skill-entity.mjs
npm run skills    # node scripts/skill-sim.mjs (defaults: 10 games/matchup, seed 1)
```

`npm run skills`: 10 games per matchup on Auto (Standard) + Classic × chill, normal, sweaty, perfect =
2,880 matches + 17,280 one-skill-off replays, 9 warriors, trained network AI, seed 1,
15 threads, 20,160 matches in 1212.3 s.

### Unit tests (`npm test`) — 9/9 PASS

| Suite | Result |
| --- | --- |
| Zero warrior-name checks in SkillEntityManager & Pass 1 handlers | PASS (0 warrior-name/type checks in skillEntity.ts & pass1Skills.ts) |
| Core SkillEntity hitboxes, incremental IDs, immunities & TickHitGuard | PASS (all 5 hitbox kinds, incremental IDs (1..3), immunities & TickHitGuard verified) |
| Target-agnostic modifiers, locks, poses, movement & auto-teardown | PASS (warrior & entity modifiers, locks, turnAround pose, displacement & auto-teardown verified) |
| Pass 1 lifecycles, hitTargetIds state reset, canceler & owner death | PASS (extending->sweeping hit reset, aegis/wall halt+knockback, canceler vs startup & owner death teardown verified) |
| Tentacle Slap rework: stop-and-sweep vs Aegis/Flick, Winion immunity, God's Hand cancel | PASS (aegis halt @z=-5.60 knockback->sweep @z=-4.60 0dmg; flick halt @z=-4.97 (fired t26) 0dmg; winion full 10+5 / no shrink, 2nd winion blocks+knockback; God's Hand cancels extending & sweeping -> retracting) |
| Flick rework: armed trigger, 0.25s window, back-to-sender returns, no wall bounce, no re-reflection | PASS (armed waits 300+ ticks, cast on trigger t+2; 15 live ticks, smear inert, back to sender left -21° / center 13° / right 21° (clamp 55°), no wall bounce, single reflection, flash on C) |
| Armed W: Solar Wind waits for its trigger (the model Flick follows) | PASS (armed 240+ ticks, set off at t+11, blew 3.02s, then 5s cooldown) |
| Arm toggle: 0.2s per-slot toggle cooldown, instant firing, armed Soul Siphon, clean resets | PASS (toggle 12 ticks per slot (arm -> blocked -> unarm at 0.2s, no cooldown, no cue), W -> E -> W blocked, siphon armed 120+ ticks, ate at t+4; fired t+4 inside the toggle cooldown, stun / interrupt / KO / reset clean) |
| Back-to-back deterministic replay consistency (fresh vs reset) | PASS (16 matchups (14400 frames, 6484 active SkillEntity frames) bit-identical) |

### Skelly Belly per difficulty

Win% is Skelly Belly's overall win rate in that section (every matchup); Points is the drop in win
rate with that one skill switched off. `·` = not applicable.

#### Q Skeleton Ball (lob)

| Mode | Difficulty | Win% | Points | ± | Win% All → Off | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G | HP/G |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | chill | 1% | +1 | 1 | 1% → 0% | 34.6 | 13.9 | 0.4 | 13% | · | · | · |
| Standard | normal | 29% | +29 | 5 | 29% → 0% | 47.7 | 32.4 | 0.7 | 19% | · | · | · |
| Standard | sweaty | 59% | +52 | 5 | 59% → 8% | 51.7 | 35.5 | 0.7 | 19% | · | · | · |
| Standard | perfect | 66% | +57 | 5 | 66% → 8% | 51.0 | 31.4 | 0.6 | 18% | · | · | · |
| Standard | **all** | 39% | +35 | 3 | 39% → 4% | 46.2 | 28.3 | 0.6 | 17% | · | · | · |
| Classic | chill | 29% | +28 | 5 | 29% → 1% | 35.7 | 40.1 | 1.1 | 23% | · | · | · |
| Classic | normal | 48% | +46 | 6 | 48% → 3% | 47.4 | 34.6 | 0.7 | 20% | · | · | · |
| Classic | sweaty | 79% | +61 | 5 | 79% → 18% | 50.7 | 38.0 | 0.7 | 20% | · | · | · |
| Classic | perfect | 86% | +60 | 5 | 86% → 26% | 51.4 | 36.8 | 0.7 | 20% | · | · | · |
| Classic | **all** | 60% | +49 | 3 | 60% → 12% | 46.3 | 37.4 | 0.8 | 20% | · | · | · |

#### W Bone Wall

| Mode | Difficulty | Win% | Points | ± | Win% All → Off | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G | HP/G |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | chill | 1% | +1 | 1 | 1% → 0% | 7.1 | 1.9 | 0.3 | 5% | · | 15.2 | · |
| Standard | normal | 29% | +25 | 5 | 29% → 4% | 10.0 | 5.6 | 0.6 | 11% | · | 16.8 | · |
| Standard | sweaty | 59% | +25 | 6 | 59% → 34% | 10.7 | 6.3 | 0.6 | 11% | · | 17.5 | · |
| Standard | perfect | 66% | +32 | 6 | 66% → 34% | 10.5 | 7.3 | 0.7 | 13% | · | 16.0 | · |
| Standard | **all** | 39% | +21 | 2 | 39% → 18% | 9.6 | 5.3 | 0.5 | 10% | · | 16.4 | · |
| Classic | chill | 29% | +14 | 4 | 29% → 15% | 7.4 | 4.1 | 0.5 | 9% | · | 13.4 | · |
| Classic | normal | 48% | +31 | 6 | 48% → 17% | 10.0 | 5.1 | 0.5 | 9% | · | 16.6 | · |
| Classic | sweaty | 79% | +33 | 5 | 79% → 47% | 10.6 | 7.6 | 0.7 | 13% | · | 17.3 | · |
| Classic | perfect | 86% | +33 | 5 | 86% → 53% | 10.7 | 6.3 | 0.6 | 11% | · | 17.8 | · |
| Classic | **all** | 60% | +28 | 3 | 60% → 33% | 9.7 | 5.8 | 0.6 | 11% | · | 16.3 | · |

#### E Requiem

| Mode | Difficulty | Win% | Points | ± | Win% All → Off | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G | HP/G |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | chill | 1% | +1 | 1 | 1% → 0% | 0.4 | 4.1 | 10.8 | 63% | · | · | · |
| Standard | normal | 29% | +17 | 4 | 29% → 12% | 1.2 | 15.1 | 12.4 | 65% | · | · | · |
| Standard | sweaty | 59% | +3 | 5 | 59% → 56% | 1.5 | 15.7 | 10.3 | 60% | · | · | · |
| Standard | perfect | 66% | +9 | 4 | 66% → 57% | 1.5 | 15.0 | 9.8 | 57% | · | · | · |
| Standard | **all** | 39% | +8 | 2 | 39% → 31% | 1.2 | 12.5 | 10.7 | 60% | · | · | · |
| Classic | chill | 29% | +3 | 2 | 29% → 26% | 0.4 | 6.8 | 15.4 | 69% | · | · | · |
| Classic | normal | 48% | +25 | 5 | 48% → 23% | 1.2 | 22.0 | 18.9 | 73% | · | · | · |
| Classic | sweaty | 79% | +18 | 5 | 79% → 62% | 1.3 | 19.7 | 15.0 | 67% | · | · | · |
| Classic | perfect | 86% | +14 | 4 | 86% → 71% | 1.2 | 19.6 | 16.3 | 68% | · | · | · |
| Classic | **all** | 60% | +15 | 2 | 60% → 46% | 1.0 | 17.0 | 16.5 | 69% | · | · | · |

### Interaction context

Hentopius's Flick (the returning block) and God's Knight's Divine Aegis (a non-returning barrier)
are the defenses whose interaction with the Skeleton Ball changes. Win% is the defender's overall
win rate in that section, not the head-to-head against Skelly Belly (the report has no per-matchup
table).

#### Hentopius W Flick

| Mode | Difficulty | Win% | Points | ± | Win% All → Off | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G | HP/G |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | chill | 30% | +20 | 5 | 30% → 10% | 4.5 | 19.6 | 4.3 | · | · | 3.8 | · |
| Standard | normal | 34% | +30 | 5 | 34% → 4% | 7.9 | 11.2 | 1.4 | · | · | 7.0 | · |
| Standard | sweaty | 54% | +36 | 6 | 54% → 18% | 8.9 | 9.7 | 1.1 | · | · | 8.1 | · |
| Standard | perfect | 59% | +34 | 6 | 59% → 25% | 8.9 | 14.1 | 1.6 | · | · | 7.9 | · |
| Standard | **all** | 44% | +30 | 3 | 44% → 14% | 7.5 | 13.7 | 1.8 | · | · | 6.7 | · |
| Classic | chill | 48% | +11 | 6 | 48% → 36% | 5.2 | 28.0 | 5.3 | · | · | 4.1 | · |
| Classic | normal | 36% | +27 | 6 | 36% → 9% | 8.4 | 22.9 | 2.7 | · | · | 7.4 | · |
| Classic | sweaty | 53% | +29 | 7 | 53% → 24% | 9.3 | 18.6 | 2.0 | · | · | 8.8 | · |
| Classic | perfect | 53% | +30 | 6 | 53% → 23% | 9.5 | 12.9 | 1.4 | · | · | 9.2 | · |
| Classic | **all** | 47% | +24 | 3 | 47% → 23% | 8.1 | 20.6 | 2.5 | · | · | 7.4 | · |

#### God's Knight W Divine Aegis

| Mode | Difficulty | Win% | Points | ± | Win% All → Off | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G | HP/G |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | chill | 49% | +34 | 6 | 49% → 15% | 4.1 | 4.9 | 1.2 | · | · | 8.2 | · |
| Standard | normal | 66% | +29 | 6 | 66% → 38% | 5.7 | 4.6 | 0.8 | · | · | 11.1 | · |
| Standard | sweaty | 41% | +29 | 5 | 41% → 12% | 7.7 | 3.3 | 0.4 | · | · | 16.6 | · |
| Standard | perfect | 34% | +19 | 5 | 34% → 16% | 7.9 | 1.8 | 0.2 | · | · | 17.4 | · |
| Standard | **all** | 48% | +28 | 3 | 48% → 20% | 6.3 | 3.6 | 0.6 | · | · | 13.3 | · |
| Classic | chill | 55% | +40 | 6 | 55% → 15% | 2.9 | 7.7 | 2.6 | · | · | 5.6 | · |
| Classic | normal | 47% | +34 | 5 | 47% → 13% | 5.4 | 10.1 | 1.9 | · | · | 11.7 | · |
| Classic | sweaty | 46% | +34 | 6 | 46% → 12% | 6.6 | 8.0 | 1.2 | · | · | 14.6 | · |
| Classic | perfect | 24% | +12 | 4 | 24% → 13% | 6.7 | 3.1 | 0.5 | · | · | 15.5 | · |
| Classic | **all** | 43% | +30 | 3 | 43% → 13% | 5.4 | 7.2 | 1.3 | · | · | 11.8 | · |

### Raw output (`npm run skills`, pre-change)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1212.3s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    18.2   32.0      1.8   12%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    30.5   80.2      2.6   22%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.6   19.8      1.7   14%       ·       ·     ·
  Cat           Hairball          +45  6        65% → 20%    21.8   39.7      1.8   14%       ·       ·     ·
  Demzo         Ember Toss        +44  6        56% → 12%    24.0   43.0      1.8   16%       ·       ·     ·
  God's Knight  Sacred Sword      +36  5        49% → 13%    15.5   43.5      2.8   48%       ·       ·     ·
  Hentopius     Ink               +30  5         30% → 0%    40.8   16.4      0.4   12%       ·       ·     ·
  Sun           Solar Orb         +28  5         33% → 5%    20.3   32.4      1.6   13%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +1  1          1% → 0%    34.6   13.9      0.4   13%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +56  6        79% → 23%    10.0   14.9      1.5   18%       ·     7.4     ·
  Boar          Iron Hide              +40  6        81% → 41%     4.0      ·        ·     ·       ·       ·  47.7
  Cat           Yarnball               +34  7        65% → 31%    21.4   41.8      2.0   16%       ·       ·     ·
  God's Knight  Divine Aegis           +34  6        49% → 15%     4.1    4.9      1.2     ·       ·     8.2     ·
  Fastboy       Homing Ball            +24  6        56% → 33%     3.3   23.9      7.2   56%       ·       ·     ·
  Hentopius     Flick                  +20  5        30% → 10%     4.5   19.6      4.3     ·       ·     3.8     ·
  Demzo         Soul Siphon            +15  5        56% → 41%     3.6      ·        ·     ·       ·     3.6  18.6
  Sun           Solar Wind             +13  5        33% → 20%     3.4      ·        ·     ·       ·     4.6     ·
  Skelly Belly  Bone Wall               +1  1          1% → 0%     7.1    1.9      0.3    5%       ·    15.2     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +43  6        56% → 14%     3.2   35.9     11.2   18%       ·     2.5      ·
  Witch         Ritual                 +41  6        79% → 38%     3.1      ·        ·     ·       ·       ·  -15.8
  Boar          Rage                   +35  6        81% → 46%     3.0   62.8     21.0   57%       ·     2.0   30.1
  God's Knight  God's Hand             +28  6        49% → 21%     4.0   29.5      7.4   62%     5.0       ·      ·
  Cat           Cat Leap               +20  6        65% → 45%     3.0    3.4      1.1   42%     2.2     1.3    2.6
  Fastboy       Speed of Sound         +19  7        56% → 38%     1.6   40.4     24.5   52%       ·       ·      ·
  Hentopius     Tentacle Slap          +16  5        30% → 14%     2.9   26.9      9.3   65%       ·       ·      ·
  Sun           Sunray                 +13  5        33% → 19%     2.6   40.0     15.4   85%       ·       ·      ·
  Skelly Belly  Requiem                 +1  1          1% → 0%     0.4    4.1     10.8   63%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +71  5         75% → 4%    31.5   12.0      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         64% → 1%    18.2    9.6      0.5    5%       ·       ·     ·
  Witch         Hex Bolt          +51  6         51% → 0%    58.5   62.5      1.1   10%       ·       ·     ·
  God's Knight  Sacred Sword      +35  6        66% → 31%    21.1   41.5      2.0   40%       ·       ·     ·
  Cat           Hairball          +34  6        49% → 15%    46.5   25.3      0.5    5%       ·       ·     ·
  Hentopius     Ink               +34  5         34% → 0%    68.0    8.8      0.1    6%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +29  5         29% → 0%    47.7   32.4      0.7   19%       ·       ·     ·
  Sun           Solar Orb         +28  6         33% → 5%    31.8   16.6      0.5    5%       ·       ·     ·
  Demzo         Ember Toss        +28  7        50% → 23%    45.8   28.3      0.6    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +46  7        75% → 29%     6.4      ·        ·     ·       ·       ·  69.2
  Witch         Summon Mr. Eyeball     +43  6         51% → 9%    19.2   21.7      1.1   14%       ·    14.6     ·
  Cat           Yarnball               +33  6        49% → 16%    46.2   28.7      0.6    5%       ·       ·     ·
  Hentopius     Flick                  +30  5         34% → 4%     7.9   11.2      1.4     ·       ·     7.0     ·
  God's Knight  Divine Aegis           +29  6        66% → 38%     5.7    4.6      0.8     ·       ·    11.1     ·
  Demzo         Soul Siphon            +26  6        50% → 24%     7.0      ·        ·     ·       ·     7.0  37.8
  Skelly Belly  Bone Wall              +25  5         29% → 4%    10.0    5.6      0.6   11%       ·    16.8     ·
  Sun           Solar Wind             +24  5         33% → 9%     4.9      ·        ·     ·       ·     7.9     ·
  Fastboy       Homing Ball            +15  6        64% → 49%     5.3   25.3      4.8   42%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Boar          Rage                   +44  7        75% → 31%     5.2   73.9     14.3   32%       ·     3.7   40.0
  God's Knight  God's Hand             +43  6        66% → 24%     6.3   38.0      6.1   51%     6.2       ·      ·
  Demzo         Hellfire Firestorm     +41  6         50% → 9%     6.3   32.4      5.1   14%       ·     3.8      ·
  Witch         Ritual                 +39  7        51% → 12%     6.0      ·        ·     ·       ·       ·  -32.3
  Cat           Cat Leap               +39  6        49% → 10%     8.3   12.4      1.5   53%     7.8     3.1    7.6
  Fastboy       Speed of Sound         +35  7        64% → 29%     2.9   55.8     19.1   40%       ·       ·      ·
  Sun           Sunray                 +26  6         33% → 6%     4.3   48.1     11.1   69%       ·       ·      ·
  Hentopius     Tentacle Slap          +25  6         34% → 9%     5.4   41.2      7.6   57%       ·       ·      ·
  Skelly Belly  Requiem                +17  4        29% → 12%     1.2   15.1     12.4   65%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +66  5         68% → 1%    30.8    4.2      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +52  5         59% → 8%    51.7   35.5      0.7   19%       ·       ·     ·
  Hentopius     Ink               +39  6        54% → 14%    79.6    7.9      0.1    5%       ·       ·     ·
  God's Knight  Sacred Sword      +38  5         41% → 4%    26.9   43.3      1.6   35%       ·       ·     ·
  Demzo         Ember Toss        +32  6        63% → 31%    55.5   15.8      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +25  6        36% → 11%    35.4    3.4      0.1    1%       ·       ·     ·
  Cat           Hairball          +24  6        53% → 28%    56.8   12.0      0.2    2%       ·       ·     ·
  Witch         Hex Bolt          +22  5         22% → 0%    75.5   50.0      0.7    6%       ·       ·     ·
  Sun           Solar Orb         +20  6        55% → 35%    35.0    8.7      0.2    2%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +41  6        63% → 23%     7.4      ·        ·     ·       ·     7.4  37.0
  Hentopius     Flick                  +36  6        54% → 18%     8.9    9.7      1.1     ·       ·     8.1     ·
  Fastboy       Homing Ball            +35  7        68% → 33%     8.9   22.4      2.5   29%       ·       ·     ·
  God's Knight  Divine Aegis           +29  5        41% → 12%     7.7    3.3      0.4     ·       ·    16.6     ·
  Skelly Belly  Bone Wall              +25  6        59% → 34%    10.7    6.3      0.6   11%       ·    17.5     ·
  Cat           Yarnball               +24  7        53% → 29%    56.6    7.7      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +18  7        55% → 37%     5.4      ·        ·     ·       ·     8.9     ·
  Boar          Iron Hide              +16  5        36% → 19%     5.8      ·        ·     ·       ·       ·  63.7
  Witch         Summon Mr. Eyeball      +9  5        22% → 13%    24.8   14.4      0.6    8%       ·    18.7     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +49  6         53% → 3%     9.8   21.6      2.2   60%    12.8     3.1    6.6
  Fastboy       Speed of Sound         +48  6        68% → 19%     5.0   57.5     11.4   24%       ·       ·      ·
  Hentopius     Tentacle Slap          +38  6        54% → 16%     6.1   46.0      7.5   60%       ·       ·      ·
  Demzo         Hellfire Firestorm     +36  6        63% → 27%     7.3   16.5      2.3    9%       ·     3.8      ·
  Sun           Sunray                 +35  6        55% → 20%     5.0   61.2     12.2   58%       ·       ·      ·
  Witch         Ritual                 +17  5         22% → 5%     7.4      ·        ·     ·       ·       ·  -43.9
  Boar          Rage                    +3  5        36% → 33%     5.6   22.3      4.0    8%       ·     3.6   25.8
  God's Knight  God's Hand              +3  5        41% → 38%     6.7    5.3      0.8    6%     0.9       ·      ·
  Skelly Belly  Requiem                 +3  5        59% → 56%     1.5   15.7     10.3   60%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +65  5         65% → 0%    67.8   71.3      1.1    8%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +57  5         66% → 8%    51.0   31.4      0.6   18%       ·       ·     ·
  Hentopius     Ink               +31  6        59% → 28%    80.4    9.6      0.1    5%       ·       ·     ·
  God's Knight  Sacred Sword      +29  5         34% → 5%    27.4   41.7      1.5   34%       ·       ·     ·
  Sun           Solar Orb         +26  6        71% → 46%    26.3    6.3      0.2    2%       ·       ·     ·
  Fastboy       Dash Ball         +25  5         25% → 0%    33.1    2.6      0.1    1%       ·       ·     ·
  Demzo         Ember Toss        +24  6        56% → 31%    52.4   10.6      0.2    2%       ·       ·     ·
  Cat           Hairball          +15  6        49% → 34%    54.8    6.0      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +13  5        26% → 13%    34.0    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +44  7        65% → 21%    22.2   11.0      0.5    8%       ·    15.9     ·
  Demzo         Soul Siphon            +38  5        56% → 18%     6.5      ·        ·     ·       ·     6.5  33.2
  Hentopius     Flick                  +34  6        59% → 25%     8.9   14.1      1.6     ·       ·     7.9     ·
  Skelly Belly  Bone Wall              +32  6        66% → 34%    10.5    7.3      0.7   13%       ·    16.0     ·
  God's Knight  Divine Aegis           +19  5        34% → 16%     7.9    1.8      0.2     ·       ·    17.4     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.5      ·        ·     ·       ·       ·  61.4
  Cat           Yarnball               +14  5        49% → 35%    54.7    5.4      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +11  6        71% → 60%     4.2      ·        ·     ·       ·     6.7     ·
  Fastboy       Homing Ball            +10  6        25% → 15%     9.3   11.1      1.2   18%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +58  6         65% → 7%     6.8      ·        ·     ·       ·       ·  -40.4
  Sun           Sunray                 +52  6        71% → 19%     4.0   76.4     19.2   62%       ·       ·      ·
  Cat           Cat Leap               +39  6        49% → 10%     9.7   21.7      2.2   61%    12.9     2.2    4.8
  Demzo         Hellfire Firestorm     +28  6        56% → 28%     6.9   22.4      3.3   14%       ·     3.8      ·
  Hentopius     Tentacle Slap          +25  7        59% → 34%     5.8   40.1      7.0   56%       ·       ·      ·
  Skelly Belly  Requiem                 +9  4        66% → 57%     1.5   15.0      9.8   57%       ·       ·      ·
  Fastboy       Speed of Sound          +8  4        25% → 17%     5.1   34.4      6.7   16%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.6    8.6      1.6    4%       ·     4.1   23.7
  God's Knight  God's Hand              +1  5        34% → 34%     6.4    1.0      0.1    1%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +54  3         54% → 0%    58.1   66.0      1.1   10%       ·       ·     ·
  Fastboy       Dash Ball         +53  3         53% → 0%    23.4    9.1      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +48  3         54% → 7%    29.7   11.9      0.4    3%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +35  3         39% → 4%    46.2   28.3      0.6   17%       ·       ·     ·
  God's Knight  Sacred Sword      +34  3        48% → 13%    22.7   42.5      1.9   38%       ·       ·     ·
  Hentopius     Ink               +34  3        44% → 10%    67.2   10.7      0.2    6%       ·       ·     ·
  Demzo         Ember Toss        +32  3        56% → 24%    44.4   24.4      0.5    5%       ·       ·     ·
  Cat           Hairball          +30  3        54% → 24%    45.0   20.7      0.5    4%       ·       ·     ·
  Sun           Solar Orb         +25  3        48% → 23%    28.4   16.0      0.6    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +38  3        54% → 16%    19.1   15.5      0.8   11%       ·    14.1     ·
  Hentopius     Flick                  +30  3        44% → 14%     7.5   13.7      1.8     ·       ·     6.7     ·
  Boar          Iron Hide              +30  3        54% → 25%     5.4      ·        ·     ·       ·       ·  60.5
  Demzo         Soul Siphon            +30  3        56% → 27%     6.1      ·        ·     ·       ·     6.1  31.7
  God's Knight  Divine Aegis           +28  3        48% → 20%     6.3    3.6      0.6     ·       ·    13.3     ·
  Cat           Yarnball               +26  3        54% → 28%    44.7   20.9      0.5    4%       ·       ·     ·
  Fastboy       Homing Ball            +21  3        53% → 32%     6.7   20.7      3.1   31%       ·       ·     ·
  Skelly Belly  Bone Wall              +21  2        39% → 18%     9.6    5.3      0.5   10%       ·    16.4     ·
  Sun           Solar Wind             +16  3        48% → 31%     4.5      ·        ·     ·       ·     7.0     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +39  3        54% → 15%     5.8      ·        ·     ·       ·       ·  -33.1
  Demzo         Hellfire Firestorm     +37  3        56% → 19%     5.9   26.8      4.5   13%       ·     3.5      ·
  Cat           Cat Leap               +37  3        54% → 17%     7.7   14.8      1.9   57%     8.9     2.4    5.4
  Sun           Sunray                 +32  3        48% → 16%     4.0   56.4     14.1   66%       ·       ·      ·
  Fastboy       Speed of Sound         +28  3        53% → 26%     3.7   47.0     12.8   27%       ·       ·      ·
  Hentopius     Tentacle Slap          +26  3        44% → 18%     5.0   38.5      7.7   59%       ·       ·      ·
  Boar          Rage                   +23  3        54% → 32%     4.8   41.9      8.7   18%       ·     3.3   29.9
  God's Knight  God's Hand             +18  3        48% → 29%     5.8   18.5      3.2   26%     3.1       ·      ·
  Skelly Belly  Requiem                 +8  2        39% → 31%     1.2   12.5     10.7   60%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +51     +22      +65  +54
  Fastboy · Dash Ball (Q)             +56     +63     +66      +25  +53
  Boar · Mud Throw (Q)                +81     +71     +25      +13  +48
  Witch · Ritual (E)                  +41     +39     +17      +58  +39
  Witch · Summon Mr. Eyeball (W)      +56     +43      +9      +44  +38
  Demzo · Hellfire Firestorm (E)      +43     +41     +36      +28  +37
  Cat · Cat Leap (E)                  +20     +39     +49      +39  +37
  Skelly Belly · Skeleton Ball (Q)     +1     +29     +52      +57  +35
  God's Knight · Sacred Sword (Q)     +36     +35     +38      +29  +34
  Hentopius · Ink (Q)                 +30     +34     +39      +31  +34
  Demzo · Ember Toss (Q)              +44     +28     +32      +24  +32
  Sun · Sunray (E)                    +13     +26     +35      +52  +32
  Hentopius · Flick (W)               +20     +30     +36      +34  +30
  Boar · Iron Hide (W)                +40     +46     +16      +17  +30
  Demzo · Soul Siphon (W)             +15     +26     +41      +38  +30
  Cat · Hairball (Q)                  +45     +34     +24      +15  +30
  God's Knight · Divine Aegis (W)     +34     +29     +29      +19  +28
  Fastboy · Speed of Sound (E)        +19     +35     +48       +8  +28
  Cat · Yarnball (W)                  +34     +33     +24      +14  +26
  Hentopius · Tentacle Slap (E)       +16     +25     +38      +25  +26
  Sun · Solar Orb (Q)                 +28     +28     +20      +26  +25
  Boar · Rage (E)                     +35     +44      +3       +8  +23
  Fastboy · Homing Ball (W)           +24     +15     +35      +10  +21
  Skelly Belly · Bone Wall (W)         +1     +25     +25      +32  +21
  God's Knight · God's Hand (E)       +28     +43      +3       +1  +18
  Sun · Solar Wind (W)                +13     +24     +18      +11  +16
  Skelly Belly · Requiem (E)           +1     +17      +3       +9   +8

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      15.2    16.8    17.5     16.0  16.4
  Witch · Summon Mr. Eyeball (W)     7.4    14.6    18.7     15.9  14.1
  God's Knight · Divine Aegis (W)    8.2    11.1    16.6     17.4  13.3
  Sun · Solar Wind (W)               4.6     7.9     8.9      6.7   7.0
  Hentopius · Flick (W)              3.8     7.0     8.1      7.9   6.7
  Demzo · Soul Siphon (W)            3.6     7.0     7.4      6.5   6.1
  Demzo · Hellfire Firestorm (E)     2.5     3.8     3.8      3.8   3.5
  Boar · Rage (E)                    2.0     3.7     3.6      4.1   3.3
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +76  5         76% → 0%    24.6   80.2      3.3   27%       ·       ·     ·
  God's Knight  Sacred Sword      +54  6         55% → 1%    15.9   51.7      3.3   42%       ·       ·     ·
  Demzo         Ember Toss        +51  6         57% → 7%    19.1   46.3      2.4   22%       ·       ·     ·
  Boar          Mud Throw         +49  6         49% → 0%    16.1   21.2      1.3    9%       ·       ·     ·
  Hentopius     Ink               +48  6         48% → 0%    35.1   23.5      0.7   18%       ·       ·     ·
  Sun           Solar Orb         +36  5         41% → 5%    15.7   28.4      1.8   18%       ·       ·     ·
  Cat           Hairball          +35  6        60% → 25%    19.5   42.3      2.2   19%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.6   12.7      1.7   14%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +28  5         29% → 1%    35.7   40.1      1.1   23%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +40  6        55% → 15%     2.9    7.7      2.6     ·       ·     5.6     ·
  Witch         Summon Mr. Eyeball     +35  7        76% → 41%     7.0   11.8      1.7   21%       ·     5.1     ·
  Cat           Yarnball               +31  7        60% → 29%    29.3   39.5      1.3   11%       ·       ·     ·
  Boar          Iron Hide              +28  6        49% → 21%     5.1      ·        ·     ·       ·       ·  58.4
  Sun           Solar Wind             +25  6        41% → 16%     3.5      ·        ·     ·       ·     4.6     ·
  Skelly Belly  Bone Wall              +14  4        29% → 15%     7.4    4.1      0.5    9%       ·    13.4     ·
  Hentopius     Flick                  +11  6        48% → 36%     5.2   28.0      5.3     ·       ·     4.1     ·
  Fastboy       Homing Ball            +11  5        35% → 24%     3.2   14.8      4.7   37%       ·       ·     ·
  Demzo         Soul Siphon             +9  4        57% → 49%     1.6      ·        ·     ·       ·     1.6  10.2

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +64  5        76% → 13%     3.0      ·        ·     ·       ·       ·  -13.5
  Demzo         Hellfire Firestorm     +55  6         57% → 3%     3.8   36.1      9.5   22%       ·     2.2      ·
  Cat           Cat Leap               +43  6        60% → 17%     3.7    2.1      0.6   22%     1.4     1.2    3.4
  Sun           Sunray                 +36  6         41% → 6%     3.0   49.1     16.3   80%       ·       ·      ·
  God's Knight  God's Hand             +29  6        55% → 26%     5.0   21.9      4.4   36%     3.9       ·      ·
  Fastboy       Speed of Sound         +10  7        35% → 25%     2.0   44.6     22.5   59%       ·       ·      ·
  Boar          Rage                   +10  7        49% → 39%     4.0   52.5     13.2   46%       ·     2.7   45.7
  Hentopius     Tentacle Slap           +3  5        48% → 45%     2.1   20.7      9.7   75%       ·       ·      ·
  Skelly Belly  Requiem                 +3  2        29% → 26%     0.4    6.8     15.4   69%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +88  4         91% → 3%    40.4   77.1      1.9   17%       ·       ·     ·
  Fastboy       Dash Ball         +54  6         54% → 0%    13.8    2.7      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +48  6         51% → 4%    22.3    8.2      0.4    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +46  6         48% → 3%    47.4   34.6      0.7   20%       ·       ·     ·
  Demzo         Ember Toss        +29  6        53% → 24%    32.3   26.2      0.8    7%       ·       ·     ·
  God's Knight  Sacred Sword      +28  7        47% → 19%    24.0   28.0      1.2   21%       ·       ·     ·
  Sun           Solar Orb         +28  6         33% → 5%    26.1    7.0      0.3    3%       ·       ·     ·
  Hentopius     Ink               +21  6        36% → 15%    60.0    8.2      0.1    5%       ·       ·     ·
  Cat           Hairball          +16  7        39% → 23%    36.3   25.4      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +47  6        91% → 44%    14.2   19.8      1.4   16%       ·     9.0     ·
  God's Knight  Divine Aegis           +34  5        47% → 13%     5.4   10.1      1.9     ·       ·    11.7     ·
  Demzo         Soul Siphon            +34  6        53% → 19%     3.9      ·        ·     ·       ·     3.9  21.5
  Skelly Belly  Bone Wall              +31  6        48% → 17%    10.0    5.1      0.5    9%       ·    16.6     ·
  Cat           Yarnball               +28  6        39% → 11%    50.3   18.3      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +28  6        51% → 24%     5.7      ·        ·     ·       ·       ·  62.4
  Hentopius     Flick                  +27  6         36% → 9%     8.4   22.9      2.7     ·       ·     7.4     ·
  Sun           Solar Wind             +16  6        33% → 17%     5.5      ·        ·     ·       ·     8.3     ·
  Fastboy       Homing Ball             +8  7        54% → 46%     6.1   17.1      2.8   24%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +79  4        91% → 11%     4.9      ·        ·     ·       ·       ·  -25.9
  Fastboy       Speed of Sound         +45  6         54% → 9%     3.7   61.3     16.5   44%       ·       ·      ·
  Demzo         Hellfire Firestorm     +38  6        53% → 14%     6.8   23.6      3.5   13%       ·     3.8      ·
  Cat           Cat Leap               +35  6         39% → 4%     8.8    9.1      1.0   36%     5.7     2.9    7.9
  Sun           Sunray                 +28  6         33% → 5%     5.1   52.0     10.2   62%       ·       ·      ·
  Skelly Belly  Requiem                +25  5        48% → 23%     1.2   22.0     18.9   73%       ·       ·      ·
  Hentopius     Tentacle Slap          +24  6        36% → 11%     4.3   29.0      6.8   62%       ·       ·      ·
  Boar          Rage                   +23  7        51% → 29%     5.4   52.4      9.6   29%       ·     3.8   38.0
  God's Knight  God's Hand             +16  6        47% → 31%     8.0   24.4      3.1   25%     4.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +61  5        79% → 18%    50.7   38.0      0.7   20%       ·       ·     ·
  Fastboy       Dash Ball         +41  6         44% → 4%    23.0    0.6      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +38  5         38% → 0%    69.1   59.8      0.9    7%       ·       ·     ·
  Boar          Mud Throw         +28  6        44% → 16%    23.6    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +24  6        46% → 23%    25.0   20.6      0.8   19%       ·       ·     ·
  Cat           Hairball          +16  6        44% → 28%    43.5    6.8      0.2    1%       ·       ·     ·
  Hentopius     Ink               +13  7        53% → 41%    71.1    5.7      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +5  6        57% → 52%    31.7    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss        -10  5        45% → 55%    39.1    2.8      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +34  6        46% → 12%     6.6    8.0      1.2     ·       ·    14.6     ·
  Skelly Belly  Bone Wall              +33  5        79% → 47%    10.6    7.6      0.7   13%       ·    17.3     ·
  Hentopius     Flick                  +29  7        53% → 24%     9.3   18.6      2.0     ·       ·     8.8     ·
  Demzo         Soul Siphon            +26  5        45% → 19%     4.5      ·        ·     ·       ·     4.5  18.8
  Boar          Iron Hide              +25  6        44% → 19%     4.6      ·        ·     ·       ·       ·  51.2
  Cat           Yarnball               +22  5        44% → 22%    56.5    5.3      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +20  6        38% → 18%    25.0   10.9      0.4    7%       ·    17.5     ·
  Sun           Solar Wind             +19  6        57% → 38%     5.9      ·        ·     ·       ·    10.3     ·
  Fastboy       Homing Ball            +14  6        44% → 30%     9.3   14.8      1.6   17%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +45  6        57% → 12%     5.7   60.6     10.6   48%       ·       ·      ·
  Cat           Cat Leap               +39  6         44% → 4%    10.5   19.2      1.8   52%    11.2     2.0    6.2
  Fastboy       Speed of Sound         +37  5         44% → 8%     5.3   48.6      9.1   23%       ·       ·      ·
  Witch         Ritual                 +36  5         38% → 1%     7.7      ·        ·     ·       ·       ·  -46.1
  Hentopius     Tentacle Slap          +34  7        53% → 19%     4.9   28.7      5.8   56%       ·       ·      ·
  Demzo         Hellfire Firestorm     +32  5        45% → 13%     7.6   18.3      2.4   10%       ·     3.8      ·
  Skelly Belly  Requiem                +18  5        79% → 62%     1.3   19.7     15.0   67%       ·       ·      ·
  God's Knight  God's Hand             +14  7        46% → 32%     8.1   12.1      1.5   12%     2.1       ·      ·
  Boar          Rage                   +12  6        44% → 32%     5.6   25.1      4.5   14%       ·     3.6   27.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +60  5        86% → 26%    51.4   36.8      0.7   20%       ·       ·     ·
  Witch         Hex Bolt          +29  5         29% → 0%    71.9   53.0      0.7    6%       ·       ·     ·
  Cat           Hairball          +28  5        61% → 33%    43.5    6.0      0.1    1%       ·       ·     ·
  Fastboy       Dash Ball         +26  5         34% → 8%    24.6    1.5      0.1    0%       ·       ·     ·
  Demzo         Ember Toss        +16  5        69% → 54%    40.2    3.8      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +16  4         24% → 9%    24.8   19.6      0.8   18%       ·       ·     ·
  Hentopius     Ink                +8  5        53% → 45%    71.5    5.0      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +5  5        28% → 23%    24.0    0.4      0.0    0%       ·       ·     ·
  Sun           Solar Orb          -1  6        66% → 67%    30.0    0.6      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +46  6        69% → 23%     4.8      ·        ·     ·       ·     4.8  20.3
  Skelly Belly  Bone Wall              +33  5        86% → 53%    10.7    6.3      0.6   11%       ·    17.8     ·
  Hentopius     Flick                  +30  6        53% → 23%     9.5   12.9      1.4     ·       ·     9.2     ·
  Witch         Summon Mr. Eyeball     +26  5         29% → 3%    26.0   10.0      0.4    6%       ·    19.0     ·
  Cat           Yarnball               +25  5        61% → 36%    55.5    4.7      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +25  5         28% → 3%     4.7      ·        ·     ·       ·       ·  52.1
  Sun           Solar Wind             +14  5        66% → 53%     5.4      ·        ·     ·       ·     9.2     ·
  God's Knight  Divine Aegis           +12  4        24% → 13%     6.7    3.1      0.5     ·       ·    15.5     ·
  Fastboy       Homing Ball             +5  6        34% → 29%    10.0    8.0      0.8   14%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +48  5        61% → 13%    10.1   22.9      2.3   58%    13.5     1.3    5.3
  Sun           Sunray                 +45  6        66% → 21%     5.3   64.2     12.0   42%       ·       ·      ·
  Demzo         Hellfire Firestorm     +44  5        69% → 26%     7.7   19.1      2.5    9%       ·     3.8      ·
  Witch         Ritual                 +24  5         29% → 4%     8.0      ·        ·     ·       ·       ·  -47.0
  Hentopius     Tentacle Slap          +23  7        53% → 30%     4.0   24.1      6.0   56%       ·       ·      ·
  Fastboy       Speed of Sound         +23  6        34% → 12%     5.6   41.5      7.4   17%       ·       ·      ·
  Skelly Belly  Requiem                +14  4        86% → 71%     1.2   19.6     16.3   68%       ·       ·      ·
  God's Knight  God's Hand              -4  5        24% → 29%     7.9    0.5      0.1    0%     0.1       ·      ·
  Boar          Rage                    -5  5        28% → 33%     5.6    6.2      1.1    5%       ·     4.1   22.2

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +58  3         58% → 1%    51.5   67.5      1.3   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +49  3        60% → 12%    46.3   37.4      0.8   20%       ·       ·     ·
  Fastboy       Dash Ball         +39  3         42% → 3%    17.3    4.4      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +32  3        43% → 11%    21.5    7.5      0.4    2%       ·       ·     ·
  God's Knight  Sacred Sword      +30  3        43% → 13%    22.4   30.0      1.3   23%       ·       ·     ·
  Cat           Hairball          +24  3        51% → 27%    35.7   20.1      0.6    5%       ·       ·     ·
  Hentopius     Ink               +22  3        47% → 25%    59.4   10.6      0.2    6%       ·       ·     ·
  Demzo         Ember Toss        +21  3        56% → 35%    32.7   19.8      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +17  3        49% → 32%    25.9    9.1      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +32  3        58% → 26%    18.0   13.1      0.7    9%       ·    12.7     ·
  God's Knight  Divine Aegis           +30  3        43% → 13%     5.4    7.2      1.3     ·       ·    11.8     ·
  Demzo         Soul Siphon            +29  3        56% → 27%     3.7      ·        ·     ·       ·     3.7  17.7
  Skelly Belly  Bone Wall              +28  3        60% → 33%     9.7    5.8      0.6   11%       ·    16.3     ·
  Cat           Yarnball               +27  3        51% → 24%    47.9   16.9      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +26  3        43% → 17%     5.0      ·        ·     ·       ·       ·  56.0
  Hentopius     Flick                  +24  3        47% → 23%     8.1   20.6      2.5     ·       ·     7.4     ·
  Sun           Solar Wind             +18  3        49% → 31%     5.1      ·        ·     ·       ·     8.1     ·
  Fastboy       Homing Ball            +10  3        42% → 32%     7.1   13.6      1.9   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +51  3         58% → 7%     5.9      ·        ·     ·       ·       ·  -33.1
  Demzo         Hellfire Firestorm     +42  3        56% → 14%     6.5   24.3      3.8   12%       ·     3.4      ·
  Cat           Cat Leap               +41  3        51% → 10%     8.3   13.3      1.6   46%     7.9     1.8    5.7
  Sun           Sunray                 +38  3        49% → 11%     4.8   56.5     11.8   55%       ·       ·      ·
  Fastboy       Speed of Sound         +29  3        42% → 13%     4.2   49.0     11.8   29%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  3        47% → 26%     3.8   25.6      6.7   60%       ·       ·      ·
  Skelly Belly  Requiem                +15  2        60% → 46%     1.0   17.0     16.5   69%       ·       ·      ·
  God's Knight  God's Hand             +14  3        43% → 30%     7.2   14.7      2.0   17%     2.6       ·      ·
  Boar          Rage                   +10  3        43% → 33%     5.2   34.0      6.6   22%       ·     3.5   33.4

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +76     +88     +38      +29  +58
  Witch · Ritual (E)                  +64     +79     +36      +24  +51
  Skelly Belly · Skeleton Ball (Q)    +28     +46     +61      +60  +49
  Demzo · Hellfire Firestorm (E)      +55     +38     +32      +44  +42
  Cat · Cat Leap (E)                  +43     +35     +39      +48  +41
  Fastboy · Dash Ball (Q)             +35     +54     +41      +26  +39
  Sun · Sunray (E)                    +36     +28     +45      +45  +38
  Boar · Mud Throw (Q)                +49     +48     +28       +5  +32
  Witch · Summon Mr. Eyeball (W)      +35     +47     +20      +26  +32
  God's Knight · Sacred Sword (Q)     +54     +28     +24      +16  +30
  God's Knight · Divine Aegis (W)     +40     +34     +34      +12  +30
  Demzo · Soul Siphon (W)              +9     +34     +26      +46  +29
  Fastboy · Speed of Sound (E)        +10     +45     +37      +23  +29
  Skelly Belly · Bone Wall (W)        +14     +31     +33      +33  +28
  Cat · Yarnball (W)                  +31     +28     +22      +25  +27
  Boar · Iron Hide (W)                +28     +28     +25      +25  +26
  Hentopius · Flick (W)               +11     +27     +29      +30  +24
  Cat · Hairball (Q)                  +35     +16     +16      +28  +24
  Hentopius · Ink (Q)                 +48     +21     +13       +8  +22
  Demzo · Ember Toss (Q)              +51     +29     -10      +16  +21
  Hentopius · Tentacle Slap (E)        +3     +24     +34      +23  +21
  Sun · Solar Wind (W)                +25     +16     +19      +14  +18
  Sun · Solar Orb (Q)                 +36     +28      +5       -1  +17
  Skelly Belly · Requiem (E)           +3     +25     +18      +14  +15
  God's Knight · God's Hand (E)       +29     +16     +14       -4  +14
  Boar · Rage (E)                     +10     +23     +12       -5  +10
  Fastboy · Homing Ball (W)           +11      +8     +14       +5  +10

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      13.4    16.6    17.3     17.8  16.3
  Witch · Summon Mr. Eyeball (W)     5.1     9.0    17.5     19.0  12.7
  God's Knight · Divine Aegis (W)    5.6    11.7    14.6     15.5  11.8
  Sun · Solar Wind (W)               4.6     8.3    10.3      9.2   8.1
  Hentopius · Flick (W)              4.1     7.4     8.8      9.2   7.4
  Demzo · Soul Siphon (W)            1.6     3.9     4.5      4.8   3.7
  Boar · Rage (E)                    2.7     3.8     3.6      4.1   3.5
  Demzo · Hellfire Firestorm (E)     2.2     3.8     3.8      3.8   3.4
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1212.3s.
```


## Post-Update Verification

Recorded after the rework on the same tree and the same settings (`npm run skills`, 10 games per
matchup, seed 1, 15 threads: 20,160 matches in 1320.2 s). The trained network weights
(`src/engine/ai/trainedWeights.json`) were **not** retrained; see "Reading the deltas".

### Checks

| Command | Result |
| --- | --- |
| `npm test` | 11/11 PASS (2 new suites below) |
| `npx tsc -b` | exit 0, no errors |
| `npm run build` | exit 0 (only Vite's existing >500 kB chunk-size notice) |
| `npm run lint` | exit 0; 29 warnings, all in `src/scene/warriors/*Rig.tsx` / `rigKit.tsx` (none in files this rework touched) |
| `npm run skills` | exit 0, seed 1, tables below |

### Unit tests (`npm test`)

| Suite | Result |
| --- | --- |
| Zero warrior-name checks in SkillEntityManager & Pass 1 handlers | PASS (0 warrior-name/type checks in skillEntity.ts & pass1Skills.ts) |
| Core SkillEntity hitboxes, incremental IDs, immunities & TickHitGuard | PASS (all 5 hitbox kinds, incremental IDs (1..3), immunities & TickHitGuard verified) |
| Target-agnostic modifiers, locks, poses, movement & auto-teardown | PASS (warrior & entity modifiers, locks, turnAround pose, displacement & auto-teardown verified) |
| Pass 1 lifecycles, hitTargetIds state reset, canceler & owner death | PASS (extending->sweeping hit reset, aegis/wall halt+knockback, canceler vs startup & owner death teardown verified) |
| Tentacle Slap rework: stop-and-sweep vs Aegis/Flick, Winion immunity, God's Hand cancel | PASS (aegis halt @z=-5.60 knockback->sweep @z=-4.60 0dmg; flick halt @z=-4.97 (fired t26) 0dmg; winion full 10+5 / no shrink, 2nd winion blocks+knockback; God's Hand cancels extending & sweeping -> retracting) |
| Flick rework: armed trigger, 0.25s window, back-to-sender returns, no wall bounce, no re-reflection | PASS (armed waits 300+ ticks, cast on trigger t+2; 15 live ticks, smear inert, back to sender left -21° / center 13° / right 21° (clamp 55°), no wall bounce, single reflection, flash on C) |
| Armed W: Solar Wind waits for its trigger (the model Flick follows) | PASS (armed 240+ ticks, set off at t+11, blew 3.02s, then 5s cooldown) |
| Arm toggle: 0.2s per-slot toggle cooldown, instant firing, armed Soul Siphon, clean resets | PASS (toggle 12 ticks per slot (arm -> blocked -> unarm at 0.2s, no cooldown, no cue), W -> E -> W blocked, siphon armed 120+ ticks, ate at t+4; fired t+4 inside the toggle cooldown, stun / interrupt / KO / reset clean) |
| Skeleton Ball: straight throw, hit / clash / side wall / Aegis bursts, back-wall shatter, Flick returns | PASS (hit 5dmg +1 skel @z=-5.78; clash: shot unimpeded, skel spared then killed by 2nd; side wall +1 skel @x=4.64; back wall shatter 0 skel; aegis 0dmg +1 skel in front (z -5.24 vs shield -5.90); flick: no pop, back 5dmg to Skelly, skel team 0) |
| Skull Markers: 10s lifespan after the bury, 3s warning, Heaven Ascension, Hellfire race | PASS (buried 30t, expired +600t -> heaven, beats 3/2/1s, revivable in warning; burn wins @0.80s, lifespan wins mid-burn (0.38s of 0.8s)) |
| Back-to-back deterministic replay consistency (fresh vs reset) | PASS (16 matchups (14400 frames, 6652 active SkillEntity frames) bit-identical) |

### What changed

- **Q Skeleton Ball** is now a straight `spawnProjectile` throw (`SKELLY_BALL_SPEED 11`, radius 0.45,
  5 dmg) that goes through the normal projectile pipeline and draws with the standard flat arc.
  `Projectile.skeletonTeam` stores the caster's side. Each burst emits `skelly_ball_land` with a
  `cause`:
  - `hit`: 5 dmg to the fighter it touches (an enemy, or Skelly Belly once it has been reflected); the Skeleton spawns at the impact point.
  - `clash`: an enemy projectile touches it. That projectile keeps its speed, size and damage, and the new Skeleton's `sparedProjId` lets that one shot pass through it.
  - `side_wall`: the Skeleton spawns `ARENA_HALF_WIDTH − SKELETON_RADIUS` from center.
  - `aegis`, `bone_wall`, `winion`, `solar_wind`, `siphon`: non-returning defenses. The block works as usual and the Skeleton spawns just in front of the defense.

  A **back wall** shatters the ball (`skelly_ball_shatter`, no Skeleton). **Flick** returns it with
  the usual back-to-sender logic and does not burst it. Skeletons always spawn for `skeletonTeam`,
  clamped between the side walls and the baselines.
- **Skull Markers** get `lifeTimer`, which starts at `SKULL_LIFESPAN_SEC` (10 s) once the 0.5 s bury ends. At 0 the skull goes to
  Heaven Ascension (`heaven_ascension`, the same event as a pool overflow). Hellfire burn still runs
  independently; whichever finishes first removes the skull exactly once (on a same-tick tie, Cremated wins). A Requiem revive
  consumes the skull. The renderer reads `skullWarningPulse(lifeTimer)` for a crackle (fracture glow + sparks)
  and shake burst at 3 s, 2 s and 1 s left (the last at 1.5×); sim `(x, z)` never moves.
- **Removed:** `SKELLY_BALL_LAND_Z`, `SKELLY_BALL_LOB_HEIGHT`, `Projectile.lobStartZ/lobTargetZ`, `skeletonBallLandsOn`,
  the `BOAR_RAGE_HOLD_Z` import in the Skelly constants, and the AI's `SKELLY_OFF_LANE` / `offLaneX`.
- **AI:** threat readers (dodging, the Sunray cancel, attention load, the network's ball inputs, Soul Siphon's
  targets) now count the Skeleton Ball as a normal straight shot. Only `predictedParries` still skips it, since an Aegis
  blocks it instead of parrying it. The scripted Skelly lines up the throw when Q is nearly ready, and Classic Q uses the normal aim gate.
  Requiem helpers get `soonestSkullExpiry`: the army is called, with or without a wall, once the
  soonest skull would expire before Requiem could raise them all (`skulls × 0.5 s + 1.5 s`). The
  network sees this through its "teacher wants Requiem" input and the planned E press.
- **Skill sim:** a direct hit no longer counts twice toward Hit% (once for the ball, once when its Skeleton swings), and Aegis / Solar
  Wind stops of a Skeleton Ball count as blocks.

### Before / after (pre-change → post-update, Δ)

Same columns as the baseline. Win% is the warrior's overall win rate in that section.

#### Skelly Belly — win rate and Q Skeleton Ball

| Mode | Difficulty | Win% | Q Points | Q Uses/G | Q Dmg/G | Q Dmg/Use | Q Hit% |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 1% → 1% (+0) | +1 → +1 (+0) | 34.6 → 25.8 (-8.8) | 13.9 → 17.4 (+3.5) | 0.4 → 0.7 (+0.3) | 13% → 11% (-2) |
| Standard | normal | 29% → 6% (-23) | +29 → +6 (-23) | 47.7 → 40.3 (-7.4) | 32.4 → 16.9 (-15.5) | 0.7 → 0.4 (-0.3) | 19% → 8% (-11) |
| Standard | sweaty | 59% → 34% (-25) | +52 → +26 (-26) | 51.7 → 46.9 (-4.8) | 35.5 → 16.6 (-18.9) | 0.7 → 0.4 (-0.3) | 19% → 6% (-13) |
| Standard | perfect | 66% → 40% (-26) | +57 → +31 (-26) | 51.0 → 46.9 (-4.1) | 31.4 → 13.5 (-17.9) | 0.6 → 0.3 (-0.3) | 18% → 5% (-13) |
| Standard | **all** | 39% → 20% (-19) | +35 → +16 (-19) | 46.2 → 40.0 (-6.2) | 28.3 → 16.1 (-12.2) | 0.6 → 0.4 (-0.2) | 17% → 7% (-10) |
| Classic | chill | 29% → 10% (-19) | +28 → +9 (-19) | 35.7 → 28.1 (-7.6) | 40.1 → 22.6 (-17.5) | 1.1 → 0.8 (-0.3) | 23% → 13% (-10) |
| Classic | normal | 48% → 19% (-29) | +46 → +16 (-30) | 47.4 → 40.6 (-6.8) | 34.6 → 9.1 (-25.5) | 0.7 → 0.2 (-0.5) | 20% → 5% (-15) |
| Classic | sweaty | 79% → 43% (-36) | +61 → +29 (-32) | 50.7 → 44.1 (-6.6) | 38.0 → 5.2 (-32.8) | 0.7 → 0.1 (-0.6) | 20% → 3% (-17) |
| Classic | perfect | 86% → 51% (-35) | +60 → +28 (-32) | 51.4 → 43.3 (-8.1) | 36.8 → 7.5 (-29.3) | 0.7 → 0.2 (-0.5) | 20% → 3% (-17) |
| Classic | **all** | 60% → 30% (-30) | +49 → +20 (-29) | 46.3 → 39.0 (-7.3) | 37.4 → 11.1 (-26.3) | 0.8 → 0.3 (-0.5) | 20% → 5% (-15) |

#### Skelly Belly — W Bone Wall and E Requiem

| Mode | Difficulty | W Points | W Dmg/G | W Blks/G | E Points | E Uses/G | E Dmg/G | E Hit% |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | +1 → +1 (+0) | 1.9 → 1.8 (-0.1) | 15.2 → 13.4 (-1.8) | +1 → -9 (-10) | 0.4 → 2.0 (+1.6) | 4.1 → 8.8 (+4.7) | 63% → 43% (-20) |
| Standard | normal | +25 → +3 (-22) | 5.6 → 3.4 (-2.2) | 16.8 → 19.3 (+2.5) | +17 → -7 (-24) | 1.2 → 3.4 (+2.2) | 15.1 → 12.8 (-2.3) | 65% → 36% (-29) |
| Standard | sweaty | +25 → +18 (-7) | 6.3 → 5.0 (-1.3) | 17.5 → 21.3 (+3.8) | +3 → +1 (-2) | 1.5 → 3.9 (+2.4) | 15.7 → 9.9 (-5.8) | 60% → 25% (-35) |
| Standard | perfect | +32 → +28 (-4) | 7.3 → 4.4 (-2.9) | 16.0 → 20.9 (+4.9) | +9 → +8 (-1) | 1.5 → 3.7 (+2.2) | 15.0 → 10.1 (-4.9) | 57% → 30% (-27) |
| Standard | **all** | +21 → +13 (-8) | 5.3 → 3.6 (-1.7) | 16.4 → 18.7 (+2.3) | +8 → -2 (-10) | 1.2 → 3.3 (+2.1) | 12.5 → 10.4 (-2.1) | 60% → 32% (-28) |
| Classic | chill | +14 → +9 (-5) | 4.1 → 3.3 (-0.8) | 13.4 → 13.6 (+0.2) | +3 → +3 (+0) | 0.4 → 2.3 (+1.9) | 6.8 → 15.9 (+9.1) | 69% → 54% (-15) |
| Classic | normal | +31 → +18 (-13) | 5.1 → 6.4 (+1.3) | 16.6 → 18.4 (+1.8) | +25 → +3 (-22) | 1.2 → 3.1 (+1.9) | 22.0 → 12.5 (-9.5) | 73% → 40% (-33) |
| Classic | sweaty | +33 → +25 (-8) | 7.6 → 7.9 (+0.3) | 17.3 → 19.4 (+2.1) | +18 → +9 (-9) | 1.3 → 3.7 (+2.4) | 19.7 → 12.7 (-7.0) | 67% → 33% (-34) |
| Classic | perfect | +33 → +38 (+5) | 6.3 → 7.6 (+1.3) | 17.8 → 19.2 (+1.4) | +14 → +16 (+2) | 1.2 → 3.5 (+2.3) | 19.6 → 12.3 (-7.3) | 68% → 36% (-32) |
| Classic | **all** | +28 → +22 (-6) | 5.8 → 6.3 (+0.5) | 16.3 → 17.7 (+1.4) | +15 → +8 (-7) | 1.0 → 3.2 (+2.2) | 17.0 → 13.3 (-3.7) | 69% → 39% (-30) |

#### Hentopius Flick context

| Mode | Difficulty | Hentopius Win% | Flick Points | Flick Uses/G | Flick Dmg/G | Flick Blks/G |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 30% → 29% (-1) | +20 → +19 (-1) | 4.5 → 4.6 (+0.1) | 19.6 → 19.7 (+0.1) | 3.8 → 4.3 (+0.5) |
| Standard | normal | 34% → 33% (-1) | +30 → +27 (-3) | 7.9 → 7.8 (-0.1) | 11.2 → 11.2 (+0.0) | 7.0 → 7.5 (+0.5) |
| Standard | sweaty | 54% → 54% (+0) | +36 → +41 (+5) | 8.9 → 8.9 (+0.0) | 9.7 → 9.8 (+0.1) | 8.1 → 8.6 (+0.5) |
| Standard | perfect | 59% → 54% (-5) | +34 → +29 (-5) | 8.9 → 8.8 (-0.1) | 14.1 → 14.1 (+0.0) | 7.9 → 8.3 (+0.4) |
| Standard | **all** | 44% → 42% (-2) | +30 → +29 (-1) | 7.5 → 7.5 (+0.0) | 13.7 → 13.7 (+0.0) | 6.7 → 7.2 (+0.5) |
| Classic | chill | 48% → 55% (+7) | +11 → +18 (+7) | 5.2 → 4.9 (-0.3) | 28.0 → 28.4 (+0.4) | 4.1 → 4.4 (+0.3) |
| Classic | normal | 36% → 35% (-1) | +27 → +26 (-1) | 8.4 → 8.2 (-0.2) | 22.9 → 22.9 (+0.0) | 7.4 → 7.7 (+0.3) |
| Classic | sweaty | 53% → 55% (+2) | +29 → +31 (+2) | 9.3 → 9.2 (-0.1) | 18.6 → 18.6 (+0.0) | 8.8 → 9.3 (+0.5) |
| Classic | perfect | 53% → 53% (+0) | +30 → +31 (+1) | 9.5 → 9.4 (-0.1) | 12.9 → 12.9 (+0.0) | 9.2 → 9.7 (+0.5) |
| Classic | **all** | 47% → 50% (+3) | +24 → +26 (+2) | 8.1 → 7.9 (-0.2) | 20.6 → 20.7 (+0.1) | 7.4 → 7.8 (+0.4) |

#### God's Knight Divine Aegis context

| Mode | Difficulty | God's Knight Win% | Aegis Points | Aegis Uses/G | Aegis Blks/G |
| --- | --- | --- | --- | --- | --- |
| Standard | chill | 49% → 49% (+0) | +34 → +31 (-3) | 4.1 → 4.1 (+0.0) | 8.2 → 9.0 (+0.8) |
| Standard | normal | 66% → 73% (+7) | +29 → +33 (+4) | 5.7 → 5.7 (+0.0) | 11.1 → 12.3 (+1.2) |
| Standard | sweaty | 41% → 44% (+3) | +29 → +33 (+4) | 7.7 → 7.7 (+0.0) | 16.6 → 18.4 (+1.8) |
| Standard | perfect | 34% → 45% (+11) | +19 → +29 (+10) | 7.9 → 7.9 (+0.0) | 17.4 → 18.7 (+1.3) |
| Standard | **all** | 48% → 53% (+5) | +28 → +31 (+3) | 6.3 → 6.4 (+0.1) | 13.3 → 14.6 (+1.3) |
| Classic | chill | 55% → 66% (+11) | +40 → +46 (+6) | 2.9 → 3.3 (+0.4) | 5.6 → 5.9 (+0.3) |
| Classic | normal | 47% → 56% (+9) | +34 → +43 (+9) | 5.4 → 6.2 (+0.8) | 11.7 → 12.5 (+0.8) |
| Classic | sweaty | 46% → 55% (+9) | +34 → +43 (+9) | 6.6 → 7.5 (+0.9) | 14.6 → 16.1 (+1.5) |
| Classic | perfect | 24% → 32% (+8) | +12 → +21 (+9) | 6.7 → 7.7 (+1.0) | 15.5 → 17.0 (+1.5) |
| Classic | **all** | 43% → 52% (+9) | +30 → +38 (+8) | 5.4 → 6.2 (+0.8) | 11.8 → 12.9 (+1.1) |


### Reading the deltas

- **Skelly Belly regressed sharply: 39 → 20 % in Standard and 60 → 30 % in Classic.** Q Hit% fell
  from 17–20 % to 5–7 %, Q Dmg/G fell 43 % in Standard (28.3 → 16.1) and 70 % in Classic (37.4 → 11.1), and
  Q Points dropped 23–32 at every difficulty except Standard Chill. The lob turned every ball into a
  Skeleton past midcourt; a straight throw that misses shatters on the back wall with none. The
  report doesn't count shatters, but the fall in Hit% and skeleton damage fits that.
- **Most of this comes from the untrained network, not the new rules alone.** Every warrior plays its trained network, which
  learned the old scripted strategy of standing `SKELLY_OFF_LANE` (2.2) out of the opponent's lane. With a straight
  throw, that habit sends most balls past the opponent into the back wall. The scripted AI now lines the throw up instead, but
  the network only picks that up after `npm run train` (about 5 min; it retrains every warrior). A post-retrain
  run is the real measure of the rework.
- **Requiem fires about 3× as often** (Uses/G 1.0–1.2 → 3.2–3.3) because of the expiry trigger, so skulls are raised rather than
  timing out. Each call raises a smaller army, so Requiem Hit% fell (60–69 % → 32–39 %) and its Points dropped.
- **Bone Wall Blks/G rose (16.4 → 18.7 Standard, 16.3 → 17.7 Classic).** Enemy shots now read the Skeleton Ball as a threat
  and keep throwing, and the wall blocks more of them. Its Points fell with Skelly's overall win rate.
- **Hentopius / Flick barely moved** (Flick Blks/G +0.3–0.5, Points −1 to +2 on aggregate): the
  Skeleton Ball is now one more ball Flick returns. These are Hentopius's rates across every matchup, so the effect of facing Skelly is diluted.
- **God's Knight gained: 48 → 53 % in Standard and 43 → 52 % in Classic.** Aegis Blks/G is up 1.1–1.3. Skelly
  is a weaker opponent overall, and Aegis now stops his balls for 0 damage.

### Raw output (`npm run skills`, post-update)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1320.2s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    17.6   28.9      1.6   11%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    28.1   82.0      2.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.6   19.9      1.7   14%       ·       ·     ·
  Demzo         Ember Toss        +49  6         56% → 8%    25.0   41.6      1.7   15%       ·       ·     ·
  God's Knight  Sacred Sword      +43  6         49% → 6%    15.2   43.7      2.9   48%       ·       ·     ·
  Cat           Hairball          +41  6        65% → 24%    21.9   39.4      1.8   14%       ·       ·     ·
  Sun           Solar Orb         +30  5         34% → 4%    18.7   31.7      1.7   14%       ·       ·     ·
  Hentopius     Ink               +29  5         29% → 0%    39.8   16.3      0.4   12%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +1  1          1% → 0%    25.8   17.4      0.7   11%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +54  6        79% → 25%     9.2   13.1      1.4   19%       ·     6.9     ·
  Cat           Yarnball               +38  7        65% → 28%    21.4   42.0      2.0   16%       ·       ·     ·
  Boar          Iron Hide              +38  6        81% → 44%     4.0      ·        ·     ·       ·       ·  46.9
  God's Knight  Divine Aegis           +31  6        49% → 18%     4.1    4.9      1.2     ·       ·     9.0     ·
  Fastboy       Homing Ball            +25  6        56% → 31%     3.3   23.5      7.1   56%       ·       ·     ·
  Sun           Solar Wind             +19  6        34% → 15%     3.2      ·        ·     ·       ·     5.2     ·
  Hentopius     Flick                  +19  5        29% → 10%     4.6   19.7      4.3     ·       ·     4.3     ·
  Demzo         Soul Siphon            +16  5        56% → 40%     3.8      ·        ·     ·       ·     3.8  19.8
  Skelly Belly  Bone Wall               +1  1          1% → 0%     5.8    1.8      0.3    5%       ·    13.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +43  6        56% → 14%     3.3   37.0     11.2   18%       ·     0.7      ·
  Witch         Ritual                 +38  6        79% → 41%     2.9      ·        ·     ·       ·       ·  -14.9
  Boar          Rage                   +36  6        81% → 45%     2.9   65.9     22.6   58%       ·     2.1   26.6
  God's Knight  God's Hand             +33  6        49% → 16%     3.9   29.3      7.6   63%     5.0       ·      ·
  Sun           Sunray                 +23  6        34% → 11%     2.4   41.6     17.4   87%       ·       ·      ·
  Cat           Cat Leap               +20  6        65% → 45%     3.1    3.5      1.2   43%     2.3     1.3    2.6
  Fastboy       Speed of Sound         +20  7        56% → 36%     1.6   40.8     24.7   52%       ·       ·      ·
  Hentopius     Tentacle Slap          +16  5        29% → 13%     2.8   26.8      9.7   66%       ·       ·      ·
  Skelly Belly  Requiem                 -9  4         1% → 10%     2.0    8.8      4.4   43%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +75  5         79% → 4%    30.0   11.0      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +62  5         64% → 2%    18.2   10.2      0.6    5%       ·       ·     ·
  Witch         Hex Bolt          +57  6         57% → 0%    57.3   65.9      1.1   11%       ·       ·     ·
  God's Knight  Sacred Sword      +36  6        73% → 36%    20.8   43.6      2.1   41%       ·       ·     ·
  Cat           Hairball          +34  6        51% → 18%    46.5   25.8      0.6    5%       ·       ·     ·
  Demzo         Ember Toss        +34  6        51% → 17%    46.4   28.2      0.6    5%       ·       ·     ·
  Hentopius     Ink               +33  5         33% → 0%    67.9    8.5      0.1    5%       ·       ·     ·
  Sun           Solar Orb         +21  6        38% → 16%    31.1   16.2      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +6  3          6% → 0%    40.3   16.9      0.4    8%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +48  6        57% → 10%    18.8   22.6      1.2   15%       ·    14.1     ·
  Boar          Iron Hide              +41  7        79% → 38%     5.8      ·        ·     ·       ·       ·  63.5
  God's Knight  Divine Aegis           +33  6        73% → 40%     5.7    4.6      0.8     ·       ·    12.3     ·
  Cat           Yarnball               +31  6        51% → 20%    46.2   27.1      0.6    5%       ·       ·     ·
  Demzo         Soul Siphon            +30  6        51% → 21%     7.3      ·        ·     ·       ·     7.3  39.3
  Hentopius     Flick                  +27  5         33% → 6%     7.8   11.2      1.4     ·       ·     7.5     ·
  Sun           Solar Wind             +24  5        38% → 14%     4.8      ·        ·     ·       ·     9.3     ·
  Fastboy       Homing Ball            +15  6        64% → 49%     5.3   25.8      4.9   42%       ·       ·     ·
  Skelly Belly  Bone Wall               +3  3          6% → 3%     9.2    3.4      0.4    6%       ·    19.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Boar          Rage                   +48  7        79% → 31%     5.0   76.0     15.3   33%       ·     3.7   32.7
  God's Knight  God's Hand             +46  6        73% → 26%     6.0   39.4      6.5   55%     6.4       ·      ·
  Witch         Ritual                 +43  7        57% → 14%     5.8      ·        ·     ·       ·       ·  -32.1
  Demzo         Hellfire Firestorm     +42  6         51% → 9%     6.4   31.7      4.9   14%       ·     1.0      ·
  Cat           Cat Leap               +40  6        51% → 11%     8.3   12.7      1.5   52%     7.8     3.1    5.9
  Sun           Sunray                 +31  7         38% → 6%     4.3   50.5     11.8   70%       ·       ·      ·
  Fastboy       Speed of Sound         +29  7        64% → 35%     2.9   54.7     18.7   39%       ·       ·      ·
  Hentopius     Tentacle Slap          +24  6         33% → 9%     5.4   38.4      7.1   54%       ·       ·      ·
  Skelly Belly  Requiem                 -7  3         6% → 13%     3.4   12.8      3.8   36%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +71  5         73% → 1%    30.6    4.0      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +41  5         44% → 4%    27.0   43.2      1.6   36%       ·       ·     ·
  Hentopius     Ink               +36  6        54% → 19%    79.8    7.6      0.1    4%       ·       ·     ·
  Boar          Mud Throw         +33  6        44% → 11%    34.6    3.2      0.1    1%       ·       ·     ·
  Cat           Hairball          +31  7        61% → 31%    56.7   11.8      0.2    2%       ·       ·     ·
  Demzo         Ember Toss        +28  6        57% → 30%    55.4   14.4      0.3    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +26  5         34% → 8%    46.9   16.6      0.4    6%       ·       ·     ·
  Witch         Hex Bolt          +23  5         23% → 0%    75.6   51.1      0.7    6%       ·       ·     ·
  Sun           Solar Orb         +19  6        59% → 40%    34.5    8.9      0.3    2%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Hentopius     Flick                  +41  6        54% → 14%     8.9    9.8      1.1     ·       ·     8.6     ·
  Demzo         Soul Siphon            +38  6        57% → 20%     7.4      ·        ·     ·       ·     7.4  37.1
  God's Knight  Divine Aegis           +33  5        44% → 12%     7.7    3.3      0.4     ·       ·    18.4     ·
  Cat           Yarnball               +31  7        61% → 30%    56.6    7.9      0.1    1%       ·       ·     ·
  Fastboy       Homing Ball            +29  6        73% → 44%     8.8   23.1      2.6   30%       ·       ·     ·
  Boar          Iron Hide              +21  5        44% → 23%     5.3      ·        ·     ·       ·       ·  58.4
  Sun           Solar Wind             +18  6        59% → 41%     5.3      ·        ·     ·       ·    10.0     ·
  Skelly Belly  Bone Wall              +18  6        34% → 16%    10.5    5.0      0.5    9%       ·    21.3     ·
  Witch         Summon Mr. Eyeball     +11  6        23% → 13%    24.9   15.4      0.6    8%       ·    18.1     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +58  6         61% → 3%     9.7   24.5      2.5   63%    14.1     3.1    4.7
  Fastboy       Speed of Sound         +44  6        73% → 28%     4.9   58.3     11.8   25%       ·       ·      ·
  Sun           Sunray                 +39  6        59% → 20%     5.0   63.3     12.8   60%       ·       ·      ·
  Hentopius     Tentacle Slap          +38  6        54% → 16%     5.9   42.8      7.2   59%       ·       ·      ·
  Demzo         Hellfire Firestorm     +30  6        57% → 28%     7.1   15.3      2.2    9%       ·     0.7      ·
  Witch         Ritual                 +18  5         23% → 5%     7.5      ·        ·     ·       ·       ·  -44.3
  Boar          Rage                   +11  6        44% → 33%     5.5   24.4      4.5    8%       ·     3.6   15.3
  God's Knight  God's Hand              +3  5        44% → 42%     6.4    5.3      0.8    6%     0.9       ·      ·
  Skelly Belly  Requiem                 +1  5        34% → 34%     3.9    9.9      2.5   25%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +69  5         69% → 0%    68.2   74.8      1.1    9%       ·       ·     ·
  God's Knight  Sacred Sword      +38  6         45% → 8%    27.5   43.8      1.6   36%       ·       ·     ·
  Fastboy       Dash Ball         +34  5         34% → 0%    33.4    2.9      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +31  5         40% → 9%    46.9   13.5      0.3    5%       ·       ·     ·
  Hentopius     Ink               +24  5        54% → 29%    80.4    9.1      0.1    5%       ·       ·     ·
  Cat           Hairball          +23  6        59% → 36%    54.8    5.4      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +23  6        71% → 48%    25.2    6.3      0.2    2%       ·       ·     ·
  Demzo         Ember Toss        +23  6        52% → 29%    52.4   10.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +14  5        27% → 13%    33.2    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +48  7        69% → 21%    22.3   12.2      0.5    8%       ·    15.0     ·
  Demzo         Soul Siphon            +35  5        52% → 17%     6.6      ·        ·     ·       ·     6.6  33.8
  Hentopius     Flick                  +29  5        54% → 24%     8.8   14.1      1.6     ·       ·     8.3     ·
  God's Knight  Divine Aegis           +29  6        45% → 16%     7.9    1.8      0.2     ·       ·    18.7     ·
  Skelly Belly  Bone Wall              +28  5        40% → 12%    10.4    4.4      0.4    8%       ·    20.9     ·
  Cat           Yarnball               +21  6        59% → 38%    54.7    5.4      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +18  4         27% → 9%     4.9      ·        ·     ·       ·       ·  54.8
  Fastboy       Homing Ball            +16  6        34% → 18%     9.4   12.3      1.3   19%       ·       ·     ·
  Sun           Solar Wind              +9  6        71% → 63%     4.0      ·        ·     ·       ·     6.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +61  6         69% → 8%     6.8      ·        ·     ·       ·       ·  -41.5
  Sun           Sunray                 +52  6        71% → 19%     3.8   77.7     20.2   64%       ·       ·      ·
  Cat           Cat Leap               +49  6        59% → 10%     9.7   24.9      2.6   64%    14.4     2.2    3.7
  Demzo         Hellfire Firestorm     +24  6        52% → 28%     6.8   20.3      3.0   14%       ·     0.8      ·
  Hentopius     Tentacle Slap          +20  7        54% → 34%     5.7   36.1      6.4   54%       ·       ·      ·
  Fastboy       Speed of Sound         +17  5        34% → 17%     5.2   34.4      6.7   15%       ·       ·      ·
  Boar          Rage                    +9  4        27% → 18%     5.4    8.6      1.6    4%       ·     4.2   13.7
  Skelly Belly  Requiem                 +8  5        40% → 33%     3.7   10.1      2.7   30%       ·       ·      ·
  God's Knight  God's Hand              +1  6        45% → 44%     6.3    1.3      0.2    2%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +57  3         57% → 0%    57.3   68.5      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +56  3         57% → 1%    23.5    9.2      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +51  3         58% → 7%    28.9   10.8      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +39  3        53% → 13%    22.6   43.6      1.9   39%       ·       ·     ·
  Demzo         Ember Toss        +33  3        54% → 21%    44.8   23.7      0.5    5%       ·       ·     ·
  Cat           Hairball          +32  3        59% → 27%    45.0   20.6      0.5    4%       ·       ·     ·
  Hentopius     Ink               +30  3        42% → 12%    67.0   10.4      0.2    6%       ·       ·     ·
  Sun           Solar Orb         +23  3        50% → 27%    27.4   15.8      0.6    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +16  2         20% → 4%    40.0   16.1      0.4    7%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +40  3        57% → 17%    18.8   15.8      0.8   11%       ·    13.5     ·
  God's Knight  Divine Aegis           +31  3        53% → 21%     6.4    3.6      0.6     ·       ·    14.6     ·
  Cat           Yarnball               +30  3        59% → 29%    44.7   20.6      0.5    4%       ·       ·     ·
  Demzo         Soul Siphon            +30  3        54% → 24%     6.3      ·        ·     ·       ·     6.3  32.5
  Boar          Iron Hide              +29  3        58% → 28%     5.0      ·        ·     ·       ·       ·  55.9
  Hentopius     Flick                  +29  3        42% → 13%     7.5   13.7      1.8     ·       ·     7.2     ·
  Fastboy       Homing Ball            +21  3        57% → 35%     6.7   21.2      3.2   32%       ·       ·     ·
  Sun           Solar Wind             +17  3        50% → 33%     4.3      ·        ·     ·       ·     7.9     ·
  Skelly Belly  Bone Wall              +13  2         20% → 8%     9.0    3.6      0.4    7%       ·    18.7     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +42  3        59% → 17%     7.7   16.4      2.1   58%     9.7     2.4    4.2
  Witch         Ritual                 +40  3        57% → 17%     5.7      ·        ·     ·       ·       ·  -33.2
  Sun           Sunray                 +36  3        50% → 14%     3.9   58.3     15.1   68%       ·       ·      ·
  Demzo         Hellfire Firestorm     +35  3        54% → 20%     5.9   26.1      4.4   13%       ·     0.8      ·
  Fastboy       Speed of Sound         +28  3        57% → 29%     3.7   47.0     12.8   27%       ·       ·      ·
  Boar          Rage                   +26  3        58% → 32%     4.7   43.7      9.3   19%       ·     3.4   22.1
  Hentopius     Tentacle Slap          +25  3        42% → 18%     4.9   36.0      7.3   57%       ·       ·      ·
  God's Knight  God's Hand             +21  3        53% → 32%     5.6   18.8      3.3   28%     3.1       ·      ·
  Skelly Belly  Requiem                 -2  2        20% → 22%     3.3   10.4      3.2   32%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +57     +23      +69  +57
  Fastboy · Dash Ball (Q)             +56     +62     +71      +34  +56
  Boar · Mud Throw (Q)                +81     +75     +33      +14  +51
  Cat · Cat Leap (E)                  +20     +40     +58      +49  +42
  Witch · Ritual (E)                  +38     +43     +18      +61  +40
  Witch · Summon Mr. Eyeball (W)      +54     +48     +11      +48  +40
  God's Knight · Sacred Sword (Q)     +43     +36     +41      +38  +39
  Sun · Sunray (E)                    +23     +31     +39      +52  +36
  Demzo · Hellfire Firestorm (E)      +43     +42     +30      +24  +35
  Demzo · Ember Toss (Q)              +49     +34     +28      +23  +33
  Cat · Hairball (Q)                  +41     +34     +31      +23  +32
  God's Knight · Divine Aegis (W)     +31     +33     +33      +29  +31
  Cat · Yarnball (W)                  +38     +31     +31      +21  +30
  Hentopius · Ink (Q)                 +29     +33     +36      +24  +30
  Demzo · Soul Siphon (W)             +16     +30     +38      +35  +30
  Boar · Iron Hide (W)                +38     +41     +21      +18  +29
  Hentopius · Flick (W)               +19     +27     +41      +29  +29
  Fastboy · Speed of Sound (E)        +20     +29     +44      +17  +28
  Boar · Rage (E)                     +36     +48     +11       +9  +26
  Hentopius · Tentacle Slap (E)       +16     +24     +38      +20  +25
  Sun · Solar Orb (Q)                 +30     +21     +19      +23  +23
  Fastboy · Homing Ball (W)           +25     +15     +29      +16  +21
  God's Knight · God's Hand (E)       +33     +46      +3       +1  +21
  Sun · Solar Wind (W)                +19     +24     +18       +9  +17
  Skelly Belly · Skeleton Ball (Q)     +1      +6     +26      +31  +16
  Skelly Belly · Bone Wall (W)         +1      +3     +18      +28  +13
  Skelly Belly · Requiem (E)           -9      -7      +1       +8   -2

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      13.4    19.3    21.3     20.9  18.7
  God's Knight · Divine Aegis (W)    9.0    12.3    18.4     18.7  14.6
  Witch · Summon Mr. Eyeball (W)     6.9    14.1    18.1     15.0  13.5
  Sun · Solar Wind (W)               5.2     9.3    10.0      6.8   7.9
  Hentopius · Flick (W)              4.3     7.5     8.6      8.3   7.2
  Demzo · Soul Siphon (W)            3.8     7.3     7.4      6.6   6.3
  Boar · Rage (E)                    2.1     3.7     3.6      4.2   3.4
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     0.7     1.0     0.7      0.8   0.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    22.8   82.5      3.6   29%       ·       ·     ·
  God's Knight  Sacred Sword      +65  5         66% → 1%    16.6   55.8      3.4   44%       ·       ·     ·
  Demzo         Ember Toss        +56  6         57% → 1%    18.8   46.2      2.5   22%       ·       ·     ·
  Hentopius     Ink               +55  6         55% → 0%    36.7   25.2      0.7   18%       ·       ·     ·
  Boar          Mud Throw         +49  6         49% → 0%    15.9   21.6      1.4    9%       ·       ·     ·
  Sun           Solar Orb         +38  5         39% → 1%    15.4   26.0      1.7   17%       ·       ·     ·
  Fastboy       Dash Ball         +34  5         34% → 0%     7.8   12.8      1.6   14%       ·       ·     ·
  Cat           Hairball          +31  6        61% → 30%    19.7   42.1      2.1   19%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +9  3         10% → 1%    28.1   22.6      0.8   13%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +46  6        66% → 20%     3.3    7.7      2.3     ·       ·     5.9     ·
  Cat           Yarnball               +33  7        61% → 29%    29.0   40.0      1.4   11%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +31  6        79% → 48%     6.3   10.2      1.6   21%       ·     4.5     ·
  Boar          Iron Hide              +21  6        49% → 28%     4.8      ·        ·     ·       ·       ·  56.3
  Sun           Solar Wind             +18  6        39% → 21%     3.4      ·        ·     ·       ·     5.4     ·
  Hentopius     Flick                  +18  6        55% → 38%     4.9   28.4      5.7     ·       ·     4.4     ·
  Fastboy       Homing Ball             +9  5        34% → 25%     3.2   14.5      4.6   36%       ·       ·     ·
  Demzo         Soul Siphon             +9  4        57% → 49%     1.4      ·        ·     ·       ·     1.4   9.4
  Skelly Belly  Bone Wall               +9  4         10% → 1%     6.4    3.3      0.5    9%       ·    13.6     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +63  5        79% → 16%     2.8      ·        ·     ·       ·       ·  -12.4
  Demzo         Hellfire Firestorm     +52  6         57% → 6%     3.7   36.3      9.8   23%       ·     0.6      ·
  Cat           Cat Leap               +36  6        61% → 26%     3.6    2.2      0.6   24%     1.5     1.2    3.3
  God's Knight  God's Hand             +34  6        66% → 33%     5.2   22.0      4.2   35%     3.9       ·      ·
  Sun           Sunray                 +31  6         39% → 8%     2.9   50.9     17.5   80%       ·       ·      ·
  Boar          Rage                    +9  7        49% → 39%     3.9   51.9     13.4   46%       ·     2.7   42.8
  Hentopius     Tentacle Slap           +9  6        55% → 46%     2.2   21.0      9.7   74%       ·       ·      ·
  Fastboy       Speed of Sound          +8  6        34% → 26%     2.0   44.8     22.7   61%       ·       ·      ·
  Skelly Belly  Requiem                 +3  4         10% → 8%     2.3   15.9      6.9   54%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +93  3         96% → 3%    38.3   80.2      2.1   19%       ·       ·     ·
  Fastboy       Dash Ball         +53  6         54% → 1%    14.0    2.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +51  6         55% → 4%    22.1    7.6      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +31  7        56% → 24%    24.5   28.8      1.2   21%       ·       ·     ·
  Sun           Solar Orb         +30  6         39% → 9%    25.0    6.3      0.3    3%       ·       ·     ·
  Demzo         Ember Toss        +28  6        53% → 25%    32.8   26.6      0.8    7%       ·       ·     ·
  Hentopius     Ink               +20  6        35% → 15%    61.9    8.1      0.1    5%       ·       ·     ·
  Cat           Hairball          +19  7        45% → 26%    37.0   24.0      0.6    6%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +16  5         19% → 3%    40.6    9.1      0.2    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +52  6        96% → 44%    13.3   19.9      1.5   17%       ·     8.2     ·
  God's Knight  Divine Aegis           +43  6        56% → 13%     6.2   10.1      1.6     ·       ·    12.5     ·
  Demzo         Soul Siphon            +34  6        53% → 18%     3.7      ·        ·     ·       ·     3.7  20.2
  Cat           Yarnball               +29  6        45% → 16%    50.4   18.3      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +28  6        55% → 27%     5.2      ·        ·     ·       ·       ·  57.6
  Hentopius     Flick                  +26  6         35% → 9%     8.2   22.9      2.8     ·       ·     7.7     ·
  Skelly Belly  Bone Wall              +18  4         19% → 1%     9.2    6.4      0.7   12%       ·    18.4     ·
  Sun           Solar Wind             +14  6        39% → 24%     5.2      ·        ·     ·       ·     8.5     ·
  Fastboy       Homing Ball             +6  6        54% → 48%     6.1   17.4      2.9   25%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +83  4        96% → 13%     4.6      ·        ·     ·       ·       ·  -25.1
  Fastboy       Speed of Sound         +41  6        54% → 13%     3.6   61.3     16.8   45%       ·       ·      ·
  Cat           Cat Leap               +39  6         45% → 6%     8.8    9.4      1.1   38%     5.8     2.9    6.5
  Demzo         Hellfire Firestorm     +36  6        53% → 16%     6.8   22.8      3.4   13%       ·     0.8      ·
  Sun           Sunray                 +34  6         39% → 5%     4.8   56.2     11.8   65%       ·       ·      ·
  Boar          Rage                   +26  7        55% → 29%     5.3   52.3      9.8   28%       ·     4.0   29.6
  Hentopius     Tentacle Slap          +24  6        35% → 11%     4.2   26.9      6.5   61%       ·       ·      ·
  God's Knight  God's Hand             +16  7        56% → 40%     7.5   22.4      3.0   24%     3.8       ·      ·
  Skelly Belly  Requiem                 +3  4        19% → 16%     3.1   12.5      4.1   40%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +46  6         49% → 4%    23.6    0.6      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +39  5         39% → 0%    69.3   61.3      0.9    7%       ·       ·     ·
  God's Knight  Sacred Sword      +33  6        55% → 23%    25.4   20.8      0.8   18%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +29  5        43% → 14%    44.1    5.2      0.1    3%       ·       ·     ·
  Boar          Mud Throw         +28  7        46% → 19%    23.2    0.6      0.0    0%       ·       ·     ·
  Cat           Hairball          +26  7        54% → 28%    45.4    7.3      0.2    1%       ·       ·     ·
  Hentopius     Ink               +14  7        55% → 41%    72.5    5.8      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +3  6        61% → 58%    29.7    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -4  5        49% → 53%    39.5    3.0      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +43  7        55% → 12%     7.5    8.0      1.1     ·       ·    16.1     ·
  Cat           Yarnball               +32  6        54% → 22%    56.5    5.3      0.1    1%       ·       ·     ·
  Hentopius     Flick                  +31  7        55% → 24%     9.2   18.6      2.0     ·       ·     9.3     ·
  Demzo         Soul Siphon            +29  5        49% → 20%     4.1      ·        ·     ·       ·     4.1  17.0
  Boar          Iron Hide              +28  6        46% → 19%     4.1      ·        ·     ·       ·       ·  45.9
  Skelly Belly  Bone Wall              +25  6        43% → 18%     9.9    7.9      0.8   12%       ·    19.4     ·
  Witch         Summon Mr. Eyeball     +21  6        39% → 18%    25.0   11.5      0.5    7%       ·    16.8     ·
  Sun           Solar Wind             +16  6        61% → 44%     5.4      ·        ·     ·       ·    10.2     ·
  Fastboy       Homing Ball            +16  6        49% → 34%     9.3   14.2      1.5   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +49  6         54% → 5%    10.5   21.3      2.0   53%    12.1     2.0    4.0
  Sun           Sunray                 +49  6        61% → 12%     5.2   63.5     12.1   47%       ·       ·      ·
  Fastboy       Speed of Sound         +37  6        49% → 13%     5.2   49.6      9.5   24%       ·       ·      ·
  Hentopius     Tentacle Slap          +36  7        55% → 19%     4.9   29.6      6.1   56%       ·       ·      ·
  Witch         Ritual                 +36  6         39% → 3%     7.7      ·        ·     ·       ·       ·  -46.1
  Demzo         Hellfire Firestorm     +34  5        49% → 14%     7.4   17.4      2.4    9%       ·     0.3      ·
  Boar          Rage                   +14  6        46% → 32%     5.5   25.3      4.6   14%       ·     3.7   18.0
  God's Knight  God's Hand             +14  7        55% → 41%     7.9   11.6      1.5   12%     2.1       ·      ·
  Skelly Belly  Requiem                 +9  5        43% → 33%     3.7   12.7      3.4   33%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Cat           Hairball          +41  6        73% → 33%    45.5    5.8      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +33  5         33% → 0%    72.5   57.1      0.8    6%       ·       ·     ·
  Fastboy       Dash Ball         +31  6         39% → 8%    25.4    1.5      0.1    0%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +28  6        51% → 23%    43.3    7.5      0.2    3%       ·       ·     ·
  God's Knight  Sacred Sword      +23  5         32% → 9%    24.9   18.4      0.7   17%       ·       ·     ·
  Demzo         Ember Toss        +19  5        71% → 53%    40.8    3.6      0.1    1%       ·       ·     ·
  Hentopius     Ink                +8  5        53% → 45%    72.4    5.0      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +1  5        28% → 28%    23.4    0.4      0.0    0%       ·       ·     ·
  Sun           Solar Orb          -1  6        70% → 71%    27.7    0.6      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +48  6        71% → 23%     4.3      ·        ·     ·       ·     4.3  18.3
  Skelly Belly  Bone Wall              +38  6        51% → 13%     9.7    7.6      0.8   13%       ·    19.2     ·
  Cat           Yarnball               +36  5        73% → 37%    55.5    4.5      0.1    1%       ·       ·     ·
  Hentopius     Flick                  +31  6        53% → 22%     9.4   12.9      1.4     ·       ·     9.7     ·
  Witch         Summon Mr. Eyeball     +30  5         33% → 3%    26.1   11.0      0.4    6%       ·    18.4     ·
  Boar          Iron Hide              +26  5         28% → 3%     4.1      ·        ·     ·       ·       ·  45.7
  God's Knight  Divine Aegis           +21  5        32% → 11%     7.7    3.1      0.4     ·       ·    17.0     ·
  Sun           Solar Wind             +15  5        70% → 55%     4.9      ·        ·     ·       ·     8.8     ·
  Fastboy       Homing Ball            +10  6        39% → 29%    10.1   10.2      1.0   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +60  5        73% → 13%    10.1   25.6      2.5   60%    14.7     1.3    3.3
  Sun           Sunray                 +49  6        70% → 21%     4.8   66.7     13.7   41%       ·       ·      ·
  Demzo         Hellfire Firestorm     +41  6        71% → 30%     7.4   17.7      2.4    9%       ·     0.3      ·
  Fastboy       Speed of Sound         +28  6        39% → 12%     5.6   41.0      7.3   17%       ·       ·      ·
  Witch         Ritual                 +26  6         33% → 6%     8.0      ·        ·     ·       ·       ·  -47.8
  Hentopius     Tentacle Slap          +23  7        53% → 30%     4.0   23.9      6.0   57%       ·       ·      ·
  Skelly Belly  Requiem                +16  5        51% → 35%     3.5   12.3      3.5   36%       ·       ·      ·
  God's Knight  God's Hand              -3  5        32% → 35%     7.6    0.6      0.1    1%     0.1       ·      ·
  Boar          Rage                    -4  5        28% → 33%     5.5    6.2      1.1    5%       ·     4.2   10.6

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +61  3         61% → 1%    50.7   70.2      1.4   11%       ·       ·     ·
  Fastboy       Dash Ball         +41  3         44% → 3%    17.7    4.3      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +38  3        52% → 14%    22.8   30.9      1.4   23%       ·       ·     ·
  Boar          Mud Throw         +32  3        45% → 13%    21.2    7.5      0.4    2%       ·       ·     ·
  Cat           Hairball          +29  3        58% → 29%    36.9   19.8      0.5    5%       ·       ·     ·
  Demzo         Ember Toss        +25  3        57% → 33%    33.0   19.8      0.6    5%       ·       ·     ·
  Hentopius     Ink               +24  3        50% → 25%    60.9   11.0      0.2    6%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +20  2        30% → 10%    39.0   11.1      0.3    5%       ·       ·     ·
  Sun           Solar Orb         +17  3        52% → 35%    24.5    8.3      0.3    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +38  3        52% → 14%     6.2    7.2      1.2     ·       ·    12.9     ·
  Witch         Summon Mr. Eyeball     +34  3        61% → 28%    17.7   13.1      0.7    9%       ·    12.0     ·
  Cat           Yarnball               +33  3        58% → 26%    47.9   17.0      0.4    3%       ·       ·     ·
  Demzo         Soul Siphon            +30  3        57% → 28%     3.4      ·        ·     ·       ·     3.4  16.2
  Hentopius     Flick                  +26  3        50% → 23%     7.9   20.7      2.6     ·       ·     7.8     ·
  Boar          Iron Hide              +26  3        45% → 19%     4.6      ·        ·     ·       ·       ·  51.4
  Skelly Belly  Bone Wall              +22  3         30% → 8%     8.8    6.3      0.7   12%       ·    17.7     ·
  Sun           Solar Wind             +16  3        52% → 36%     4.7      ·        ·     ·       ·     8.2     ·
  Fastboy       Homing Ball            +10  3        44% → 34%     7.2   14.1      2.0   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +52  3         61% → 9%     5.8      ·        ·     ·       ·       ·  -32.9
  Cat           Cat Leap               +46  3        58% → 12%     8.3   14.6      1.8   48%     8.5     1.8    4.3
  Demzo         Hellfire Firestorm     +41  3        57% → 17%     6.3   23.6      3.7   12%       ·     0.5      ·
  Sun           Sunray                 +40  3        52% → 12%     4.4   59.3     13.3   56%       ·       ·      ·
  Fastboy       Speed of Sound         +28  3        44% → 16%     4.1   49.2     12.0   30%       ·       ·      ·
  Hentopius     Tentacle Slap          +23  3        50% → 27%     3.8   25.4      6.7   60%       ·       ·      ·
  God's Knight  God's Hand             +15  3        52% → 37%     7.0   14.1      2.0   16%     2.5       ·      ·
  Boar          Rage                   +11  3        45% → 33%     5.0   33.9      6.8   21%       ·     3.6   25.2
  Skelly Belly  Requiem                 +8  2        30% → 23%     3.2   13.3      4.2   39%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +93     +39      +33  +61
  Witch · Ritual (E)                  +63     +83     +36      +26  +52
  Cat · Cat Leap (E)                  +36     +39     +49      +60  +46
  Demzo · Hellfire Firestorm (E)      +52     +36     +34      +41  +41
  Fastboy · Dash Ball (Q)             +34     +53     +46      +31  +41
  Sun · Sunray (E)                    +31     +34     +49      +49  +40
  God's Knight · Divine Aegis (W)     +46     +43     +43      +21  +38
  God's Knight · Sacred Sword (Q)     +65     +31     +33      +23  +38
  Witch · Summon Mr. Eyeball (W)      +31     +52     +21      +30  +34
  Cat · Yarnball (W)                  +33     +29     +32      +36  +33
  Boar · Mud Throw (Q)                +49     +51     +28       +1  +32
  Demzo · Soul Siphon (W)              +9     +34     +29      +48  +30
  Cat · Hairball (Q)                  +31     +19     +26      +41  +29
  Fastboy · Speed of Sound (E)         +8     +41     +37      +28  +28
  Hentopius · Flick (W)               +18     +26     +31      +31  +26
  Boar · Iron Hide (W)                +21     +28     +28      +26  +26
  Demzo · Ember Toss (Q)              +56     +28      -4      +19  +25
  Hentopius · Ink (Q)                 +55     +20     +14       +8  +24
  Hentopius · Tentacle Slap (E)        +9     +24     +36      +23  +23
  Skelly Belly · Bone Wall (W)         +9     +18     +25      +38  +22
  Skelly Belly · Skeleton Ball (Q)     +9     +16     +29      +28  +20
  Sun · Solar Orb (Q)                 +38     +30      +3       -1  +17
  Sun · Solar Wind (W)                +18     +14     +16      +15  +16
  God's Knight · God's Hand (E)       +34     +16     +14       -3  +15
  Boar · Rage (E)                      +9     +26     +14       -4  +11
  Fastboy · Homing Ball (W)            +9      +6     +16      +10  +10
  Skelly Belly · Requiem (E)           +3      +3      +9      +16   +8

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      13.6    18.4    19.4     19.2  17.7
  God's Knight · Divine Aegis (W)    5.9    12.5    16.1     17.0  12.9
  Witch · Summon Mr. Eyeball (W)     4.5     8.2    16.8     18.4  12.0
  Sun · Solar Wind (W)               5.4     8.5    10.2      8.8   8.2
  Hentopius · Flick (W)              4.4     7.7     9.3      9.7   7.8
  Boar · Rage (E)                    2.7     4.0     3.7      4.2   3.6
  Demzo · Soul Siphon (W)            1.4     3.7     4.1      4.3   3.4
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     0.6     0.8     0.3      0.3   0.5

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1320.2s.
```

## Round 2 — Rolling Skeleton Ball and latch break

Second pass on the same branch. The Q Skeleton Ball is drawn as a rolling bone ball with a tiny skeleton
balancing on top (render only). Q / W Skeletons that get shaken off now march on instead of going to
heaven. Every tuning value stays as defined in the code. The round-1 Skull Marker expiry and warning are
unchanged. `SKULL_LIFESPAN_SEC` is now 12 s; it was raised from 10 s before this round started.

Both skill runs use the settings above (`npm run skills`, 10 games per matchup, seed 1, 15 threads,
20,160 matches):

- **Before:** the tree just before the first round-2 edit. The run started at 19:20 and took 2,812.6 s,
  because another skill-sim run was using the CPU at the same time.
- **After:** the finished round-2 tree. The run started at 20:12 and took 1,482.9 s.

Tuning in effect for both runs: `SKELETON_MAX_PER_TEAM 10`, `SKULL_BURN_SEC 0.8`,
`SKULL_LIFESPAN_SEC 12`, `SKELETON_FIRST_SWING_SEC 0.2`, `SKELETON_SPEED 3.5`, `SKELETON_LOCK_AHEAD_Z 2.0`,
`BONE_WALL_SPAWN_SKELETONS 1`, `BONE_WALL_FORWARD_OFFSET 5.5`.

**One tuning value changed between the runs.** `SKELLY_BALL_SPEED` in `skelly_belly_skills.ts` went from
11.0 to 9.0 at 20:00. That edit was made outside this rework, so the after run uses 9.0. The file's other
46 constants match in both runs, and no file outside this round's edits changed. The deltas below
therefore combine the latch break with a ball about 18 % slower.

### Checks

| Command | Result |
| --- | --- |
| `npm test` | 13/13 PASS (2 new suites below) |
| `npx tsc -b` | exit 0, no errors |
| `npm run build` | exit 0 (only Vite's existing >500 kB chunk-size notice) |
| `npm run lint` | exit 0; 29 warnings, the same count and rules as round 1 (see the note below) |
| `npm run skills` | exit 0, seed 1, tables below |
| Headless Chrome on the dev server | Showcase `pose=throw` and an AI vs AI match (Skelly Belly vs Hentopius): no page errors. The only console entries were the blocked AudioContext and `navigator.vibrate` (both because the clicks were scripted) and THREE.Clock's deprecation notice. |

Lint note: the two `react(immutability)` warnings in `SkellyBellyRig.tsx` now point at a new unleash line
(249) instead of the W gesture (line 194 before). The rule reports only the first `refs.*.current`
mutation in the rig's animate callback, and every rig animates that way.

### Unit tests (`npm test`)

| Suite | Result |
| --- | --- |
| Zero warrior-name checks in SkillEntityManager & Pass 1 handlers | PASS (0 warrior-name/type checks in skillEntity.ts & pass1Skills.ts) |
| Core SkillEntity hitboxes, incremental IDs, immunities & TickHitGuard | PASS (all 5 hitbox kinds, incremental IDs (1..3), immunities & TickHitGuard verified) |
| Target-agnostic modifiers, locks, poses, movement & auto-teardown | PASS (warrior & entity modifiers, locks, turnAround pose, displacement & auto-teardown verified) |
| Pass 1 lifecycles, hitTargetIds state reset, canceler & owner death | PASS (extending->sweeping hit reset, aegis/wall halt+knockback, canceler vs startup & owner death teardown verified) |
| Tentacle Slap rework: stop-and-sweep vs Aegis/Flick, Winion immunity, God's Hand cancel | PASS (aegis halt @z=-5.60 knockback->sweep @z=-4.60 0dmg; flick halt @z=-4.97 (fired t26) 0dmg; winion full 10+5 / no shrink, 2nd winion blocks+knockback; God's Hand cancels extending & sweeping -> retracting) |
| Flick rework: armed trigger, 0.25s window, back-to-sender returns, no wall bounce, no re-reflection | PASS (armed waits 300+ ticks, cast on trigger t+2; 15 live ticks, smear inert, back to sender left -21° / center 13° / right 21° (clamp 55°), no wall bounce, single reflection, flash on C) |
| Armed W: Solar Wind waits for its trigger (the model Flick follows) | PASS (armed 240+ ticks, set off at t+11, blew 3.02s, then 5s cooldown) |
| Arm toggle: 0.2s per-slot toggle cooldown, instant firing, armed Soul Siphon, clean resets | PASS (toggle 12 ticks per slot (arm -> blocked -> unarm at 0.2s, no cooldown, no cue), W -> E -> W blocked, siphon armed 120+ ticks, ate at t+4; fired t+4 inside the toggle cooldown, stun / interrupt / KO / reset clean) |
| Skeleton Ball: straight throw, hit / clash / side wall / Aegis bursts, back-wall shatter, Flick returns | PASS (hit 5dmg +1 skel @z=-5.73; clash: shot unimpeded, skel spared then killed by 2nd; side wall +1 skel @x=4.64; back wall shatter 0 skel; aegis 0dmg +1 skel in front (z -5.24 vs shield -5.90); flick: no pop, back 5dmg to Skelly, skel team 0) |
| Skull Markers: 12s lifespan after the bury, 3s warning, Heaven Ascension, Hellfire race | PASS (buried 30t, expired +720t -> heaven, beats 3/2/1s, revivable in warning; burn wins @0.80s, lifespan wins mid-burn (0.38s of 0.8s)) |
| Skeleton latch break: Q / W let go and march on, re-latch with hits kept, skull if killed, heaven (no skull) past the far baseline or on the last hit | PASS (q: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; w: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; killed after letting go -> skull; cat leap: shaken off, re-latched on landing; hunter chases & re-latches; last hit after a re-latch -> heaven, no skull) |
| Skeleton Ball visuals: roll, rider & drop-off are renderer-only (sim bit-identical with and without them) | PASS (1800 frames bit-identical with/without (23 balls: 10 burst, 11 shattered, 2 reflected), never written; rolled 1.55rad over 0.60u; flick: roll & rider reversed, team colors kept; hit -> burst (skel latched & killable next tick), back wall -> shatter; drop-off 0.28s from 0.75u up; no visual fields in sim state, reset clears) |
| Back-to-back deterministic replay consistency (fresh vs reset) | PASS (16 matchups (14400 frames, 6581 active SkillEntity frames) bit-identical) |

### What changed

**Latch break (`simulation.ts`).** A Q or W Skeleton is shaken off when its target moves past the
latch-break distance (`SKELETON_LATCH_BREAK_DIST`, plus the target's extra radius) or goes airborne or
invulnerable (Cat Leap). It no longer goes to heaven:

- `releaseSkeletonLatch` clears the latch, the front slot and the queue lane, then points the Skeleton
  forward. A heading already inside the ±`SKELETON_MAX_CHARGE_DEG` charge cone is kept (clamped); otherwise
  it faces straight ahead.
- It marches at `SKELETON_SPEED` under the normal charge and lock-ahead rules. It can latch again onto
  whoever it reaches: `hitCount` carries over and the windup resets to `SKELETON_FIRST_SWING_SEC`
  (`latchWindup`).
- It ends one of three ways:
  - Killed by an enemy attack: `skeleton_death` plus a Skull Marker, as before.
  - Crosses the far baseline unlatched (`SKELETON_ASCEND_Z`): Heaven Ascension, no skull.
  - Lands its last sword hit (`SKELETON_MAX_HITS`): crumbles straight to heaven, no skull, as before.
    Hits landed before a shake-off count, so a re-latched Skeleton that lands its 2nd hit goes too.
- Requiem Skeletons keep their old behavior: they let go and chase.

**Decision:** the spec's lifecycle line ("crumbles on final hit or killed by enemy attack, dropping a Skull
Marker as normal") could be read as the last-hit crumble leaving a skull. Confirmed after this round: the
crumble on the 2nd hit goes straight to heaven with no skull, as the in-game passive text says. Test 12h
pins it.

**Visuals (renderer only):**

- `SkeletonBallLayer.tsx` (new) draws every Skeleton Ball, and `ProjectilesLayer` no longer does.
  - The bone ball is `SkellyBallCore`: a maroon core, pink fleshy bands, femurs and a team ring, inside a
    translucent bubble shell.
  - It rolls about the axis across its travel by the distance covered.
  - It trails 4 team-tinted echoes, pink flecks and dust wisps.
- The rider is the same mini skeleton the ball bursts into, with no vehicle parts.
  - It hops on as the ball leaves (0.14 s) and stands on top, leaning forward.
  - Its arms are spread (`RIDER_ARM_SPREAD`) with open, twitching hands.
  - Its feet pedal in step with the roll (`RIDER_STRIDE_PER_ROLL`).
  - It turns to face the way the ball travels (`RIDER_TURN_RAD_PER_SEC`).
- A Flicked ball keeps Skelly Belly's colors. Its roll follows the new direction, its rider turns around,
  and a short cyan flare shows.
- Any burst (hit, clash, side wall, barrier) throws bone fragments and dust puffs.
  - Over `RIDER_DROP_SEC` (0.28 s) the rider drops off: `SkellyLayer` draws the spawned Skeleton from the
    rider's pose and height on the ball and blends it into its charging run.
  - The simulated Skeleton is live from its first tick: it moves, has its hitbox and can latch (test 13d).
- On a back wall, ball and rider dissolve into bone shards over `BALL_DISSOLVE_SEC` (0.42 s), with no
  minion.
- `SkellyBellyRig.tsx`: Q plays a low, open-palm forward push in place of the overhead pitch. Both arms
  reach forward and low, the wrists open, and the body leans in with a small squash. The W summon keeps
  its own gesture; the rig tells the two apart by whether W was just cast and whether a ball just
  appeared.
- `skeletonBallVisuals.ts` keeps the per-ball visual state (roll, heading, stride, burst or shatter) in
  `SkeletonBallVisualTracker`. The tracker reads the simulation and never writes to it. A ball counts as
  burst when an active Q Skeleton has it as its `sourceProjId`.
- The mini skeleton model moved to `miniSkeletonModel.tsx` and `miniSkeletonJoints.ts`, shared by
  `SkellyLayer` and the rider.

**Text and AI:** the Q description now begins "Rolls a ball of bones straight ahead, a tiny skeleton
balancing on top" and says shaken-off skeletons march on and latch again. The AI files changed in comments
only.

**Tests:**

- Suite 12 covers the latch break for Q and W:
  - release, the march at `SKELETON_SPEED`, and the re-latch with the hit kept and the windup reset;
  - walking off unlatched: heaven only past the far baseline, with no skull;
  - a skull when the Skeleton is killed after letting go;
  - Cat Leap shaking it off until the landing;
  - the Requiem hunter still chasing;
  - the last hit, even one landed after a re-latch, sending it straight to heaven with no skull.
- Suite 13 covers the visual separation:
  - an 1,800-frame AI match is bit-identical with and without the visual tracker, and the tracker never
    writes;
  - roll angle = distance / radius;
  - the Flick reversal;
  - burst vs shatter classification;
  - the drop-off curve and rider pose;
  - no visual-only fields in the simulation state.

### Before / after (round-2 before → after, Δ)

Same columns as above. Win% is the warrior's overall win rate in that section. The report's `±` (one
standard error on Points) for Skelly Belly is 2–3 on the **all** rows and 2–7 on single difficulties. A
gap smaller than about twice that can be noise.

#### Skelly Belly — win rate and Q Skeleton Ball

| Mode | Difficulty | Win% | Q Points | Q Uses/G | Q Dmg/G | Q Dmg/Use | Q Hit% |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 3% → 6% (+3) | +3 → +6 (+3) | 25.8 → 26.9 (+1.1) | 20.0 → 22.1 (+2.1) | 0.8 → 0.8 (+0.0) | 12% → 12% (+0) |
| Standard | normal | 16% → 13% (-3) | +16 → +13 (-3) | 41.2 → 39.0 (-2.2) | 19.9 → 20.5 (+0.6) | 0.5 → 0.5 (+0.0) | 8% → 8% (+0) |
| Standard | sweaty | 37% → 41% (+4) | +28 → +29 (+1) | 48.2 → 46.8 (-1.4) | 19.5 → 19.8 (+0.3) | 0.4 → 0.4 (+0.0) | 7% → 7% (+0) |
| Standard | perfect | 46% → 45% (-1) | +34 → +34 (+0) | 47.8 → 47.4 (-0.4) | 14.8 → 15.9 (+1.1) | 0.3 → 0.3 (+0.0) | 6% → 6% (+0) |
| Standard | **all** | 25% → 26% (+1) | +20 → +20 (+0) | 40.7 → 40.0 (-0.7) | 18.5 → 19.6 (+1.1) | 0.5 → 0.5 (+0.0) | 8% → 8% (+0) |
| Classic | chill | 15% → 13% (-2) | +13 → +11 (-2) | 27.9 → 28.1 (+0.2) | 26.5 → 24.1 (-2.4) | 0.9 → 0.9 (+0.0) | 14% → 14% (+0) |
| Classic | normal | 29% → 37% (+8) | +29 → +37 (+8) | 41.7 → 41.8 (+0.1) | 12.3 → 14.4 (+2.1) | 0.3 → 0.3 (+0.0) | 6% → 6% (+0) |
| Classic | sweaty | 45% → 51% (+6) | +30 → +36 (+6) | 45.5 → 45.9 (+0.4) | 8.6 → 9.6 (+1.0) | 0.2 → 0.2 (+0.0) | 4% → 4% (+0) |
| Classic | perfect | 57% → 56% (-1) | +31 → +28 (-3) | 45.9 → 45.0 (-0.9) | 9.3 → 8.1 (-1.2) | 0.2 → 0.2 (+0.0) | 4% → 3% (-1) |
| Classic | **all** | 37% → 39% (+2) | +26 → +28 (+2) | 40.2 → 40.2 (+0.0) | 14.2 → 14.0 (-0.2) | 0.4 → 0.3 (-0.1) | 6% → 6% (+0) |

#### Skelly Belly — W Bone Wall and E Requiem

| Mode | Difficulty | W Points | W Dmg/G | W Blks/G | E Points | E Uses/G | E Dmg/G | E Hit% |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | +3 → +6 (+3) | 2.6 → 1.7 (-0.9) | 13.5 → 12.0 (-1.5) | -5 → +5 (+10) | 1.8 → 1.8 (+0.0) | 11.0 → 13.1 (+2.1) | 51% → 58% (+7) |
| Standard | normal | +14 → +11 (-3) | 4.3 → 4.4 (+0.1) | 18.8 → 17.7 (-1.1) | +3 → -6 (-9) | 3.0 → 2.9 (-0.1) | 14.4 → 14.3 (-0.1) | 45% → 46% (+1) |
| Standard | sweaty | +18 → +23 (+5) | 6.3 → 7.2 (+0.9) | 21.1 → 20.3 (-0.8) | -9 → +3 (+12) | 3.5 → 3.5 (+0.0) | 14.7 → 17.3 (+2.6) | 38% → 41% (+3) |
| Standard | perfect | +28 → +31 (+3) | 7.4 → 7.7 (+0.3) | 20.8 → 20.4 (-0.4) | +9 → +5 (-4) | 3.3 → 3.5 (+0.2) | 15.2 → 16.3 (+1.1) | 42% → 42% (+0) |
| Standard | **all** | +16 → +18 (+2) | 5.1 → 5.3 (+0.2) | 18.6 → 17.6 (-1.0) | -0 → +2 (+2) | 2.9 → 2.9 (+0.0) | 13.8 → 15.2 (+1.4) | 43% → 45% (+2) |
| Classic | chill | +14 → +13 (-1) | 3.3 → 4.2 (+0.9) | 12.9 → 13.0 (+0.1) | +7 → +3 (-4) | 1.8 → 1.8 (+0.0) | 16.9 → 16.8 (-0.1) | 62% → 63% (+1) |
| Classic | normal | +27 → +37 (+10) | 9.5 → 10.5 (+1.0) | 18.3 → 17.7 (-0.6) | +9 → +19 (+10) | 3.0 → 2.8 (-0.2) | 15.1 → 17.7 (+2.6) | 46% → 52% (+6) |
| Classic | sweaty | +31 → +34 (+3) | 8.2 → 9.3 (+1.1) | 19.2 → 19.4 (+0.2) | +14 → +17 (+3) | 3.4 → 3.3 (-0.1) | 18.6 → 23.3 (+4.7) | 46% → 54% (+8) |
| Classic | perfect | +38 → +34 (-4) | 10.6 → 9.3 (-1.3) | 19.6 → 19.3 (-0.3) | +18 → +16 (-2) | 3.4 → 3.2 (-0.2) | 19.9 → 18.0 (-1.9) | 45% → 49% (+4) |
| Classic | **all** | +27 → +30 (+3) | 7.9 → 8.3 (+0.4) | 17.5 → 17.4 (-0.1) | +12 → +14 (+2) | 2.9 → 2.8 (-0.1) | 17.6 → 19.0 (+1.4) | 48% → 54% (+6) |

#### Every warrior — overall win rate

| Warrior | Standard (all) | Classic (all) |
| --- | --- | --- |
| Boar | 56% → 56% (+0) | 46% → 44% (-2) |
| Cat | 58% → 59% (+1) | 57% → 57% (+0) |
| Demzo | 54% → 53% (-1) | 57% → 55% (-2) |
| Fastboy | 56% → 56% (+0) | 43% → 43% (+0) |
| God's Knight | 53% → 53% (+0) | 51% → 51% (+0) |
| Hentopius | 42% → 41% (-1) | 49% → 48% (-1) |
| Skelly Belly | 25% → 26% (+1) | 37% → 39% (+2) |
| Sun | 50% → 49% (-1) | 50% → 52% (+2) |
| Witch | 56% → 57% (+1) | 61% → 60% (-1) |

#### Cat Leap context

| Mode | Difficulty | Cat Win% | Cat Leap Points | Cat Leap Uses/G | Cat Leap Hit% | Cat Leap CC S/G |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 65% → 65% (+0) | +21 → +21 (+0) | 3.0 → 3.1 (+0.1) | 43% → 46% (+3) | 2.3 → 2.4 (+0.1) |
| Standard | normal | 50% → 51% (+1) | +39 → +41 (+2) | 8.4 → 8.3 (-0.1) | 52% → 54% (+2) | 8.1 → 8.1 (+0.0) |
| Standard | sweaty | 61% → 60% (-1) | +58 → +56 (-2) | 9.8 → 9.8 (+0.0) | 62% → 63% (+1) | 13.9 → 14.2 (+0.3) |
| Standard | perfect | 57% → 59% (+2) | +46 → +49 (+3) | 9.7 → 9.7 (+0.0) | 65% → 65% (+0) | 14.6 → 14.5 (-0.1) |
| Standard | **all** | 58% → 59% (+1) | +41 → +42 (+1) | 7.7 → 7.7 (+0.0) | 58% → 59% (+1) | 9.7 → 9.8 (+0.1) |
| Classic | chill | 61% → 61% (+0) | +42 → +41 (-1) | 3.6 → 3.6 (+0.0) | 23% → 26% (+3) | 1.4 → 1.5 (+0.1) |
| Classic | normal | 40% → 43% (+3) | +36 → +39 (+3) | 8.8 → 8.8 (+0.0) | 37% → 36% (-1) | 5.8 → 5.7 (-0.1) |
| Classic | sweaty | 54% → 53% (-1) | +49 → +48 (-1) | 10.5 → 10.5 (+0.0) | 51% → 53% (+2) | 11.8 → 12.0 (+0.2) |
| Classic | perfect | 73% → 73% (+0) | +60 → +60 (+0) | 10.1 → 10.1 (+0.0) | 60% → 61% (+1) | 15.0 → 14.9 (-0.1) |
| Classic | **all** | 57% → 57% (+0) | +47 → +47 (+0) | 8.3 → 8.3 (+0.0) | 47% → 48% (+1) | 8.5 → 8.5 (+0.0) |

### Reading the deltas

- **Nothing moved beyond noise.**
  - Skelly Belly: 25 → 26 % in Standard and 37 → 39 % in Classic. Per difficulty the changes run from −3
    to +8, all within about 2 standard errors.
  - Every other warrior moved 2 points or less in both modes.
- **Q looks the same.**
  - Uses/G: 40.7 → 40.0 (Standard), 40.2 → 40.2 (Classic).
  - Hit%: 8 % and 6 %, unchanged.
  - Dmg/G: +1.1 in Standard, −0.2 in Classic.

  Neither the slower ball (11 → 9) nor Q Skeletons surviving a shake-off visibly changed its numbers in
  this setup.
- **Requiem rose slightly:** Dmg/G +1.4 in both modes, Hit% +2 in Standard and +6 in Classic. One
  possible cause: Skeletons that used to go to heaven when shaken off can now still die and leave a skull,
  which feeds Requiem. These runs are too small to tell that apart from noise.
- **Bone Wall is flat:** Blks/G −1.0 in Standard and −0.1 in Classic; Dmg/G +0.2 and +0.4.
- **Cat Leap is unchanged:** Cat 58 → 59 % and 57 → 57 %; Leap Points +1 and +0. A leap now lets a
  Skeleton go until Cat lands; before, it sent the Skeleton to heaven.
- The trained network (`src/engine/ai/trainedWeights.json`) was not retrained for either run.
- Because the ball speed changed between the runs, these deltas can't be split between the two changes.
  Splitting them would take a third run of the round-2 code with `SKELLY_BALL_SPEED 11`.

### Raw output (`npm run skills`, round-2 before)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 2812.6s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    17.8   29.2      1.6   11%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    28.1   81.6      2.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.3   19.9      1.8   14%       ·       ·     ·
  Demzo         Ember Toss        +48  6         56% → 9%    26.0   42.1      1.6   14%       ·       ·     ·
  Cat           Hairball          +40  6        65% → 25%    21.7   39.1      1.8   14%       ·       ·     ·
  God's Knight  Sacred Sword      +39  5         49% → 9%    14.9   43.4      2.9   49%       ·       ·     ·
  Sun           Solar Orb         +29  5         34% → 5%    18.1   32.0      1.8   15%       ·       ·     ·
  Hentopius     Ink               +28  5         28% → 0%    40.3   15.3      0.4   12%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +3  2          3% → 0%    25.8   20.0      0.8   12%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +51  6        79% → 28%     9.2   13.6      1.5   19%       ·     7.0     ·
  Boar          Iron Hide              +39  6        81% → 43%     3.9      ·        ·     ·       ·       ·  46.6
  Cat           Yarnball               +38  7        65% → 28%    21.2   42.2      2.0   16%       ·       ·     ·
  God's Knight  Divine Aegis           +33  6        49% → 16%     4.0    4.9      1.2     ·       ·     8.8     ·
  Fastboy       Homing Ball            +25  6        56% → 31%     3.2   23.4      7.2   57%       ·       ·     ·
  Hentopius     Flick                  +24  5         28% → 4%     4.7   19.6      4.2     ·       ·     4.2     ·
  Demzo         Soul Siphon            +16  5        56% → 40%     4.1      ·        ·     ·       ·     4.1  21.3
  Sun           Solar Wind             +15  5        34% → 19%     3.1      ·        ·     ·       ·     5.0     ·
  Skelly Belly  Bone Wall               +3  2          3% → 0%     5.8    2.6      0.4    7%       ·    13.5     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +42  6        79% → 37%     2.9      ·        ·     ·       ·       ·  -15.1
  Demzo         Hellfire Firestorm     +41  6        56% → 15%     3.4   36.4     10.7   18%       ·     1.0      ·
  Boar          Rage                   +36  6        81% → 45%     2.9   65.6     22.3   57%       ·     2.1   27.7
  God's Knight  God's Hand             +34  6        49% → 15%     3.7   29.7      8.0   66%     5.1       ·      ·
  Cat           Cat Leap               +21  6        65% → 44%     3.0    3.5      1.2   43%     2.3     1.3    2.7
  Sun           Sunray                 +21  6        34% → 13%     2.3   41.3     17.9   89%       ·       ·      ·
  Fastboy       Speed of Sound         +21  7        56% → 35%     1.6   40.8     25.1   54%       ·       ·      ·
  Hentopius     Tentacle Slap          +19  5         28% → 9%     2.8   26.9      9.5   67%       ·       ·      ·
  Skelly Belly  Requiem                 -5  3          3% → 8%     1.8   11.0      6.2   51%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +75  5         79% → 4%    30.3   10.9      0.4    2%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         64% → 1%    18.2    9.4      0.5    5%       ·       ·     ·
  Witch         Hex Bolt          +54  6         54% → 0%    58.0   64.9      1.1   10%       ·       ·     ·
  God's Knight  Sacred Sword      +36  6        73% → 36%    20.6   43.4      2.1   42%       ·       ·     ·
  Cat           Hairball          +35  6        50% → 15%    47.1   24.7      0.5    5%       ·       ·     ·
  Demzo         Ember Toss        +31  6        49% → 18%    46.3   28.0      0.6    5%       ·       ·     ·
  Hentopius     Ink               +30  5         30% → 0%    68.1    8.1      0.1    5%       ·       ·     ·
  Sun           Solar Orb         +26  6        36% → 10%    30.3   15.5      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +16  4         16% → 0%    41.2   19.9      0.5    8%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +44  6        54% → 10%    19.1   21.9      1.1   14%       ·    14.1     ·
  Boar          Iron Hide              +39  7        79% → 39%     5.8      ·        ·     ·       ·       ·  63.3
  Demzo         Soul Siphon            +34  6        49% → 16%     7.3      ·        ·     ·       ·     7.3  39.4
  Cat           Yarnball               +31  6        50% → 19%    46.8   27.8      0.6    5%       ·       ·     ·
  God's Knight  Divine Aegis           +31  6        73% → 41%     5.7    4.6      0.8     ·       ·    12.2     ·
  Hentopius     Flick                  +28  5         30% → 3%     7.9   11.2      1.4     ·       ·     7.5     ·
  Sun           Solar Wind             +21  5        36% → 15%     4.8      ·        ·     ·       ·     8.7     ·
  Fastboy       Homing Ball            +15  6        64% → 49%     5.2   26.4      5.0   43%       ·       ·     ·
  Skelly Belly  Bone Wall              +14  4         16% → 1%     9.2    4.3      0.5    8%       ·    18.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Boar          Rage                   +48  7        79% → 31%     5.0   75.5     15.1   32%       ·     3.7   32.2
  God's Knight  God's Hand             +46  6        73% → 26%     6.0   39.6      6.6   55%     6.4       ·      ·
  Witch         Ritual                 +42  7        54% → 12%     5.9      ·        ·     ·       ·       ·  -32.5
  Demzo         Hellfire Firestorm     +41  6         49% → 9%     6.4   31.4      4.9   14%       ·     1.2      ·
  Cat           Cat Leap               +39  6        50% → 11%     8.4   13.0      1.5   52%     8.1     3.1    6.3
  Sun           Sunray                 +30  7         36% → 6%     4.2   51.8     12.4   71%       ·       ·      ·
  Fastboy       Speed of Sound         +28  7        64% → 36%     2.9   54.8     18.7   39%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  6         30% → 9%     5.4   39.0      7.2   54%       ·       ·      ·
  Skelly Belly  Requiem                 +3  4        16% → 13%     3.0   14.4      4.8   45%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +69  5         71% → 3%    30.8    4.2      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +41  5         44% → 4%    27.0   43.1      1.6   36%       ·       ·     ·
  Hentopius     Ink               +39  6        56% → 18%    79.8    7.5      0.1    4%       ·       ·     ·
  Cat           Hairball          +28  7        61% → 33%    56.8   11.3      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +28  6        39% → 11%    34.5    3.2      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +28  5         37% → 9%    48.2   19.5      0.4    7%       ·       ·     ·
  Demzo         Ember Toss        +27  6        59% → 32%    55.5   14.4      0.3    2%       ·       ·     ·
  Sun           Solar Orb         +24  6        59% → 35%    34.8    8.7      0.2    2%       ·       ·     ·
  Witch         Hex Bolt          +23  5         23% → 0%    75.7   51.9      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Hentopius     Flick                  +43  6        56% → 13%     8.7    9.8      1.1     ·       ·     8.4     ·
  Demzo         Soul Siphon            +39  6        59% → 20%     7.5      ·        ·     ·       ·     7.5  37.5
  Cat           Yarnball               +33  7        61% → 29%    56.6    7.5      0.1    1%       ·       ·     ·
  God's Knight  Divine Aegis           +33  5        44% → 12%     7.7    3.3      0.4     ·       ·    18.5     ·
  Fastboy       Homing Ball            +31  6        71% → 40%     8.8   23.4      2.7   30%       ·       ·     ·
  Boar          Iron Hide              +20  5        39% → 19%     5.3      ·        ·     ·       ·       ·  58.2
  Sun           Solar Wind             +18  6        59% → 41%     5.4      ·        ·     ·       ·    10.6     ·
  Skelly Belly  Bone Wall              +18  6        37% → 19%    10.5    6.3      0.6   10%       ·    21.1     ·
  Witch         Summon Mr. Eyeball     +11  6        23% → 13%    24.9   14.8      0.6    8%       ·    18.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +58  6         61% → 3%     9.8   24.0      2.5   62%    13.9     3.1    4.8
  Fastboy       Speed of Sound         +48  6        71% → 24%     5.0   57.9     11.6   24%       ·       ·      ·
  Hentopius     Tentacle Slap          +40  6        56% → 16%     5.9   43.1      7.3   59%       ·       ·      ·
  Sun           Sunray                 +39  6        59% → 20%     5.0   63.5     12.7   60%       ·       ·      ·
  Demzo         Hellfire Firestorm     +31  6        59% → 28%     7.2   16.2      2.2    9%       ·     1.1      ·
  Witch         Ritual                 +18  5         23% → 5%     7.4      ·        ·     ·       ·       ·  -44.7
  Boar          Rage                    +7  5        39% → 33%     5.5   24.0      4.4    8%       ·     3.6   15.1
  God's Knight  God's Hand              +0  5        44% → 44%     6.4    5.0      0.8    6%     0.8       ·      ·
  Skelly Belly  Requiem                 -9  5        37% → 46%     3.5   14.7      4.2   38%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +68  5         68% → 0%    68.3   75.2      1.1    9%       ·       ·     ·
  God's Knight  Sacred Sword      +40  6         45% → 5%    27.5   43.9      1.6   36%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +34  5        46% → 12%    47.8   14.8      0.3    6%       ·       ·     ·
  Fastboy       Dash Ball         +31  5         31% → 0%    33.5    2.6      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +27  6        71% → 44%    25.5    6.3      0.2    2%       ·       ·     ·
  Hentopius     Ink               +25  5        54% → 29%    80.4    9.0      0.1    5%       ·       ·     ·
  Cat           Hairball          +24  6        57% → 34%    54.8    4.9      0.1    1%       ·       ·     ·
  Demzo         Ember Toss        +23  6        51% → 29%    52.4   10.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +14  5        26% → 13%    33.1    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +46  7        68% → 21%    22.4   12.1      0.5    8%       ·    15.2     ·
  Demzo         Soul Siphon            +34  5        51% → 17%     6.6      ·        ·     ·       ·     6.6  34.0
  God's Knight  Divine Aegis           +29  6        45% → 16%     7.9    1.8      0.2     ·       ·    18.7     ·
  Skelly Belly  Bone Wall              +28  5        46% → 18%    10.4    7.4      0.7   13%       ·    20.8     ·
  Hentopius     Flick                  +27  5        54% → 28%     8.7   14.1      1.6     ·       ·     8.3     ·
  Cat           Yarnball               +19  6        57% → 39%    54.7    4.9      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +18  4         26% → 9%     4.9      ·        ·     ·       ·       ·  55.6
  Fastboy       Homing Ball            +16  6        31% → 15%     9.4   12.2      1.3   19%       ·       ·     ·
  Sun           Solar Wind              +9  6        71% → 63%     4.1      ·        ·     ·       ·     7.2     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +61  6         68% → 7%     6.8      ·        ·     ·       ·       ·  -41.7
  Sun           Sunray                 +52  6        71% → 19%     3.9   77.7     20.0   65%       ·       ·      ·
  Cat           Cat Leap               +46  6        57% → 12%     9.7   25.4      2.6   65%    14.6     2.2    3.7
  Demzo         Hellfire Firestorm     +23  6        51% → 28%     6.7   20.4      3.0   14%       ·     0.9      ·
  Hentopius     Tentacle Slap          +21  7        54% → 34%     5.6   36.0      6.5   55%       ·       ·      ·
  Fastboy       Speed of Sound         +14  5        31% → 17%     5.1   34.2      6.7   16%       ·       ·      ·
  Skelly Belly  Requiem                 +9  5        46% → 36%     3.3   15.2      4.6   42%       ·       ·      ·
  Boar          Rage                    +9  4        26% → 18%     5.4    8.6      1.6    4%       ·     4.2   13.8
  God's Knight  God's Hand              +3  6        45% → 42%     6.3    1.3      0.2    2%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +56  3         56% → 0%    57.6   68.4      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +55  3         56% → 1%    23.4    9.0      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +50  3         56% → 7%    28.9   10.9      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +39  3        53% → 14%    22.5   43.5      1.9   40%       ·       ·     ·
  Demzo         Ember Toss        +32  3        54% → 22%    45.0   23.7      0.5    4%       ·       ·     ·
  Cat           Hairball          +32  3        58% → 27%    45.1   20.0      0.4    4%       ·       ·     ·
  Hentopius     Ink               +30  3        42% → 12%    67.1   10.0      0.1    6%       ·       ·     ·
  Sun           Solar Orb         +26  3        50% → 24%    27.2   15.6      0.6    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +20  2         25% → 5%    40.7   18.5      0.5    8%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +38  3        56% → 18%    18.9   15.6      0.8   10%       ·    13.6     ·
  God's Knight  Divine Aegis           +31  3        53% → 21%     6.3    3.6      0.6     ·       ·    14.6     ·
  Demzo         Soul Siphon            +31  3        54% → 23%     6.4      ·        ·     ·       ·     6.4  33.0
  Hentopius     Flick                  +30  3        42% → 12%     7.5   13.7      1.8     ·       ·     7.1     ·
  Cat           Yarnball               +30  3        58% → 28%    44.8   20.6      0.5    4%       ·       ·     ·
  Boar          Iron Hide              +29  3        56% → 28%     5.0      ·        ·     ·       ·       ·  55.9
  Fastboy       Homing Ball            +22  3        56% → 34%     6.7   21.4      3.2   32%       ·       ·     ·
  Sun           Solar Wind             +16  3        50% → 34%     4.3      ·        ·     ·       ·     7.9     ·
  Skelly Belly  Bone Wall              +16  2        25% → 10%     8.9    5.1      0.6   10%       ·    18.6     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +41  3        58% → 17%     7.7   16.5      2.1   58%     9.7     2.4    4.4
  Witch         Ritual                 +41  3        56% → 15%     5.8      ·        ·     ·       ·       ·  -33.5
  Sun           Sunray                 +35  3        50% → 15%     3.8   58.6     15.2   69%       ·       ·      ·
  Demzo         Hellfire Firestorm     +34  3        54% → 20%     5.9   26.1      4.4   13%       ·     1.1      ·
  Fastboy       Speed of Sound         +28  3        56% → 28%     3.7   46.9     12.8   28%       ·       ·      ·
  Hentopius     Tentacle Slap          +25  3        42% → 17%     4.9   36.3      7.4   57%       ·       ·      ·
  Boar          Rage                   +25  3        56% → 31%     4.7   43.4      9.2   18%       ·     3.4   22.2
  God's Knight  God's Hand             +21  3        53% → 32%     5.6   18.9      3.4   28%     3.1       ·      ·
  Skelly Belly  Requiem                 -0  2        25% → 26%     2.9   13.8      4.8   43%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +54     +23      +68  +56
  Fastboy · Dash Ball (Q)             +56     +63     +69      +31  +55
  Boar · Mud Throw (Q)                +81     +75     +28      +14  +50
  Cat · Cat Leap (E)                  +21     +39     +58      +46  +41
  Witch · Ritual (E)                  +42     +42     +18      +61  +41
  God's Knight · Sacred Sword (Q)     +39     +36     +41      +40  +39
  Witch · Summon Mr. Eyeball (W)      +51     +44     +11      +46  +38
  Sun · Sunray (E)                    +21     +30     +39      +52  +35
  Demzo · Hellfire Firestorm (E)      +41     +41     +31      +23  +34
  Demzo · Ember Toss (Q)              +48     +31     +27      +23  +32
  Cat · Hairball (Q)                  +40     +35     +28      +24  +32
  God's Knight · Divine Aegis (W)     +33     +31     +33      +29  +31
  Demzo · Soul Siphon (W)             +16     +34     +39      +34  +31
  Hentopius · Ink (Q)                 +28     +30     +39      +25  +30
  Hentopius · Flick (W)               +24     +28     +43      +27  +30
  Cat · Yarnball (W)                  +38     +31     +33      +19  +30
  Boar · Iron Hide (W)                +39     +39     +20      +18  +29
  Fastboy · Speed of Sound (E)        +21     +28     +48      +14  +28
  Sun · Solar Orb (Q)                 +29     +26     +24      +27  +26
  Hentopius · Tentacle Slap (E)       +19     +21     +40      +21  +25
  Boar · Rage (E)                     +36     +48      +7       +9  +25
  Fastboy · Homing Ball (W)           +25     +15     +31      +16  +22
  God's Knight · God's Hand (E)       +34     +46      +0       +3  +21
  Skelly Belly · Skeleton Ball (Q)     +3     +16     +28      +34  +20
  Sun · Solar Wind (W)                +15     +21     +18       +9  +16
  Skelly Belly · Bone Wall (W)         +3     +14     +18      +28  +16
  Skelly Belly · Requiem (E)           -5      +3      -9       +9   -0

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      13.5    18.8    21.1     20.8  18.6
  God's Knight · Divine Aegis (W)    8.8    12.2    18.5     18.7  14.6
  Witch · Summon Mr. Eyeball (W)     7.0    14.1    18.3     15.2  13.6
  Sun · Solar Wind (W)               5.0     8.7    10.6      7.2   7.9
  Hentopius · Flick (W)              4.2     7.5     8.4      8.3   7.1
  Demzo · Soul Siphon (W)            4.1     7.3     7.5      6.6   6.4
  Boar · Rage (E)                    2.1     3.7     3.6      4.2   3.4
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     1.0     1.2     1.1      0.9   1.1

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    22.5   81.8      3.6   30%       ·       ·     ·
  God's Knight  Sacred Sword      +65  5         66% → 1%    16.8   55.8      3.3   44%       ·       ·     ·
  Demzo         Ember Toss        +56  6         57% → 1%    19.0   46.9      2.5   22%       ·       ·     ·
  Hentopius     Ink               +50  6         50% → 0%    36.6   25.3      0.7   18%       ·       ·     ·
  Boar          Mud Throw         +48  6         48% → 0%    15.8   21.8      1.4   10%       ·       ·     ·
  Cat           Hairball          +38  6        61% → 24%    19.4   41.9      2.2   19%       ·       ·     ·
  Sun           Solar Orb         +36  5         39% → 3%    15.3   26.4      1.7   18%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.6   12.2      1.6   14%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +13  4         15% → 2%    27.9   26.5      0.9   14%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +45  6        66% → 21%     3.4    7.7      2.3     ·       ·     5.9     ·
  Witch         Summon Mr. Eyeball     +35  6        79% → 44%     6.2   10.9      1.8   23%       ·     4.5     ·
  Cat           Yarnball               +31  7        61% → 30%    28.8   40.4      1.4   11%       ·       ·     ·
  Boar          Iron Hide              +24  6        48% → 24%     4.8      ·        ·     ·       ·       ·  55.9
  Sun           Solar Wind             +21  6        39% → 18%     3.4      ·        ·     ·       ·     5.3     ·
  Hentopius     Flick                  +14  6        50% → 36%     5.0   28.0      5.6     ·       ·     4.4     ·
  Skelly Belly  Bone Wall              +14  4         15% → 1%     6.1    3.3      0.5    9%       ·    12.9     ·
  Fastboy       Homing Ball            +11  5        35% → 24%     3.1   14.9      4.9   38%       ·       ·     ·
  Demzo         Soul Siphon             +9  4        57% → 49%     1.5      ·        ·     ·       ·     1.5   9.7

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +63  5        79% → 16%     2.8      ·        ·     ·       ·       ·  -12.4
  Demzo         Hellfire Firestorm     +54  6         57% → 4%     3.7   35.6      9.5   23%       ·     0.9      ·
  Cat           Cat Leap               +42  6        61% → 19%     3.6    2.1      0.6   23%     1.4     1.3    3.2
  God's Knight  God's Hand             +34  6        66% → 33%     5.1   22.1      4.3   36%     4.0       ·      ·
  Sun           Sunray                 +31  6         39% → 8%     2.9   50.0     17.4   80%       ·       ·      ·
  Fastboy       Speed of Sound         +10  7        35% → 25%     1.9   45.0     23.1   62%       ·       ·      ·
  Boar          Rage                    +8  7        48% → 40%     3.8   51.6     13.5   46%       ·     2.7   42.2
  Skelly Belly  Requiem                 +7  4         15% → 8%     1.8   16.9      9.4   62%       ·       ·      ·
  Hentopius     Tentacle Slap           +3  5        50% → 48%     2.2   20.2      9.2   73%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +92  3         94% → 3%    39.8   80.2      2.0   18%       ·       ·     ·
  Fastboy       Dash Ball         +54  6         54% → 0%    13.9    2.6      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +53  6         57% → 4%    22.1    7.4      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +31  7        54% → 23%    24.5   29.6      1.2   22%       ·       ·     ·
  Sun           Solar Orb         +30  6         36% → 6%    25.0    6.4      0.3    3%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +29  5         29% → 0%    41.7   12.3      0.3    6%       ·       ·     ·
  Demzo         Ember Toss        +29  7        51% → 23%    32.4   25.8      0.8    7%       ·       ·     ·
  Hentopius     Ink               +18  6        33% → 15%    61.7    8.0      0.1    5%       ·       ·     ·
  Cat           Hairball          +15  7        40% → 25%    36.9   24.0      0.6    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +51  6        94% → 44%    13.8   18.9      1.4   15%       ·     8.4     ·
  God's Knight  Divine Aegis           +43  6        54% → 11%     6.2   10.1      1.6     ·       ·    12.5     ·
  Demzo         Soul Siphon            +36  6        51% → 16%     3.9      ·        ·     ·       ·     3.9  21.3
  Boar          Iron Hide              +29  6        57% → 28%     5.2      ·        ·     ·       ·       ·  57.6
  Cat           Yarnball               +27  6        40% → 13%    50.4   18.3      0.4    3%       ·       ·     ·
  Skelly Belly  Bone Wall              +27  5         29% → 3%     9.2    9.5      1.0   17%       ·    18.3     ·
  Hentopius     Flick                  +24  6         33% → 9%     8.2   22.9      2.8     ·       ·     7.7     ·
  Sun           Solar Wind             +12  6        36% → 24%     5.2      ·        ·     ·       ·     8.6     ·
  Fastboy       Homing Ball             +9  7        54% → 45%     6.0   17.4      2.9   25%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +83  4        94% → 12%     4.8      ·        ·     ·       ·       ·  -26.0
  Fastboy       Speed of Sound         +38  6        54% → 16%     3.6   61.0     16.8   45%       ·       ·      ·
  Cat           Cat Leap               +36  6         40% → 4%     8.8    9.3      1.1   37%     5.8     2.9    6.2
  Demzo         Hellfire Firestorm     +36  6        51% → 15%     6.8   23.2      3.4   13%       ·     1.2      ·
  Sun           Sunray                 +31  6         36% → 5%     4.8   55.3     11.6   64%       ·       ·      ·
  Boar          Rage                   +26  7        57% → 31%     5.3   53.4     10.0   29%       ·     4.0   29.9
  Hentopius     Tentacle Slap          +22  6        33% → 11%     4.1   26.2      6.4   60%       ·       ·      ·
  God's Knight  God's Hand             +14  6        54% → 40%     7.5   22.5      3.0   24%     3.8       ·      ·
  Skelly Belly  Requiem                 +9  4        29% → 21%     3.0   15.1      5.1   46%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +44  6         48% → 4%    23.5    0.6      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +40  6         40% → 0%    69.5   62.4      0.9    7%       ·       ·     ·
  God's Knight  Sacred Sword      +31  6        54% → 23%    25.4   20.7      0.8   18%       ·       ·     ·
  Boar          Mud Throw         +30  7        48% → 18%    23.1    0.6      0.0    0%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +30  6        45% → 15%    45.5    8.6      0.2    4%       ·       ·     ·
  Cat           Hairball          +26  7        54% → 28%    45.2    6.8      0.1    1%       ·       ·     ·
  Hentopius     Ink               +15  7        56% → 41%    72.4    6.0      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +8  7        59% → 52%    30.4    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -7  5        46% → 53%    39.6    3.0      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +42  7        54% → 12%     7.5    8.0      1.1     ·       ·    16.0     ·
  Cat           Yarnball               +32  6        54% → 22%    56.5    5.4      0.1    1%       ·       ·     ·
  Hentopius     Flick                  +31  7        56% → 24%     9.2   18.6      2.0     ·       ·     9.2     ·
  Skelly Belly  Bone Wall              +31  6        45% → 14%     9.9    8.2      0.8   14%       ·    19.2     ·
  Boar          Iron Hide              +29  6        48% → 19%     4.1      ·        ·     ·       ·       ·  46.2
  Demzo         Soul Siphon            +25  5        46% → 21%     4.2      ·        ·     ·       ·     4.2  17.6
  Witch         Summon Mr. Eyeball     +23  6        40% → 18%    25.0   12.0      0.5    7%       ·    16.9     ·
  Fastboy       Homing Ball            +16  6        48% → 33%     9.3   13.8      1.5   16%       ·       ·     ·
  Sun           Solar Wind             +15  6        59% → 44%     5.5      ·        ·     ·       ·    10.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +49  6         54% → 4%    10.5   20.6      2.0   51%    11.8     2.0    4.0
  Sun           Sunray                 +48  6        59% → 12%     5.3   63.3     11.8   47%       ·       ·      ·
  Fastboy       Speed of Sound         +38  6        48% → 10%     5.2   49.6      9.5   24%       ·       ·      ·
  Witch         Ritual                 +38  6         40% → 2%     7.7      ·        ·     ·       ·       ·  -46.3
  Hentopius     Tentacle Slap          +37  7        56% → 19%     4.9   30.0      6.1   56%       ·       ·      ·
  Demzo         Hellfire Firestorm     +31  5        46% → 15%     7.3   17.0      2.3   10%       ·     0.3      ·
  Boar          Rage                   +16  6        48% → 33%     5.5   25.3      4.6   14%       ·     3.6   18.3
  God's Knight  God's Hand             +14  8        54% → 39%     7.9   11.9      1.5   12%     2.1       ·      ·
  Skelly Belly  Requiem                +14  5        45% → 31%     3.4   18.6      5.5   46%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Cat           Hairball          +41  6        73% → 33%    45.7    5.8      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +31  6        57% → 26%    45.9    9.3      0.2    4%       ·       ·     ·
  Witch         Hex Bolt          +30  5         30% → 0%    72.8   55.1      0.8    6%       ·       ·     ·
  Fastboy       Dash Ball         +28  6         36% → 8%    25.2    1.5      0.1    0%       ·       ·     ·
  God's Knight  Sacred Sword      +21  5         30% → 9%    24.8   18.4      0.7   17%       ·       ·     ·
  Demzo         Ember Toss        +20  5        73% → 53%    40.5    3.6      0.1    1%       ·       ·     ·
  Hentopius     Ink               +11  6        56% → 45%    72.5    5.0      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +1  5        29% → 29%    23.3    0.4      0.0    0%       ·       ·     ·
  Sun           Solar Orb          -1  6        66% → 67%    29.1    0.6      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +50  6        73% → 23%     4.6      ·        ·     ·       ·     4.6  19.4
  Cat           Yarnball               +38  5        73% → 36%    55.5    4.3      0.1    1%       ·       ·     ·
  Skelly Belly  Bone Wall              +38  6        57% → 20%    10.1   10.6      1.0   18%       ·    19.6     ·
  Hentopius     Flick                  +34  6        56% → 22%     9.3   13.0      1.4     ·       ·     9.8     ·
  Witch         Summon Mr. Eyeball     +28  5         30% → 3%    26.1   11.7      0.4    7%       ·    18.5     ·
  Boar          Iron Hide              +27  5         29% → 3%     4.1      ·        ·     ·       ·       ·  46.0
  God's Knight  Divine Aegis           +19  5        30% → 11%     7.7    3.1      0.4     ·       ·    17.0     ·
  Sun           Solar Wind             +11  6        66% → 55%     5.1      ·        ·     ·       ·     9.7     ·
  Fastboy       Homing Ball             +6  6        36% → 29%    10.1    9.4      0.9   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +60  5        73% → 13%    10.1   26.2      2.6   60%    15.0     1.3    3.5
  Demzo         Hellfire Firestorm     +47  5        73% → 26%     7.5   18.4      2.5   10%       ·     0.5      ·
  Sun           Sunray                 +45  6        66% → 21%     5.0   65.4     12.9   42%       ·       ·      ·
  Hentopius     Tentacle Slap          +26  7        56% → 30%     4.0   23.8      5.9   58%       ·       ·      ·
  Witch         Ritual                 +24  6         30% → 6%     8.0      ·        ·     ·       ·       ·  -48.2
  Fastboy       Speed of Sound         +22  6        36% → 14%     5.6   40.3      7.2   17%       ·       ·      ·
  Skelly Belly  Requiem                +18  6        57% → 40%     3.4   19.9      6.0   45%       ·       ·      ·
  Boar          Rage                    -3  5        29% → 33%     5.5    6.2      1.1    5%       ·     4.2   10.9
  God's Knight  God's Hand              -6  5        30% → 36%     7.6    0.6      0.1    1%     0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +60  3         61% → 1%    51.1   69.9      1.4   11%       ·       ·     ·
  Fastboy       Dash Ball         +40  3         43% → 3%    17.6    4.2      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +37  3        51% → 14%    22.9   31.1      1.4   23%       ·       ·     ·
  Boar          Mud Throw         +33  3        46% → 13%    21.1    7.5      0.4    2%       ·       ·     ·
  Cat           Hairball          +30  3        57% → 27%    36.8   19.6      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +26  3        37% → 11%    40.2   14.2      0.4    6%       ·       ·     ·
  Demzo         Ember Toss        +25  3        57% → 32%    32.9   19.8      0.6    5%       ·       ·     ·
  Hentopius     Ink               +23  3        49% → 25%    60.8   11.1      0.2    6%       ·       ·     ·
  Sun           Solar Orb         +18  3        50% → 32%    24.9    8.4      0.3    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +37  3        51% → 14%     6.2    7.2      1.2     ·       ·    12.9     ·
  Witch         Summon Mr. Eyeball     +34  3        61% → 27%    17.8   13.4      0.8    9%       ·    12.1     ·
  Cat           Yarnball               +32  3        57% → 25%    47.8   17.1      0.4    3%       ·       ·     ·
  Demzo         Soul Siphon            +30  3        57% → 27%     3.5      ·        ·     ·       ·     3.5  17.0
  Boar          Iron Hide              +27  3        46% → 18%     4.6      ·        ·     ·       ·       ·  51.4
  Skelly Belly  Bone Wall              +27  3        37% → 10%     8.8    7.9      0.9   15%       ·    17.5     ·
  Hentopius     Flick                  +26  3        49% → 23%     7.9   20.6      2.6     ·       ·     7.8     ·
  Sun           Solar Wind             +15  3        50% → 35%     4.8      ·        ·     ·       ·     8.6     ·
  Fastboy       Homing Ball            +10  3        43% → 33%     7.1   13.9      2.0   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +52  3         61% → 9%     5.8      ·        ·     ·       ·       ·  -33.2
  Cat           Cat Leap               +47  3        57% → 10%     8.3   14.5      1.8   47%     8.5     1.8    4.2
  Demzo         Hellfire Firestorm     +42  3        57% → 15%     6.3   23.6      3.7   13%       ·     0.7      ·
  Sun           Sunray                 +39  3        50% → 11%     4.5   58.5     13.0   56%       ·       ·      ·
  Fastboy       Speed of Sound         +27  3        43% → 16%     4.1   49.0     12.0   30%       ·       ·      ·
  Hentopius     Tentacle Slap          +22  3        49% → 27%     3.8   25.0      6.6   60%       ·       ·      ·
  God's Knight  God's Hand             +14  3        51% → 37%     7.0   14.3      2.0   17%     2.5       ·      ·
  Skelly Belly  Requiem                +12  2        37% → 25%     2.9   17.6      6.1   48%       ·       ·      ·
  Boar          Rage                   +12  3        46% → 34%     5.0   34.1      6.8   21%       ·     3.6   25.3

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +92     +40      +30  +60
  Witch · Ritual (E)                  +63     +83     +38      +24  +52
  Cat · Cat Leap (E)                  +42     +36     +49      +60  +47
  Demzo · Hellfire Firestorm (E)      +54     +36     +31      +47  +42
  Fastboy · Dash Ball (Q)             +35     +54     +44      +28  +40
  Sun · Sunray (E)                    +31     +31     +48      +45  +39
  God's Knight · Sacred Sword (Q)     +65     +31     +31      +21  +37
  God's Knight · Divine Aegis (W)     +45     +43     +42      +19  +37
  Witch · Summon Mr. Eyeball (W)      +35     +51     +23      +28  +34
  Boar · Mud Throw (Q)                +48     +53     +30       +1  +33
  Cat · Yarnball (W)                  +31     +27     +32      +38  +32
  Cat · Hairball (Q)                  +38     +15     +26      +41  +30
  Demzo · Soul Siphon (W)              +9     +36     +25      +50  +30
  Boar · Iron Hide (W)                +24     +29     +29      +27  +27
  Skelly Belly · Bone Wall (W)        +14     +27     +31      +38  +27
  Fastboy · Speed of Sound (E)        +10     +38     +38      +22  +27
  Skelly Belly · Skeleton Ball (Q)    +13     +29     +30      +31  +26
  Hentopius · Flick (W)               +14     +24     +31      +34  +26
  Demzo · Ember Toss (Q)              +56     +29      -7      +20  +25
  Hentopius · Ink (Q)                 +50     +18     +15      +11  +23
  Hentopius · Tentacle Slap (E)        +3     +22     +37      +26  +22
  Sun · Solar Orb (Q)                 +36     +30      +8       -1  +18
  Sun · Solar Wind (W)                +21     +12     +15      +11  +15
  God's Knight · God's Hand (E)       +34     +14     +14       -6  +14
  Skelly Belly · Requiem (E)           +7      +9     +14      +18  +12
  Boar · Rage (E)                      +8     +26     +16       -3  +12
  Fastboy · Homing Ball (W)           +11      +9     +16       +6  +10

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      12.9    18.3    19.2     19.6  17.5
  God's Knight · Divine Aegis (W)    5.9    12.5    16.0     17.0  12.9
  Witch · Summon Mr. Eyeball (W)     4.5     8.4    16.9     18.5  12.1
  Sun · Solar Wind (W)               5.3     8.6    10.8      9.7   8.6
  Hentopius · Flick (W)              4.4     7.7     9.2      9.8   7.8
  Boar · Rage (E)                    2.7     4.0     3.6      4.2   3.6
  Demzo · Soul Siphon (W)            1.5     3.9     4.2      4.6   3.5
  Cat · Cat Leap (E)                 1.3     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     0.9     1.2     0.3      0.5   0.7

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 2812.6s.
```

### Raw output (`npm run skills`, round-2 after)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1482.9s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    17.9   28.5      1.6   11%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    28.4   81.3      2.9   23%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.5   18.7      1.6   14%       ·       ·     ·
  Demzo         Ember Toss        +49  6         55% → 6%    25.1   41.2      1.6   14%       ·       ·     ·
  God's Knight  Sacred Sword      +44  6         49% → 5%    15.2   44.0      2.9   48%       ·       ·     ·
  Cat           Hairball          +41  6        65% → 24%    22.2   39.8      1.8   14%       ·       ·     ·
  Sun           Solar Orb         +29  5         34% → 5%    18.9   31.3      1.6   14%       ·       ·     ·
  Hentopius     Ink               +25  5         25% → 0%    39.5   15.9      0.4   12%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +6  3          6% → 0%    26.9   22.1      0.8   12%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +51  6        79% → 28%     9.3   13.9      1.5   19%       ·     7.0     ·
  Boar          Iron Hide              +40  6        81% → 41%     4.0      ·        ·     ·       ·       ·  47.1
  Cat           Yarnball               +35  7        65% → 30%    21.8   41.4      1.9   16%       ·       ·     ·
  God's Knight  Divine Aegis           +33  6        49% → 16%     4.1    4.9      1.2     ·       ·     8.9     ·
  Fastboy       Homing Ball            +25  6        56% → 31%     3.3   24.7      7.5   59%       ·       ·     ·
  Hentopius     Flick                  +18  5         25% → 8%     4.7   19.8      4.2     ·       ·     4.3     ·
  Sun           Solar Wind             +16  5        34% → 18%     3.2      ·        ·     ·       ·     5.7     ·
  Demzo         Soul Siphon            +15  6        55% → 40%     4.0      ·        ·     ·       ·     4.0  20.6
  Skelly Belly  Bone Wall               +6  3          6% → 0%     5.9    1.7      0.3    5%       ·    12.0     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +43  6        55% → 13%     3.3   37.1     11.2   19%       ·     0.9      ·
  Witch         Ritual                 +40  6        79% → 39%     2.9      ·        ·     ·       ·       ·  -15.1
  Boar          Rage                   +35  6        81% → 46%     3.0   66.3     22.4   58%       ·     2.1   27.9
  God's Knight  God's Hand             +33  6        49% → 16%     3.8   29.1      7.6   64%     5.0       ·      ·
  Cat           Cat Leap               +21  6        65% → 44%     3.1    3.7      1.2   46%     2.4     1.3    2.8
  Sun           Sunray                 +21  6        34% → 13%     2.4   42.0     17.5   89%       ·       ·      ·
  Fastboy       Speed of Sound         +20  7        56% → 36%     1.6   40.7     25.2   54%       ·       ·      ·
  Hentopius     Tentacle Slap          +16  5         25% → 9%     2.8   26.8      9.5   67%       ·       ·      ·
  Skelly Belly  Requiem                 +5  2          6% → 1%     1.8   13.1      7.3   58%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +74  5         78% → 4%    30.0   11.0      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         64% → 1%    18.2    9.4      0.5    5%       ·       ·     ·
  Witch         Hex Bolt          +56  6         56% → 0%    57.5   65.9      1.1   11%       ·       ·     ·
  God's Knight  Sacred Sword      +41  6        71% → 30%    20.7   45.0      2.2   42%       ·       ·     ·
  Cat           Hairball          +36  6        51% → 15%    47.0   24.5      0.5    5%       ·       ·     ·
  Hentopius     Ink               +33  5         33% → 0%    68.1    8.8      0.1    5%       ·       ·     ·
  Demzo         Ember Toss        +29  7        47% → 18%    46.2   27.9      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +26  6        38% → 11%    29.3   15.7      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +13  4         13% → 0%    39.0   20.5      0.5    8%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +46  6        56% → 10%    18.9   21.8      1.2   14%       ·    14.1     ·
  Boar          Iron Hide              +39  7        78% → 38%     5.8      ·        ·     ·       ·       ·  63.0
  Cat           Yarnball               +35  6        51% → 16%    46.6   29.2      0.6    5%       ·       ·     ·
  God's Knight  Divine Aegis           +31  6        71% → 40%     5.6    4.6      0.8     ·       ·    12.0     ·
  Demzo         Soul Siphon            +28  6        47% → 19%     7.3      ·        ·     ·       ·     7.3  39.7
  Hentopius     Flick                  +28  5         33% → 5%     7.9   11.3      1.4     ·       ·     7.5     ·
  Sun           Solar Wind             +23  5        38% → 15%     4.6      ·        ·     ·       ·     8.3     ·
  Fastboy       Homing Ball            +15  6        64% → 49%     5.3   26.1      5.0   44%       ·       ·     ·
  Skelly Belly  Bone Wall              +11  4         13% → 2%     8.6    4.4      0.5    8%       ·    17.7     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Boar          Rage                   +47  7        78% → 31%     5.0   75.7     15.2   33%       ·     3.7   31.9
  Witch         Ritual                 +43  7        56% → 13%     5.8      ·        ·     ·       ·       ·  -32.8
  Cat           Cat Leap               +41  6        51% → 10%     8.3   13.1      1.6   54%     8.1     3.1    6.2
  God's Knight  God's Hand             +40  6        71% → 31%     6.0   38.0      6.4   54%     6.2       ·      ·
  Demzo         Hellfire Firestorm     +38  6         47% → 9%     6.4   31.2      4.9   13%       ·     1.1      ·
  Sun           Sunray                 +31  7         38% → 6%     4.0   51.6     12.8   71%       ·       ·      ·
  Fastboy       Speed of Sound         +28  7        64% → 36%     2.9   55.1     18.9   40%       ·       ·      ·
  Hentopius     Tentacle Slap          +24  6         33% → 9%     5.3   38.8      7.3   54%       ·       ·      ·
  Skelly Belly  Requiem                 -6  5        13% → 19%     2.9   14.3      4.9   46%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +71  5         73% → 1%    30.4    4.0      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +45  6         49% → 4%    27.0   43.6      1.6   35%       ·       ·     ·
  Hentopius     Ink               +35  6        53% → 18%    79.6    7.7      0.1    4%       ·       ·     ·
  Cat           Hairball          +31  7        60% → 29%    56.8   12.2      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +29  6        40% → 11%    34.5    3.2      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +29  6        41% → 12%    46.8   19.8      0.4    7%       ·       ·     ·
  Demzo         Ember Toss        +26  6        56% → 30%    55.4   14.4      0.3    2%       ·       ·     ·
  Witch         Hex Bolt          +26  5         26% → 0%    75.9   51.5      0.7    6%       ·       ·     ·
  Sun           Solar Orb         +18  6        54% → 36%    34.2    8.7      0.3    2%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Hentopius     Flick                  +39  6        53% → 14%     8.8    9.7      1.1     ·       ·     8.5     ·
  God's Knight  Divine Aegis           +37  5        49% → 12%     7.7    3.3      0.4     ·       ·    17.8     ·
  Demzo         Soul Siphon            +36  6        56% → 20%     7.5      ·        ·     ·       ·     7.5  37.4
  Cat           Yarnball               +29  7        60% → 31%    56.6    7.7      0.1    1%       ·       ·     ·
  Fastboy       Homing Ball            +29  6        73% → 44%     8.8   24.1      2.7   31%       ·       ·     ·
  Skelly Belly  Bone Wall              +23  7        41% → 18%    10.2    7.2      0.7   12%       ·    20.3     ·
  Boar          Iron Hide              +21  5        40% → 19%     5.3      ·        ·     ·       ·       ·  59.2
  Sun           Solar Wind             +14  7        54% → 39%     5.3      ·        ·     ·       ·    10.3     ·
  Witch         Summon Mr. Eyeball     +13  6        26% → 13%    25.0   16.2      0.6    8%       ·    17.9     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +56  6         60% → 4%     9.8   24.5      2.5   63%    14.2     3.1    4.8
  Fastboy       Speed of Sound         +50  6        73% → 23%     5.0   57.5     11.6   24%       ·       ·      ·
  Hentopius     Tentacle Slap          +36  6        53% → 16%     5.9   43.1      7.3   59%       ·       ·      ·
  Sun           Sunray                 +34  6        54% → 20%     4.9   61.1     12.5   59%       ·       ·      ·
  Demzo         Hellfire Firestorm     +29  6        56% → 28%     7.1   15.5      2.2    9%       ·     1.1      ·
  Witch         Ritual                 +20  5         26% → 6%     7.5      ·        ·     ·       ·       ·  -45.2
  Boar          Rage                    +8  5        40% → 33%     5.5   24.6      4.5    8%       ·     3.6   15.1
  Skelly Belly  Requiem                 +3  6        41% → 38%     3.5   17.3      5.0   41%       ·       ·      ·
  God's Knight  God's Hand              +3  5        49% → 46%     6.1    5.2      0.8    7%     0.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +69  5         69% → 0%    68.1   74.0      1.1    9%       ·       ·     ·
  God's Knight  Sacred Sword      +38  6         43% → 5%    27.5   43.4      1.6   35%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +34  6        45% → 11%    47.4   15.9      0.3    6%       ·       ·     ·
  Fastboy       Dash Ball         +33  5         33% → 0%    33.4    2.6      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +28  6        70% → 42%    25.6    6.3      0.2    2%       ·       ·     ·
  Hentopius     Ink               +26  5        54% → 28%    80.4    9.2      0.1    5%       ·       ·     ·
  Cat           Hairball          +25  6        59% → 34%    54.8    5.1      0.1    1%       ·       ·     ·
  Demzo         Ember Toss        +23  6        52% → 29%    52.4   10.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +14  5        26% → 12%    33.2    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +48  7        69% → 21%    22.3   12.5      0.6    8%       ·    15.3     ·
  Demzo         Soul Siphon            +35  5        52% → 17%     6.5      ·        ·     ·       ·     6.5  33.7
  Hentopius     Flick                  +31  5        54% → 24%     8.6   14.3      1.7     ·       ·     8.2     ·
  Skelly Belly  Bone Wall              +31  5        45% → 14%    10.3    7.7      0.7   12%       ·    20.4     ·
  God's Knight  Divine Aegis           +27  6        43% → 16%     7.9    1.8      0.2     ·       ·    18.6     ·
  Cat           Yarnball               +23  6        59% → 36%    54.7    5.4      0.1    1%       ·       ·     ·
  Fastboy       Homing Ball            +18  6        33% → 15%     9.4   12.0      1.3   19%       ·       ·     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.1      ·        ·     ·       ·       ·  57.6
  Sun           Solar Wind              +8  6        70% → 63%     4.1      ·        ·     ·       ·     7.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +62  6         69% → 7%     6.8      ·        ·     ·       ·       ·  -41.4
  Sun           Sunray                 +51  6        70% → 19%     3.9   77.1     19.8   64%       ·       ·      ·
  Cat           Cat Leap               +49  6        59% → 10%     9.7   25.0      2.6   65%    14.5     2.2    3.5
  Demzo         Hellfire Firestorm     +23  6        52% → 29%     6.7   20.8      3.1   14%       ·     0.9      ·
  Hentopius     Tentacle Slap          +21  7        54% → 34%     5.6   36.6      6.6   55%       ·       ·      ·
  Fastboy       Speed of Sound         +16  5        33% → 18%     5.1   34.3      6.7   16%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.4    8.6      1.6    4%       ·     4.2   14.4
  Skelly Belly  Requiem                 +5  5        45% → 40%     3.5   16.3      4.7   42%       ·       ·      ·
  God's Knight  God's Hand              +3  6        43% → 40%     5.9    1.0      0.2    1%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +57  3         57% → 0%    57.5   68.2      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +56  3         56% → 0%    23.4    8.7      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +50  3         56% → 7%    28.9   10.7      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +42  3        53% → 11%    22.6   44.0      1.9   39%       ·       ·     ·
  Cat           Hairball          +33  3        59% → 25%    45.2   20.4      0.5    4%       ·       ·     ·
  Demzo         Ember Toss        +32  3        53% → 21%    44.8   23.5      0.5    4%       ·       ·     ·
  Hentopius     Ink               +30  3        41% → 11%    66.9   10.4      0.2    6%       ·       ·     ·
  Sun           Solar Orb         +25  3        49% → 24%    27.0   15.5      0.6    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +20  2         26% → 6%    40.0   19.6      0.5    8%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +40  3        57% → 18%    18.9   16.1      0.9   11%       ·    13.6     ·
  God's Knight  Divine Aegis           +32  3        53% → 21%     6.3    3.6      0.6     ·       ·    14.3     ·
  Cat           Yarnball               +30  3        59% → 28%    44.9   20.9      0.5    4%       ·       ·     ·
  Boar          Iron Hide              +29  3        56% → 27%     5.1      ·        ·     ·       ·       ·  56.7
  Hentopius     Flick                  +29  3        41% → 13%     7.5   13.8      1.8     ·       ·     7.1     ·
  Demzo         Soul Siphon            +29  3        53% → 24%     6.3      ·        ·     ·       ·     6.3  32.9
  Fastboy       Homing Ball            +22  3        56% → 35%     6.7   21.7      3.2   32%       ·       ·     ·
  Skelly Belly  Bone Wall              +18  2         26% → 8%     8.8    5.3      0.6   10%       ·    17.6     ·
  Sun           Solar Wind             +15  3        49% → 34%     4.3      ·        ·     ·       ·     7.9     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +42  3        59% → 17%     7.7   16.6      2.1   59%     9.8     2.4    4.3
  Witch         Ritual                 +41  3        57% → 16%     5.8      ·        ·     ·       ·       ·  -33.6
  Sun           Sunray                 +34  3        49% → 15%     3.8   58.0     15.2   68%       ·       ·      ·
  Demzo         Hellfire Firestorm     +33  3        53% → 20%     5.9   26.1      4.5   13%       ·     1.0      ·
  Fastboy       Speed of Sound         +28  3        56% → 28%     3.6   46.9     12.9   28%       ·       ·      ·
  Boar          Rage                   +24  3        56% → 32%     4.7   43.8      9.3   19%       ·     3.4   22.3
  Hentopius     Tentacle Slap          +24  3        41% → 17%     4.9   36.3      7.4   58%       ·       ·      ·
  God's Knight  God's Hand             +19  3        53% → 33%     5.5   18.3      3.4   28%     3.1       ·      ·
  Skelly Belly  Requiem                 +2  2        26% → 24%     2.9   15.2      5.2   45%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +56     +26      +69  +57
  Fastboy · Dash Ball (Q)             +56     +63     +71      +33  +56
  Boar · Mud Throw (Q)                +81     +74     +29      +14  +50
  Cat · Cat Leap (E)                  +21     +41     +56      +49  +42
  God's Knight · Sacred Sword (Q)     +44     +41     +45      +38  +42
  Witch · Ritual (E)                  +40     +43     +20      +62  +41
  Witch · Summon Mr. Eyeball (W)      +51     +46     +13      +48  +40
  Sun · Sunray (E)                    +21     +31     +34      +51  +34
  Cat · Hairball (Q)                  +41     +36     +31      +25  +33
  Demzo · Hellfire Firestorm (E)      +43     +38     +29      +23  +33
  God's Knight · Divine Aegis (W)     +33     +31     +37      +27  +32
  Demzo · Ember Toss (Q)              +49     +29     +26      +23  +32
  Cat · Yarnball (W)                  +35     +35     +29      +23  +30
  Hentopius · Ink (Q)                 +25     +33     +35      +26  +30
  Boar · Iron Hide (W)                +40     +39     +21      +17  +29
  Hentopius · Flick (W)               +18     +28     +39      +31  +29
  Demzo · Soul Siphon (W)             +15     +28     +36      +35  +29
  Fastboy · Speed of Sound (E)        +20     +28     +50      +16  +28
  Sun · Solar Orb (Q)                 +29     +26     +18      +28  +25
  Boar · Rage (E)                     +35     +47      +8       +8  +24
  Hentopius · Tentacle Slap (E)       +16     +24     +36      +21  +24
  Fastboy · Homing Ball (W)           +25     +15     +29      +18  +22
  Skelly Belly · Skeleton Ball (Q)     +6     +13     +29      +34  +20
  God's Knight · God's Hand (E)       +33     +40      +3       +3  +19
  Skelly Belly · Bone Wall (W)         +6     +11     +23      +31  +18
  Sun · Solar Wind (W)                +16     +23     +14       +8  +15
  Skelly Belly · Requiem (E)           +5      -6      +3       +5   +2

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      12.0    17.7    20.3     20.4  17.6
  God's Knight · Divine Aegis (W)    8.9    12.0    17.8     18.6  14.3
  Witch · Summon Mr. Eyeball (W)     7.0    14.1    17.9     15.3  13.6
  Sun · Solar Wind (W)               5.7     8.3    10.3      7.4   7.9
  Hentopius · Flick (W)              4.3     7.5     8.5      8.2   7.1
  Demzo · Soul Siphon (W)            4.0     7.3     7.5      6.5   6.3
  Boar · Rage (E)                    2.1     3.7     3.6      4.2   3.4
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     0.9     1.1     1.1      0.9   1.0

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    22.8   81.5      3.6   29%       ·       ·     ·
  God's Knight  Sacred Sword      +65  5         66% → 1%    16.9   56.4      3.3   44%       ·       ·     ·
  Demzo         Ember Toss        +57  6         57% → 0%    18.7   46.5      2.5   23%       ·       ·     ·
  Hentopius     Ink               +50  6         50% → 0%    36.3   24.4      0.7   18%       ·       ·     ·
  Boar          Mud Throw         +48  6         48% → 0%    15.7   21.6      1.4   10%       ·       ·     ·
  Sun           Solar Orb         +39  5         41% → 3%    15.8   27.9      1.8   18%       ·       ·     ·
  Cat           Hairball          +35  6        61% → 26%    19.8   43.0      2.2   19%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.7   12.7      1.6   14%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +11  4         13% → 2%    28.1   24.1      0.9   14%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +41  6        66% → 25%     3.5    7.7      2.2     ·       ·     6.0     ·
  Cat           Yarnball               +34  7        61% → 28%    29.2   39.1      1.3   11%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +31  6        79% → 48%     6.2   11.2      1.8   22%       ·     4.5     ·
  Boar          Iron Hide              +26  6        48% → 21%     4.9      ·        ·     ·       ·       ·  56.3
  Sun           Solar Wind             +24  6        41% → 18%     3.5      ·        ·     ·       ·     5.3     ·
  Hentopius     Flick                  +14  6        50% → 36%     4.9   28.1      5.7     ·       ·     4.3     ·
  Skelly Belly  Bone Wall              +13  4         13% → 0%     6.2    4.2      0.7   11%       ·    13.0     ·
  Fastboy       Homing Ball            +11  5        35% → 24%     3.1   15.2      4.9   39%       ·       ·     ·
  Demzo         Soul Siphon            +11  4        57% → 46%     1.3      ·        ·     ·       ·     1.3   9.1

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +66  5        79% → 13%     2.8      ·        ·     ·       ·       ·  -12.8
  Demzo         Hellfire Firestorm     +55  6         57% → 3%     3.7   36.1      9.8   23%       ·     1.0      ·
  Cat           Cat Leap               +41  6        61% → 21%     3.6    2.3      0.6   26%     1.5     1.2    3.4
  Sun           Sunray                 +33  6         41% → 8%     2.9   49.6     16.9   78%       ·       ·      ·
  God's Knight  God's Hand             +30  7        66% → 36%     5.1   21.1      4.1   34%     3.8       ·      ·
  Fastboy       Speed of Sound          +9  6        35% → 26%     1.9   44.2     22.8   61%       ·       ·      ·
  Boar          Rage                    +9  7        48% → 39%     3.8   52.0     13.6   47%       ·     2.7   43.0
  Hentopius     Tentacle Slap           +5  6        50% → 45%     2.1   20.7      9.7   75%       ·       ·      ·
  Skelly Belly  Requiem                 +3  4        13% → 10%     1.8   16.8      9.3   63%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +92  3         94% → 3%    40.0   79.5      2.0   18%       ·       ·     ·
  Fastboy       Dash Ball         +54  6         54% → 0%    13.8    2.8      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +51  6         54% → 4%    21.9    7.1      0.3    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +37  5         37% → 0%    41.8   14.4      0.3    6%       ·       ·     ·
  God's Knight  Sacred Sword      +32  7        51% → 19%    24.5   28.3      1.2   21%       ·       ·     ·
  Sun           Solar Orb         +26  6        38% → 11%    24.7    6.6      0.3    3%       ·       ·     ·
  Demzo         Ember Toss        +26  6        48% → 21%    32.2   24.8      0.8    7%       ·       ·     ·
  Cat           Hairball          +20  7        43% → 23%    36.9   24.3      0.7    6%       ·       ·     ·
  Hentopius     Ink               +18  6        33% → 15%    61.9    8.1      0.1    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +49  6        94% → 45%    13.9   19.8      1.4   16%       ·     8.5     ·
  God's Knight  Divine Aegis           +38  6        51% → 13%     6.2   10.1      1.6     ·       ·    12.4     ·
  Skelly Belly  Bone Wall              +37  5         37% → 0%     9.2   10.5      1.1   18%       ·    17.7     ·
  Demzo         Soul Siphon            +34  6        48% → 14%     4.0      ·        ·     ·       ·     4.0  22.1
  Cat           Yarnball               +31  6        43% → 12%    50.4   17.5      0.3    3%       ·       ·     ·
  Boar          Iron Hide              +26  6        54% → 28%     5.3      ·        ·     ·       ·       ·  58.9
  Hentopius     Flick                  +24  6         33% → 9%     8.3   22.9      2.8     ·       ·     7.8     ·
  Sun           Solar Wind             +12  6        38% → 26%     5.1      ·        ·     ·       ·     8.3     ·
  Fastboy       Homing Ball             +8  7        54% → 46%     6.0   16.8      2.8   24%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +83  4        94% → 11%     4.8      ·        ·     ·       ·       ·  -26.2
  Fastboy       Speed of Sound         +41  6        54% → 13%     3.6   61.5     16.9   45%       ·       ·      ·
  Cat           Cat Leap               +39  6         43% → 4%     8.8    9.2      1.0   36%     5.7     2.9    6.3
  Sun           Sunray                 +33  6         38% → 5%     4.7   55.3     11.7   64%       ·       ·      ·
  Demzo         Hellfire Firestorm     +33  6        48% → 15%     6.7   23.6      3.5   13%       ·     1.1      ·
  Boar          Rage                   +25  7        54% → 29%     5.3   52.7      9.9   28%       ·     3.9   30.0
  Hentopius     Tentacle Slap          +21  6        33% → 11%     4.3   27.3      6.4   60%       ·       ·      ·
  Skelly Belly  Requiem                +19  5        37% → 18%     2.8   17.7      6.3   52%       ·       ·      ·
  God's Knight  God's Hand             +13  6        51% → 38%     7.4   21.2      2.9   23%     3.6       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +43  6         47% → 4%    23.7    0.6      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +38  5         38% → 0%    69.7   61.3      0.9    7%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +36  5        51% → 16%    45.9    9.6      0.2    4%       ·       ·     ·
  God's Knight  Sacred Sword      +33  6        55% → 23%    25.4   21.8      0.9   19%       ·       ·     ·
  Boar          Mud Throw         +27  7        45% → 18%    23.2    0.4      0.0    0%       ·       ·     ·
  Cat           Hairball          +25  6        53% → 28%    45.1    7.1      0.2    1%       ·       ·     ·
  Hentopius     Ink               +14  7        54% → 41%    72.5    5.7      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +9  7        59% → 51%    30.7    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -4  5        48% → 53%    39.2    3.0      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +43  7        55% → 12%     7.5    8.0      1.1     ·       ·    16.0     ·
  Skelly Belly  Bone Wall              +34  6        51% → 17%    10.0    9.3      0.9   16%       ·    19.4     ·
  Hentopius     Flick                  +30  7        54% → 24%     9.2   18.6      2.0     ·       ·     9.4     ·
  Cat           Yarnball               +29  6        53% → 23%    56.5    5.8      0.1    1%       ·       ·     ·
  Demzo         Soul Siphon            +28  5        48% → 20%     4.3      ·        ·     ·       ·     4.3  18.0
  Boar          Iron Hide              +26  6        45% → 19%     4.1      ·        ·     ·       ·       ·  46.1
  Witch         Summon Mr. Eyeball     +20  6        38% → 18%    25.0   11.9      0.5    7%       ·    16.9     ·
  Sun           Solar Wind             +15  6        59% → 44%     5.6      ·        ·     ·       ·    10.8     ·
  Fastboy       Homing Ball            +14  6        47% → 33%     9.3   14.5      1.6   17%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +48  6         53% → 4%    10.5   21.0      2.0   53%    12.0     2.0    4.5
  Sun           Sunray                 +48  6        59% → 12%     5.4   63.3     11.7   49%       ·       ·      ·
  Hentopius     Tentacle Slap          +36  7        54% → 19%     5.1   29.2      5.7   53%       ·       ·      ·
  Witch         Ritual                 +36  5         38% → 2%     7.7      ·        ·     ·       ·       ·  -46.5
  Fastboy       Speed of Sound         +35  6        47% → 12%     5.2   48.5      9.3   24%       ·       ·      ·
  Demzo         Hellfire Firestorm     +34  5        48% → 14%     7.4   17.8      2.4   10%       ·     0.6      ·
  God's Knight  God's Hand             +17  7        55% → 38%     7.6   11.7      1.5   12%     2.1       ·      ·
  Skelly Belly  Requiem                +17  5        51% → 34%     3.3   23.3      7.0   54%       ·       ·      ·
  Boar          Rage                   +13  6        45% → 33%     5.5   25.5      4.7   15%       ·     3.6   17.6

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Cat           Hairball          +41  6        73% → 33%    45.8    5.8      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +31  5         31% → 0%    72.8   57.3      0.8    6%       ·       ·     ·
  Fastboy       Dash Ball         +30  6         38% → 8%    25.3    1.5      0.1    0%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +28  6        56% → 29%    45.0    8.1      0.2    3%       ·       ·     ·
  God's Knight  Sacred Sword      +24  5         33% → 9%    24.8   19.2      0.8   18%       ·       ·     ·
  Demzo         Ember Toss        +15  5        68% → 53%    40.7    3.4      0.1    1%       ·       ·     ·
  Hentopius     Ink                +8  5        53% → 45%    72.7    4.9      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +7  7        70% → 63%    28.4    0.6      0.0    0%       ·       ·     ·
  Boar          Mud Throw          +6  5        28% → 23%    23.4    0.4      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +45  6        68% → 23%     4.5      ·        ·     ·       ·     4.5  19.1
  Cat           Yarnball               +38  5        73% → 36%    55.6    4.5      0.1    1%       ·       ·     ·
  Skelly Belly  Bone Wall              +34  6        56% → 22%     9.9    9.3      0.9   16%       ·    19.3     ·
  Hentopius     Flick                  +31  6        53% → 22%     9.3   12.9      1.4     ·       ·     9.8     ·
  Witch         Summon Mr. Eyeball     +29  5         31% → 3%    26.2   10.9      0.4    6%       ·    18.3     ·
  Boar          Iron Hide              +26  5         28% → 3%     4.2      ·        ·     ·       ·       ·  46.4
  God's Knight  Divine Aegis           +21  5        33% → 11%     7.7    3.1      0.4     ·       ·    17.0     ·
  Sun           Solar Wind             +15  5        70% → 55%     5.0      ·        ·     ·       ·     9.1     ·
  Fastboy       Homing Ball             +9  6        38% → 29%    10.0   10.0      1.0   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +60  5        73% → 13%    10.1   26.0      2.6   61%    14.9     1.3    3.4
  Sun           Sunray                 +49  6        70% → 21%     5.0   66.7     13.4   42%       ·       ·      ·
  Demzo         Hellfire Firestorm     +39  6        68% → 28%     7.4   17.4      2.3    9%       ·     0.3      ·
  Fastboy       Speed of Sound         +26  6        38% → 12%     5.6   42.0      7.6   17%       ·       ·      ·
  Witch         Ritual                 +24  6         31% → 7%     8.0      ·        ·     ·       ·       ·  -48.4
  Hentopius     Tentacle Slap          +23  7        53% → 30%     4.2   24.2      5.8   55%       ·       ·      ·
  Skelly Belly  Requiem                +16  4        56% → 40%     3.2   18.0      5.6   49%       ·       ·      ·
  Boar          Rage                    -4  5        28% → 33%     5.5    6.2      1.1    5%       ·     4.3   11.5
  God's Knight  God's Hand              -9  5        33% → 41%     7.3    0.1      0.0    0%    <0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +60  3         60% → 1%    51.3   69.9      1.4   11%       ·       ·     ·
  Fastboy       Dash Ball         +40  3         43% → 3%    17.6    4.4      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +38  3        51% → 13%    22.9   31.4      1.4   24%       ·       ·     ·
  Boar          Mud Throw         +33  3        44% → 11%    21.1    7.3      0.3    2%       ·       ·     ·
  Cat           Hairball          +30  3        57% → 27%    36.9   20.0      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +28  3        39% → 12%    40.2   14.0      0.3    6%       ·       ·     ·
  Demzo         Ember Toss        +24  3        55% → 32%    32.7   19.4      0.6    5%       ·       ·     ·
  Hentopius     Ink               +22  3        48% → 25%    60.8   10.8      0.2    6%       ·       ·     ·
  Sun           Solar Orb         +20  3        52% → 32%    24.9    8.9      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +36  3        51% → 15%     6.2    7.2      1.2     ·       ·    12.8     ·
  Cat           Yarnball               +33  3        57% → 25%    47.9   16.7      0.3    3%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +32  3        60% → 28%    17.8   13.4      0.8    9%       ·    12.0     ·
  Demzo         Soul Siphon            +30  3        55% → 26%     3.5      ·        ·     ·       ·     3.5  17.1
  Skelly Belly  Bone Wall              +30  3        39% → 10%     8.8    8.3      0.9   16%       ·    17.4     ·
  Boar          Iron Hide              +26  3        44% → 18%     4.6      ·        ·     ·       ·       ·  51.9
  Hentopius     Flick                  +25  3        48% → 23%     7.9   20.6      2.6     ·       ·     7.8     ·
  Sun           Solar Wind             +16  3        52% → 36%     4.8      ·        ·     ·       ·     8.4     ·
  Fastboy       Homing Ball            +10  3        43% → 33%     7.1   14.1      2.0   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +52  3         60% → 8%     5.8      ·        ·     ·       ·       ·  -33.5
  Cat           Cat Leap               +47  3        57% → 10%     8.3   14.6      1.8   48%     8.5     1.8    4.4
  Sun           Sunray                 +40  3        52% → 12%     4.5   58.7     13.0   56%       ·       ·      ·
  Demzo         Hellfire Firestorm     +40  3        55% → 15%     6.3   23.7      3.8   12%       ·     0.8      ·
  Fastboy       Speed of Sound         +28  3        43% → 16%     4.1   49.1     12.0   30%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  3        48% → 26%     3.9   25.3      6.4   59%       ·       ·      ·
  Skelly Belly  Requiem                +14  2        39% → 25%     2.8   19.0      6.8   54%       ·       ·      ·
  God's Knight  God's Hand             +13  3        51% → 38%     6.8   13.5      2.0   16%     2.4       ·      ·
  Boar          Rage                   +10  3        44% → 33%     5.0   34.1      6.8   22%       ·     3.6   25.6

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +92     +38      +31  +60
  Witch · Ritual (E)                  +66     +83     +36      +24  +52
  Cat · Cat Leap (E)                  +41     +39     +48      +60  +47
  Sun · Sunray (E)                    +33     +33     +48      +49  +40
  Fastboy · Dash Ball (Q)             +35     +54     +43      +30  +40
  Demzo · Hellfire Firestorm (E)      +55     +33     +34      +39  +40
  God's Knight · Sacred Sword (Q)     +65     +32     +33      +24  +38
  God's Knight · Divine Aegis (W)     +41     +38     +43      +21  +36
  Cat · Yarnball (W)                  +34     +31     +29      +38  +33
  Boar · Mud Throw (Q)                +48     +51     +27       +6  +33
  Witch · Summon Mr. Eyeball (W)      +31     +49     +20      +29  +32
  Cat · Hairball (Q)                  +35     +20     +25      +41  +30
  Demzo · Soul Siphon (W)             +11     +34     +28      +45  +30
  Skelly Belly · Bone Wall (W)        +13     +37     +34      +34  +30
  Fastboy · Speed of Sound (E)         +9     +41     +35      +26  +28
  Skelly Belly · Skeleton Ball (Q)    +11     +37     +36      +28  +28
  Boar · Iron Hide (W)                +26     +26     +26      +26  +26
  Hentopius · Flick (W)               +14     +24     +30      +31  +25
  Demzo · Ember Toss (Q)              +57     +26      -4      +15  +24
  Hentopius · Ink (Q)                 +50     +18     +14       +8  +22
  Hentopius · Tentacle Slap (E)        +5     +21     +36      +23  +21
  Sun · Solar Orb (Q)                 +39     +26      +9       +7  +20
  Sun · Solar Wind (W)                +24     +12     +15      +15  +16
  Skelly Belly · Requiem (E)           +3     +19     +17      +16  +14
  God's Knight · God's Hand (E)       +30     +13     +17       -9  +13
  Boar · Rage (E)                      +9     +25     +13       -4  +10
  Fastboy · Homing Ball (W)           +11      +8     +14       +9  +10

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      13.0    17.7    19.4     19.3  17.4
  God's Knight · Divine Aegis (W)    6.0    12.4    16.0     17.0  12.8
  Witch · Summon Mr. Eyeball (W)     4.5     8.5    16.9     18.3  12.0
  Sun · Solar Wind (W)               5.3     8.3    10.8      9.1   8.4
  Hentopius · Flick (W)              4.3     7.8     9.4      9.8   7.8
  Boar · Rage (E)                    2.7     3.9     3.6      4.3   3.6
  Demzo · Soul Siphon (W)            1.3     4.0     4.3      4.5   3.5
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     1.0     1.1     0.6      0.3   0.8

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1482.9s.
```

## Round 3 — Back-wall skull bounce, Bone Wall line, Ink / Hellfire on walls, Requiem wall pops, Aegis and Mr. Eyeball

Third pass on the same branch. Every tuning value stays as defined in the code. The only new or
replaced constants are the ones the round asked for:

- `SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN 6.0` and `_MAX 7.0`;
- `BONE_WALL_Z = BOAR_RAGE_HOLD_Z + 1.0` (3.0), which replaces `BONE_WALL_FORWARD_OFFSET`;
- `REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC 0.5`.

Both skill runs use the settings above (`npm run skills`, 10 games per matchup, seed 1, 15 threads,
20,160 matches):

- **Before:** the tree just before the first round-3 edit. The run started at 21:17 and took 1,252.3 s.
- **After:** the finished round-3 tree. The run started at 22:17 and took 933.3 s.

No tuning file changed between the runs except `skelly_belly_skills.ts`, and that only by the
constants listed above. `trainedWeights.json` was not retrained.

### Checks

| Command | Result |
| --- | --- |
| `npm test` | 19/19 PASS (6 new suites below; 10c and 10d rewritten) |
| `npx tsc -b` | exit 0, no errors |
| `npm run build` | exit 0 (only Vite's existing >500 kB chunk-size notice) |
| `npm run lint` | exit 0; 29 warnings, 0 errors (the same count as before) |
| `npm run skills` | exit 0, seed 1, tables below |

### Unit tests (new and changed suites)

| Suite | Result |
| --- | --- |
| Skeleton Ball: straight throw, hit / clash / side wall bursts, back-wall shatter (skull bounce), Flick & Aegis returns | PASS (hit 5dmg +1 skel @z=-5.73; clash: shot unimpeded, skel spared then killed by 2nd; side wall +1 skel @x=4.64; back wall shatter 0 skel, skull bounced 6.63; aegis: returned intact (0 dmg, owner 1, skeletonTeam 0), skel team 0; flick: no pop, back 5dmg to Skelly, skel team 0) |
| Back-wall skull bounce: seeded 6-7 unit bounce in lane, his side, no revive/burn in flight, lifespan after, cap, same-seed replays | PASS (40 seeds: 6.01..6.96 from the wall, lane kept; same seed bit-identical (fresh/reset/snapshot), other seed differs; own back wall after a Flick: skull his, 6.63 in; air+bury: no revive/burn, lifespan after; cap enforced) |
| Bone Wall: fixed BOAR_RAGE_HOLD_Z + 1.0 line, Ink amplification, Hellfire burn after the pass (refresh, lethal, cleared) | PASS (line z = ±3 for both sides from any depth; ink globs -> hp 14/12 (stacks 2); ink amp on any hit, lethal -> normal break, cleared; hellfire: 1 pass tick(s), then 3x1 burn from +60t; burn refresh (no stack), ink-amped, lethal break, cleared on expiry/reset) |
| Requiem Bone Wall pops: 0.5s strict left/right, second life & E credit, cap, OFF stops, anti-flick, resets | PASS (team 0: 6 pops every 30t, L/R; team 1: 6 pops every 30t, L/R; boosted, E-credited, no skull; 14 pops, at most 5 alive; full pool: pop recycles the oldest (10 alive); OFF stops, anti-flick kept progress, wall break & round reset) |
| Divine Aegis vs skeletons: contact sends Q / W / Requiem skeletons to heaven, slot freed | PASS (q/w/e skeletons at the Aegis -> heaven; latched -> heaven, slot freed) |
| Skeletons vs Mr. Eyeball: survive, latch, swing for damage counted to max hits, let go & re-latch / chase; eyeballs still kill | PASS (q/w latch on Mr. Eyeball, 2 swings @1s, 5 dmg each; kill -> let go (hit kept) -> re-latch on Witch; hunter chases after; eyeball still kills) |
| Requiem AI: payoff only (3+ ready skulls or a wall in lane), never 1-2 expiring, off when empty | PASS (payoff: 3+ ready skulls or a wall in lane; 1-2 expiring never; off when nothing left) |

The other 12 suites passed unchanged, the deterministic replay suite included.

### What changed

**Seeded RNG (`simulation.ts`).** The simulation has its own RNG: mulberry32 on `state.rngState`.

- It is seeded from the constructor option `{ seed }` (default `DEFAULT_RNG_SEED = 1`) and re-seeded on
  every reset.
- Clone, export and apply carry it. `NetMatchSnapshot.rngState` is optional, and `NET_PROTOCOL_VERSION`
  went 4 → 5.
- Nothing calls `Math.random()`. The back-wall bounce is its only user so far.

**Q back wall.** `shatterSkeletonBall` still leaves no Skeleton. It now pops 1 Skull Marker for the
ball's `skeletonTeam`, even off his own back wall after a reflect.

- The skull lands `MIN + (MAX − MIN) × rng` inward from the wall it hit, in the ball's lane (x clamped),
  facing back into the court.
- It flies there at the ball's speed (`airSec` = distance / speed, so no new constant), then buries for
  `SKULL_TRANSITION_SEC`.
- It can't be revived or burned in the air or while burying. Its lifespan starts once it has buried.
  The skull cap applies when it spawns.
- The arc is drawn in `SkellyLayer`, render only: a parabola from the wall with a tumble and a growing
  shadow.

**W Bone Wall line.** A wall rises at `z = facingZ × BONE_WALL_Z` (team 0: z = −3) wherever Skelly Belly
stands, in his lane (x clamped). The Showcase draws it there in multi-fighter views only, because the
single-fighter camera sits at z 3.1.

**Ink on a Bone Wall.** `inkStacks` on the wall:

- every damaging hit deals +1 per stack (`boneWallHitDamage`);
- an Ink glob adds a stack after its own hit (up to `INK_MAX_STACKS`);
- a lethal amplified hit is the normal break;
- stacks clear on break, expiry and reset.

The renderer shows ink blots by stack count, and the AI's wall-hit predictions count the stacks
(`inkedWallHit` in `tactics.ts`).

**Hellfire lingering burn.** A column touching a wall ignites it (`hellfireContactTick`). The pass deals
its normal Hellfire ticks, but no burn ticks while it is in contact.

- Once the column has passed, `updateBoneWallBurns` (step 5g) burns the wall for
  `HELLFIRE_WALL_BURN_SEC`: `HELLFIRE_FLICKED_TICK_DAMAGE` every `HELLFIRE_WALL_TICK_SEC`, Ink-amplified,
  with no hitstop unless the tick is lethal.
- A later pass pauses the burn while it is in contact, then refreshes it to the full duration. Burns
  never stack.
- A lethal burn is the normal break. The burn clears on break, expiry and reset, and is drawn as fire on
  the wall.

**Requiem wall pops.** While Requiem is ON, each standing Bone Wall of his pops 1 Skeleton every
`REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC` (`updateRequiemBoneWalls`).

- Pops alternate strictly left and right, starting on his own left, just outside the wall's edge and
  clamped inside the side walls.
- Each pop is a second-life E hunter: credited to E, Requiem-boosted, counted in the pool's cap, and no
  skull when it dies.
- The countdown runs only while Requiem is ON. It keeps its progress when Requiem goes OFF, but never
  starts ready, so flicking Requiem on and off is no faster.
- The countdown resets when the wall breaks or expires and on round reset.
- With a wall up, the empty-Requiem sting no longer plays and the HUD shows `RAISE · WALL`.

**Requiem AI (`tactics.ts`, `ai.ts`, `observation.ts`, `policyNet.ts`).**

- It starts only for a payoff:
  - `REQUIEM_PAYOFF_SKULLS` (3) revivable skulls, which excludes burying and cremated ones; or
  - a wall that pays (`wallPaysRequiem`): standing, at least `REQUIEM_WALL_PAYOFF_POPS` (2) pops of life
    left, and Skelly Belly in its lane.
- One or two expiring skulls never start it, and never override dodging or Q / W.
- It stays on while a skull or his wall is left. It goes off when nothing is left, or on the existing
  heavy-threat triggers (God's Hand escape, crawl drop).
- The observation vector keeps its shape.

**Divine Aegis.**

- The Skeleton Ball special case is gone: the ball takes the standard Aegis reflection. Its owner flips
  and there is no burst and no damage. `skeletonTeam` stays Skelly Belly's, and the roll and rider follow
  the new velocity.
- Any enemy skeleton touching the shield zone goes to heaven (step 5b bridge): no skull, no damage, its
  slot freed.

**Skeletons vs Mr. Eyeball (the Witch's Winion).** A skeleton no longer dies touching one. It latches on
with the fighter's latch, windup and cadence.

- `latchTargetId` holds the Mr. Eyeball's entity id. Each Mr. Eyeball has its own 3 front slots and no
  queue.
- Each swing takes `SKELETON_DAMAGE` off its HP and counts toward the skeleton's max hits.
- When the Mr. Eyeball dies, the skeleton lets go with its hits kept: Q / W march on and can latch again,
  hunters chase.
- Its eyeball shots still kill skeletons.

**Text.** Tooltips were updated:

- Skelly Belly's passive, Q, W and E;
- Hellfire (the wall burn), Ink (walls) and Mr. Eyeball (skeletons hack at it);
- the stale "40 %" in the Requiem tooltip, which now reads `REQUIEM_SPEED_MULT`.

**Decisions** (the spec left these open):

- "Winion" in the spec is Mr. Eyeball. The "preserve Mr. Eyeball" clause means its eyeball shots, which
  still kill skeletons.
- A ball returned by the Aegis still bursts on a side wall, like any other ball.
- An untouchable (invulnerable) fighter in reach doesn't stop a skeleton latching onto a Mr. Eyeball.
- A Requiem wall's "left" is Skelly Belly's own left: −x for team 0, +x for team 1.
- "Safe spacing" for the AI means at least 2 pops of life left and Skelly Belly in the wall's lane.
- Hellfire on a wall: a column that lands all 3 of its wall ticks (15) breaks a fresh 15 HP wall
  outright. The lingering burn matters after a shorter pass or on a damaged or Ink-free wall that
  survives the pass.

### Before / after (round-3 before → after, Δ)

The columns are the same as above. The report's `±` for Skelly Belly is 2–3 on the **all** rows and 4–6
on single difficulties.

#### Skelly Belly — win rate and Q Skeleton Ball

| Mode | Difficulty | Win% | Q Points | Q Uses/G | Q Dmg/G | Q Hit% |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 0% → 23% (+23) | +0 → +22 (+22) | 23.6 → 13.6 (-10.0) | 17.7 → 12.5 (-5.2) | 12% → 15% (+3) |
| Standard | normal | 14% → 61% (+47) | +14 → +49 (+35) | 39.3 → 20.6 (-18.7) | 22.5 → 14.5 (-8.0) | 9% → 12% (+3) |
| Standard | sweaty | 39% → 81% (+42) | +31 → +47 (+16) | 47.5 → 23.5 (-24.0) | 19.9 → 10.4 (-9.5) | 7% → 8% (+1) |
| Standard | perfect | 43% → 84% (+41) | +35 → +41 (+6) | 47.9 → 23.8 (-24.1) | 16.9 → 11.9 (-5.0) | 6% → 9% (+3) |
| Standard | **all** | 24% → 62% (+38) | +20 → +40 (+20) | 39.6 → 20.4 (-19.2) | 19.3 → 12.3 (-7.0) | 8% → 10% (+2) |
| Classic | chill | 19% → 25% (+6) | +18 → +6 (-12) | 27.3 → 11.3 (-16.0) | 26.3 → 10.7 (-15.6) | 15% → 16% (+1) |
| Classic | normal | 26% → 55% (+29) | +24 → +28 (+4) | 40.5 → 17.6 (-22.9) | 15.3 → 8.9 (-6.4) | 7% → 9% (+2) |
| Classic | sweaty | 53% → 89% (+36) | +34 → +31 (-3) | 46.0 → 19.9 (-26.1) | 9.3 → 7.3 (-2.0) | 4% → 7% (+3) |
| Classic | perfect | 50% → 85% (+35) | +30 → +9 (-21) | 46.4 → 20.6 (-25.8) | 8.4 → 6.6 (-1.8) | 3% → 6% (+3) |
| Classic | **all** | 37% → 64% (+27) | +27 → +18 (-9) | 40.0 → 17.3 (-22.7) | 14.8 → 8.4 (-6.4) | 6% → 9% (+3) |

#### Skelly Belly — W Bone Wall and E Requiem

| Mode | Difficulty | W Points | W Uses/G | W Dmg/G | W Blks/G | E Points | E Uses/G | E Dmg/G |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | +0 → +21 (+21) | 4.6 → 4.3 (-0.3) | 2.2 → 4.6 (+2.4) | 8.6 → 7.5 (-1.1) | -3 → +16 (+19) | 1.6 → 3.9 (+2.3) | 9.3 → 42.6 (+33.3) |
| Standard | normal | +12 → +57 (+45) | 7.5 → 6.2 (-1.3) | 4.4 → 7.8 (+3.4) | 12.1 → 10.1 (-2.0) | +1 → +50 (+49) | 2.8 → 6.0 (+3.2) | 15.7 → 62.1 (+46.4) |
| Standard | sweaty | +21 → +59 (+38) | 8.9 → 7.0 (-1.9) | 7.7 → 8.1 (+0.4) | 14.7 → 11.1 (-3.6) | +4 → +38 (+34) | 3.4 → 7.2 (+3.8) | 16.5 → 70.2 (+53.7) |
| Standard | perfect | +29 → +69 (+40) | 8.8 → 7.2 (-1.6) | 6.5 → 9.6 (+3.1) | 14.5 → 11.4 (-3.1) | +13 → +39 (+26) | 3.2 → 7.2 (+4.0) | 12.9 → 64.4 (+51.5) |
| Standard | **all** | +15 → +52 (+37) | 7.4 → 6.2 (-1.2) | 5.2 → 7.5 (+2.3) | 12.5 → 10.0 (-2.5) | +4 → +36 (+32) | 2.7 → 6.1 (+3.4) | 13.6 → 59.8 (+46.2) |
| Classic | chill | +19 → +23 (+4) | 5.2 → 3.6 (-1.6) | 4.4 → 5.7 (+1.3) | 8.9 → 5.2 (-3.7) | +5 → +9 (+4) | 1.8 → 3.3 (+1.5) | 16.8 → 40.6 (+23.8) |
| Classic | normal | +26 → +51 (+25) | 7.8 → 5.7 (-2.1) | 10.4 → 9.5 (-0.9) | 10.6 → 7.2 (-3.4) | +11 → +37 (+26) | 2.6 → 5.3 (+2.7) | 14.6 → 60.0 (+45.4) |
| Classic | sweaty | +36 → +74 (+38) | 8.7 → 6.5 (-2.2) | 9.5 → 13.1 (+3.6) | 12.6 → 8.0 (-4.6) | +28 → +44 (+16) | 3.1 → 6.4 (+3.3) | 19.5 → 68.5 (+49.0) |
| Classic | perfect | +28 → +67 (+39) | 8.8 → 6.5 (-2.3) | 8.9 → 13.7 (+4.8) | 13.9 → 8.3 (-5.6) | +16 → +34 (+18) | 3.3 → 6.5 (+3.2) | 20.9 → 63.3 (+42.4) |
| Classic | **all** | +27 → +54 (+27) | 7.6 → 5.6 (-2.0) | 8.3 → 10.5 (+2.2) | 11.5 → 7.2 (-4.3) | +15 → +31 (+16) | 2.7 → 5.4 (+2.7) | 18.0 → 58.1 (+40.1) |

#### Every warrior — overall win rate

| Warrior | Standard (all) | Classic (all) |
| --- | --- | --- |
| Boar | 56% → 53% (-3) | 44% → 42% (-2) |
| Cat | 58% → 53% (-5) | 58% → 51% (-7) |
| Demzo | 56% → 49% (-7) | 55% → 53% (-2) |
| Fastboy | 56% → 50% (-6) | 44% → 39% (-5) |
| God's Knight | 52% → 45% (-7) | 50% → 44% (-6) |
| Hentopius | 42% → 34% (-8) | 48% → 46% (-2) |
| Skelly Belly | 24% → 62% (+38) | 37% → 64% (+27) |
| Sun | 49% → 49% (+0) | 51% → 52% (+1) |
| Witch | 57% → 55% (-2) | 62% → 60% (-2) |

#### Context: the skills these rounds touch (all difficulties)

| Mode | Difficulty | Demzo Win% | Hellfire Points | Hellfire Dmg/G |
| --- | --- | --- | --- | --- |
| Standard | **all** | 56% → 49% (-7) | +36 → +30 (-6) | 26.5 → 25.7 (-0.8) |
| Classic | **all** | 55% → 53% (-2) | +40 → +38 (-2) | 23.4 → 24.3 (+0.9) |

#### Context: Hentopius Ink / Witch Mr. Eyeball / God's Knight Aegis (all difficulties)

| Mode | Difficulty | Ink Points | Ink Dmg/G |
| --- | --- | --- | --- |
| Standard | **all** | +32 → +24 (-8) | 10.3 → 9.9 (-0.4) |
| Classic | **all** | +23 → +21 (-2) | 11.2 → 10.3 (-0.9) |

#### Context: Witch Mr. Eyeball (all difficulties)

| Mode | Difficulty | Mr. Eyeball Points | Mr. Eyeball Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +39 → +39 (+0) | 13.5 → 13.8 (+0.3) |
| Classic | **all** | +36 → +32 (-4) | 12.1 → 12.1 (+0.0) |

#### Context: God's Knight Divine Aegis (all difficulties)

| Mode | Difficulty | Aegis Points | Aegis Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +28 → +25 (-3) | 14.3 → 13.6 (-0.7) |
| Classic | **all** | +37 → +32 (-5) | 12.9 → 12.0 (-0.9) |

### Reading the deltas

- **Skelly Belly jumped from the weakest warrior to the strongest.**
  - Win rate: 24 → 62 % in Standard, 37 → 64 % in Classic, far beyond noise (his Points `±` is 2–3 on
    the **all** rows).
  - Every other warrior moved −8 to +1 points. Each one meets Skelly Belly in a share of its matchups,
    so his gain is spread across theirs.
- **Requiem is the main driver.**
  - Uses/G: 2.7 → 6.1 (Standard), 2.7 → 5.4 (Classic).
  - Dmg/G: 13.6 → 59.8 and 18.0 → 58.1.
  - Points: +4 → +36 and +15 → +31.

  A 3 s wall now pops up to 6 Requiem-boosted hunters. It always stands 3.2 units in front of the
  enemy's baseline; before, it rose 5.5 units in front of Skelly Belly (z 0.7 when cast from his
  baseline). The AI now raises a wall and starts Requiem behind it (the payoff rule).
- **Bone Wall Points rose** (+15 → +52 and +27 → +54) while Blks/G fell (12.5 → 10.0 and 11.5 → 7.2).
  The wall is now worth more as a spawner than as cover.
- **Q Uses/G halved** (39.6 → 20.4 and 40.0 → 17.3). Q is locked while Requiem plays, and Requiem now
  plays far more. Hit% rose 2–3 points.
- **Context skills moved little:** Hellfire −6 / −2 Points, Ink −8 / −2, Divine Aegis −3 / −5, Mr.
  Eyeball 0 / −4. That is mostly within about 2 standard errors and in line with Skelly Belly matchups
  getting harder.
- These follow the round's own values (0.5 s pops, the BONE_WALL_Z line, the payoff rule). No tuning was
  changed to compensate. Balancing Skelly Belly is a separate decision.

### Raw output (`npm run skills`, round-3 before)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1252.3s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    17.5   30.0      1.7   12%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    27.4   82.0      3.0   24%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.4   19.9      1.7   14%       ·       ·     ·
  Demzo         Ember Toss        +44  6        56% → 13%    24.5   42.4      1.7   15%       ·       ·     ·
  God's Knight  Sacred Sword      +44  6         49% → 5%    15.3   44.2      2.9   49%       ·       ·     ·
  Cat           Hairball          +43  6        65% → 23%    21.7   39.7      1.8   15%       ·       ·     ·
  Sun           Solar Orb         +30  5         34% → 4%    17.9   32.1      1.8   15%       ·       ·     ·
  Hentopius     Ink               +30  5         30% → 0%    39.0   16.2      0.4   13%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +0  0          0% → 0%    23.6   17.7      0.7   12%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +51  6        79% → 28%     9.0   13.2      1.5   20%       ·     6.8     ·
  Cat           Yarnball               +45  7        65% → 20%    21.2   41.6      2.0   16%       ·       ·     ·
  Boar          Iron Hide              +39  6        81% → 43%     3.9      ·        ·     ·       ·       ·  46.5
  God's Knight  Divine Aegis           +33  6        49% → 16%     4.1    4.9      1.2     ·       ·     8.9     ·
  Fastboy       Homing Ball            +24  6        56% → 33%     3.3   23.9      7.3   57%       ·       ·     ·
  Hentopius     Flick                  +20  5        30% → 10%     4.6   19.7      4.3     ·       ·     4.2     ·
  Demzo         Soul Siphon            +16  5        56% → 40%     3.9      ·        ·     ·       ·     3.9  19.9
  Sun           Solar Wind             +14  5        34% → 20%     3.0      ·        ·     ·       ·     5.0     ·
  Skelly Belly  Bone Wall               +0  0          0% → 0%     4.6    2.2      0.5    8%       ·     8.6     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +43  6        56% → 14%     3.2   36.3     11.2   19%       ·     0.7      ·
  Witch         Ritual                 +40  6        79% → 39%     2.9      ·        ·     ·       ·       ·  -14.7
  Boar          Rage                   +34  6        81% → 48%     2.9   64.8     22.4   59%       ·     2.1   27.4
  God's Knight  God's Hand             +29  6        49% → 20%     3.9   28.7      7.5   62%     4.9       ·      ·
  Sun           Sunray                 +23  6        34% → 11%     2.3   41.1     17.9   89%       ·       ·      ·
  Cat           Cat Leap               +20  6        65% → 45%     3.0    3.6      1.2   44%     2.3     1.3    2.9
  Fastboy       Speed of Sound         +19  7        56% → 38%     1.6   40.4     24.9   54%       ·       ·      ·
  Hentopius     Tentacle Slap          +15  5        30% → 15%     2.8   28.0      9.9   68%       ·       ·      ·
  Skelly Belly  Requiem                 -3  2          0% → 3%     1.6    9.3      5.9   48%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +75  5         79% → 4%    29.6   12.6      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +61  5         63% → 2%    18.3    9.4      0.5    5%       ·       ·     ·
  Witch         Hex Bolt          +57  6         57% → 0%    57.2   66.9      1.2   11%       ·       ·     ·
  God's Knight  Sacred Sword      +44  6        73% → 29%    20.9   43.6      2.1   42%       ·       ·     ·
  Demzo         Ember Toss        +34  6        51% → 17%    46.1   29.1      0.6    5%       ·       ·     ·
  Cat           Hairball          +33  6        48% → 15%    47.0   24.3      0.5    5%       ·       ·     ·
  Hentopius     Ink               +30  5         30% → 0%    68.0    8.1      0.1    5%       ·       ·     ·
  Sun           Solar Orb         +26  6        36% → 10%    29.7   15.9      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +14  4         14% → 0%    39.3   22.5      0.6    9%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +48  6        57% → 10%    18.8   21.3      1.1   14%       ·    14.0     ·
  Boar          Iron Hide              +44  7        79% → 34%     5.9      ·        ·     ·       ·       ·  63.8
  Demzo         Soul Siphon            +34  6        51% → 17%     7.3      ·        ·     ·       ·     7.3  39.3
  God's Knight  Divine Aegis           +31  6        73% → 41%     5.7    4.6      0.8     ·       ·    12.1     ·
  Cat           Yarnball               +30  6        48% → 18%    46.7   27.6      0.6    5%       ·       ·     ·
  Hentopius     Flick                  +24  5         30% → 6%     7.8   11.2      1.4     ·       ·     7.5     ·
  Sun           Solar Wind             +23  5        36% → 14%     4.7      ·        ·     ·       ·     8.4     ·
  Fastboy       Homing Ball            +15  6        63% → 48%     5.3   25.7      4.9   43%       ·       ·     ·
  Skelly Belly  Bone Wall              +12  4         14% → 2%     7.5    4.4      0.6   11%       ·    12.1     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Boar          Rage                   +48  7        79% → 31%     4.9   75.1     15.3   33%       ·     3.7   32.3
  Witch         Ritual                 +46  7        57% → 12%     5.8      ·        ·     ·       ·       ·  -32.4
  Demzo         Hellfire Firestorm     +42  6         51% → 9%     6.3   32.9      5.2   13%       ·     1.1      ·
  God's Knight  God's Hand             +39  6        73% → 34%     5.9   38.6      6.5   54%     6.3       ·      ·
  Cat           Cat Leap               +36  6        48% → 11%     8.4   13.3      1.6   53%     8.2     3.1    6.2
  Sun           Sunray                 +30  7         36% → 6%     4.1   51.2     12.5   70%       ·       ·      ·
  Fastboy       Speed of Sound         +26  7        63% → 36%     2.9   55.3     19.0   40%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  6         30% → 9%     5.4   39.3      7.3   54%       ·       ·      ·
  Skelly Belly  Requiem                 +1  5        14% → 13%     2.8   15.7      5.6   50%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +70  5         71% → 1%    31.0    4.0      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +43  6         47% → 4%    27.0   44.0      1.6   36%       ·       ·     ·
  Hentopius     Ink               +39  6        54% → 15%    79.7    7.7      0.1    4%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +31  5         39% → 8%    47.5   19.9      0.4    7%       ·       ·     ·
  Cat           Hairball          +31  7        60% → 29%    56.8   11.6      0.2    2%       ·       ·     ·
  Demzo         Ember Toss        +30  6        60% → 30%    55.4   14.3      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +28  6        39% → 11%    34.7    3.4      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +24  6        57% → 34%    33.9    8.9      0.3    2%       ·       ·     ·
  Witch         Hex Bolt          +23  5         23% → 0%    75.9   51.9      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Hentopius     Flick                  +40  6        54% → 14%     8.9    9.7      1.1     ·       ·     8.4     ·
  Demzo         Soul Siphon            +40  6        60% → 20%     7.5      ·        ·     ·       ·     7.5  37.5
  God's Knight  Divine Aegis           +33  5        47% → 14%     7.7    3.3      0.4     ·       ·    17.7     ·
  Cat           Yarnball               +29  7        60% → 31%    56.6    7.5      0.1    1%       ·       ·     ·
  Fastboy       Homing Ball            +28  7        71% → 44%     8.9   22.9      2.6   30%       ·       ·     ·
  Skelly Belly  Bone Wall              +21  6        39% → 18%     8.9    7.7      0.9   14%       ·    14.7     ·
  Boar          Iron Hide              +19  5        39% → 19%     5.5      ·        ·     ·       ·       ·  60.9
  Sun           Solar Wind             +17  6        57% → 41%     5.3      ·        ·     ·       ·    10.2     ·
  Witch         Summon Mr. Eyeball     +11  6        23% → 13%    25.0   15.2      0.6    8%       ·    18.1     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +57  6         60% → 3%     9.8   24.3      2.5   62%    14.1     3.1    4.7
  Fastboy       Speed of Sound         +50  6        71% → 21%     5.0   58.4     11.6   25%       ·       ·      ·
  Sun           Sunray                 +38  6        57% → 20%     4.9   63.1     12.9   61%       ·       ·      ·
  Hentopius     Tentacle Slap          +38  6        54% → 16%     6.0   43.8      7.4   59%       ·       ·      ·
  Demzo         Hellfire Firestorm     +33  6        60% → 28%     7.2   15.9      2.2    9%       ·     0.8      ·
  Witch         Ritual                 +18  5         23% → 5%     7.5      ·        ·     ·       ·       ·  -45.0
  Boar          Rage                    +6  5        39% → 33%     5.5   23.1      4.2    8%       ·     3.6   17.3
  Skelly Belly  Requiem                 +4  6        39% → 34%     3.4   16.5      4.9   40%       ·       ·      ·
  God's Knight  God's Hand              +2  5        47% → 45%     6.1    5.0      0.8    6%     0.8       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +68  5         68% → 0%    67.9   75.6      1.1    9%       ·       ·     ·
  God's Knight  Sacred Sword      +35  6         40% → 5%    27.5   42.9      1.6   34%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +35  5         43% → 8%    47.9   16.9      0.4    6%       ·       ·     ·
  Fastboy       Dash Ball         +33  5         33% → 0%    33.3    2.6      0.1    1%       ·       ·     ·
  Hentopius     Ink               +28  5        55% → 28%    80.4    9.1      0.1    5%       ·       ·     ·
  Demzo         Ember Toss        +28  6        57% → 30%    52.4   10.6      0.2    2%       ·       ·     ·
  Sun           Solar Orb         +27  6        70% → 43%    25.9    6.3      0.2    2%       ·       ·     ·
  Cat           Hairball          +25  6        59% → 34%    54.7    5.1      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +14  5        26% → 12%    33.2    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +46  7        68% → 21%    22.3   12.1      0.5    8%       ·    15.2     ·
  Demzo         Soul Siphon            +39  6        57% → 19%     6.3      ·        ·     ·       ·     6.3  32.4
  Hentopius     Flick                  +29  6        55% → 26%     8.5   14.1      1.7     ·       ·     8.1     ·
  Skelly Belly  Bone Wall              +29  5        43% → 14%     8.8    6.5      0.7   13%       ·    14.5     ·
  Cat           Yarnball               +21  6        59% → 38%    54.6    5.6      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.2      ·        ·     ·       ·       ·  58.1
  Fastboy       Homing Ball            +15  6        33% → 18%     9.4   12.6      1.3   19%       ·       ·     ·
  God's Knight  Divine Aegis           +14  6        40% → 26%     7.9    1.8      0.2     ·       ·    18.4     ·
  Sun           Solar Wind              +8  6        70% → 63%     4.1      ·        ·     ·       ·     7.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +61  6         68% → 7%     6.8      ·        ·     ·       ·       ·  -41.5
  Sun           Sunray                 +51  6        70% → 19%     3.9   77.5     19.8   64%       ·       ·      ·
  Cat           Cat Leap               +50  6         59% → 9%     9.7   25.2      2.6   64%    14.5     2.2    3.5
  Demzo         Hellfire Firestorm     +28  6        57% → 29%     6.7   21.1      3.2   14%       ·     0.5      ·
  Hentopius     Tentacle Slap          +21  7        55% → 34%     5.6   35.7      6.4   56%       ·       ·      ·
  Fastboy       Speed of Sound         +16  5        33% → 17%     5.1   35.2      6.9   16%       ·       ·      ·
  Skelly Belly  Requiem                +13  5        43% → 31%     3.2   12.9      4.0   36%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.4    8.6      1.6    4%       ·     4.2   14.3
  God's Knight  God's Hand              -4  6        40% → 44%     5.9    1.0      0.2    1%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +57  3         57% → 0%    57.1   69.1      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +55  3         56% → 1%    23.5    9.0      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +49  3         56% → 7%    28.7   11.5      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +41  3        52% → 11%    22.7   43.7      1.9   39%       ·       ·     ·
  Demzo         Ember Toss        +34  3        56% → 22%    44.6   24.1      0.5    5%       ·       ·     ·
  Cat           Hairball          +33  3        58% → 25%    45.0   20.2      0.4    4%       ·       ·     ·
  Hentopius     Ink               +32  3        42% → 11%    66.8   10.3      0.2    6%       ·       ·     ·
  Sun           Solar Orb         +27  3        49% → 23%    26.8   15.8      0.6    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +20  2         24% → 4%    39.6   19.3      0.5    8%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +39  3        57% → 18%    18.8   15.4      0.8   10%       ·    13.5     ·
  Demzo         Soul Siphon            +32  3        56% → 24%     6.2      ·        ·     ·       ·     6.2  32.3
  Cat           Yarnball               +31  3        58% → 26%    44.8   20.6      0.5    4%       ·       ·     ·
  Boar          Iron Hide              +30  3        56% → 26%     5.1      ·        ·     ·       ·       ·  57.3
  Hentopius     Flick                  +28  3        42% → 14%     7.5   13.7      1.8     ·       ·     7.0     ·
  God's Knight  Divine Aegis           +28  3        52% → 25%     6.3    3.6      0.6     ·       ·    14.3     ·
  Fastboy       Homing Ball            +20  3        56% → 35%     6.7   21.3      3.2   32%       ·       ·     ·
  Skelly Belly  Bone Wall              +15  2         24% → 8%     7.4    5.2      0.7   12%       ·    12.5     ·
  Sun           Solar Wind             +15  3        49% → 34%     4.3      ·        ·     ·       ·     7.7     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +41  3        57% → 16%     5.7      ·        ·     ·       ·       ·  -33.4
  Cat           Cat Leap               +41  3        58% → 17%     7.7   16.6      2.2   59%     9.8     2.4    4.3
  Demzo         Hellfire Firestorm     +36  3        56% → 20%     5.8   26.5      4.5   13%       ·     0.8      ·
  Sun           Sunray                 +35  3        49% → 14%     3.8   58.2     15.3   68%       ·       ·      ·
  Fastboy       Speed of Sound         +28  3        56% → 28%     3.7   47.3     12.9   28%       ·       ·      ·
  Boar          Rage                   +24  3        56% → 32%     4.7   42.9      9.2   18%       ·     3.4   22.8
  Hentopius     Tentacle Slap          +24  3        42% → 18%     4.9   36.7      7.4   58%       ·       ·      ·
  God's Knight  God's Hand             +16  3        52% → 36%     5.5   18.3      3.4   28%     3.1       ·      ·
  Skelly Belly  Requiem                 +4  2        24% → 20%     2.7   13.6      5.0   43%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +57     +23      +68  +57
  Fastboy · Dash Ball (Q)             +56     +61     +70      +33  +55
  Boar · Mud Throw (Q)                +81     +75     +28      +14  +49
  God's Knight · Sacred Sword (Q)     +44     +44     +43      +35  +41
  Witch · Ritual (E)                  +40     +46     +18      +61  +41
  Cat · Cat Leap (E)                  +20     +36     +57      +50  +41
  Witch · Summon Mr. Eyeball (W)      +51     +48     +11      +46  +39
  Demzo · Hellfire Firestorm (E)      +43     +42     +33      +28  +36
  Sun · Sunray (E)                    +23     +30     +38      +51  +35
  Demzo · Ember Toss (Q)              +44     +34     +30      +28  +34
  Cat · Hairball (Q)                  +43     +33     +31      +25  +33
  Demzo · Soul Siphon (W)             +16     +34     +40      +39  +32
  Hentopius · Ink (Q)                 +30     +30     +39      +28  +32
  Cat · Yarnball (W)                  +45     +30     +29      +21  +31
  Boar · Iron Hide (W)                +39     +44     +19      +17  +30
  Hentopius · Flick (W)               +20     +24     +40      +29  +28
  Fastboy · Speed of Sound (E)        +19     +26     +50      +16  +28
  God's Knight · Divine Aegis (W)     +33     +31     +33      +14  +28
  Sun · Solar Orb (Q)                 +30     +26     +24      +27  +27
  Boar · Rage (E)                     +34     +48      +6       +8  +24
  Hentopius · Tentacle Slap (E)       +15     +21     +38      +21  +24
  Fastboy · Homing Ball (W)           +24     +15     +28      +15  +20
  Skelly Belly · Skeleton Ball (Q)     +0     +14     +31      +35  +20
  God's Knight · God's Hand (E)       +29     +39      +2       -4  +16
  Skelly Belly · Bone Wall (W)         +0     +12     +21      +29  +15
  Sun · Solar Wind (W)                +14     +23     +17       +8  +15
  Skelly Belly · Requiem (E)           -3      +1      +4      +13   +4

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    8.9    12.1    17.7     18.4  14.3
  Witch · Summon Mr. Eyeball (W)     6.8    14.0    18.1     15.2  13.5
  Skelly Belly · Bone Wall (W)       8.6    12.1    14.7     14.5  12.5
  Sun · Solar Wind (W)               5.0     8.4    10.2      7.3   7.7
  Hentopius · Flick (W)              4.2     7.5     8.4      8.1   7.0
  Demzo · Soul Siphon (W)            3.9     7.3     7.5      6.3   6.2
  Boar · Rage (E)                    2.1     3.7     3.6      4.2   3.4
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     0.7     1.1     0.8      0.5   0.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    22.0   82.0      3.7   30%       ·       ·     ·
  God's Knight  Sacred Sword      +61  5         63% → 1%    16.4   55.3      3.4   44%       ·       ·     ·
  Hentopius     Ink               +51  6         51% → 0%    37.0   24.9      0.7   18%       ·       ·     ·
  Demzo         Ember Toss        +51  6         57% → 6%    19.1   47.6      2.5   23%       ·       ·     ·
  Boar          Mud Throw         +45  6         45% → 0%    16.0   21.8      1.4   10%       ·       ·     ·
  Sun           Solar Orb         +38  5         40% → 3%    15.8   26.8      1.7   17%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.6   12.7      1.7   14%       ·       ·     ·
  Cat           Hairball          +34  6        61% → 28%    19.4   42.0      2.2   19%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +18  4         19% → 1%    27.3   26.3      1.0   15%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +45  6        63% → 18%     3.4    7.7      2.3     ·       ·     5.9     ·
  Witch         Summon Mr. Eyeball     +38  7        79% → 41%     6.1   10.6      1.8   23%       ·     4.4     ·
  Cat           Yarnball               +30  7        61% → 31%    28.3   40.2      1.4   12%       ·       ·     ·
  Boar          Iron Hide              +25  6        45% → 20%     5.0      ·        ·     ·       ·       ·  57.9
  Sun           Solar Wind             +20  6        40% → 20%     3.4      ·        ·     ·       ·     5.4     ·
  Skelly Belly  Bone Wall              +19  4         19% → 0%     5.2    4.4      0.8   15%       ·     8.9     ·
  Hentopius     Flick                  +13  6        51% → 39%     5.0   28.0      5.6     ·       ·     4.4     ·
  Fastboy       Homing Ball            +13  5        35% → 23%     3.1   14.5      4.7   37%       ·       ·     ·
  Demzo         Soul Siphon            +10  4        57% → 48%     1.4      ·        ·     ·       ·     1.4   9.4

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +63  5        79% → 16%     2.7      ·        ·     ·       ·       ·  -12.3
  Demzo         Hellfire Firestorm     +55  6         57% → 3%     3.8   34.9      9.2   22%       ·     1.0      ·
  Cat           Cat Leap               +38  6        61% → 23%     3.5    2.1      0.6   25%     1.4     1.2    3.0
  Sun           Sunray                 +34  6         40% → 6%     3.0   50.4     17.1   81%       ·       ·      ·
  God's Knight  God's Hand             +30  7        63% → 33%     5.0   21.2      4.2   35%     3.8       ·      ·
  Fastboy       Speed of Sound          +9  6        35% → 26%     1.9   44.9     23.0   63%       ·       ·      ·
  Boar          Rage                    +6  7        45% → 39%     3.8   50.6     13.2   45%       ·     2.7   42.9
  Skelly Belly  Requiem                 +5  4        19% → 14%     1.8   16.8      9.3   69%       ·       ·      ·
  Hentopius     Tentacle Slap           +3  6        51% → 49%     2.1   21.2      9.9   77%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +93  3         96% → 3%    39.3   79.5      2.0   18%       ·       ·     ·
  Fastboy       Dash Ball         +53  6         54% → 1%    13.6    2.6      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +53  6         57% → 4%    21.7    7.3      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +33  7        52% → 19%    24.5   28.9      1.2   22%       ·       ·     ·
  Sun           Solar Orb         +29  6        39% → 10%    24.3    6.2      0.3    3%       ·       ·     ·
  Demzo         Ember Toss        +28  7        49% → 22%    32.5   25.1      0.8    7%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +24  5         26% → 1%    40.5   15.3      0.4    7%       ·       ·     ·
  Hentopius     Ink               +19  6        34% → 15%    61.1    8.7      0.1    5%       ·       ·     ·
  Cat           Hairball          +18  7        44% → 26%    36.6   25.2      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +52  6        96% → 44%    13.7   19.3      1.4   16%       ·     8.4     ·
  God's Knight  Divine Aegis           +39  6        52% → 13%     6.1   10.1      1.7     ·       ·    12.6     ·
  Cat           Yarnball               +33  6        44% → 11%    50.3   18.4      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +30  6        57% → 28%     5.3      ·        ·     ·       ·       ·  58.5
  Demzo         Soul Siphon            +30  6        49% → 19%     4.1      ·        ·     ·       ·     4.1  22.4
  Skelly Belly  Bone Wall              +26  5         26% → 0%     7.8   10.4      1.3   22%       ·    10.6     ·
  Hentopius     Flick                  +25  6         34% → 9%     8.1   23.1      2.9     ·       ·     7.8     ·
  Sun           Solar Wind             +13  5        39% → 26%     5.0      ·        ·     ·       ·     7.9     ·
  Fastboy       Homing Ball             +6  6        54% → 48%     5.9   17.0      2.9   25%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +81  4        96% → 14%     4.7      ·        ·     ·       ·       ·  -25.3
  Fastboy       Speed of Sound         +41  6        54% → 13%     3.6   61.5     17.3   46%       ·       ·      ·
  Cat           Cat Leap               +40  6         44% → 4%     8.8    9.5      1.1   37%     5.9     2.9    6.7
  Sun           Sunray                 +34  6         39% → 5%     4.6   56.0     12.1   64%       ·       ·      ·
  Demzo         Hellfire Firestorm     +34  6        49% → 16%     6.8   23.7      3.5   13%       ·     1.2      ·
  Boar          Rage                   +29  7        57% → 29%     5.3   55.4     10.5   30%       ·     3.9   29.5
  Hentopius     Tentacle Slap          +23  6        34% → 11%     4.1   27.5      6.6   63%       ·       ·      ·
  God's Knight  God's Hand             +13  7        52% → 39%     7.5   22.1      3.0   24%     3.8       ·      ·
  Skelly Belly  Requiem                +11  4        26% → 15%     2.6   14.6      5.6   54%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +42  6         46% → 4%    23.4    0.6      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +38  5         38% → 0%    69.6   61.5      0.9    7%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +34  6        53% → 18%    46.0    9.3      0.2    4%       ·       ·     ·
  God's Knight  Sacred Sword      +33  6        56% → 23%    25.4   21.0      0.8   18%       ·       ·     ·
  Boar          Mud Throw         +28  6        44% → 16%    22.9    0.4      0.0    0%       ·       ·     ·
  Cat           Hairball          +26  7        54% → 28%    45.2    6.9      0.2    1%       ·       ·     ·
  Hentopius     Ink               +15  7        56% → 41%    72.5    6.0      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +8  7        59% → 52%    30.6    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -9  5        46% → 55%    39.4    2.8      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +44  7        56% → 12%     7.6    8.0      1.1     ·       ·    16.2     ·
  Skelly Belly  Bone Wall              +36  6        53% → 17%     8.7    9.5      1.1   19%       ·    12.6     ·
  Hentopius     Flick                  +31  7        56% → 24%     9.1   18.6      2.0     ·       ·     9.4     ·
  Cat           Yarnball               +29  6        54% → 24%    56.5    4.9      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +26  6        44% → 19%     4.2      ·        ·     ·       ·       ·  47.0
  Demzo         Soul Siphon            +26  6        46% → 20%     4.3      ·        ·     ·       ·     4.3  18.2
  Witch         Summon Mr. Eyeball     +20  6        38% → 18%    25.1   11.5      0.5    7%       ·    16.9     ·
  Sun           Solar Wind             +15  6        59% → 44%     5.6      ·        ·     ·       ·    10.9     ·
  Fastboy       Homing Ball            +13  6        46% → 33%     9.2   13.3      1.4   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +49  6         54% → 5%    10.5   21.3      2.0   53%    12.2     2.0    3.7
  Sun           Sunray                 +48  6        59% → 12%     5.4   63.1     11.7   49%       ·       ·      ·
  Hentopius     Tentacle Slap          +37  7        56% → 19%     5.2   29.5      5.6   53%       ·       ·      ·
  Witch         Ritual                 +36  5         38% → 2%     7.7      ·        ·     ·       ·       ·  -46.6
  Demzo         Hellfire Firestorm     +31  5        46% → 14%     7.3   17.1      2.3    9%       ·     0.6      ·
  Fastboy       Speed of Sound         +29  6        46% → 16%     5.3   50.0      9.5   24%       ·       ·      ·
  Skelly Belly  Requiem                +28  5        53% → 25%     3.1   19.5      6.2   52%       ·       ·      ·
  God's Knight  God's Hand             +17  7        56% → 39%     7.5   11.3      1.5   12%     2.0       ·      ·
  Boar          Rage                   +13  6        44% → 32%     5.5   25.3      4.6   15%       ·     3.6   18.5

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Cat           Hairball          +41  6        73% → 33%    45.6    5.8      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +38  5         38% → 0%    72.6   59.2      0.8    6%       ·       ·     ·
  Fastboy       Dash Ball         +33  6         41% → 8%    25.2    1.5      0.1    0%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +30  6        50% → 20%    46.4    8.4      0.2    3%       ·       ·     ·
  God's Knight  Sacred Sword      +23  5         32% → 9%    24.8   19.9      0.8   18%       ·       ·     ·
  Demzo         Ember Toss        +12  6        69% → 57%    40.8    3.6      0.1    1%       ·       ·     ·
  Hentopius     Ink                +8  5        53% → 45%    72.6    5.1      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +4  5        29% → 24%    23.2    0.4      0.0    0%       ·       ·     ·
  Sun           Solar Orb          -1  6        66% → 67%    30.0    0.6      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +46  6        69% → 23%     4.5      ·        ·     ·       ·     4.5  19.1
  Cat           Yarnball               +38  5        73% → 36%    55.5    4.5      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +35  6         38% → 3%    26.1   10.9      0.4    6%       ·    18.6     ·
  Hentopius     Flick                  +31  6        53% → 22%     9.4   13.0      1.4     ·       ·     9.8     ·
  Skelly Belly  Bone Wall              +28  6        50% → 22%     8.8    8.9      1.0   17%       ·    13.9     ·
  Boar          Iron Hide              +26  5         29% → 3%     4.2      ·        ·     ·       ·       ·  46.0
  God's Knight  Divine Aegis           +21  5        32% → 11%     7.7    3.1      0.4     ·       ·    17.1     ·
  Sun           Solar Wind             +11  6        66% → 55%     5.3      ·        ·     ·       ·    10.4     ·
  Fastboy       Homing Ball            +11  6        41% → 29%    10.1   10.4      1.0   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +59  5        73% → 14%    10.1   26.0      2.6   60%    14.9     1.3    3.0
  Sun           Sunray                 +45  6        66% → 21%     5.2   65.5     12.5   43%       ·       ·      ·
  Demzo         Hellfire Firestorm     +41  6        69% → 28%     7.4   17.9      2.4    9%       ·     0.3      ·
  Witch         Ritual                 +33  6         38% → 5%     8.0      ·        ·     ·       ·       ·  -48.1
  Fastboy       Speed of Sound         +29  6        41% → 12%     5.5   42.0      7.6   17%       ·       ·      ·
  Hentopius     Tentacle Slap          +23  7        53% → 30%     4.3   23.7      5.5   53%       ·       ·      ·
  Skelly Belly  Requiem                +16  5        50% → 34%     3.3   20.9      6.3   48%       ·       ·      ·
  Boar          Rage                    -4  5        29% → 33%     5.5    6.2      1.1    5%       ·     4.1   11.3
  God's Knight  God's Hand              -6  5        32% → 38%     7.2    0.3      0.0    0%     0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +62  3         62% → 1%    50.9   70.5      1.4   11%       ·       ·     ·
  Fastboy       Dash Ball         +41  3         44% → 3%    17.5    4.3      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +38  3        50% → 13%    22.8   31.3      1.4   24%       ·       ·     ·
  Boar          Mud Throw         +33  3        44% → 11%    21.0    7.5      0.4    2%       ·       ·     ·
  Cat           Hairball          +30  3        58% → 28%    36.7   20.0      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +27  3        37% → 10%    40.0   14.8      0.4    6%       ·       ·     ·
  Hentopius     Ink               +23  3        48% → 25%    60.8   11.2      0.2    6%       ·       ·     ·
  Demzo         Ember Toss        +20  3        55% → 35%    32.9   19.8      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +18  3        51% → 33%    25.2    8.5      0.3    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +37  3        50% → 13%     6.2    7.2      1.2     ·       ·    12.9     ·
  Witch         Summon Mr. Eyeball     +36  3        62% → 26%    17.7   13.1      0.7    9%       ·    12.1     ·
  Cat           Yarnball               +33  3        58% → 25%    47.7   17.0      0.4    3%       ·       ·     ·
  Demzo         Soul Siphon            +28  3        55% → 27%     3.6      ·        ·     ·       ·     3.6  17.3
  Skelly Belly  Bone Wall              +27  3        37% → 10%     7.6    8.3      1.1   18%       ·    11.5     ·
  Boar          Iron Hide              +27  3        44% → 17%     4.7      ·        ·     ·       ·       ·  52.4
  Hentopius     Flick                  +25  3        48% → 23%     7.9   20.7      2.6     ·       ·     7.9     ·
  Sun           Solar Wind             +15  3        51% → 36%     4.8      ·        ·     ·       ·     8.7     ·
  Fastboy       Homing Ball            +11  3        44% → 33%     7.1   13.8      2.0   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +53  3         62% → 9%     5.8      ·        ·     ·       ·       ·  -33.1
  Cat           Cat Leap               +47  3        58% → 11%     8.2   14.7      1.8   48%     8.6     1.8    4.1
  Demzo         Hellfire Firestorm     +40  3        55% → 15%     6.3   23.4      3.7   12%       ·     0.8      ·
  Sun           Sunray                 +40  3        51% → 11%     4.5   58.8     12.9   56%       ·       ·      ·
  Fastboy       Speed of Sound         +27  3        44% → 17%     4.1   49.6     12.1   31%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  3        48% → 27%     4.0   25.5      6.4   59%       ·       ·      ·
  Skelly Belly  Requiem                +15  2        37% → 22%     2.7   18.0      6.6   54%       ·       ·      ·
  God's Knight  God's Hand             +14  3        50% → 37%     6.8   13.7      2.0   16%     2.4       ·      ·
  Boar          Rage                   +11  3        44% → 33%     5.0   34.4      6.9   22%       ·     3.6   25.6

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +93     +38      +38  +62
  Witch · Ritual (E)                  +63     +81     +36      +33  +53
  Cat · Cat Leap (E)                  +38     +40     +49      +59  +47
  Fastboy · Dash Ball (Q)             +35     +53     +42      +33  +41
  Demzo · Hellfire Firestorm (E)      +55     +34     +31      +41  +40
  Sun · Sunray (E)                    +34     +34     +48      +45  +40
  God's Knight · Sacred Sword (Q)     +61     +33     +33      +23  +38
  God's Knight · Divine Aegis (W)     +45     +39     +44      +21  +37
  Witch · Summon Mr. Eyeball (W)      +38     +52     +20      +35  +36
  Boar · Mud Throw (Q)                +45     +53     +28       +4  +33
  Cat · Yarnball (W)                  +30     +33     +29      +38  +33
  Cat · Hairball (Q)                  +34     +18     +26      +41  +30
  Demzo · Soul Siphon (W)             +10     +30     +26      +46  +28
  Skelly Belly · Bone Wall (W)        +19     +26     +36      +28  +27
  Fastboy · Speed of Sound (E)         +9     +41     +29      +29  +27
  Boar · Iron Hide (W)                +25     +30     +26      +26  +27
  Skelly Belly · Skeleton Ball (Q)    +18     +24     +34      +30  +27
  Hentopius · Flick (W)               +13     +25     +31      +31  +25
  Hentopius · Ink (Q)                 +51     +19     +15       +8  +23
  Hentopius · Tentacle Slap (E)        +3     +23     +37      +23  +21
  Demzo · Ember Toss (Q)              +51     +28      -9      +12  +20
  Sun · Solar Orb (Q)                 +38     +29      +8       -1  +18
  Sun · Solar Wind (W)                +20     +13     +15      +11  +15
  Skelly Belly · Requiem (E)           +5     +11     +28      +16  +15
  God's Knight · God's Hand (E)       +30     +13     +17       -6  +14
  Boar · Rage (E)                      +6     +29     +13       -4  +11
  Fastboy · Homing Ball (W)           +13      +6     +13      +11  +11

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    5.9    12.6    16.2     17.1  12.9
  Witch · Summon Mr. Eyeball (W)     4.4     8.4    16.9     18.6  12.1
  Skelly Belly · Bone Wall (W)       8.9    10.6    12.6     13.9  11.5
  Sun · Solar Wind (W)               5.4     7.9    10.9     10.4   8.7
  Hentopius · Flick (W)              4.4     7.8     9.4      9.8   7.9
  Boar · Rage (E)                    2.7     3.9     3.6      4.1   3.6
  Demzo · Soul Siphon (W)            1.4     4.1     4.3      4.5   3.6
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     1.0     1.2     0.6      0.3   0.8

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1252.3s.

exit 0
```

### Raw output (`npm run skills`, round-3 after)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 933.3s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +80  5         80% → 0%    17.3   29.3      1.7   12%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    28.2   80.8      2.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.3   19.2      1.7   14%       ·       ·     ·
  Cat           Hairball          +50  6        65% → 15%    21.7   39.8      1.8   15%       ·       ·     ·
  Demzo         Ember Toss        +48  6         51% → 4%    23.9   41.2      1.7   15%       ·       ·     ·
  God's Knight  Sacred Sword      +40  6         45% → 5%    14.8   42.7      2.9   49%       ·       ·     ·
  Sun           Solar Orb         +31  5         31% → 0%    17.6   31.6      1.8   15%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +22  5         23% → 1%    13.6   12.5      0.9   15%       ·       ·     ·
  Hentopius     Ink               +20  5         20% → 0%    37.0   14.5      0.4   13%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +54  6        79% → 25%     9.3   14.3      1.5   20%       ·     7.0     ·
  Cat           Yarnball               +45  7        65% → 20%    21.2   41.5      2.0   16%       ·       ·     ·
  Boar          Iron Hide              +40  6        80% → 40%     4.0      ·        ·     ·       ·       ·  47.4
  God's Knight  Divine Aegis           +34  6        45% → 11%     4.0    4.9      1.2     ·       ·     8.3     ·
  Fastboy       Homing Ball            +31  6        56% → 25%     3.3   23.4      7.2   57%       ·       ·     ·
  Skelly Belly  Bone Wall              +21  5         23% → 1%     4.3    4.6      1.1   17%       ·     7.5     ·
  Hentopius     Flick                  +18  5         20% → 3%     4.4   19.8      4.5     ·       ·     4.0     ·
  Sun           Solar Wind             +16  6        31% → 15%     3.0      ·        ·     ·       ·     4.7     ·
  Demzo         Soul Siphon            +16  5        51% → 35%     3.9      ·        ·     ·       ·     3.9  20.1

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +46  6        79% → 33%     2.9      ·        ·     ·       ·       ·  -15.0
  Demzo         Hellfire Firestorm     +39  6        51% → 13%     3.2   35.1     11.0   18%       ·     0.2      ·
  Boar          Rage                   +38  6        80% → 43%     2.9   65.4     22.7   60%       ·     2.0   28.1
  God's Knight  God's Hand             +34  6        45% → 11%     3.8   29.6      7.8   65%     5.0       ·      ·
  Fastboy       Speed of Sound         +26  7        56% → 30%     1.6   41.5     26.0   55%       ·       ·      ·
  Cat           Cat Leap               +24  6        65% → 41%     3.0    3.6      1.2   45%     2.3     1.3    3.5
  Sun           Sunray                 +20  6        31% → 11%     2.2   40.5     18.1   87%       ·       ·      ·
  Skelly Belly  Requiem                +16  5         23% → 7%     3.9   42.6     10.8   71%       ·       ·      ·
  Hentopius     Tentacle Slap          +13  4         20% → 8%     2.7   25.1      9.3   64%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +68  5         71% → 4%    29.6   11.1      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +57  6         57% → 1%    17.7    9.6      0.5    5%       ·       ·     ·
  Witch         Hex Bolt          +54  6         54% → 0%    56.4   64.3      1.1   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +49  6        61% → 12%    20.6   14.5      0.7   12%       ·       ·     ·
  God's Knight  Sacred Sword      +34  6        63% → 29%    19.5   42.6      2.2   43%       ·       ·     ·
  Sun           Solar Orb         +30  6         36% → 6%    29.3   16.2      0.6    5%       ·       ·     ·
  Cat           Hairball          +29  5        44% → 15%    46.3   24.1      0.5    5%       ·       ·     ·
  Demzo         Ember Toss        +26  6        41% → 16%    44.4   27.1      0.6    5%       ·       ·     ·
  Hentopius     Ink               +23  5         23% → 0%    64.1    8.1      0.1    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +57  6         61% → 4%     6.2    7.8      1.2   21%       ·    10.1     ·
  Witch         Summon Mr. Eyeball     +45  6         54% → 9%    18.6   22.5      1.2   16%       ·    14.3     ·
  Boar          Iron Hide              +44  7        71% → 27%     5.9      ·        ·     ·       ·       ·  64.0
  Cat           Yarnball               +28  6        44% → 16%    45.9   29.2      0.6    6%       ·       ·     ·
  Sun           Solar Wind             +28  6         36% → 9%     4.6      ·        ·     ·       ·     7.8     ·
  Demzo         Soul Siphon            +27  6        41% → 14%     7.1      ·        ·     ·       ·     7.1  38.5
  Hentopius     Flick                  +23  5         23% → 0%     7.5   11.2      1.5     ·       ·     7.3     ·
  God's Knight  Divine Aegis           +23  6        63% → 40%     5.4    4.6      0.9     ·       ·    11.2     ·
  Fastboy       Homing Ball            +18  6        57% → 40%     5.0   24.8      4.9   43%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Skelly Belly  Requiem                +50  6        61% → 11%     6.0   62.1     10.4   66%       ·       ·      ·
  Witch         Ritual                 +42  7        54% → 12%     5.7      ·        ·     ·       ·       ·  -31.3
  Boar          Rage                   +41  7        71% → 31%     4.9   73.6     15.1   33%       ·     3.6   33.9
  God's Knight  God's Hand             +39  6        63% → 24%     5.9   38.4      6.6   55%     6.3       ·      ·
  Cat           Cat Leap               +34  6        44% → 10%     8.2   13.1      1.6   54%     8.1     3.1    7.0
  Demzo         Hellfire Firestorm     +33  6         41% → 9%     6.2   30.9      5.0   13%       ·     0.2      ·
  Sun           Sunray                 +30  7         36% → 6%     4.0   50.7     12.6   71%       ·       ·      ·
  Fastboy       Speed of Sound         +29  7        57% → 29%     2.8   54.9     19.5   41%       ·       ·      ·
  Hentopius     Tentacle Slap          +14  6         23% → 9%     5.3   35.5      6.7   51%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +60  5         61% → 1%    29.3    4.0      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +47  6        81% → 34%    23.5   10.4      0.4    8%       ·       ·     ·
  God's Knight  Sacred Sword      +34  5         38% → 4%    26.2   43.6      1.7   38%       ·       ·     ·
  Hentopius     Ink               +31  6        45% → 14%    76.1    7.7      0.1    5%       ·       ·     ·
  Sun           Solar Orb         +28  6        57% → 30%    32.8    8.7      0.3    2%       ·       ·     ·
  Cat           Hairball          +26  6        54% → 28%    56.6   12.8      0.2    2%       ·       ·     ·
  Demzo         Ember Toss        +25  5        55% → 30%    53.0   14.3      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +24  6        35% → 11%    33.4    3.2      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +23  5         23% → 0%    75.6   51.5      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +59  5        81% → 21%     7.0    8.1      1.2   19%       ·    11.1     ·
  Hentopius     Flick                  +35  6        45% → 10%     8.6    9.7      1.1     ·       ·     8.3     ·
  Demzo         Soul Siphon            +35  6        55% → 20%     7.3      ·        ·     ·       ·     7.3  36.6
  Fastboy       Homing Ball            +29  6        61% → 33%     8.3   21.3      2.6   30%       ·       ·     ·
  God's Knight  Divine Aegis           +26  5        38% → 12%     7.5    3.3      0.4     ·       ·    17.1     ·
  Cat           Yarnball               +26  7        54% → 29%    56.5    8.3      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +23  7        57% → 34%     5.1      ·        ·     ·       ·     9.2     ·
  Boar          Iron Hide              +16  5        35% → 19%     5.3      ·        ·     ·       ·       ·  59.2
  Witch         Summon Mr. Eyeball     +11  6        23% → 13%    24.9   15.1      0.6    8%       ·    18.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +51  6         54% → 3%     9.7   23.2      2.4   61%    13.6     3.1    6.7
  Fastboy       Speed of Sound         +42  6        61% → 19%     4.7   55.1     11.7   25%       ·       ·      ·
  Sun           Sunray                 +38  6        57% → 20%     4.7   62.9     13.3   60%       ·       ·      ·
  Skelly Belly  Requiem                +38  6        81% → 43%     7.2   70.2      9.8   66%       ·       ·      ·
  Hentopius     Tentacle Slap          +29  6        45% → 16%     6.0   40.9      6.8   56%       ·       ·      ·
  Demzo         Hellfire Firestorm     +28  6        55% → 27%     6.9   15.4      2.2    9%       ·     0.2      ·
  Witch         Ritual                 +18  5         23% → 5%     7.4      ·        ·     ·       ·       ·  -44.5
  Boar          Rage                    +3  5        35% → 33%     5.3   23.8      4.5    9%       ·     3.6   18.2
  God's Knight  God's Hand              +1  4        38% → 38%     6.5    5.3      0.8    6%     0.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +66  5         66% → 0%    67.9   76.0      1.1    9%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +41  6        84% → 43%    23.8   11.9      0.5    9%       ·       ·     ·
  Sun           Solar Orb         +31  6        70% → 39%    25.1    6.3      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +28  5         33% → 5%    26.1   40.9      1.6   36%       ·       ·     ·
  Fastboy       Dash Ball         +24  5         24% → 0%    31.3    2.6      0.1    1%       ·       ·     ·
  Hentopius     Ink               +21  5        49% → 28%    77.8    9.1      0.1    5%       ·       ·     ·
  Demzo         Ember Toss        +21  6        49% → 29%    51.3   10.6      0.2    2%       ·       ·     ·
  Cat           Hairball          +16  6        50% → 34%    54.7    5.6      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +14  5        26% → 12%    32.3    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +69  5        84% → 15%     7.2    9.6      1.3   24%       ·    11.4     ·
  Witch         Summon Mr. Eyeball     +45  7        66% → 21%    22.3   12.0      0.5    8%       ·    15.6     ·
  Demzo         Soul Siphon            +33  5        49% → 17%     6.5      ·        ·     ·       ·     6.5  33.5
  Hentopius     Flick                  +26  5        49% → 23%     8.6   14.1      1.7     ·       ·     8.1     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.1      ·        ·     ·       ·       ·  58.0
  God's Knight  Divine Aegis           +17  5        33% → 16%     7.5    1.8      0.2     ·       ·    17.6     ·
  Cat           Yarnball               +15  6        50% → 35%    54.6    6.2      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +13  6        70% → 57%     4.0      ·        ·     ·       ·     7.0     ·
  Fastboy       Homing Ball             +9  6        24% → 15%     8.8   11.1      1.3   19%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +59  6         66% → 7%     6.8      ·        ·     ·       ·       ·  -41.0
  Sun           Sunray                 +51  6        70% → 19%     3.8   77.3     20.3   64%       ·       ·      ·
  Cat           Cat Leap               +41  6         50% → 9%     9.7   24.4      2.5   65%    14.2     2.2    5.4
  Skelly Belly  Requiem                +39  6        84% → 44%     7.2   64.4      8.9   66%       ·       ·      ·
  Demzo         Hellfire Firestorm     +22  5        49% → 28%     6.7   21.3      3.2   14%       ·     0.2      ·
  Hentopius     Tentacle Slap          +15  6        49% → 34%     5.9   33.9      5.7   49%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.3    8.6      1.6    4%       ·     4.1   16.1
  Fastboy       Speed of Sound          +7  4        24% → 17%     4.8   31.4      6.5   16%       ·       ·      ·
  God's Knight  God's Hand              -1  5        33% → 34%     6.1    1.0      0.2    1%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +55  3         55% → 0%    57.0   68.2      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +49  3         50% → 0%    22.4    8.8      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +46  3         53% → 7%    28.2   10.9      0.4    3%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +40  3        62% → 22%    20.4   12.3      0.6   10%       ·       ·     ·
  God's Knight  Sacred Sword      +34  3        45% → 11%    21.6   42.5      2.0   40%       ·       ·     ·
  Cat           Hairball          +30  3        53% → 23%    44.8   20.5      0.5    4%       ·       ·     ·
  Sun           Solar Orb         +30  3        49% → 19%    26.2   15.7      0.6    5%       ·       ·     ·
  Demzo         Ember Toss        +30  3        49% → 20%    43.1   23.3      0.5    5%       ·       ·     ·
  Hentopius     Ink               +24  2        34% → 10%    63.8    9.9      0.2    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +52  3        62% → 10%     6.2    7.5      1.2   21%       ·    10.0     ·
  Witch         Summon Mr. Eyeball     +39  3        55% → 17%    18.7   16.0      0.9   11%       ·    13.8     ·
  Boar          Iron Hide              +29  3        53% → 24%     5.1      ·        ·     ·       ·       ·  57.1
  Cat           Yarnball               +28  3        53% → 25%    44.6   21.3      0.5    4%       ·       ·     ·
  Demzo         Soul Siphon            +28  3        49% → 22%     6.2      ·        ·     ·       ·     6.2  32.2
  Hentopius     Flick                  +25  2         34% → 9%     7.3   13.7      1.9     ·       ·     6.9     ·
  God's Knight  Divine Aegis           +25  3        45% → 20%     6.1    3.6      0.6     ·       ·    13.6     ·
  Fastboy       Homing Ball            +22  3        50% → 28%     6.3   20.2      3.2   32%       ·       ·     ·
  Sun           Solar Wind             +20  3        49% → 29%     4.2      ·        ·     ·       ·     7.2     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +41  3        55% → 14%     5.7      ·        ·     ·       ·       ·  -32.9
  Cat           Cat Leap               +38  3        53% → 16%     7.7   16.1      2.1   59%     9.5     2.4    5.7
  Skelly Belly  Requiem                +36  3        62% → 26%     6.1   59.8      9.9   67%       ·       ·      ·
  Sun           Sunray                 +35  3        49% → 14%     3.7   57.9     15.6   68%       ·       ·      ·
  Demzo         Hellfire Firestorm     +30  3        49% → 19%     5.7   25.7      4.5   13%       ·     0.2      ·
  Fastboy       Speed of Sound         +26  3        50% → 24%     3.5   45.7     13.1   29%       ·       ·      ·
  Boar          Rage                   +22  3        53% → 31%     4.6   42.9      9.3   19%       ·     3.3   24.1
  God's Knight  God's Hand             +18  3        45% → 27%     5.6   18.6      3.3   28%     3.1       ·      ·
  Hentopius     Tentacle Slap          +18  3        34% → 17%     5.0   33.9      6.8   53%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +54     +23      +66  +55
  Skelly Belly · Bone Wall (W)        +21     +57     +59      +69  +52
  Fastboy · Dash Ball (Q)             +56     +57     +60      +24  +49
  Boar · Mud Throw (Q)                +80     +68     +24      +14  +46
  Witch · Ritual (E)                  +46     +42     +18      +59  +41
  Skelly Belly · Skeleton Ball (Q)    +22     +49     +47      +41  +40
  Witch · Summon Mr. Eyeball (W)      +54     +45     +11      +45  +39
  Cat · Cat Leap (E)                  +24     +34     +51      +41  +38
  Skelly Belly · Requiem (E)          +16     +50     +38      +39  +36
  Sun · Sunray (E)                    +20     +30     +38      +51  +35
  God's Knight · Sacred Sword (Q)     +40     +34     +34      +28  +34
  Cat · Hairball (Q)                  +50     +29     +26      +16  +30
  Demzo · Hellfire Firestorm (E)      +39     +33     +28      +22  +30
  Sun · Solar Orb (Q)                 +31     +30     +28      +31  +30
  Demzo · Ember Toss (Q)              +48     +26     +25      +21  +30
  Boar · Iron Hide (W)                +40     +44     +16      +17  +29
  Cat · Yarnball (W)                  +45     +28     +26      +15  +28
  Demzo · Soul Siphon (W)             +16     +27     +35      +33  +28
  Fastboy · Speed of Sound (E)        +26     +29     +42       +7  +26
  Hentopius · Flick (W)               +18     +23     +35      +26  +25
  God's Knight · Divine Aegis (W)     +34     +23     +26      +17  +25
  Hentopius · Ink (Q)                 +20     +23     +31      +21  +24
  Boar · Rage (E)                     +38     +41      +3       +8  +22
  Fastboy · Homing Ball (W)           +31     +18     +29       +9  +22
  Sun · Solar Wind (W)                +16     +28     +23      +13  +20
  God's Knight · God's Hand (E)       +34     +39      +1       -1  +18
  Hentopius · Tentacle Slap (E)       +13     +14     +29      +15  +18

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Witch · Summon Mr. Eyeball (W)     7.0    14.3    18.4     15.6  13.8
  God's Knight · Divine Aegis (W)    8.3    11.2    17.1     17.6  13.6
  Skelly Belly · Bone Wall (W)       7.5    10.1    11.1     11.4  10.0
  Sun · Solar Wind (W)               4.7     7.8     9.2      7.0   7.2
  Hentopius · Flick (W)              4.0     7.3     8.3      8.1   6.9
  Demzo · Soul Siphon (W)            3.9     7.1     7.3      6.5   6.2
  Boar · Rage (E)                    2.0     3.6     3.6      4.1   3.3
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     0.2     0.2     0.2      0.2   0.2

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    21.4   82.2      3.8   31%       ·       ·     ·
  God's Knight  Sacred Sword      +60  6         61% → 1%    15.7   53.3      3.4   44%       ·       ·     ·
  Demzo         Ember Toss        +55  6         56% → 1%    18.9   45.8      2.4   22%       ·       ·     ·
  Hentopius     Ink               +48  6         48% → 0%    31.1   22.8      0.7   20%       ·       ·     ·
  Boar          Mud Throw         +44  6         44% → 0%    15.7   20.6      1.3    9%       ·       ·     ·
  Cat           Hairball          +43  6        61% → 19%    19.2   41.9      2.2   20%       ·       ·     ·
  Sun           Solar Orb         +40  6         41% → 1%    14.6   26.4      1.8   19%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.7   12.9      1.7   14%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +6  4        25% → 19%    11.3   10.7      0.9   16%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +46  6        61% → 15%     3.3    7.7      2.4     ·       ·     5.7     ·
  Cat           Yarnball               +39  7        61% → 23%    28.0   40.3      1.4   12%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +33  6        79% → 46%     5.9   10.4      1.8   23%       ·     4.3     ·
  Boar          Iron Hide              +24  6        44% → 20%     4.8      ·        ·     ·       ·       ·  56.4
  Sun           Solar Wind             +23  6        41% → 19%     3.2      ·        ·     ·       ·     4.7     ·
  Skelly Belly  Bone Wall              +23  5         25% → 3%     3.6    5.7      1.6   25%       ·     5.2     ·
  Fastboy       Homing Ball            +20  6        35% → 15%     3.1   14.8      4.8   38%       ·       ·     ·
  Hentopius     Flick                  +11  6        48% → 36%     4.3   28.0      6.5     ·       ·     4.1     ·
  Demzo         Soul Siphon            +10  4        56% → 46%     1.4      ·        ·     ·       ·     1.4   9.4

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +63  5        79% → 16%     2.6      ·        ·     ·       ·       ·  -11.9
  Demzo         Hellfire Firestorm     +53  6         56% → 4%     3.7   36.1      9.8   23%       ·     0.3      ·
  Cat           Cat Leap               +43  6        61% → 18%     3.4    2.2      0.6   26%     1.4     1.2    3.2
  God's Knight  God's Hand             +35  6        61% → 26%     4.9   21.4      4.3   36%     3.9       ·      ·
  Sun           Sunray                 +34  6         41% → 7%     2.7   51.1     19.0   81%       ·       ·      ·
  Fastboy       Speed of Sound         +15  7        35% → 20%     1.9   44.5     23.4   63%       ·       ·      ·
  Skelly Belly  Requiem                 +9  5        25% → 16%     3.3   40.6     12.3   70%       ·       ·      ·
  Boar          Rage                    +5  7        44% → 39%     3.8   51.9     13.7   48%       ·     2.7   43.2
  Hentopius     Tentacle Slap           +3  5        48% → 45%     1.9   18.7      9.7   75%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +91  3         93% → 3%    38.5   80.4      2.1   19%       ·       ·     ·
  Boar          Mud Throw         +49  6         53% → 4%    21.8    8.3      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +48  6         48% → 0%    13.9    2.6      0.2    2%       ·       ·     ·
  Sun           Solar Orb         +31  6         39% → 8%    24.1    6.8      0.3    3%       ·       ·     ·
  Demzo         Ember Toss        +28  6        46% → 19%    32.2   26.6      0.8    7%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +28  5        55% → 28%    17.6    8.9      0.5    9%       ·       ·     ·
  God's Knight  Sacred Sword      +27  7        46% → 19%    23.3   26.6      1.1   20%       ·       ·     ·
  Hentopius     Ink               +18  6        33% → 15%    57.0    8.0      0.1    5%       ·       ·     ·
  Cat           Hairball          +16  7        39% → 23%    36.0   25.5      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +51  6         55% → 4%     5.7    9.5      1.7   29%       ·     7.2     ·
  Witch         Summon Mr. Eyeball     +48  6        93% → 45%    13.4   18.7      1.4   16%       ·     8.3     ·
  God's Knight  Divine Aegis           +36  5        46% → 10%     6.0   10.1      1.7     ·       ·    11.8     ·
  Demzo         Soul Siphon            +33  6        46% → 14%     4.1      ·        ·     ·       ·     4.1  22.4
  Boar          Iron Hide              +29  6        53% → 24%     5.2      ·        ·     ·       ·       ·  58.0
  Cat           Yarnball               +28  6        39% → 11%    48.6   17.9      0.4    3%       ·       ·     ·
  Hentopius     Flick                  +24  6         33% → 9%     7.6   22.9      3.0     ·       ·     7.5     ·
  Sun           Solar Wind             +17  6        39% → 22%     4.9      ·        ·     ·       ·     7.6     ·
  Fastboy       Homing Ball            +13  7        48% → 35%     6.0   16.1      2.7   24%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +82  4        93% → 11%     4.6      ·        ·     ·       ·       ·  -25.2
  Fastboy       Speed of Sound         +40  6         48% → 8%     3.6   61.0     17.0   46%       ·       ·      ·
  Skelly Belly  Requiem                +37  6        55% → 18%     5.3   60.0     11.3   69%       ·       ·      ·
  Cat           Cat Leap               +35  6         39% → 4%     8.4   10.1      1.2   41%     6.2     2.9    7.5
  Sun           Sunray                 +34  6         39% → 5%     4.5   55.6     12.3   63%       ·       ·      ·
  Demzo         Hellfire Firestorm     +32  6        46% → 14%     6.6   23.0      3.5   14%       ·     0.4      ·
  Boar          Rage                   +24  7        53% → 29%     5.2   55.4     10.7   32%       ·     3.8   30.3
  Hentopius     Tentacle Slap          +21  6        33% → 11%     4.0   25.4      6.4   60%       ·       ·      ·
  God's Knight  God's Hand             +14  6        46% → 31%     7.5   22.1      3.0   24%     3.8       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +38  5         38% → 0%    69.4   62.8      0.9    7%       ·       ·     ·
  Fastboy       Dash Ball         +34  6         38% → 4%    22.3    0.8      0.0    0%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +31  5        89% → 59%    19.9    7.3      0.4    7%       ·       ·     ·
  Boar          Mud Throw         +28  6        44% → 16%    23.4    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +24  6        46% → 23%    24.2   19.6      0.8   17%       ·       ·     ·
  Cat           Hairball          +15  6        43% → 28%    44.2    6.9      0.2    1%       ·       ·     ·
  Hentopius     Ink               +11  7        52% → 41%    66.9    5.5      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +8  7        58% → 51%    29.7    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss        -11  5        42% → 53%    39.2    3.0      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +74  5        89% → 16%     6.5   13.1      2.0   34%       ·     8.0     ·
  God's Knight  Divine Aegis           +34  6        46% → 12%     7.2    8.0      1.1     ·       ·    14.7     ·
  Hentopius     Flick                  +28  7        52% → 24%     8.5   18.6      2.2     ·       ·     8.9     ·
  Boar          Iron Hide              +25  6        44% → 19%     4.4      ·        ·     ·       ·       ·  49.6
  Demzo         Soul Siphon            +23  5        42% → 19%     4.6      ·        ·     ·       ·     4.6  19.5
  Cat           Yarnball               +21  5        43% → 22%    55.2    5.3      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +21  6        38% → 18%    25.0   11.8      0.5    7%       ·    17.2     ·
  Sun           Solar Wind             +19  6        58% → 39%     5.4      ·        ·     ·       ·     9.9     ·
  Fastboy       Homing Ball             +9  5        38% → 29%     8.8   12.1      1.4   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +46  6        58% → 12%     5.2   62.5     12.0   47%       ·       ·      ·
  Skelly Belly  Requiem                +44  6        89% → 46%     6.4   68.5     10.7   67%       ·       ·      ·
  Cat           Cat Leap               +38  6         43% → 4%    10.3   21.0      2.0   53%    12.0     2.0    6.0
  Witch         Ritual                 +37  5         38% → 1%     7.7      ·        ·     ·       ·       ·  -46.5
  Hentopius     Tentacle Slap          +33  7        52% → 19%     4.7   26.5      5.7   55%       ·       ·      ·
  Fastboy       Speed of Sound         +32  5         38% → 6%     5.0   47.1      9.4   24%       ·       ·      ·
  Demzo         Hellfire Firestorm     +29  5        42% → 13%     7.4   18.8      2.5   10%       ·     0.2      ·
  God's Knight  God's Hand             +14  7        46% → 32%     7.7   11.4      1.5   12%     2.0       ·      ·
  Boar          Rage                   +12  6        44% → 32%     5.5   25.5      4.7   15%       ·     3.6   21.9

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +30  5         30% → 0%    71.8   57.5      0.8    6%       ·       ·     ·
  Cat           Hairball          +28  5        61% → 33%    45.1    5.8      0.1    1%       ·       ·     ·
  Fastboy       Dash Ball         +26  5         34% → 8%    23.7    1.5      0.1    0%       ·       ·     ·
  God's Knight  Sacred Sword      +14  4         23% → 9%    23.5   17.2      0.7   17%       ·       ·     ·
  Demzo         Ember Toss        +14  5        66% → 53%    40.0    3.6      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +9  4        85% → 76%    20.6    6.6      0.3    6%       ·       ·     ·
  Sun           Solar Orb          +8  7        70% → 62%    27.9    0.6      0.0    0%       ·       ·     ·
  Hentopius     Ink                +8  5        53% → 45%    67.7    5.0      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +5  5        28% → 23%    23.6    0.4      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +67  5        85% → 18%     6.5   13.7      2.1   36%       ·     8.3     ·
  Demzo         Soul Siphon            +44  6        66% → 23%     4.8      ·        ·     ·       ·     4.8  20.3
  Hentopius     Flick                  +31  6        53% → 22%     8.7   12.9      1.5     ·       ·     9.3     ·
  Witch         Summon Mr. Eyeball     +28  5         30% → 3%    25.9   11.3      0.4    7%       ·    18.7     ·
  Cat           Yarnball               +25  5        61% → 36%    54.9    4.5      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +25  5         28% → 3%     4.6      ·        ·     ·       ·       ·  50.9
  Sun           Solar Wind             +15  5        70% → 55%     5.0      ·        ·     ·       ·     8.7     ·
  God's Knight  Divine Aegis           +12  4        23% → 11%     7.2    3.1      0.4     ·       ·    15.7     ·
  Fastboy       Homing Ball             +5  6        34% → 29%     9.4    8.3      0.9   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +49  6        70% → 21%     4.9   66.7     13.7   42%       ·       ·      ·
  Cat           Cat Leap               +48  5        61% → 13%    10.0   25.3      2.5   60%    14.6     1.3    5.0
  Demzo         Hellfire Firestorm     +41  5        66% → 26%     7.6   19.3      2.5   10%       ·     0.3      ·
  Skelly Belly  Requiem                +34  5        85% → 51%     6.5   63.3      9.7   65%       ·       ·      ·
  Witch         Ritual                 +26  5         30% → 4%     7.9      ·        ·     ·       ·       ·  -47.5
  Hentopius     Tentacle Slap          +23  7        53% → 30%     3.8   22.6      5.9   56%       ·       ·      ·
  Fastboy       Speed of Sound         +23  6        34% → 12%     5.3   38.8      7.4   17%       ·       ·      ·
  Boar          Rage                    -5  5        28% → 33%     5.5    6.2      1.1    5%       ·     4.1   15.8
  God's Knight  God's Hand              -6  5        23% → 29%     7.3    0.1      0.0    0%    <0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +59  3         60% → 1%    50.3   70.7      1.4   12%       ·       ·     ·
  Fastboy       Dash Ball         +36  3         39% → 3%    16.9    4.4      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +31  3        42% → 11%    21.1    7.4      0.4    2%       ·       ·     ·
  God's Knight  Sacred Sword      +31  3        44% → 13%    21.7   29.2      1.3   23%       ·       ·     ·
  Cat           Hairball          +25  3        51% → 25%    36.1   20.0      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +22  3        52% → 30%    24.1    8.5      0.4    4%       ·       ·     ·
  Demzo         Ember Toss        +21  3        53% → 31%    32.6   19.7      0.6    5%       ·       ·     ·
  Hentopius     Ink               +21  3        46% → 25%    55.7   10.3      0.2    7%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +18  2        64% → 45%    17.3    8.4      0.5    9%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +54  3        64% → 10%     5.6   10.5      1.9   32%       ·     7.2     ·
  Witch         Summon Mr. Eyeball     +32  3        60% → 28%    17.5   13.0      0.7   10%       ·    12.1     ·
  God's Knight  Divine Aegis           +32  3        44% → 12%     5.9    7.2      1.2     ·       ·    12.0     ·
  Cat           Yarnball               +28  3        51% → 23%    46.7   17.0      0.4    3%       ·       ·     ·
  Demzo         Soul Siphon            +27  3        53% → 25%     3.7      ·        ·     ·       ·     3.7  17.9
  Boar          Iron Hide              +26  3        42% → 16%     4.8      ·        ·     ·       ·       ·  53.7
  Hentopius     Flick                  +23  3        46% → 23%     7.3   20.6      2.8     ·       ·     7.5     ·
  Sun           Solar Wind             +18  3        52% → 34%     4.6      ·        ·     ·       ·     7.8     ·
  Fastboy       Homing Ball            +12  3        39% → 27%     6.8   12.8      1.9   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +52  3         60% → 8%     5.7      ·        ·     ·       ·       ·  -32.8
  Cat           Cat Leap               +41  3        51% → 10%     8.0   14.6      1.8   49%     8.6     1.8    5.4
  Sun           Sunray                 +41  3        52% → 11%     4.3   59.0     13.6   55%       ·       ·      ·
  Demzo         Hellfire Firestorm     +38  3        53% → 14%     6.3   24.3      3.8   13%       ·     0.3      ·
  Skelly Belly  Requiem                +31  3        64% → 33%     5.4   58.1     10.8   67%       ·       ·      ·
  Fastboy       Speed of Sound         +27  3        39% → 11%     3.9   47.9     12.1   31%       ·       ·      ·
  Hentopius     Tentacle Slap          +20  3        46% → 26%     3.6   23.3      6.5   60%       ·       ·      ·
  God's Knight  God's Hand             +15  3        44% → 30%     6.8   13.8      2.0   16%     2.4       ·      ·
  Boar          Rage                    +9  3        42% → 33%     5.0   34.7      7.0   23%       ·     3.6   27.8

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +91     +38      +30  +59
  Skelly Belly · Bone Wall (W)        +23     +51     +74      +67  +54
  Witch · Ritual (E)                  +63     +82     +37      +26  +52
  Cat · Cat Leap (E)                  +43     +35     +38      +48  +41
  Sun · Sunray (E)                    +34     +34     +46      +49  +41
  Demzo · Hellfire Firestorm (E)      +53     +32     +29      +41  +38
  Fastboy · Dash Ball (Q)             +35     +48     +34      +26  +36
  Witch · Summon Mr. Eyeball (W)      +33     +48     +21      +28  +32
  God's Knight · Divine Aegis (W)     +46     +36     +34      +12  +32
  Boar · Mud Throw (Q)                +44     +49     +28       +5  +31
  God's Knight · Sacred Sword (Q)     +60     +27     +24      +14  +31
  Skelly Belly · Requiem (E)           +9     +37     +44      +34  +31
  Cat · Yarnball (W)                  +39     +28     +21      +25  +28
  Fastboy · Speed of Sound (E)        +15     +40     +32      +23  +27
  Demzo · Soul Siphon (W)             +10     +33     +23      +44  +27
  Boar · Iron Hide (W)                +24     +29     +25      +25  +26
  Cat · Hairball (Q)                  +43     +16     +15      +28  +25
  Hentopius · Flick (W)               +11     +24     +28      +31  +23
  Sun · Solar Orb (Q)                 +40     +31      +8       +8  +22
  Demzo · Ember Toss (Q)              +55     +28     -11      +14  +21
  Hentopius · Ink (Q)                 +48     +18     +11       +8  +21
  Hentopius · Tentacle Slap (E)        +3     +21     +33      +23  +20
  Sun · Solar Wind (W)                +23     +17     +19      +15  +18
  Skelly Belly · Skeleton Ball (Q)     +6     +28     +31       +9  +18
  God's Knight · God's Hand (E)       +35     +14     +14       -6  +15
  Fastboy · Homing Ball (W)           +20     +13      +9       +5  +12
  Boar · Rage (E)                      +5     +24     +12       -5   +9

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Witch · Summon Mr. Eyeball (W)     4.3     8.3    17.2     18.7  12.1
  God's Knight · Divine Aegis (W)    5.7    11.8    14.7     15.7  12.0
  Sun · Solar Wind (W)               4.7     7.6     9.9      8.7   7.8
  Hentopius · Flick (W)              4.1     7.5     8.9      9.3   7.5
  Skelly Belly · Bone Wall (W)       5.2     7.2     8.0      8.3   7.2
  Demzo · Soul Siphon (W)            1.4     4.1     4.6      4.8   3.7
  Boar · Rage (E)                    2.7     3.8     3.6      4.1   3.6
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     0.3     0.4     0.2      0.3   0.3

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 933.3s.
```

## Round 4 — Skeletons vs an enemy Bone Wall, warrior-first targeting, first-life crumble skulls

Fourth pass on the same branch. It changes three behaviors and nothing else, apart from their comments,
tooltips, passive text and unit tests. Every tuning value stays as defined in the code. No constant was
added or changed.

Both skill runs use the same settings (`npm run skills`, 10 games per matchup, seed 1, 15 threads,
20,160 matches):

- **Before:** the round-3 after run above. That is the tree round 4 started from.
- **After:** the finished round-4 tree. The run started at 22:36 and took 1,162.2 s.

No tuning file changed between the runs. `trainedWeights.json` was not retrained.

### Checks

| Command | Result |
| --- | --- |
| `npm test` | 22/22 PASS (3 new suites below; the latch-break suite's last-hit case rewritten) |
| `npx tsc -b` | exit 0, no errors |
| `npm run build` | exit 0 (only Vite's existing >500 kB chunk-size notice) |
| `npm run lint` | exit 0; 29 warnings, 0 errors (the same warnings as round 3) |
| `npm run skills` | exit 0, seed 1, tables below |

### Unit tests (new and changed suites)

| Suite | Result |
| --- | --- |
| Skeleton latch break: Q / W let go and march on, re-latch with hits kept, skull if killed or on the last hit, heaven (no skull) past the far baseline | PASS (q: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; w: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; killed after letting go -> skull; cat leap: shaken off, re-latched on landing; hunter chases & re-latches; last hit after a re-latch -> skull where it crumbled) |
| Skeletons vs an enemy Bone Wall: survive, latch, swing for damage (Ink too), normal break, hits kept, wait at a full wall; eyeballs still kill | PASS (q/w survive, latch (center, 0.2s windup), 2x5 @1s; lethal swing -> normal break, let go (hit kept), re-latched on the warrior; expired -> let go; hunter chases after; 3 slots on the wall, a 4th waits at the bones and takes a freed one (center); eyeball still kills) |
| Skeleton target priority: warrior first on engage & re-latch; guards nearest, then lower id (pool order / kind ignored) | PASS (first engage: warrior over a nearer eye / wall; re-latch: warrior over a nearer eye; guards: nearest, then the lower id (pool order and kind ignored)) |
| First-life crumble -> Skull Marker (warrior / Mr. Eyeball / Bone Wall); second life, far baseline & Aegis -> heaven | PASS (warrior: skull where it crumbled (bury, revive, lifespan, cap); eye / wall: skull where it crumbled; second life (skull / wall pop) on warrior / eye / wall: heaven; far baseline / Aegis: heaven) |

The other 18 suites passed unchanged, the deterministic replay suite included.

### Field check: Skelly Belly mirrors (AI vs AI)

`npm run skills` plays the 36 pairings of different warriors and no mirrors. Only Skelly Belly raises
Bone Walls, so change 1 never comes up in its tables. Changes 2 and 3 do (against the Witch, and in every
Skelly Belly match).

A separate check replayed the skill sim's own match loop on Skelly Belly mirrors: trained AI, seed 1,
Standard and Classic × normal / sweaty / perfect. Each of the 6 matches is deterministic.

- **As the AI plays:** no skeleton latched onto an enemy wall. Both sides keep Requiem on, which locks Q,
  so the few balls that flew burst in clashes. None hit a wall or a fighter.
- **With one side's Requiem held off:** its balls flew, and 13 burst on the enemy wall. Across the 6
  matches:
  - 14 latches and 19 swings at 5 dmg each (95 dmg);
  - 7 walls broken by a lethal swing;
  - 5 first-life crumbles on a wall, all 5 leaving a skull (none went to heaven);
  - 5 skeletons let go with their hits kept when the wall went;
  - no skeleton stuck at a wall, and never more than one on a wall at a time.
- **Every crumble seen,** on a warrior, a wall or (against the Witch) a Mr. Eyeball: a first life left a
  skull and a second life went to heaven, with no exception.

**Browser smoke:** a Blue AI vs Red AI Skelly Belly match ran on the Vite dev server in headless Chrome.

- Walls, Requiem pops, skull arcs, skulls and the HUD drew.
- The page logged no errors other than headless Chrome's autoplay and vibrate notices.
- As in the field check, no skeleton latched onto a wall while it ran, so the wall-latch pose was not
  seen in the browser.

### What changed

**1. Skeletons vs an enemy Bone Wall (mirror matches).** Touching an enemy wall no longer kills a
skeleton. Round 3's contact kill is gone.

- Within `SKELETON_ENGAGE_RANGE` of the bones it latches on. It uses the same latch, windup
  (`SKELETON_FIRST_SWING_SEC`) and swing cadence (`SKELETON_SWING_SEC`) as on a fighter.
  - Reach is measured to the surface of the wall's five femur segments, the same ones that stop balls.
  - Each wall has its own 3 front slots, in a row against the face of the bones on the side the skeleton
    came from. There is no queue.
- Each swing hits the wall for `SKELETON_DAMAGE`, like any other hit on it: Ink-amplified, with the
  wall's normal hitstop. It counts toward the skeleton's `SKELETON_MAX_HITS`.
- A lethal swing is the wall's normal break, with its Skeleton spawn.
- When the wall breaks or expires, the skeleton lets go, frees its slot and keeps its hits.
  - A Q / W skeleton marches on and latches onto whatever it reaches next, the warrior first.
  - A Requiem hunter chases.
- A wall never lets a free-moving skeleton through: a step into the bones is undone.
  - With all 3 slots taken, the skeleton waits at the bones until a slot frees or the wall goes.
- Round 3's Mr. Eyeball latch is unchanged, and its eyeballs still kill skeletons.

**2. Warrior-first targeting.** This applies on the first engage and on every re-latch.

- A skeleton with its target warrior in reach latches onto him, or queues for him, even with a guard
  nearer.
- Only when the warrior is out of reach does it pick a guard: the nearest Mr. Eyeball or Bone Wall in
  reach, by surface gap.
  - An exact tie goes to the lower entity id. Ids are shared by every entity kind, so pool order and kind
    don't matter.
  - A guard with all its slots taken is passed over for the next nearest.

**3. First-life crumbles leave a skull.** A first-life (Q / W) skeleton can crumble after its
`SKELETON_MAX_HITS`-th hit on a warrior, a Mr. Eyeball or a Bone Wall. It now dies like a killed one:
`killSkeleton` drops a Skull Marker where it crumbled.

- The usual rules apply:
  - the bury (`SKULL_TRANSITION_SEC`);
  - the cap (`SKULL_MAX_PER_TEAM`: one more sends the skull deepest in his own half to heaven);
  - the lifespan.
- A second-life skeleton still goes to heaven when it crumbles. That covers one revived from a skull and
  one popped by a Requiem wall.
- These still go to heaven with no skull:
  - marching past the far baseline unlatched;
  - touching a Divine Aegis.
- This reverses round 2's rule (last hit → heaven, no skull).

**Text.** These were updated:

- Skelly Belly's passive (the innate description and the header comment), plus his Q and W tooltips;
- the docs in `skelly_belly_skills.ts`;
- the HUD skeleton badge;
- the type docs for `latchTargetId`, `hitCount` and `skeleton_death`.

**Left alone:**

- tuning values;
- the AI, which counts skulls but doesn't model crumbles;
- `SkillEntityManager` and the Pass 1 handlers (the warrior-name suite still finds 0);
- the network protocol, which has no new state and stays at version 5;
- the renderer. A skeleton on a wall uses the latched pose it already had, facing the bones.

**Decisions** (the spec left these open):

- **A full wall holds the next skeleton.** With all 3 slots taken, the skeleton waits at the bones and
  doesn't queue. A full Mr. Eyeball is walked past (round 3's rule), because it doesn't block movement.
- **Starting inside the bones.** A skeleton can start inside them: the wall rose on it, or its ball
  burst there. It latches if a slot is free. Otherwise the bones don't hold it, so it can't get stuck.
- **Slot side.** A wall slot sits on whichever side of the wall the skeleton is on.
- **Latch break.** On a guard, a "latch break" means the guard is gone: broken, expired or killed.
  Nothing moves a latched skeleton, a Mr. Eyeball or a wall, so no leash distance was added.
- **Hitstop.** Wall swings use the wall's normal hitstop, as round 3's contact hit did.
- **Who the bones hold.** Only a free-moving skeleton is held by them. One latched onto (or queued for)
  the warrior moves with him, as before. Fighters don't collide with walls.

### Before / after (round-3 after → round-4 after, Δ)

The columns are the same as above. The report's `±` for Skelly Belly is 2–3 on the **all** rows and 3–6 on single difficulties.

#### Skelly Belly — win rate and Q Skeleton Ball

| Mode | Difficulty | Win% | Q Points | Q Uses/G | Q Dmg/G | Q Hit% |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 23% → 21% (-2) | +22 → +21 (-1) | 13.6 → 13.3 (-0.3) | 12.5 → 10.8 (-1.7) | 15% → 14% (-1) |
| Standard | normal | 61% → 64% (+3) | +49 → +53 (+4) | 20.6 → 19.6 (-1.0) | 14.5 → 14.0 (-0.5) | 12% → 11% (-1) |
| Standard | sweaty | 81% → 82% (+1) | +47 → +49 (+2) | 23.5 → 22.4 (-1.1) | 10.4 → 10.1 (-0.3) | 8% → 8% (+0) |
| Standard | perfect | 84% → 88% (+4) | +41 → +45 (+4) | 23.8 → 23.5 (-0.3) | 11.9 → 11.4 (-0.5) | 9% → 9% (+0) |
| Standard | **all** | 62% → 64% (+2) | +40 → +42 (+2) | 20.4 → 19.7 (-0.7) | 12.3 → 11.6 (-0.7) | 10% → 10% (+0) |
| Classic | chill | 25% → 33% (+8) | +6 → +15 (+9) | 11.3 → 10.6 (-0.7) | 10.7 → 10.4 (-0.3) | 16% → 15% (-1) |
| Classic | normal | 55% → 63% (+8) | +28 → +34 (+6) | 17.6 → 17.2 (-0.4) | 8.9 → 8.5 (-0.4) | 9% → 9% (+0) |
| Classic | sweaty | 89% → 90% (+1) | +31 → +30 (-1) | 19.9 → 19.4 (-0.5) | 7.3 → 5.9 (-1.4) | 7% → 6% (-1) |
| Classic | perfect | 85% → 85% (+0) | +9 → +7 (-2) | 20.6 → 19.6 (-1.0) | 6.6 → 6.3 (-0.3) | 6% → 6% (+0) |
| Classic | **all** | 64% → 68% (+4) | +18 → +21 (+3) | 17.3 → 16.7 (-0.6) | 8.4 → 7.8 (-0.6) | 9% → 8% (-1) |

#### Skelly Belly — W Bone Wall and E Requiem

| Mode | Difficulty | W Points | W Uses/G | W Dmg/G | W Blks/G | E Points | E Uses/G | E Dmg/G |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | +21 → +21 (+0) | 4.3 → 4.2 (-0.1) | 4.6 → 4.3 (-0.3) | 7.5 → 7.2 (-0.3) | +16 → +14 (-2) | 3.9 → 3.9 (+0.0) | 42.6 → 43.9 (+1.3) |
| Standard | normal | +57 → +59 (+2) | 6.2 → 6.0 (-0.2) | 7.8 → 7.9 (+0.1) | 10.1 → 9.8 (-0.3) | +50 → +48 (-2) | 6.0 → 5.8 (-0.2) | 62.1 → 63.8 (+1.7) |
| Standard | sweaty | +59 → +64 (+5) | 7.0 → 6.7 (-0.3) | 8.1 → 8.4 (+0.3) | 11.1 → 10.7 (-0.4) | +38 → +44 (+6) | 7.2 → 6.9 (-0.3) | 70.2 → 71.0 (+0.8) |
| Standard | perfect | +69 → +76 (+7) | 7.2 → 7.1 (-0.1) | 9.6 → 10.1 (+0.5) | 11.4 → 11.5 (+0.1) | +39 → +39 (+0) | 7.2 → 7.2 (+0.0) | 64.4 → 65.1 (+0.7) |
| Standard | **all** | +52 → +55 (+3) | 6.2 → 6.0 (-0.2) | 7.5 → 7.7 (+0.2) | 10.0 → 9.8 (-0.2) | +36 → +36 (+0) | 6.1 → 5.9 (-0.2) | 59.8 → 60.9 (+1.1) |
| Classic | chill | +23 → +31 (+8) | 3.6 → 3.5 (-0.1) | 5.7 → 6.6 (+0.9) | 5.2 → 5.3 (+0.1) | +9 → +25 (+16) | 3.3 → 3.3 (+0.0) | 40.6 → 43.9 (+3.3) |
| Classic | normal | +51 → +57 (+6) | 5.7 → 5.6 (-0.1) | 9.5 → 8.6 (-0.9) | 7.2 → 7.1 (-0.1) | +37 → +41 (+4) | 5.3 → 5.3 (+0.0) | 60.0 → 63.6 (+3.6) |
| Classic | sweaty | +74 → +76 (+2) | 6.5 → 6.3 (-0.2) | 13.1 → 12.1 (-1.0) | 8.0 → 8.0 (+0.0) | +44 → +45 (+1) | 6.4 → 6.2 (-0.2) | 68.5 → 71.6 (+3.1) |
| Classic | perfect | +67 → +66 (-1) | 6.5 → 6.2 (-0.3) | 13.7 → 13.2 (-0.5) | 8.3 → 8.1 (-0.2) | +34 → +32 (-2) | 6.5 → 6.2 (-0.3) | 63.3 → 65.4 (+2.1) |
| Classic | **all** | +54 → +58 (+4) | 5.6 → 5.4 (-0.2) | 10.5 → 10.1 (-0.4) | 7.2 → 7.1 (-0.1) | +31 → +36 (+5) | 5.4 → 5.3 (-0.1) | 58.1 → 61.1 (+3.0) |

#### Every warrior — overall win rate

| Warrior | Standard (all) | Classic (all) |
| --- | --- | --- |
| Boar | 53% → 52% (-1) | 42% → 40% (-2) |
| Cat | 53% → 53% (+0) | 51% → 50% (-1) |
| Demzo | 49% → 50% (+1) | 53% → 52% (-1) |
| Fastboy | 50% → 50% (+0) | 39% → 39% (+0) |
| God's Knight | 45% → 44% (-1) | 44% → 44% (+0) |
| Hentopius | 34% → 34% (+0) | 46% → 46% (+0) |
| Skelly Belly | 62% → 64% (+2) | 64% → 68% (+4) |
| Sun | 49% → 48% (-1) | 52% → 51% (-1) |
| Witch | 55% → 55% (+0) | 60% → 60% (+0) |

#### Context: the skills these rounds touch (all difficulties)

| Mode | Difficulty | Demzo Win% | Hellfire Points | Hellfire Dmg/G |
| --- | --- | --- | --- | --- |
| Standard | **all** | 49% → 50% (+1) | +30 → +31 (+1) | 25.7 → 25.9 (+0.2) |
| Classic | **all** | 53% → 52% (-1) | +38 → +38 (+0) | 24.3 → 24.2 (-0.1) |

#### Context: Hentopius Ink / Witch Mr. Eyeball / God's Knight Aegis (all difficulties)

| Mode | Difficulty | Ink Points | Ink Dmg/G |
| --- | --- | --- | --- |
| Standard | **all** | +24 → +24 (+0) | 9.9 → 9.9 (+0.0) |
| Classic | **all** | +21 → +21 (+0) | 10.3 → 10.3 (+0.0) |

#### Context: Witch Mr. Eyeball (all difficulties)

| Mode | Difficulty | Mr. Eyeball Points | Mr. Eyeball Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +39 → +40 (+1) | 13.8 → 13.8 (+0.0) |
| Classic | **all** | +32 → +32 (+0) | 12.1 → 12.1 (+0.0) |

#### Context: God's Knight Divine Aegis (all difficulties)

| Mode | Difficulty | Aegis Points | Aegis Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +25 → +25 (+0) | 13.6 → 13.5 (-0.1) |
| Classic | **all** | +32 → +32 (+0) | 12.0 → 12.0 (+0.0) |

### Reading the deltas

- **Small shifts, mostly within noise.** Skelly Belly's win rate went 62 → 64 % in Standard and 64 → 68 %
  in Classic.
  - That is within about 1.5 standard errors: a 320-game win rate has a standard error of about ±2.7
    points.
  - Every other warrior moved between −2 and +1.
- **The crumble skull is the likely source of the upward drift.**
  - Requiem Dmg/G rose in all 10 rows, by +0.7 to +3.6.
  - Requiem Points rose 5 in Classic overall. Classic chill rose 16, about 2 standard errors of the
    difference.
  - A first-life skeleton that lands both its hits now leaves a skull, so Requiem has more to raise.
  - Classic gained the most: +8 win rate at both chill and normal.
- **Bone Wall Points rose a little** (+52 → +55, +54 → +58). Its Skeleton also leaves a skull when it
  crumbles. Q moved less than one standard error.
- **Witch:** Mr. Eyeball Points (+39 → +40, +32 → +32) and Blks/G held, and so did her win rate (55 / 60 %).
  Skeletons now go for her before a nearer Mr. Eyeball, but this run can't tell that effect from noise.
- **Change 1 (enemy Bone Wall latch) can't show in these tables.** The skill sim plays no mirror matches;
  see the field check above.
- **No tuning was changed.** Skelly Belly was already the strongest warrior after round 3 (62 / 64 %), and
  round 4 nudges him slightly further (64 / 68 %). Balancing him is still a separate decision.

### Raw output (`npm run skills`, round-4 after)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1162.2s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    17.6   28.5      1.6   11%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    28.0   81.0      2.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +55  6         55% → 0%    11.3   19.2      1.7   14%       ·       ·     ·
  Cat           Hairball          +50  6        65% → 15%    21.7   39.8      1.8   15%       ·       ·     ·
  Demzo         Ember Toss        +49  6         53% → 4%    23.8   41.3      1.7   15%       ·       ·     ·
  God's Knight  Sacred Sword      +39  5         44% → 5%    14.7   42.6      2.9   48%       ·       ·     ·
  Sun           Solar Orb         +33  5         33% → 0%    17.4   31.8      1.8   16%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +21  5         21% → 1%    13.3   10.8      0.8   14%       ·       ·     ·
  Hentopius     Ink               +20  5         20% → 0%    36.8   14.8      0.4   13%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +57  6        79% → 21%     9.2   14.2      1.5   20%       ·     7.0     ·
  Cat           Yarnball               +45  7        65% → 20%    21.2   41.5      2.0   16%       ·       ·     ·
  Boar          Iron Hide              +44  6        81% → 38%     4.0      ·        ·     ·       ·       ·  47.6
  Fastboy       Homing Ball            +33  6        55% → 23%     3.2   23.4      7.2   57%       ·       ·     ·
  God's Knight  Divine Aegis           +33  6        44% → 11%     4.0    4.9      1.2     ·       ·     8.3     ·
  Skelly Belly  Bone Wall              +21  5         21% → 0%     4.2    4.3      1.0   16%       ·     7.2     ·
  Sun           Solar Wind             +18  6        33% → 15%     3.0      ·        ·     ·       ·     4.6     ·
  Hentopius     Flick                  +18  5         20% → 3%     4.4   19.8      4.5     ·       ·     4.0     ·
  Demzo         Soul Siphon            +18  6        53% → 35%     3.9      ·        ·     ·       ·     3.9  19.9

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +46  6        79% → 33%     2.9      ·        ·     ·       ·       ·  -14.9
  Demzo         Hellfire Firestorm     +40  6        53% → 13%     3.2   36.3     11.4   19%       ·     0.2      ·
  Boar          Rage                   +38  6        81% → 44%     2.9   66.3     22.7   60%       ·     2.0   28.5
  God's Knight  God's Hand             +33  6        44% → 11%     3.8   29.3      7.8   65%     5.0       ·      ·
  Fastboy       Speed of Sound         +28  7        55% → 28%     1.6   41.3     26.2   55%       ·       ·      ·
  Cat           Cat Leap               +24  6        65% → 41%     3.0    3.6      1.2   45%     2.3     1.3    3.5
  Sun           Sunray                 +21  6        33% → 11%     2.2   41.3     18.6   88%       ·       ·      ·
  Skelly Belly  Requiem                +14  5         21% → 7%     3.9   43.9     11.3   71%       ·       ·      ·
  Hentopius     Tentacle Slap          +13  4         20% → 8%     2.7   24.8      9.2   64%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +64  6         68% → 4%    29.3   10.9      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +58  6         59% → 1%    17.7    9.4      0.5    5%       ·       ·     ·
  Witch         Hex Bolt          +55  6         55% → 0%    56.9   64.5      1.1   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +53  6        64% → 11%    19.6   14.0      0.7   11%       ·       ·     ·
  God's Knight  Sacred Sword      +34  6        63% → 29%    19.4   42.3      2.2   43%       ·       ·     ·
  Cat           Hairball          +29  5        44% → 15%    46.3   24.1      0.5    5%       ·       ·     ·
  Sun           Solar Orb         +29  6         35% → 6%    29.1   16.1      0.6    5%       ·       ·     ·
  Demzo         Ember Toss        +26  6        41% → 16%    43.9   27.1      0.6    5%       ·       ·     ·
  Hentopius     Ink               +23  5         23% → 0%    64.1    8.1      0.1    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +59  6         64% → 5%     6.0    7.9      1.3   22%       ·     9.8     ·
  Witch         Summon Mr. Eyeball     +46  6         55% → 9%    18.7   22.8      1.2   16%       ·    14.3     ·
  Boar          Iron Hide              +41  7        68% → 27%     5.8      ·        ·     ·       ·       ·  63.5
  Cat           Yarnball               +28  6        44% → 16%    45.9   29.2      0.6    6%       ·       ·     ·
  Demzo         Soul Siphon            +26  6        41% → 16%     7.0      ·        ·     ·       ·     7.0  38.0
  Sun           Solar Wind             +25  6        35% → 10%     4.6      ·        ·     ·       ·     7.8     ·
  Hentopius     Flick                  +23  5         23% → 0%     7.5   11.2      1.5     ·       ·     7.3     ·
  God's Knight  Divine Aegis           +23  6        63% → 40%     5.4    4.6      0.9     ·       ·    11.2     ·
  Fastboy       Homing Ball            +19  6        59% → 40%     5.0   25.2      5.0   44%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Skelly Belly  Requiem                +48  6        64% → 16%     5.8   63.8     11.1   69%       ·       ·      ·
  Witch         Ritual                 +43  7        55% → 12%     5.8      ·        ·     ·       ·       ·  -31.6
  God's Knight  God's Hand             +39  6        63% → 24%     5.8   38.3      6.6   55%     6.3       ·      ·
  Boar          Rage                   +37  7        68% → 31%     4.8   72.5     15.1   33%       ·     3.7   33.2
  Cat           Cat Leap               +34  6        44% → 10%     8.2   13.1      1.6   54%     8.1     3.1    7.0
  Demzo         Hellfire Firestorm     +33  6         41% → 9%     6.1   30.5      5.0   14%       ·     0.2      ·
  Fastboy       Speed of Sound         +30  7        59% → 29%     2.8   55.1     19.6   41%       ·       ·      ·
  Sun           Sunray                 +29  6         35% → 6%     4.0   50.9     12.8   71%       ·       ·      ·
  Hentopius     Tentacle Slap          +14  6         23% → 9%     5.3   35.7      6.7   51%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +60  5         61% → 1%    29.4    4.0      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +49  5        82% → 33%    22.4   10.1      0.5    8%       ·       ·     ·
  God's Knight  Sacred Sword      +34  5         38% → 4%    26.0   43.3      1.7   38%       ·       ·     ·
  Hentopius     Ink               +31  6        45% → 14%    76.1    7.7      0.1    5%       ·       ·     ·
  Cat           Hairball          +26  6        54% → 28%    56.7   12.9      0.2    2%       ·       ·     ·
  Sun           Solar Orb         +26  6        56% → 30%    32.8    8.7      0.3    2%       ·       ·     ·
  Demzo         Ember Toss        +25  5        55% → 30%    52.6   14.3      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +24  6        35% → 11%    33.1    3.2      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +23  5         23% → 0%    75.1   51.5      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +64  5        82% → 18%     6.7    8.4      1.2   21%       ·    10.7     ·
  Hentopius     Flick                  +35  6        45% → 10%     8.6    9.7      1.1     ·       ·     8.3     ·
  Demzo         Soul Siphon            +35  6        55% → 20%     7.2      ·        ·     ·       ·     7.2  36.3
  Fastboy       Homing Ball            +29  6        61% → 33%     8.4   21.3      2.5   30%       ·       ·     ·
  God's Knight  Divine Aegis           +26  5        38% → 12%     7.4    3.3      0.4     ·       ·    17.0     ·
  Cat           Yarnball               +26  7        54% → 29%    56.6    8.4      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +24  7        56% → 32%     5.1      ·        ·     ·       ·     9.2     ·
  Boar          Iron Hide              +16  5        35% → 19%     5.2      ·        ·     ·       ·       ·  58.5
  Witch         Summon Mr. Eyeball     +11  6        23% → 13%    24.7   15.1      0.6    8%       ·    18.2     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +51  6         54% → 3%     9.8   23.1      2.4   61%    13.5     3.1    6.7
  Skelly Belly  Requiem                +44  6        82% → 38%     6.9   71.0     10.3   66%       ·       ·      ·
  Fastboy       Speed of Sound         +42  6        61% → 19%     4.7   55.5     11.7   25%       ·       ·      ·
  Sun           Sunray                 +36  6        56% → 20%     4.7   62.8     13.3   60%       ·       ·      ·
  Hentopius     Tentacle Slap          +29  6        45% → 16%     6.0   40.9      6.8   56%       ·       ·      ·
  Demzo         Hellfire Firestorm     +28  6        55% → 27%     6.9   15.4      2.2    9%       ·     0.2      ·
  Witch         Ritual                 +18  5         23% → 5%     7.3      ·        ·     ·       ·       ·  -44.4
  Boar          Rage                    +3  5        35% → 33%     5.2   24.0      4.6    9%       ·     3.5   17.5
  God's Knight  God's Hand              +1  4        38% → 38%     6.5    5.3      0.8    6%     0.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +65  5         65% → 0%    67.4   73.7      1.1    9%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +45  6        88% → 43%    23.5   11.4      0.5    9%       ·       ·     ·
  Sun           Solar Orb         +32  6        69% → 37%    25.4    6.3      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +28  5         33% → 5%    26.1   40.9      1.6   35%       ·       ·     ·
  Fastboy       Dash Ball         +24  5         24% → 0%    31.4    2.6      0.1    1%       ·       ·     ·
  Hentopius     Ink               +21  5        49% → 28%    77.8    9.1      0.1    5%       ·       ·     ·
  Demzo         Ember Toss        +21  6        49% → 29%    51.4   10.6      0.2    2%       ·       ·     ·
  Cat           Hairball          +15  6        49% → 34%    54.6    5.4      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +14  5        26% → 12%    31.9    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +76  5        88% → 11%     7.1   10.1      1.4   25%       ·    11.5     ·
  Witch         Summon Mr. Eyeball     +44  7        65% → 21%    22.1   12.2      0.6    8%       ·    15.7     ·
  Demzo         Soul Siphon            +33  5        49% → 17%     6.5      ·        ·     ·       ·     6.5  33.5
  Hentopius     Flick                  +26  5        49% → 23%     8.6   14.1      1.7     ·       ·     8.1     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.0      ·        ·     ·       ·       ·  56.7
  God's Knight  Divine Aegis           +17  5        33% → 16%     7.5    1.8      0.2     ·       ·    17.6     ·
  Cat           Yarnball               +14  5        49% → 35%    54.5    6.2      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +11  6        69% → 57%     4.1      ·        ·     ·       ·     7.2     ·
  Fastboy       Homing Ball             +9  6        24% → 15%     8.8   11.1      1.3   19%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +58  6         65% → 7%     6.8      ·        ·     ·       ·       ·  -40.7
  Sun           Sunray                 +49  6        69% → 19%     3.9   77.1     20.0   64%       ·       ·      ·
  Cat           Cat Leap               +40  6         49% → 9%     9.7   24.1      2.5   65%    14.0     2.2    5.5
  Skelly Belly  Requiem                +39  6        88% → 48%     7.2   65.1      9.1   67%       ·       ·      ·
  Demzo         Hellfire Firestorm     +22  5        49% → 28%     6.7   21.3      3.2   14%       ·     0.2      ·
  Hentopius     Tentacle Slap          +15  6        49% → 34%     5.9   33.9      5.7   49%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.2    8.6      1.7    4%       ·     4.1   16.0
  Fastboy       Speed of Sound          +7  4        24% → 17%     4.9   31.2      6.4   16%       ·       ·      ·
  God's Knight  God's Hand              -1  5        33% → 34%     6.1    1.0      0.2    1%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +55  3         55% → 0%    56.8   67.7      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +49  3         50% → 0%    22.4    8.8      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +46  3         52% → 7%    28.0   10.7      0.4    3%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +42  3        64% → 22%    19.7   11.6      0.6   10%       ·       ·     ·
  God's Knight  Sacred Sword      +34  3        44% → 11%    21.6   42.2      2.0   40%       ·       ·     ·
  Cat           Hairball          +30  3        53% → 23%    44.8   20.5      0.5    4%       ·       ·     ·
  Demzo         Ember Toss        +30  3        50% → 20%    42.9   23.3      0.5    5%       ·       ·     ·
  Sun           Solar Orb         +30  3        48% → 18%    26.2   15.7      0.6    5%       ·       ·     ·
  Hentopius     Ink               +24  2        34% → 10%    63.7    9.9      0.2    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +55  3         64% → 8%     6.0    7.7      1.3   22%       ·     9.8     ·
  Witch         Summon Mr. Eyeball     +40  3        55% → 16%    18.7   16.1      0.9   11%       ·    13.8     ·
  Boar          Iron Hide              +29  3        52% → 23%     5.0      ·        ·     ·       ·       ·  56.6
  Cat           Yarnball               +28  3        53% → 25%    44.6   21.3      0.5    4%       ·       ·     ·
  Demzo         Soul Siphon            +28  3        50% → 22%     6.2      ·        ·     ·       ·     6.2  32.0
  Hentopius     Flick                  +25  2         34% → 9%     7.3   13.7      1.9     ·       ·     6.9     ·
  God's Knight  Divine Aegis           +25  3        44% → 20%     6.1    3.6      0.6     ·       ·    13.5     ·
  Fastboy       Homing Ball            +22  3        50% → 28%     6.4   20.3      3.2   32%       ·       ·     ·
  Sun           Solar Wind             +20  3        48% → 29%     4.2      ·        ·     ·       ·     7.2     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +41  3        55% → 14%     5.7      ·        ·     ·       ·       ·  -32.9
  Cat           Cat Leap               +37  3        53% → 16%     7.7   16.0      2.1   59%     9.5     2.4    5.7
  Skelly Belly  Requiem                +36  3        64% → 27%     5.9   60.9     10.3   68%       ·       ·      ·
  Sun           Sunray                 +34  3        48% → 14%     3.7   58.0     15.7   68%       ·       ·      ·
  Demzo         Hellfire Firestorm     +31  3        50% → 19%     5.7   25.9      4.5   13%       ·     0.2      ·
  Fastboy       Speed of Sound         +27  3        50% → 23%     3.5   45.8     13.1   29%       ·       ·      ·
  Boar          Rage                   +21  3        52% → 31%     4.5   42.9      9.4   19%       ·     3.3   23.8
  God's Knight  God's Hand             +18  3        44% → 27%     5.5   18.5      3.3   28%     3.1       ·      ·
  Hentopius     Tentacle Slap          +18  3        34% → 17%     5.0   33.8      6.8   53%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +55     +23      +65  +55
  Skelly Belly · Bone Wall (W)        +21     +59     +64      +76  +55
  Fastboy · Dash Ball (Q)             +55     +58     +60      +24  +49
  Boar · Mud Throw (Q)                +81     +64     +24      +14  +46
  Skelly Belly · Skeleton Ball (Q)    +21     +53     +49      +45  +42
  Witch · Ritual (E)                  +46     +43     +18      +58  +41
  Witch · Summon Mr. Eyeball (W)      +57     +46     +11      +44  +40
  Cat · Cat Leap (E)                  +24     +34     +51      +40  +37
  Skelly Belly · Requiem (E)          +14     +48     +44      +39  +36
  Sun · Sunray (E)                    +21     +29     +36      +49  +34
  God's Knight · Sacred Sword (Q)     +39     +34     +34      +28  +34
  Demzo · Hellfire Firestorm (E)      +40     +33     +28      +22  +31
  Cat · Hairball (Q)                  +50     +29     +26      +15  +30
  Demzo · Ember Toss (Q)              +49     +26     +25      +21  +30
  Sun · Solar Orb (Q)                 +33     +29     +26      +32  +30
  Boar · Iron Hide (W)                +44     +41     +16      +17  +29
  Cat · Yarnball (W)                  +45     +28     +26      +14  +28
  Demzo · Soul Siphon (W)             +18     +26     +35      +33  +28
  Fastboy · Speed of Sound (E)        +28     +30     +42       +7  +27
  Hentopius · Flick (W)               +18     +23     +35      +26  +25
  God's Knight · Divine Aegis (W)     +33     +23     +26      +17  +25
  Hentopius · Ink (Q)                 +20     +23     +31      +21  +24
  Fastboy · Homing Ball (W)           +33     +19     +29       +9  +22
  Boar · Rage (E)                     +38     +37      +3       +8  +21
  Sun · Solar Wind (W)                +18     +25     +24      +11  +20
  God's Knight · God's Hand (E)       +33     +39      +1       -1  +18
  Hentopius · Tentacle Slap (E)       +13     +14     +29      +15  +18

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Witch · Summon Mr. Eyeball (W)     7.0    14.3    18.2     15.7  13.8
  God's Knight · Divine Aegis (W)    8.3    11.2    17.0     17.6  13.5
  Skelly Belly · Bone Wall (W)       7.2     9.8    10.7     11.5   9.8
  Sun · Solar Wind (W)               4.6     7.8     9.2      7.2   7.2
  Hentopius · Flick (W)              4.0     7.3     8.3      8.1   6.9
  Demzo · Soul Siphon (W)            3.9     7.0     7.2      6.5   6.2
  Boar · Rage (E)                    2.0     3.7     3.5      4.1   3.3
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     0.2     0.2     0.2      0.2   0.2

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    21.5   82.4      3.8   31%       ·       ·     ·
  God's Knight  Sacred Sword      +60  6         61% → 1%    15.8   53.6      3.4   44%       ·       ·     ·
  Demzo         Ember Toss        +56  6         56% → 0%    18.9   46.2      2.5   22%       ·       ·     ·
  Hentopius     Ink               +48  6         48% → 0%    31.1   22.8      0.7   20%       ·       ·     ·
  Cat           Hairball          +41  6        60% → 19%    19.3   42.3      2.2   20%       ·       ·     ·
  Sun           Solar Orb         +39  5         40% → 1%    14.6   25.7      1.8   18%       ·       ·     ·
  Boar          Mud Throw         +39  5         39% → 0%    15.4   20.8      1.4    9%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.7   13.2      1.7   15%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +15  5        33% → 18%    10.6   10.4      1.0   15%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +46  6        61% → 15%     3.3    7.7      2.3     ·       ·     5.7     ·
  Cat           Yarnball               +38  7        60% → 23%    28.2   39.8      1.4   11%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +35  6        79% → 44%     5.9   10.3      1.7   23%       ·     4.3     ·
  Skelly Belly  Bone Wall              +31  5         33% → 1%     3.5    6.6      1.9   30%       ·     5.3     ·
  Sun           Solar Wind             +20  6        40% → 20%     3.2      ·        ·     ·       ·     4.7     ·
  Boar          Iron Hide              +20  6        39% → 19%     4.8      ·        ·     ·       ·       ·  55.7
  Fastboy       Homing Ball            +18  6        35% → 18%     3.1   14.6      4.8   37%       ·       ·     ·
  Hentopius     Flick                  +11  6        48% → 36%     4.3   28.0      6.5     ·       ·     4.1     ·
  Demzo         Soul Siphon            +10  4        56% → 46%     1.4      ·        ·     ·       ·     1.4   9.4

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +65  5        79% → 14%     2.6      ·        ·     ·       ·       ·  -12.0
  Demzo         Hellfire Firestorm     +53  6         56% → 4%     3.7   35.7      9.7   23%       ·     0.3      ·
  Cat           Cat Leap               +43  6        60% → 17%     3.4    2.2      0.6   26%     1.4     1.2    3.3
  God's Knight  God's Hand             +35  6        61% → 26%     5.0   21.2      4.3   35%     3.8       ·      ·
  Sun           Sunray                 +34  6         40% → 6%     2.7   51.3     19.2   81%       ·       ·      ·
  Skelly Belly  Requiem                +25  5         33% → 8%     3.3   43.9     13.5   72%       ·       ·      ·
  Fastboy       Speed of Sound         +13  7        35% → 23%     1.9   44.3     23.3   63%       ·       ·      ·
  Hentopius     Tentacle Slap           +3  5        48% → 45%     1.9   18.7      9.7   75%       ·       ·      ·
  Boar          Rage                    +0  6        39% → 39%     3.7   50.0     13.5   48%       ·     2.7   41.6

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +89  3         92% → 3%    39.0   79.7      2.0   18%       ·       ·     ·
  Fastboy       Dash Ball         +49  6         49% → 0%    13.8    2.6      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +45  6         49% → 4%    21.7    7.8      0.4    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +34  6        63% → 29%    17.2    8.5      0.5    9%       ·       ·     ·
  Sun           Solar Orb         +30  6         38% → 8%    24.1    6.8      0.3    3%       ·       ·     ·
  God's Knight  Sacred Sword      +27  7        46% → 19%    23.3   26.4      1.1   20%       ·       ·     ·
  Demzo         Ember Toss        +25  6        44% → 19%    31.9   27.8      0.9    7%       ·       ·     ·
  Hentopius     Ink               +18  6        33% → 15%    57.2    8.0      0.1    5%       ·       ·     ·
  Cat           Hairball          +16  7        39% → 23%    36.0   25.1      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +57  6         63% → 5%     5.6    8.6      1.5   26%       ·     7.1     ·
  Witch         Summon Mr. Eyeball     +47  6        92% → 45%    13.5   19.1      1.4   16%       ·     8.3     ·
  God's Knight  Divine Aegis           +36  5        46% → 10%     6.0   10.1      1.7     ·       ·    11.9     ·
  Demzo         Soul Siphon            +29  7        44% → 15%     4.0      ·        ·     ·       ·     4.0  22.1
  Cat           Yarnball               +28  6        39% → 11%    48.6   17.4      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +25  5        49% → 24%     5.2      ·        ·     ·       ·       ·  58.4
  Hentopius     Flick                  +24  6         33% → 9%     7.6   22.9      3.0     ·       ·     7.5     ·
  Sun           Solar Wind             +16  6        38% → 22%     4.9      ·        ·     ·       ·     7.7     ·
  Fastboy       Homing Ball            +14  7        49% → 35%     5.9   16.9      2.9   25%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +81  4        92% → 11%     4.7      ·        ·     ·       ·       ·  -25.2
  Fastboy       Speed of Sound         +41  6         49% → 8%     3.6   60.9     17.0   46%       ·       ·      ·
  Skelly Belly  Requiem                +41  6        63% → 22%     5.3   63.6     12.0   71%       ·       ·      ·
  Cat           Cat Leap               +34  6         39% → 5%     8.3   10.3      1.2   41%     6.3     2.9    7.3
  Sun           Sunray                 +33  6         38% → 5%     4.5   55.2     12.1   63%       ·       ·      ·
  Demzo         Hellfire Firestorm     +29  6        44% → 14%     6.6   22.6      3.4   13%       ·     0.3      ·
  Hentopius     Tentacle Slap          +21  6        33% → 11%     4.0   25.5      6.4   61%       ·       ·      ·
  Boar          Rage                   +20  7        49% → 29%     5.2   55.0     10.7   32%       ·     3.8   30.8
  God's Knight  God's Hand             +14  6        46% → 31%     7.5   22.4      3.0   24%     3.8       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +38  5         38% → 0%    69.3   63.0      0.9    7%       ·       ·     ·
  Fastboy       Dash Ball         +34  6         38% → 4%    22.4    0.6      0.0    0%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +30  5        90% → 60%    19.4    5.9      0.3    6%       ·       ·     ·
  Boar          Mud Throw         +28  6        44% → 16%    22.7    0.6      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +24  6        46% → 23%    24.3   20.1      0.8   18%       ·       ·     ·
  Cat           Hairball          +15  6        43% → 28%    44.4    6.9      0.2    1%       ·       ·     ·
  Hentopius     Ink               +11  7        52% → 41%    66.8    5.5      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +8  7        58% → 51%    29.7    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss        -11  5        42% → 53%    39.2    3.0      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +76  5        90% → 14%     6.3   12.1      1.9   33%       ·     8.0     ·
  God's Knight  Divine Aegis           +34  6        46% → 12%     7.2    8.0      1.1     ·       ·    14.8     ·
  Hentopius     Flick                  +28  7        52% → 24%     8.5   18.6      2.2     ·       ·     8.9     ·
  Boar          Iron Hide              +25  6        44% → 19%     4.2      ·        ·     ·       ·       ·  47.9
  Demzo         Soul Siphon            +23  5        42% → 19%     4.6      ·        ·     ·       ·     4.6  19.4
  Cat           Yarnball               +21  5        43% → 22%    55.4    5.1      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +20  6        38% → 18%    25.0   11.6      0.5    7%       ·    17.2     ·
  Sun           Solar Wind             +19  6        58% → 39%     5.4      ·        ·     ·       ·     9.9     ·
  Fastboy       Homing Ball             +9  5        38% → 29%     8.8   11.9      1.4   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +46  6        58% → 12%     5.2   62.5     12.0   47%       ·       ·      ·
  Skelly Belly  Requiem                +45  6        90% → 45%     6.2   71.6     11.5   69%       ·       ·      ·
  Cat           Cat Leap               +38  6         43% → 4%    10.3   21.3      2.1   54%    12.2     2.0    6.0
  Witch         Ritual                 +36  5         38% → 1%     7.7      ·        ·     ·       ·       ·  -46.3
  Hentopius     Tentacle Slap          +33  7        52% → 19%     4.7   26.5      5.7   55%       ·       ·      ·
  Fastboy       Speed of Sound         +32  5         38% → 6%     5.0   46.6      9.4   24%       ·       ·      ·
  Demzo         Hellfire Firestorm     +29  5        42% → 13%     7.4   18.8      2.5   10%       ·     0.3      ·
  God's Knight  God's Hand             +14  7        46% → 32%     7.7   11.8      1.5   12%     2.1       ·      ·
  Boar          Rage                   +12  6        44% → 32%     5.3   26.1      4.9   16%       ·     3.6   20.3

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +30  5         30% → 0%    71.7   57.4      0.8    6%       ·       ·     ·
  Cat           Hairball          +28  5        61% → 33%    45.1    5.8      0.1    1%       ·       ·     ·
  Fastboy       Dash Ball         +26  5         34% → 8%    23.8    1.5      0.1    0%       ·       ·     ·
  God's Knight  Sacred Sword      +14  4         23% → 9%    23.5   17.3      0.7   17%       ·       ·     ·
  Demzo         Ember Toss        +14  5        66% → 53%    40.0    3.6      0.1    1%       ·       ·     ·
  Sun           Solar Orb          +8  7        70% → 62%    27.9    0.6      0.0    0%       ·       ·     ·
  Hentopius     Ink                +8  5        53% → 45%    67.6    5.0      0.1    4%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +7  3        85% → 78%    19.6    6.3      0.3    6%       ·       ·     ·
  Boar          Mud Throw          +5  5        28% → 23%    22.9    0.4      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +66  5        85% → 19%     6.2   13.2      2.1   36%       ·     8.1     ·
  Demzo         Soul Siphon            +44  6        66% → 23%     4.8      ·        ·     ·       ·     4.8  20.3
  Hentopius     Flick                  +31  6        53% → 22%     8.7   12.9      1.5     ·       ·     9.3     ·
  Witch         Summon Mr. Eyeball     +28  5         30% → 3%    25.8   11.2      0.4    7%       ·    18.5     ·
  Cat           Yarnball               +25  5        61% → 36%    54.8    4.5      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +25  5         28% → 3%     4.3      ·        ·     ·       ·       ·  48.7
  Sun           Solar Wind             +15  5        70% → 55%     5.0      ·        ·     ·       ·     8.7     ·
  God's Knight  Divine Aegis           +12  4        23% → 11%     7.2    3.1      0.4     ·       ·    15.7     ·
  Fastboy       Homing Ball             +5  6        34% → 29%     9.5    8.5      0.9   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +49  6        70% → 21%     4.9   66.7     13.7   42%       ·       ·      ·
  Cat           Cat Leap               +48  5        61% → 13%    10.0   25.3      2.5   60%    14.6     1.3    5.3
  Demzo         Hellfire Firestorm     +41  5        66% → 26%     7.5   19.6      2.6   10%       ·     0.3      ·
  Skelly Belly  Requiem                +32  5        85% → 53%     6.2   65.4     10.5   65%       ·       ·      ·
  Witch         Ritual                 +26  5         30% → 4%     7.9      ·        ·     ·       ·       ·  -47.6
  Hentopius     Tentacle Slap          +23  7        53% → 30%     3.8   22.6      6.0   57%       ·       ·      ·
  Fastboy       Speed of Sound         +23  6        34% → 12%     5.3   38.9      7.3   17%       ·       ·      ·
  Boar          Rage                    -5  5        28% → 33%     5.3    6.2      1.2    5%       ·     4.1   14.1
  God's Knight  God's Hand              -6  5        23% → 29%     7.3    0.1      0.0    0%    <0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +59  3         60% → 1%    50.4   70.6      1.4   12%       ·       ·     ·
  Fastboy       Dash Ball         +36  3         39% → 3%    16.9    4.5      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +31  3        44% → 13%    21.7   29.4      1.4   23%       ·       ·     ·
  Boar          Mud Throw         +29  3        40% → 11%    20.7    7.4      0.4    2%       ·       ·     ·
  Cat           Hairball          +25  3        50% → 25%    36.2   20.0      0.6    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +21  3        68% → 46%    16.7    7.8      0.5    8%       ·       ·     ·
  Sun           Solar Orb         +21  3        51% → 30%    24.1    8.4      0.3    4%       ·       ·     ·
  Hentopius     Ink               +21  3        46% → 25%    55.7   10.3      0.2    7%       ·       ·     ·
  Demzo         Ember Toss        +21  3        52% → 31%    32.5   20.1      0.6    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +58  3        68% → 10%     5.4   10.1      1.9   32%       ·     7.1     ·
  Witch         Summon Mr. Eyeball     +32  3        60% → 27%    17.5   13.0      0.7    9%       ·    12.1     ·
  God's Knight  Divine Aegis           +32  3        44% → 12%     5.9    7.2      1.2     ·       ·    12.0     ·
  Cat           Yarnball               +28  3        50% → 23%    46.7   16.7      0.4    3%       ·       ·     ·
  Demzo         Soul Siphon            +26  3        52% → 26%     3.7      ·        ·     ·       ·     3.7  17.8
  Boar          Iron Hide              +24  3        40% → 16%     4.6      ·        ·     ·       ·       ·  52.7
  Hentopius     Flick                  +23  3        46% → 23%     7.3   20.6      2.8     ·       ·     7.5     ·
  Sun           Solar Wind             +17  3        51% → 34%     4.6      ·        ·     ·       ·     7.8     ·
  Fastboy       Homing Ball            +11  3        39% → 28%     6.8   13.0      1.9   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +52  3         60% → 8%     5.7      ·        ·     ·       ·       ·  -32.8
  Cat           Cat Leap               +41  3        50% → 10%     8.0   14.8      1.8   49%     8.6     1.8    5.5
  Sun           Sunray                 +40  3        51% → 11%     4.3   58.9     13.6   55%       ·       ·      ·
  Demzo         Hellfire Firestorm     +38  3        52% → 14%     6.3   24.2      3.8   13%       ·     0.3      ·
  Skelly Belly  Requiem                +36  3        68% → 32%     5.3   61.1     11.6   69%       ·       ·      ·
  Fastboy       Speed of Sound         +27  3        39% → 12%     3.9   47.7     12.1   31%       ·       ·      ·
  Hentopius     Tentacle Slap          +20  3        46% → 26%     3.6   23.3      6.5   60%       ·       ·      ·
  God's Knight  God's Hand             +15  3        44% → 30%     6.9   13.9      2.0   16%     2.4       ·      ·
  Boar          Rage                    +7  3        40% → 33%     4.9   34.3      7.0   23%       ·     3.6   26.7

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +89     +38      +30  +59
  Skelly Belly · Bone Wall (W)        +31     +57     +76      +66  +58
  Witch · Ritual (E)                  +65     +81     +36      +26  +52
  Cat · Cat Leap (E)                  +43     +34     +38      +48  +41
  Sun · Sunray (E)                    +34     +33     +46      +49  +40
  Demzo · Hellfire Firestorm (E)      +53     +29     +29      +41  +38
  Fastboy · Dash Ball (Q)             +35     +49     +34      +26  +36
  Skelly Belly · Requiem (E)          +25     +41     +45      +32  +36
  Witch · Summon Mr. Eyeball (W)      +35     +47     +20      +28  +32
  God's Knight · Divine Aegis (W)     +46     +36     +34      +12  +32
  God's Knight · Sacred Sword (Q)     +60     +27     +24      +14  +31
  Boar · Mud Throw (Q)                +39     +45     +28       +5  +29
  Cat · Yarnball (W)                  +38     +28     +21      +25  +28
  Fastboy · Speed of Sound (E)        +13     +41     +32      +23  +27
  Demzo · Soul Siphon (W)             +10     +29     +23      +44  +26
  Cat · Hairball (Q)                  +41     +16     +15      +28  +25
  Boar · Iron Hide (W)                +20     +25     +25      +25  +24
  Hentopius · Flick (W)               +11     +24     +28      +31  +23
  Skelly Belly · Skeleton Ball (Q)    +15     +34     +30       +7  +21
  Sun · Solar Orb (Q)                 +39     +30      +8       +8  +21
  Hentopius · Ink (Q)                 +48     +18     +11       +8  +21
  Demzo · Ember Toss (Q)              +56     +25     -11      +14  +21
  Hentopius · Tentacle Slap (E)        +3     +21     +33      +23  +20
  Sun · Solar Wind (W)                +20     +16     +19      +15  +17
  God's Knight · God's Hand (E)       +35     +14     +14       -6  +15
  Fastboy · Homing Ball (W)           +18     +14      +9       +5  +11
  Boar · Rage (E)                      +0     +20     +12       -5   +7

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Witch · Summon Mr. Eyeball (W)     4.3     8.3    17.2     18.5  12.1
  God's Knight · Divine Aegis (W)    5.7    11.9    14.8     15.7  12.0
  Sun · Solar Wind (W)               4.7     7.7     9.9      8.7   7.8
  Hentopius · Flick (W)              4.1     7.5     8.9      9.3   7.5
  Skelly Belly · Bone Wall (W)       5.3     7.1     8.0      8.1   7.1
  Demzo · Soul Siphon (W)            1.4     4.0     4.6      4.8   3.7
  Boar · Rage (E)                    2.7     3.8     3.6      4.1   3.6
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     0.3     0.3     0.3      0.3   0.3

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1162.2s.
```

## Round 5 — Bone Wall on his own side's Boar line, crumble skulls bounce back, Requiem AI off on one plan

Fifth pass on the same branch. It changes three behaviors and nothing else, apart from their comments,
tooltips, passive text and unit tests. In the code, one constant was added
(`BONE_WALL_ALLY_BOAR_OFFSET = 1.0`) and round 3's `BONE_WALL_Z` was removed. Every other tuning value
stays as defined.

One tuning value did change between the round-4 run and this round, by hand, outside the round:
`REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC` went from 0.5 to 1.0. It was kept, so it is part of the tree measured
here. Its share of the deltas is measured below.

Both skill runs use the same settings (`npm run skills`, 10 games per matchup, seed 1, 15 threads,
20,160 matches):

- **Before:** the round-4 after run above.
- **After:** the finished round-5 tree. The run started at 00:17 and took 1,446.2 s.

`trainedWeights.json` was not retrained.

### Checks

| Command | Result |
| --- | --- |
| `npm test` | 24/24 PASS (2 new suites below; 5 changed, 1 of them by the hand edit) |
| `npx tsc -b` | exit 0, no errors |
| `npm run build` | exit 0 (only Vite's existing >500 kB chunk-size notice) |
| `npm run lint` | exit 0; 29 warnings, 0 errors (the same warnings as round 4) |
| `npm run skills` | exit 0, seed 1, tables below |

### Unit tests (new and changed suites)

| Suite | Result |
| --- | --- |
| Skeleton latch break: Q / W let go and march on, re-latch with hits kept, skull if killed or on the last hit, heaven (no skull) past the far baseline | PASS (q: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; w: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; killed after letting go -> skull; cat leap: shaken off, re-latched on landing; hunter chases & re-latches; last hit after a re-latch -> skull bounced back toward his side) |
| Bone Wall: one line 1.0 in front of his own side's Boar hold line (both teams, no Boar ally, clamped), Ink amplification, Hellfire burn after the pass (refresh, lethal, cleared) | PASS (line z = +/-1 (own Boar line 2 - 1), both sides, any depth, vs Boar too, lane & baselines clamped; ink globs -> hp 14/12 (stacks 2); ink amp on any hit, lethal -> normal break, cleared; hellfire: 1 pass tick(s), then 3x1 burn from +60t; burn refresh (no stack), ink-amped, lethal break, cleared on expiry/reset) |
| Requiem Bone Wall pops: 1s strict left/right, second life & E credit, cap, OFF stops, anti-flick, resets | PASS (team 0: 6 pops every 60t, L/R; team 1: 6 pops every 60t, L/R; boosted, E-credited, no skull; 14 pops, at most 3 alive; full pool: pop recycles the oldest (10 alive); OFF stops, anti-flick kept progress, wall break & round reset) |
| Requiem AI: payoff only (3+ ready skulls or a wall in lane), never 1-2 expiring, off when empty | PASS (payoff: 3+ ready skulls or a wall in lane; 1-2 expiring never; off when no skull, wall or skeleton is left) |
| First-life crumble -> Skull Marker bounced back toward his side (warrior / Mr. Eyeball / Bone Wall); second life, far baseline & Aegis -> heaven | PASS (warrior: skull bounced back toward his side (flight, bury, revive, lifespan, cap); eye / wall: skull bounced back toward his side; second life (skull / wall pop) on warrior / eye / wall: heaven; far baseline / Aegis: heaven) |
| Crumble skull bounce: seeded 6-7 units back toward his side, lane kept, clamped, no revive/burn in flight, lifespan after, cap, same-seed replays | PASS (30 seeds x 2 sides: 6.01..6.92 back toward his side, lane kept, mirrored; clamped at his baseline; air+bury: no revive/burn, lifespan after; cap enforced; same seed bit-identical (fresh/reset/snapshot, 5 crumbles), other seed differs) |
| Requiem AI off: kept while a skull / his wall / his skeletons pay, off the first empty tick at every difficulty (trained & scripted) | PASS (kept on for a skull / wall / skeleton (4 levels x trained & scripted); off 1 tick after empty for all (tc1 tn1 ts1 tp1 sc1 sn1 ss1 sp1); full Requiem off at tick 124 everywhere) |

The Requiem Bone Wall pops suite reads its interval from the code, so its name and counts follow the hand
edit to 1 s. The other 17 suites passed unchanged, the deterministic replay suite included.

### What changed

**1. The Bone Wall's line.** On every cast, with or without a Boar on his team, the wall rises
`BONE_WALL_ALLY_BOAR_OFFSET` (1.0) in front of where a raging Boar of his own team would hold its line
(`BOAR_RAGE_HOLD_Z`, 2 from the center line on his own side), toward the enemy.

- Team 0 (z = +6.2): z = +2 − 1 = **+1**. Team 1: z = **−1**.
- `boneWallLineZ(team)` in `skellyBelly.ts` computes it, clamped between the baselines. His lane x is
  kept (clamped inside the side limits).
- Round 3's line, `z = facingZ × BONE_WALL_Z` (3), stood 1 in front of an *enemy* Boar's hold line: in the
  enemy's half, 3.2 from the enemy baseline. That was the sign the spec asked to fix.
- The Showcase draws the wall where a match puts it. The AI's wall checks don't depend on the depth, so
  they needed no change.

**2. A first-life crumble's skull bounces back.** A first-life skeleton crumbling on its
`SKELETON_MAX_HITS`-th hit (on a warrior, a Mr. Eyeball or a Bone Wall) dropped its skull where it
crumbled in round 4. Now:

- the skull bounces `SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX` (6–7, uniform, the match's seeded RNG)
  back along the court toward its owner's side, in its lane, held between the baselines;
- it flies there at `SKELLY_BALL_SPEED` on the back-wall skull's render-only arc, then buries. It is
  unrevivable and unburnable all the while, its lifespan starts after, and the cap applies;
- the back-wall shatter shares the two new helpers (`skellyBounceDistance`, `launchSkull`), drawing in the
  same order as before;
- a killed skeleton's skull still dropped where it fell (round 7 changed that). Heaven exits (second
  life, far baseline, Divine Aegis) still drop none.

**3. Requiem goes off on one plan at every difficulty.** Chill and Normal used to stay in Requiem long
after the field was empty: the trained network's press went through each difficulty's reaction delay and
press rate.

- `requiemWorthKeeping(skulls, wallUp, skeletons)` now counts his skeletons too. Requiem drives every one
  (forced to chase, at `REQUIEM_SKELETON_SPEED_MULT`), so they keep it worth having on.
- With no skull, no wall of his and no skeleton of his left, every difficulty presses E off on the first
  tick. That holds for the trained network and the scripted AI alike. It reads the live state, with no
  reaction delay and no press-rate hesitation. Anti-flick holds: it never presses two ticks running.
- While something is left, the network can only drop Requiem for the scripted AI's two reasons: leaving
  the crawl to dodge a hit, or a God's Hand coming down. No difficulty drops it early.

**Text.** These were updated:

- Skelly Belly's passive (the innate text and the header comment) and his W tooltip;
- the docs in `skelly_belly_skills.ts`;
- the HUD skeleton badge;
- the type docs for `hitCount`, `SkullMarker.airTimer` and `skeleton_death`.

**Left alone:**

- tuning values (apart from the hand edit above);
- `SkillEntityManager` and the Pass 1 handlers (the warrior-name suite still finds 0);
- the network protocol, which has no new state and stays at version 5.

### Before / after (round-4 after → round-5 after, Δ)

The columns are the same as above. The report's `±` for Skelly Belly is 2–3 on the **all** rows and 1–7 on single difficulties.

#### Skelly Belly — win rate and Q Skeleton Ball

| Mode | Difficulty | Win% | Q Points | Q Uses/G | Q Dmg/G | Q Hit% |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 21% → 1% (-20) | +21 → +1 (-20) | 13.3 → 11.3 (-2.0) | 10.8 → 8.9 (-1.9) | 14% → 12% (-2) |
| Standard | normal | 64% → 6% (-58) | +53 → +6 (-47) | 19.6 → 17.4 (-2.2) | 14.0 → 7.8 (-6.2) | 11% → 8% (-3) |
| Standard | sweaty | 82% → 49% (-33) | +49 → +40 (-9) | 22.4 → 22.2 (-0.2) | 10.1 → 12.1 (+2.0) | 8% → 9% (+1) |
| Standard | perfect | 88% → 55% (-33) | +45 → +39 (-6) | 23.5 → 21.9 (-1.6) | 11.4 → 11.1 (-0.3) | 9% → 9% (+0) |
| Standard | **all** | 64% → 28% (-36) | +42 → +22 (-20) | 19.7 → 18.2 (-1.5) | 11.6 → 10.0 (-1.6) | 10% → 9% (-1) |
| Classic | chill | 33% → 16% (-17) | +15 → +14 (-1) | 10.6 → 10.8 (+0.2) | 10.4 → 11.2 (+0.8) | 15% → 15% (+0) |
| Classic | normal | 63% → 33% (-30) | +34 → +18 (-16) | 17.2 → 16.8 (-0.4) | 8.5 → 7.4 (-1.1) | 9% → 7% (-2) |
| Classic | sweaty | 90% → 68% (-22) | +30 → +45 (+15) | 19.4 → 20.0 (+0.6) | 5.9 → 5.3 (-0.6) | 6% → 5% (-1) |
| Classic | perfect | 85% → 70% (-15) | +7 → +36 (+29) | 19.6 → 21.1 (+1.5) | 6.3 → 6.5 (+0.2) | 6% → 5% (-1) |
| Classic | **all** | 68% → 47% (-21) | +21 → +28 (+7) | 16.7 → 17.2 (+0.5) | 7.8 → 7.6 (-0.2) | 8% → 7% (-1) |

#### Skelly Belly — W Bone Wall and E Requiem

| Mode | Difficulty | W Points | W Uses/G | W Dmg/G | W Blks/G | E Points | E Uses/G | E Dmg/G |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | +21 → +0 (-21) | 4.2 → 4.6 (+0.4) | 4.3 → 2.4 (-1.9) | 7.2 → 8.3 (+1.1) | +14 → -3 (-17) | 3.9 → 4.3 (+0.4) | 43.9 → 16.0 (-27.9) |
| Standard | normal | +59 → +0 (-59) | 6.0 → 7.0 (+1.0) | 7.9 → 4.4 (-3.5) | 9.8 → 12.3 (+2.5) | +48 → -6 (-54) | 5.8 → 6.7 (+0.9) | 63.8 → 26.3 (-37.5) |
| Standard | sweaty | +64 → +34 (-30) | 6.7 → 8.4 (+1.7) | 8.4 → 6.9 (-1.5) | 10.7 → 13.8 (+3.1) | +44 → +18 (-26) | 6.9 → 8.2 (+1.3) | 71.0 → 38.7 (-32.3) |
| Standard | perfect | +76 → +43 (-33) | 7.1 → 8.2 (+1.1) | 10.1 → 7.9 (-2.2) | 11.5 → 14.4 (+2.9) | +39 → +24 (-15) | 7.2 → 8.1 (+0.9) | 65.1 → 37.9 (-27.2) |
| Standard | **all** | +55 → +19 (-36) | 6.0 → 7.0 (+1.0) | 7.7 → 5.4 (-2.3) | 9.8 → 12.2 (+2.4) | +36 → +8 (-28) | 5.9 → 6.8 (+0.9) | 60.9 → 29.7 (-31.2) |
| Classic | chill | +31 → +16 (-15) | 3.5 → 4.4 (+0.9) | 6.6 → 6.4 (-0.2) | 5.3 → 7.2 (+1.9) | +25 → +8 (-17) | 3.3 → 4.0 (+0.7) | 43.9 → 30.7 (-13.2) |
| Classic | normal | +57 → +29 (-28) | 5.6 → 7.1 (+1.5) | 8.6 → 10.0 (+1.4) | 7.1 → 10.2 (+3.1) | +41 → +19 (-22) | 5.3 → 6.6 (+1.3) | 63.6 → 44.2 (-19.4) |
| Classic | sweaty | +76 → +54 (-22) | 6.3 → 7.9 (+1.6) | 12.1 → 12.0 (-0.1) | 8.0 → 11.4 (+3.4) | +45 → +26 (-19) | 6.2 → 7.5 (+1.3) | 71.6 → 50.8 (-20.8) |
| Classic | perfect | +66 → +50 (-16) | 6.2 → 8.0 (+1.8) | 13.2 → 10.1 (-3.1) | 8.1 → 11.7 (+3.6) | +32 → +34 (+2) | 6.2 → 7.6 (+1.4) | 65.4 → 50.2 (-15.2) |
| Classic | **all** | +58 → +37 (-21) | 5.4 → 6.9 (+1.5) | 10.1 → 9.6 (-0.5) | 7.1 → 10.1 (+3.0) | +36 → +22 (-14) | 5.3 → 6.4 (+1.1) | 61.1 → 43.9 (-17.2) |

#### Every warrior — overall win rate

| Warrior | Standard (all) | Classic (all) |
| --- | --- | --- |
| Boar | 52% → 55% (+3) | 40% → 44% (+4) |
| Cat | 53% → 57% (+4) | 50% → 53% (+3) |
| Demzo | 50% → 56% (+6) | 52% → 58% (+6) |
| Fastboy | 50% → 53% (+3) | 39% → 43% (+4) |
| God's Knight | 44% → 48% (+4) | 44% → 45% (+1) |
| Hentopius | 34% → 45% (+11) | 46% → 48% (+2) |
| Skelly Belly | 64% → 28% (-36) | 68% → 47% (-21) |
| Sun | 48% → 50% (+2) | 51% → 52% (+1) |
| Witch | 55% → 57% (+2) | 60% → 61% (+1) |

#### Context: the skills these rounds touch (all difficulties)

| Mode | Difficulty | Demzo Win% | Hellfire Points | Hellfire Dmg/G |
| --- | --- | --- | --- | --- |
| Standard | **all** | 50% → 56% (+6) | +31 → +37 (+6) | 25.9 → 26.1 (+0.2) |
| Classic | **all** | 52% → 58% (+6) | +38 → +44 (+6) | 24.2 → 24.2 (+0.0) |

#### Context: Hentopius Ink / Witch Mr. Eyeball / God's Knight Aegis (all difficulties)

| Mode | Difficulty | Ink Points | Ink Dmg/G |
| --- | --- | --- | --- |
| Standard | **all** | +24 → +35 (+11) | 9.9 → 11.5 (+1.6) |
| Classic | **all** | +21 → +22 (+1) | 10.3 → 11.5 (+1.2) |

#### Context: Witch Mr. Eyeball (all difficulties)

| Mode | Difficulty | Mr. Eyeball Points | Mr. Eyeball Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +40 → +40 (+0) | 13.8 → 13.4 (-0.4) |
| Classic | **all** | +32 → +34 (+2) | 12.1 → 11.8 (-0.3) |

#### Context: God's Knight Divine Aegis (all difficulties)

| Mode | Difficulty | Aegis Points | Aegis Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +25 → +28 (+3) | 13.5 → 13.6 (+0.1) |
| Classic | **all** | +32 → +32 (+0) | 12.0 → 12.1 (+0.1) |

### Where the round-5 drop comes from

Each row below puts one piece of round 4 back on the finished round-5 tree and plays the same matches:
`scripts/skill-sim.mjs --no-worth`, seed 1, 10 games per matchup. `--no-worth` skips the replays with a skill
switched off, so the run gives win rates only. The first row reproduces the round-5 run exactly.

| Variant (on the round-5 tree) | Standard chill / normal / sweaty / perfect | Standard **all** | Classic chill / normal / sweaty / perfect | Classic **all** |
| --- | --- | --- | --- | --- |
| Round 5 as built | 1 / 6 / 49 / 55 | 27.8 % | 16 / 33 / 68 / 70 | 46.7 % |
| Requiem wall pops every 0.5 s (before the hand edit) | 3 / 15 / 54 / 65 | 34.1 % (+6.3) | 23 / 40 / 85 / 74 | 55.3 % (+8.6) |
| Round 4's Requiem AI (his skeletons don't keep it on; the network's own off press counts) | 3 / 18 / 56 / 64 | 35.3 % (+7.5) | 28 / 46 / 75 / 81 | 57.2 % (+10.5) |
| Both of those | 8 / 26 / 69 / 65 | 42.0 % (+14.2) | 30 / 54 / 85 / 79 | 62.0 % (+15.3) |
| Round 4's crumble skull (where it crumbled) | 3 / 9 / 49 / 62 | 30.6 % (+2.8) | 14 / 28 / 73 / 75 | 47.3 % (+0.6) |
| Round 4's wall line (z = ∓3, in the enemy's half) | 0 / 23 / 71 / 75 | 42.3 % (+14.5) | 21 / 39 / 83 / 83 | 56.3 % (+9.5) |
| For contrast: a wall 3 deep in his own half (z = ±3) | 1 / 4 / 41 / 50 | 24.1 % (-3.8) | 1 / 24 / 60 / 71 | 39.2 % (-7.5) |
| All four pieces of round 4 back | 21 / 64 / 82 / 88 | 63.6 % (+35.8) | 33 / 63 / 90 / 85 | 67.5 % (+20.8) |

- **Together, the four pieces bring round 4 back.** The last row matches the round-4 run at every difficulty
  (64 / 68 % overall). Nothing else in round 5 moved him.
- **The wall line is the largest single piece:** +14.5 points in Standard, +9.5 in Classic.
  - On round 3/4's line the wall stood in the enemy's half, 3.2 from the enemy baseline. Its break/expiry
    Skeleton and every Requiem pop started right next to the enemy.
  - On his own side (±1), they walk 7.2 units first, about 2 s at `SKELETON_SPEED`.
  - A wall 3 deep in his own half would cost him more again (24 / 39 %).
- **The Requiem pop interval** (the hand edit, 0.5 → 1.0 s) is worth +6.3 / +8.6. **The Requiem AI** is
  worth +7.5 / +10.5. The two together are worth +14.2 / +15.3.
- **The crumble skull's bounce** is the smallest piece (+2.8 / +0.6), within noise.
- **The pieces don't add up exactly.** In Standard they compound: the four alone sum to +31, and together
  they give +36. In Classic they overlap: +29 alone against +21 together.

### Reading the deltas

- **The biggest change of any round.** Skelly Belly fell 64 → 28 % in Standard and 68 → 47 % in Classic.
  Standard normal fell 64 → 6 %.
- **Requiem and the Bone Wall lost most of their value.**
  - Requiem Dmg/G halved in Standard (60.9 → 29.7) and fell by about a quarter in Classic (61.1 → 43.9).
  - Bone Wall Points went +55 → +19 and +58 → +37.
  - Bone Wall Blks/G rose (9.8 → 12.2, 7.1 → 10.1). Standing in his own half, closer in front of him, the
    wall stops more of what is thrown at him.
- **Every other warrior gained** 1 to 11 points. Hentopius gained most in Standard (34 → 45 %).
- **No tuning was changed by the round.** Skelly Belly went from strongest to weakest. Where to set him is a
  balance decision. The table above shows what each piece is worth.

### Raw output (`npm run skills`, round-5 after)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1446.2s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    17.5   30.3      1.7   12%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    28.4   81.0      2.8   23%       ·       ·     ·
  Fastboy       Dash Ball         +55  6         55% → 0%    11.3   19.6      1.7   14%       ·       ·     ·
  Cat           Hairball          +46  6        65% → 19%    21.9   39.4      1.8   14%       ·       ·     ·
  Demzo         Ember Toss        +46  6        56% → 10%    24.3   43.0      1.8   15%       ·       ·     ·
  God's Knight  Sacred Sword      +44  6         49% → 5%    14.6   44.2      3.0   51%       ·       ·     ·
  Hentopius     Ink               +30  5         30% → 0%    37.3   18.6      0.5   14%       ·       ·     ·
  Sun           Solar Orb         +25  5         34% → 9%    18.4   31.9      1.7   15%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +1  1          1% → 0%    11.3    8.9      0.8   12%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +53  6        79% → 26%     9.4   14.1      1.5   19%       ·     6.9     ·
  Cat           Yarnball               +38  7        65% → 28%    21.4   41.9      2.0   16%       ·       ·     ·
  Boar          Iron Hide              +38  6        81% → 44%     3.9      ·        ·     ·       ·       ·  46.7
  God's Knight  Divine Aegis           +35  6        49% → 14%     4.0    4.9      1.2     ·       ·     8.3     ·
  Fastboy       Homing Ball            +23  6        55% → 33%     3.2   23.4      7.3   57%       ·       ·     ·
  Hentopius     Flick                  +15  4        30% → 15%     4.3   19.6      4.6     ·       ·     3.9     ·
  Demzo         Soul Siphon            +15  5        56% → 41%     3.8      ·        ·     ·       ·     3.8  19.8
  Sun           Solar Wind             +14  5        34% → 20%     3.1      ·        ·     ·       ·     4.7     ·
  Skelly Belly  Bone Wall               +0  2          1% → 1%     4.6    2.4      0.5    9%       ·     8.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +41  6        56% → 15%     3.2   35.9     11.2   19%       ·     0.1      ·
  Witch         Ritual                 +39  6        79% → 39%     2.9      ·        ·     ·       ·       ·  -15.1
  Boar          Rage                   +33  6        81% → 48%     2.9   64.4     22.2   59%       ·     2.0   28.1
  God's Knight  God's Hand             +31  6        49% → 18%     3.8   28.9      7.6   64%     5.0       ·      ·
  Cat           Cat Leap               +19  6        65% → 46%     3.1    3.6      1.2   46%     2.4     1.3    2.8
  Sun           Sunray                 +15  5        34% → 19%     2.3   41.4     18.0   89%       ·       ·      ·
  Fastboy       Speed of Sound         +15  7        55% → 40%     1.6   41.0     26.2   55%       ·       ·      ·
  Hentopius     Tentacle Slap          +10  4        30% → 20%     2.9   26.4      9.3   64%       ·       ·      ·
  Skelly Belly  Requiem                 -3  2          1% → 4%     4.3   16.0      3.7   37%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +74  5         78% → 4%    30.2   11.7      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         64% → 1%    17.6    9.6      0.5    5%       ·       ·     ·
  Witch         Hex Bolt          +57  6         57% → 0%    56.2   66.0      1.2   11%       ·       ·     ·
  God's Knight  Sacred Sword      +43  6        71% → 29%    19.5   43.8      2.2   44%       ·       ·     ·
  Cat           Hairball          +36  6        51% → 15%    46.3   24.7      0.5    5%       ·       ·     ·
  Hentopius     Ink               +34  5         34% → 0%    68.1    9.5      0.1    6%       ·       ·     ·
  Demzo         Ember Toss        +30  6        53% → 23%    45.9   29.8      0.6    6%       ·       ·     ·
  Sun           Solar Orb         +26  6        36% → 10%    29.8   15.7      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +6  3          6% → 0%    17.4    7.8      0.4    8%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +49  6         57% → 9%    18.5   21.7      1.2   15%       ·    13.7     ·
  Boar          Iron Hide              +47  7        78% → 31%     6.0      ·        ·     ·       ·       ·  64.8
  Cat           Yarnball               +35  6        51% → 16%    45.9   30.1      0.7    6%       ·       ·     ·
  Demzo         Soul Siphon            +32  6        53% → 21%     7.1      ·        ·     ·       ·     7.1  38.5
  Hentopius     Flick                  +30  5         34% → 4%     7.8   11.3      1.4     ·       ·     7.3     ·
  God's Knight  Divine Aegis           +30  6        71% → 41%     5.4    4.6      0.9     ·       ·    11.2     ·
  Sun           Solar Wind             +21  5        36% → 15%     4.6      ·        ·     ·       ·     7.7     ·
  Fastboy       Homing Ball            +16  6        64% → 48%     5.1   25.3      5.0   43%       ·       ·     ·
  Skelly Belly  Bone Wall               +0  4          6% → 6%     7.0    4.4      0.6   10%       ·    12.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Boar          Rage                   +47  7        78% → 31%     5.0   75.0     15.1   33%       ·     3.6   35.0
  Witch         Ritual                 +46  7        57% → 12%     5.7      ·        ·     ·       ·       ·  -31.5
  Demzo         Hellfire Firestorm     +44  6         53% → 9%     6.3   31.8      5.0   13%       ·     0.1      ·
  God's Knight  God's Hand             +41  6        71% → 31%     5.9   39.5      6.7   56%     6.4       ·      ·
  Cat           Cat Leap               +39  6        51% → 13%     8.2   13.0      1.6   53%     8.0     3.1    6.4
  Fastboy       Speed of Sound         +31  7        64% → 33%     2.8   55.8     19.7   42%       ·       ·      ·
  Sun           Sunray                 +30  7         36% → 6%     4.1   51.1     12.4   71%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  6        34% → 13%     5.7   39.3      6.9   50%       ·       ·      ·
  Skelly Belly  Requiem                 -6  4         6% → 13%     6.7   26.3      3.9   41%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +69  5         70% → 1%    29.9    4.0      0.1    1%       ·       ·     ·
  Hentopius     Ink               +43  6        57% → 14%    79.4    8.7      0.1    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +40  6         49% → 9%    22.2   12.1      0.5    9%       ·       ·     ·
  God's Knight  Sacred Sword      +34  5         38% → 4%    26.3   44.3      1.7   38%       ·       ·     ·
  Demzo         Ember Toss        +29  6        59% → 30%    55.5   14.8      0.3    2%       ·       ·     ·
  Cat           Hairball          +27  7        55% → 28%    56.8   12.8      0.2    2%       ·       ·     ·
  Witch         Hex Bolt          +27  5         27% → 0%    75.7   52.8      0.7    6%       ·       ·     ·
  Boar          Mud Throw         +26  6        36% → 11%    34.7    3.2      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +23  6        59% → 36%    33.1    8.7      0.3    2%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +39  6        59% → 20%     7.5      ·        ·     ·       ·     7.5  37.4
  Hentopius     Flick                  +38  6        57% → 20%     8.8    9.7      1.1     ·       ·     8.3     ·
  Fastboy       Homing Ball            +35  7        70% → 35%     8.6   23.2      2.7   31%       ·       ·     ·
  Skelly Belly  Bone Wall              +34  6        49% → 15%     8.4    6.9      0.8   13%       ·    13.8     ·
  Cat           Yarnball               +26  7        55% → 29%    56.6    7.6      0.1    1%       ·       ·     ·
  God's Knight  Divine Aegis           +26  5        38% → 12%     7.5    3.3      0.4     ·       ·    17.1     ·
  Sun           Solar Wind             +18  6        59% → 41%     5.1      ·        ·     ·       ·     8.8     ·
  Boar          Iron Hide              +17  5        36% → 19%     5.6      ·        ·     ·       ·       ·  62.2
  Witch         Summon Mr. Eyeball     +14  6        27% → 13%    24.9   15.5      0.6    8%       ·    17.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +52  6         55% → 3%     9.8   22.5      2.3   62%    13.3     3.1    5.8
  Fastboy       Speed of Sound         +51  6        70% → 19%     4.9   58.2     11.9   25%       ·       ·      ·
  Hentopius     Tentacle Slap          +40  6        57% → 18%     6.4   47.1      7.4   59%       ·       ·      ·
  Sun           Sunray                 +39  6        59% → 20%     4.8   63.2     13.2   60%       ·       ·      ·
  Demzo         Hellfire Firestorm     +32  6        59% → 27%     7.3   15.5      2.1    9%       ·     0.1      ·
  Witch         Ritual                 +22  5         27% → 5%     7.5      ·        ·     ·       ·       ·  -44.4
  Skelly Belly  Requiem                +18  7        49% → 31%     8.2   38.7      4.7   44%       ·       ·      ·
  Boar          Rage                    +4  5        36% → 33%     5.5   26.8      4.9    9%       ·     3.5   19.9
  God's Knight  God's Hand              -3  5        38% → 41%     6.5    5.5      0.8    7%     0.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +66  5         66% → 0%    68.1   75.0      1.1    9%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +39  5        55% → 16%    21.9   11.1      0.5    9%       ·       ·     ·
  Hentopius     Ink               +33  6        61% → 28%    80.3    9.3      0.1    5%       ·       ·     ·
  God's Knight  Sacred Sword      +30  6         35% → 5%    26.9   43.1      1.6   36%       ·       ·     ·
  Demzo         Ember Toss        +29  6        57% → 29%    52.4   10.8      0.2    2%       ·       ·     ·
  Sun           Solar Orb         +24  6        71% → 47%    24.7    6.3      0.3    2%       ·       ·     ·
  Fastboy       Dash Ball         +24  5         24% → 0%    31.9    2.8      0.1    1%       ·       ·     ·
  Cat           Hairball          +21  6        55% → 34%    54.6    6.4      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +14  5        26% → 12%    33.5    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +45  7        66% → 21%    22.4   11.6      0.5    8%       ·    15.1     ·
  Skelly Belly  Bone Wall              +43  6        55% → 13%     8.2    7.9      1.0   15%       ·    14.4     ·
  Demzo         Soul Siphon            +39  5        57% → 18%     6.5      ·        ·     ·       ·     6.5  33.5
  Hentopius     Flick                  +29  5        61% → 31%     8.6   14.1      1.6     ·       ·     8.1     ·
  Cat           Yarnball               +20  6        55% → 35%    54.5    6.6      0.1    1%       ·       ·     ·
  God's Knight  Divine Aegis           +19  5        35% → 16%     7.8    1.8      0.2     ·       ·    17.9     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.5      ·        ·     ·       ·       ·  61.0
  Sun           Solar Wind              +9  6        71% → 63%     4.0      ·        ·     ·       ·     6.3     ·
  Fastboy       Homing Ball             +9  6        24% → 15%     8.9   11.1      1.2   19%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +59  6         66% → 7%     6.8      ·        ·     ·       ·       ·  -41.1
  Sun           Sunray                 +52  6        71% → 19%     3.8   77.7     20.6   63%       ·       ·      ·
  Cat           Cat Leap               +46  6         55% → 9%     9.7   23.6      2.4   64%    13.9     2.2    4.4
  Demzo         Hellfire Firestorm     +30  6        57% → 28%     6.8   21.3      3.1   14%       ·    <0.1      ·
  Hentopius     Tentacle Slap          +27  7        61% → 34%     6.2   39.3      6.3   53%       ·       ·      ·
  Skelly Belly  Requiem                +24  7        55% → 31%     8.1   37.9      4.7   41%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.5    8.6      1.6    4%       ·     4.1   18.6
  Fastboy       Speed of Sound          +7  4        24% → 17%     4.9   33.2      6.7   16%       ·       ·      ·
  God's Knight  God's Hand              -3  6        35% → 38%     6.4    1.3      0.2    2%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +57  3         57% → 0%    57.1   68.7      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +53  3         53% → 0%    22.7    9.0      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +49  3         55% → 7%    29.0   11.4      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +38  3        48% → 11%    21.8   43.8      2.0   41%       ·       ·     ·
  Hentopius     Ink               +35  3        45% → 10%    66.3   11.5      0.2    6%       ·       ·     ·
  Demzo         Ember Toss        +33  3        56% → 23%    44.5   24.6      0.6    5%       ·       ·     ·
  Cat           Hairball          +33  3        57% → 24%    44.9   20.8      0.5    4%       ·       ·     ·
  Sun           Solar Orb         +25  3        50% → 25%    26.5   15.6      0.6    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +22  2         28% → 6%    18.2   10.0      0.5    9%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +40  3        57% → 17%    18.8   15.7      0.8   11%       ·    13.4     ·
  Demzo         Soul Siphon            +31  3        56% → 25%     6.2      ·        ·     ·       ·     6.2  32.3
  Cat           Yarnball               +30  3        57% → 27%    44.6   21.5      0.5    4%       ·       ·     ·
  Boar          Iron Hide              +30  3        55% → 26%     5.2      ·        ·     ·       ·       ·  58.7
  Hentopius     Flick                  +28  3        45% → 18%     7.4   13.7      1.9     ·       ·     6.9     ·
  God's Knight  Divine Aegis           +28  3        48% → 21%     6.2    3.6      0.6     ·       ·    13.6     ·
  Fastboy       Homing Ball            +21  3        53% → 33%     6.5   20.7      3.2   32%       ·       ·     ·
  Skelly Belly  Bone Wall              +19  3         28% → 9%     7.0    5.4      0.8   12%       ·    12.2     ·
  Sun           Solar Wind             +15  3        50% → 35%     4.2      ·        ·     ·       ·     6.9     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +42  3        57% → 16%     5.7      ·        ·     ·       ·       ·  -33.0
  Cat           Cat Leap               +39  3        57% → 18%     7.7   15.7      2.0   59%     9.4     2.4    4.8
  Demzo         Hellfire Firestorm     +37  3        56% → 20%     5.9   26.1      4.4   13%       ·     0.1      ·
  Sun           Sunray                 +34  3        50% → 16%     3.7   58.4     15.6   68%       ·       ·      ·
  Fastboy       Speed of Sound         +26  3        53% → 27%     3.6   47.0     13.2   29%       ·       ·      ·
  Hentopius     Tentacle Slap          +25  3        45% → 21%     5.3   38.0      7.2   55%       ·       ·      ·
  Boar          Rage                   +23  3        55% → 32%     4.7   43.7      9.3   19%       ·     3.3   25.4
  God's Knight  God's Hand             +17  3        48% → 32%     5.6   18.8      3.3   28%     3.1       ·      ·
  Skelly Belly  Requiem                 +8  3        28% → 20%     6.8   29.7      4.3   41%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +57     +27      +66  +57
  Fastboy · Dash Ball (Q)             +55     +63     +69      +24  +53
  Boar · Mud Throw (Q)                +81     +74     +26      +14  +49
  Witch · Ritual (E)                  +39     +46     +22      +59  +42
  Witch · Summon Mr. Eyeball (W)      +53     +49     +14      +45  +40
  Cat · Cat Leap (E)                  +19     +39     +52      +46  +39
  God's Knight · Sacred Sword (Q)     +44     +43     +34      +30  +38
  Demzo · Hellfire Firestorm (E)      +41     +44     +32      +30  +37
  Hentopius · Ink (Q)                 +30     +34     +43      +33  +35
  Sun · Sunray (E)                    +15     +30     +39      +52  +34
  Demzo · Ember Toss (Q)              +46     +30     +29      +29  +33
  Cat · Hairball (Q)                  +46     +36     +27      +21  +33
  Demzo · Soul Siphon (W)             +15     +32     +39      +39  +31
  Cat · Yarnball (W)                  +38     +35     +26      +20  +30
  Boar · Iron Hide (W)                +38     +47     +17      +17  +30
  Hentopius · Flick (W)               +15     +30     +38      +29  +28
  God's Knight · Divine Aegis (W)     +35     +30     +26      +19  +28
  Fastboy · Speed of Sound (E)        +15     +31     +51       +7  +26
  Sun · Solar Orb (Q)                 +25     +26     +23      +24  +25
  Hentopius · Tentacle Slap (E)       +10     +21     +40      +27  +25
  Boar · Rage (E)                     +33     +47      +4       +8  +23
  Skelly Belly · Skeleton Ball (Q)     +1      +6     +40      +39  +22
  Fastboy · Homing Ball (W)           +23     +16     +35       +9  +21
  Skelly Belly · Bone Wall (W)         +0      +0     +34      +43  +19
  God's Knight · God's Hand (E)       +31     +41      -3       -3  +17
  Sun · Solar Wind (W)                +14     +21     +18       +9  +15
  Skelly Belly · Requiem (E)           -3      -6     +18      +24   +8

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    8.3    11.2    17.1     17.9  13.6
  Witch · Summon Mr. Eyeball (W)     6.9    13.7    17.8     15.1  13.4
  Skelly Belly · Bone Wall (W)       8.3    12.3    13.8     14.4  12.2
  Sun · Solar Wind (W)               4.7     7.7     8.8      6.3   6.9
  Hentopius · Flick (W)              3.9     7.3     8.3      8.1   6.9
  Demzo · Soul Siphon (W)            3.8     7.1     7.5      6.5   6.2
  Boar · Rage (E)                    2.0     3.6     3.5      4.1   3.3
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     0.1     0.1     0.1     <0.1   0.1

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    21.5   81.9      3.8   31%       ·       ·     ·
  God's Knight  Sacred Sword      +59  6         60% → 1%    15.8   54.0      3.4   44%       ·       ·     ·
  Hentopius     Ink               +51  6         51% → 0%    35.1   26.6      0.8   20%       ·       ·     ·
  Demzo         Ember Toss        +50  6         57% → 8%    18.6   46.6      2.5   23%       ·       ·     ·
  Boar          Mud Throw         +49  6         49% → 0%    15.9   22.1      1.4   10%       ·       ·     ·
  Sun           Solar Orb         +39  5         41% → 3%    15.1   26.3      1.7   18%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.6   12.4      1.6   14%       ·       ·     ·
  Cat           Hairball          +34  6        61% → 28%    19.5   42.7      2.2   20%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +14  4         16% → 3%    10.8   11.2      1.0   15%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +41  6        60% → 19%     3.3    7.7      2.3     ·       ·     5.7     ·
  Cat           Yarnball               +33  7        61% → 29%    28.6   39.2      1.4   11%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +31  6        79% → 48%     5.9   10.8      1.8   23%       ·     4.2     ·
  Boar          Iron Hide              +30  6        49% → 19%     4.8      ·        ·     ·       ·       ·  55.9
  Sun           Solar Wind             +20  6        41% → 21%     3.3      ·        ·     ·       ·     4.7     ·
  Skelly Belly  Bone Wall              +16  4         16% → 0%     4.4    6.4      1.4   23%       ·     7.2     ·
  Hentopius     Flick                  +13  6        51% → 39%     4.8   28.0      5.8     ·       ·     4.2     ·
  Fastboy       Homing Ball            +10  5        35% → 25%     3.1   14.1      4.5   36%       ·       ·     ·
  Demzo         Soul Siphon             +9  4        57% → 49%     1.4      ·        ·     ·       ·     1.4   9.1

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +57  6        79% → 22%     2.6      ·        ·     ·       ·       ·  -12.0
  Demzo         Hellfire Firestorm     +54  6         57% → 4%     3.6   35.9      9.8   23%       ·     0.1      ·
  Cat           Cat Leap               +41  6        61% → 21%     3.5    2.4      0.7   29%     1.6     1.2    3.1
  Sun           Sunray                 +33  6         41% → 8%     2.8   51.3     18.3   82%       ·       ·      ·
  God's Knight  God's Hand             +31  7        60% → 29%     5.1   22.6      4.4   37%     4.0       ·      ·
  Fastboy       Speed of Sound         +11  7        35% → 24%     1.9   45.6     23.9   63%       ·       ·      ·
  Skelly Belly  Requiem                 +8  4         16% → 9%     4.0   30.7      7.6   60%       ·       ·      ·
  Hentopius     Tentacle Slap           +6  6        51% → 45%     2.2   22.1     10.1   77%       ·       ·      ·
  Boar          Rage                    +6  7        49% → 43%     3.8   51.6     13.5   48%       ·     2.7   42.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +92  3         94% → 3%    40.2   78.9      2.0   18%       ·       ·     ·
  Fastboy       Dash Ball         +54  6         54% → 0%    13.7    2.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +51  6         55% → 4%    22.4    7.4      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +32  7        51% → 19%    24.0   30.5      1.3   22%       ·       ·     ·
  Sun           Solar Orb         +29  6        39% → 10%    24.5    7.4      0.3    3%       ·       ·     ·
  Demzo         Ember Toss        +28  6        53% → 24%    32.7   26.4      0.8    7%       ·       ·     ·
  Hentopius     Ink               +19  6        34% → 15%    60.4    8.5      0.1    6%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +18  5        33% → 15%    16.8    7.4      0.4    7%       ·       ·     ·
  Cat           Hairball          +14  7        39% → 24%    36.4   25.6      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +51  6        94% → 44%    14.0   19.9      1.4   16%       ·     8.3     ·
  God's Knight  Divine Aegis           +39  5        51% → 11%     6.1   10.1      1.7     ·       ·    11.8     ·
  Demzo         Soul Siphon            +34  6        53% → 19%     4.0      ·        ·     ·       ·     4.0  21.7
  Boar          Iron Hide              +31  6        55% → 24%     5.3      ·        ·     ·       ·       ·  59.4
  Skelly Belly  Bone Wall              +29  5         33% → 4%     7.1   10.0      1.4   22%       ·    10.2     ·
  Cat           Yarnball               +28  6        39% → 11%    49.6   18.2      0.4    3%       ·       ·     ·
  Hentopius     Flick                  +25  6         34% → 9%     8.0   22.9      2.8     ·       ·     7.6     ·
  Sun           Solar Wind             +16  6        39% → 23%     5.0      ·        ·     ·       ·     7.7     ·
  Fastboy       Homing Ball             +6  6        54% → 48%     6.0   16.2      2.7   24%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +83  4        94% → 11%     4.8      ·        ·     ·       ·       ·  -26.1
  Fastboy       Speed of Sound         +45  6         54% → 9%     3.6   62.5     17.4   47%       ·       ·      ·
  Demzo         Hellfire Firestorm     +38  6        53% → 14%     6.7   23.7      3.5   13%       ·     0.2      ·
  Cat           Cat Leap               +35  6         39% → 4%     8.6    9.9      1.2   41%     6.2     2.9    7.4
  Sun           Sunray                 +34  6         39% → 5%     4.6   55.1     11.9   64%       ·       ·      ·
  Boar          Rage                   +26  7        55% → 29%     5.3   57.0     10.7   32%       ·     3.8   33.5
  Hentopius     Tentacle Slap          +23  6        34% → 11%     4.1   28.4      7.0   63%       ·       ·      ·
  God's Knight  God's Hand             +19  7        51% → 31%     7.8   23.3      3.0   24%     3.9       ·      ·
  Skelly Belly  Requiem                +19  5        33% → 14%     6.6   44.2      6.7   53%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +45  6        68% → 23%    20.0    5.3      0.3    5%       ·       ·     ·
  Fastboy       Dash Ball         +43  6         47% → 4%    22.9    0.6      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +39  5         39% → 0%    69.3   62.2      0.9    7%       ·       ·     ·
  Boar          Mud Throw         +28  6        44% → 16%    23.6    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +24  6        46% → 23%    24.4   20.8      0.9   18%       ·       ·     ·
  Cat           Hairball          +18  6        46% → 28%    45.1    6.8      0.1    1%       ·       ·     ·
  Hentopius     Ink               +11  7        52% → 41%    71.2    5.7      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +5  7        59% → 54%    30.8    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -6  5        49% → 56%    39.8    3.2      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +54  6        68% → 14%     7.9   12.0      1.5   25%       ·    11.4     ·
  God's Knight  Divine Aegis           +34  6        46% → 12%     7.1    8.0      1.1     ·       ·    14.9     ·
  Demzo         Soul Siphon            +31  6        49% → 19%     4.5      ·        ·     ·       ·     4.5  19.1
  Hentopius     Flick                  +26  7        52% → 26%     8.9   18.6      2.1     ·       ·     8.9     ·
  Boar          Iron Hide              +25  6        44% → 19%     4.5      ·        ·     ·       ·       ·  50.2
  Cat           Yarnball               +24  5        46% → 22%    56.5    6.2      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +21  6        39% → 18%    25.0   11.8      0.5    7%       ·    16.6     ·
  Fastboy       Homing Ball            +18  6        47% → 29%     9.0   14.3      1.6   17%       ·       ·     ·
  Sun           Solar Wind             +18  6        59% → 42%     5.6      ·        ·     ·       ·    10.6     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +48  6        59% → 12%     5.4   63.2     11.6   48%       ·       ·      ·
  Cat           Cat Leap               +41  6         46% → 4%    10.5   21.7      2.1   55%    12.4     2.0    4.8
  Fastboy       Speed of Sound         +41  6         47% → 6%     5.1   49.0      9.6   25%       ·       ·      ·
  Witch         Ritual                 +38  5         39% → 1%     7.7      ·        ·     ·       ·       ·  -46.2
  Demzo         Hellfire Firestorm     +36  5        49% → 13%     7.6   17.9      2.4   10%       ·     0.1      ·
  Hentopius     Tentacle Slap          +33  7        52% → 19%     4.9   29.9      6.1   57%       ·       ·      ·
  Skelly Belly  Requiem                +26  6        68% → 43%     7.5   50.8      6.8   54%       ·       ·      ·
  God's Knight  God's Hand             +14  7        46% → 32%     7.8   11.6      1.5   12%     2.1       ·      ·
  Boar          Rage                   +12  6        44% → 32%     5.6   25.1      4.5   14%       ·     3.5   23.0

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +36  6        70% → 34%    21.1    6.5      0.3    5%       ·       ·     ·
  Witch         Hex Bolt          +34  5         34% → 0%    72.6   57.5      0.8    6%       ·       ·     ·
  Cat           Hairball          +32  5        64% → 33%    45.3    6.2      0.1    1%       ·       ·     ·
  Fastboy       Dash Ball         +26  5         34% → 8%    23.9    1.7      0.1    1%       ·       ·     ·
  Demzo         Ember Toss        +20  5        74% → 54%    40.9    3.6      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +14  4         23% → 9%    24.5   20.4      0.8   19%       ·       ·     ·
  Hentopius     Ink                +8  5        53% → 45%    72.5    5.0      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +7  7        70% → 63%    28.8    0.6      0.0    0%       ·       ·     ·
  Boar          Mud Throw          +5  5        28% → 23%    23.9    0.4      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +50  6        70% → 20%     8.0   10.1      1.3   21%       ·    11.7     ·
  Demzo         Soul Siphon            +49  6        74% → 24%     4.7      ·        ·     ·       ·     4.7  19.8
  Hentopius     Flick                  +31  6        53% → 22%     9.2   12.9      1.4     ·       ·     9.3     ·
  Witch         Summon Mr. Eyeball     +31  5         34% → 3%    26.1   11.7      0.4    6%       ·    18.2     ·
  Cat           Yarnball               +29  5        64% → 36%    55.5    4.9      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +25  5         28% → 3%     4.6      ·        ·     ·       ·       ·  50.6
  Sun           Solar Wind             +15  5        70% → 55%     5.1      ·        ·     ·       ·     9.1     ·
  God's Knight  Divine Aegis           +12  4        23% → 11%     7.5    3.1      0.4     ·       ·    15.8     ·
  Fastboy       Homing Ball             +5  6        34% → 29%     9.6    9.4      1.0   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +51  5        64% → 13%    10.1   25.5      2.5   61%    14.8     1.3    4.8
  Sun           Sunray                 +49  6        70% → 21%     5.0   66.7     13.2   42%       ·       ·      ·
  Demzo         Hellfire Firestorm     +48  5        74% → 26%     7.7   19.2      2.5    9%       ·     0.3      ·
  Skelly Belly  Requiem                +34  6        70% → 36%     7.6   50.2      6.6   50%       ·       ·      ·
  Witch         Ritual                 +29  6         34% → 4%     8.0      ·        ·     ·       ·       ·  -48.1
  Hentopius     Tentacle Slap          +23  7        53% → 30%     4.0   26.3      6.5   60%       ·       ·      ·
  Fastboy       Speed of Sound         +23  6        34% → 12%     5.3   39.5      7.4   17%       ·       ·      ·
  Boar          Rage                    -5  5        28% → 33%     5.6    6.2      1.1    5%       ·     4.1   16.3
  God's Knight  God's Hand              -6  5        23% → 29%     7.7    0.1      0.0    0%    <0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +61  3         61% → 1%    50.9   70.1      1.4   11%       ·       ·     ·
  Fastboy       Dash Ball         +40  3         43% → 3%    17.0    4.3      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +33  3        44% → 11%    21.5    7.5      0.4    2%       ·       ·     ·
  God's Knight  Sacred Sword      +32  3        45% → 13%    22.2   31.4      1.4   24%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +28  3        47% → 19%    17.2    7.6      0.4    7%       ·       ·     ·
  Cat           Hairball          +25  3        53% → 28%    36.6   20.3      0.6    5%       ·       ·     ·
  Demzo         Ember Toss        +23  3        58% → 35%    33.0   19.9      0.6    5%       ·       ·     ·
  Hentopius     Ink               +22  3        48% → 25%    59.8   11.5      0.2    7%       ·       ·     ·
  Sun           Solar Orb         +20  3        52% → 33%    24.8    8.6      0.3    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +37  3        47% → 10%     6.9    9.6      1.4   23%       ·    10.1     ·
  Witch         Summon Mr. Eyeball     +34  3        61% → 28%    17.8   13.5      0.8    9%       ·    11.8     ·
  God's Knight  Divine Aegis           +32  3        45% → 13%     6.0    7.2      1.2     ·       ·    12.1     ·
  Demzo         Soul Siphon            +31  3        58% → 28%     3.6      ·        ·     ·       ·     3.6  17.4
  Cat           Yarnball               +28  3        53% → 24%    47.5   17.1      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +28  3        44% → 16%     4.8      ·        ·     ·       ·       ·  54.0
  Hentopius     Flick                  +24  3        48% → 24%     7.7   20.6      2.7     ·       ·     7.5     ·
  Sun           Solar Wind             +17  3        52% → 35%     4.7      ·        ·     ·       ·     8.0     ·
  Fastboy       Homing Ball            +10  3        43% → 33%     6.9   13.5      2.0   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +52  3        61% → 10%     5.8      ·        ·     ·       ·       ·  -33.1
  Demzo         Hellfire Firestorm     +44  3        58% → 14%     6.4   24.2      3.8   13%       ·     0.2      ·
  Cat           Cat Leap               +42  3        53% → 10%     8.2   14.9      1.8   50%     8.8     1.8    5.0
  Sun           Sunray                 +41  3        52% → 12%     4.5   59.1     13.2   56%       ·       ·      ·
  Fastboy       Speed of Sound         +30  3        43% → 13%     4.0   49.2     12.3   31%       ·       ·      ·
  Skelly Belly  Requiem                +22  3        47% → 25%     6.4   43.9      6.8   54%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  3        48% → 26%     3.8   26.7      7.0   62%       ·       ·      ·
  God's Knight  God's Hand             +15  3        45% → 30%     7.1   14.4      2.0   17%     2.5       ·      ·
  Boar          Rage                   +10  3        44% → 34%     5.1   35.0      6.9   23%       ·     3.5   28.9

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +92     +39      +34  +61
  Witch · Ritual (E)                  +57     +83     +38      +29  +52
  Demzo · Hellfire Firestorm (E)      +54     +38     +36      +48  +44
  Cat · Cat Leap (E)                  +41     +35     +41      +51  +42
  Sun · Sunray (E)                    +33     +34     +48      +49  +41
  Fastboy · Dash Ball (Q)             +35     +54     +43      +26  +40
  Skelly Belly · Bone Wall (W)        +16     +29     +54      +50  +37
  Witch · Summon Mr. Eyeball (W)      +31     +51     +21      +31  +34
  Boar · Mud Throw (Q)                +49     +51     +28       +5  +33
  God's Knight · Sacred Sword (Q)     +59     +32     +24      +14  +32
  God's Knight · Divine Aegis (W)     +41     +39     +34      +12  +32
  Demzo · Soul Siphon (W)              +9     +34     +31      +49  +31
  Fastboy · Speed of Sound (E)        +11     +45     +41      +23  +30
  Cat · Yarnball (W)                  +33     +28     +24      +29  +28
  Skelly Belly · Skeleton Ball (Q)    +14     +18     +45      +36  +28
  Boar · Iron Hide (W)                +30     +31     +25      +25  +28
  Cat · Hairball (Q)                  +34     +14     +18      +32  +25
  Hentopius · Flick (W)               +13     +25     +26      +31  +24
  Demzo · Ember Toss (Q)              +50     +28      -6      +20  +23
  Hentopius · Ink (Q)                 +51     +19     +11       +8  +22
  Skelly Belly · Requiem (E)           +8     +19     +26      +34  +22
  Hentopius · Tentacle Slap (E)        +6     +23     +33      +23  +21
  Sun · Solar Orb (Q)                 +39     +29      +5       +7  +20
  Sun · Solar Wind (W)                +20     +16     +18      +15  +17
  God's Knight · God's Hand (E)       +31     +19     +14       -6  +15
  Fastboy · Homing Ball (W)           +10      +6     +18       +5  +10
  Boar · Rage (E)                      +6     +26     +12       -5  +10

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    5.7    11.8    14.9     15.8  12.1
  Witch · Summon Mr. Eyeball (W)     4.2     8.3    16.6     18.2  11.8
  Skelly Belly · Bone Wall (W)       7.2    10.2    11.4     11.7  10.1
  Sun · Solar Wind (W)               4.7     7.7    10.6      9.1   8.0
  Hentopius · Flick (W)              4.2     7.6     8.9      9.3   7.5
  Demzo · Soul Siphon (W)            1.4     4.0     4.5      4.7   3.6
  Boar · Rage (E)                    2.7     3.8     3.5      4.1   3.5
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     0.1     0.2     0.1      0.3   0.2

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1446.2s.
```

## Round 6 — Skeleton Ball knock-back, Bone Wall skeletons to heaven

Sixth pass. It makes two nerfs and nothing else, apart from their visuals, comments, tooltips, passive text
and unit tests. No tuning value changed and no constant was added.

Both skill runs use the same settings as above:

- **Before:** the round-5 after run.
- **After:** the finished round-6 tree. The run started at 01:25 and took 1,478.7 s.

`trainedWeights.json` was not retrained.

### Checks

| Command | Result |
| --- | --- |
| `npm test` | 26/26 PASS (2 new suites below; 4 changed) |
| `npx tsc -b` | exit 0, no errors |
| `npm run build` | exit 0 (only Vite's existing >500 kB chunk-size notice) |
| `npm run lint` | exit 0; 29 warnings, 0 errors (the same warnings as round 5) |
| `npm run skills` | exit 0, seed 1, tables below |

### Unit tests (new and changed suites)

| Suite | Result |
| --- | --- |
| Skeleton Ball: straight throw, hit / clash / side wall knocked back 6-7 into its Skeleton, back-wall shatter (skull bounce), Flick & Aegis returns | PASS (hit 5dmg, knocked back 6.63 -> +1 skel @z=0.90; clash: shot unimpeded, ball back 4.86, skel spared then killed by 2nd; side wall: back 3.18 -> +1 skel @x=4.64; back wall shatter 0 skel, skull bounced 6.63; aegis: returned intact (0 dmg, owner 1, skeletonTeam 0), skel team 0; flick: no pop, back 5dmg to Skelly, knocked back toward Hentopius, skel team 0) |
| Skeleton latch break: Q / W let go and march on, re-latch with hits kept, Q skull (W heaven) if killed or on the last hit, heaven (no skull) past the far baseline | PASS (q: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; w: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; killed after letting go -> Q skull, W heaven; cat leap: shaken off, re-latched on landing; hunter chases & re-latches; last hit after a re-latch -> Q skull bounced back toward his side, W heaven) |
| Skeleton Ball visuals: roll, rider, knock-back arc & drop-off are renderer-only (sim bit-identical with and without them) | PASS (1800 frames bit-identical with/without (9 balls: 6 knocked back, 5 burst, 3 shattered, 2 reflected), never written; rolled 1.55rad over 0.60u; flick: roll & rider reversed, team colors kept; hit -> knocked back on a 1.25u arc (47 frames) -> burst, skel live; back wall -> shatter; drop-off 0.28s from 0.75u up; no visual fields in sim state (knock-backs included), reset clears; knocked back on its first tick: picked up on its arc) |
| First-life Q crumble -> Skull Marker bounced back toward his side (warrior / Mr. Eyeball / Bone Wall); second life, a Bone Wall's, far baseline & Aegis -> heaven | PASS (warrior: skull bounced back toward his side (flight, bury, revive, lifespan, cap); eye / wall: skull bounced back toward his side; second life (skull / wall pop) on warrior / eye / wall: heaven; far baseline / Aegis: heaven) |
| Skeleton Ball knock-back: hit / Bone Wall / Mr. Eyeball / side wall / clash land at once, 6-7 back (seeded, its lane, baselines), inert in the air, its Skeleton on landing; Wind / Siphon / Flick / Aegis / back wall unchanged; reset / KO; same-seed replays | PASS (bone wall: 7 at once (Ink 2), back 6.50; eyeball: back 6.63; ball-vs-ball clash: both back (5.76 / -5.76), one Skeleton each; inert in the air: wall under it, shot through it, Flick and Aegis over it -> same landing, nothing touched; no slot in the air (10 spawned meanwhile), cap on landing; 30 seeds: 6.01..6.92 back down its lane, repeatable; held at either baseline, lane guard; Solar Wind / Soul Siphon: burst on the spot; reset / KO clear it, KO-ing hit: none; same seed bit-identical (fresh/reset/snapshot, 6 landed), other seed differs) |
| A Bone Wall's skeletons: W break / expiry and Requiem pops go to heaven (no skull) however they end; W otherwise a Q one; Q keep their skulls; snapshots | PASS (break / expiry -> W noSkull (first life), Requiem pop noSkull; shot / eyeball kill -> heaven; crumble on warrior / eye / wall -> heaven; Aegis / far baseline -> heaven; W otherwise as Q (path, swings, cap), Q keeps its skull; snapshots carry noSkull) |

The other 20 suites passed unchanged, the deterministic replay suite included.

### What changed

**1. A Skeleton Ball stopped unblocked is knocked back before its Skeleton.** This applies when it is
stopped by:

- a fighter (`SKELLY_BALL_DAMAGE`);
- an enemy Bone Wall (the hit Ink-amplified);
- a Mr. Eyeball;
- a side wall;
- a clash (the enemy shot flies on unharmed and is spared by the Skeleton, `sparedProjId`).

The impact lands at once. Then:

- The ball is knocked back `SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX` (6–7, the match's seeded RNG)
  against its travel, straight down its lane. Its x is held a body's width inside the side walls, and its
  landing z between the baselines.
- It flies `distance / SKELLY_BALL_SPEED` seconds from where it was stopped: the face of the bones, the
  front of the Mr. Eyeball, or a body's width in from the side wall.
- In the air it is no projectile. It deals no damage, nothing blocks, parries, flicks, clashes with or
  destroys it, and it holds no skeleton slot.
- On landing it emits `skelly_ball_land` (its cause, plus the spared shot for a clash) and bursts into
  1 first-life Q Skeleton for Skelly Belly's side, credited to Q, with the cap enforced.
- A reset or a KO clears every knock-back. A KO-ing hit starts none.
- Unchanged:
  - a Flick or a Divine Aegis still sends the ball back intact;
  - a Solar Wind or a Soul Siphon still bursts it on the spot;
  - a back wall still shatters it into 1 bouncing skull and 0 Skeletons.
- Render only: `SkeletonBallLayer` flies the knocked-back ball on a parabolic arc
  (`BALL_BOUNCE_ARC_HEIGHT`, 1.25) with its roll and rider, then plays the existing burst and rider
  drop-off. The sim never reads it.

**2. A Bone Wall's skeletons go to heaven.** The W Skeleton(s) its break or expiry spawns and every Requiem
wall pop carry a generic `Skeleton.noSkull` flag. However they end, they go to heaven and leave no Skull
Marker. That covers:

- a shot, a beam or an eyeball;
- a max-hit crumble on a warrior, a Mr. Eyeball or a Bone Wall;
- a Divine Aegis;
- the far baseline.

Otherwise a W skeleton is unchanged: it marches forward, is credited to W, counts toward the cap, and
latches warrior first. Q skeletons still leave their skulls.

**State and network.**

- `GameStateSnapshot.skellyBounces` (the knock-backs in the air) and `Skeleton.noSkull` go through clone,
  export, apply and `getSnapshot`.
- An older snapshot without them loads with no knock-backs and unflagged skeletons.
- `NET_PROTOCOL_VERSION` 5 → 6.

**Text.** These were updated:

- the passive, Q and W tooltips;
- the docs in `skelly_belly_skills.ts`;
- the HUD skeleton badge;
- the type docs;
- the landing burst's comment in `VfxLayer`.

**Decisions** (the spec left these open):

- **Knock-backs land before the skeletons move.** On the landing tick the new Skeleton already takes its
  first step.
- **A clash knocks back both balls** when two Skeleton Balls meet. Each lands into its own Skeleton.
- **No knock-back survives a KO.** The match is over, so none is started or finished after one.

### Before / after (round-5 after → round-6 after, Δ)

The columns are the same as above. The report's `±` for Skelly Belly is 2–3 on the **all** rows and 0–7 on single difficulties.

#### Skelly Belly — win rate and Q Skeleton Ball

| Mode | Difficulty | Win% | Q Points | Q Uses/G | Q Dmg/G | Q Hit% |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 1% → 0% (-1) | +1 → +0 (-1) | 11.3 → 12.5 (+1.2) | 8.9 → 5.5 (-3.4) | 12% → 10% (-2) |
| Standard | normal | 6% → 1% (-5) | +6 → +0 (-6) | 17.4 → 19.3 (+1.9) | 7.8 → 5.1 (-2.7) | 8% → 5% (-3) |
| Standard | sweaty | 49% → 44% (-5) | +40 → +39 (-1) | 22.2 → 25.0 (+2.8) | 12.1 → 7.2 (-4.9) | 9% → 5% (-4) |
| Standard | perfect | 55% → 47% (-8) | +39 → +34 (-5) | 21.9 → 25.0 (+3.1) | 11.1 → 5.2 (-5.9) | 9% → 4% (-5) |
| Standard | **all** | 28% → 23% (-5) | +22 → +18 (-4) | 18.2 → 20.4 (+2.2) | 10.0 → 5.7 (-4.3) | 9% → 6% (-3) |
| Classic | chill | 16% → 14% (-2) | +14 → +6 (-8) | 10.8 → 11.9 (+1.1) | 11.2 → 5.6 (-5.6) | 15% → 11% (-4) |
| Classic | normal | 33% → 28% (-5) | +18 → +10 (-8) | 16.8 → 19.5 (+2.7) | 7.4 → 5.8 (-1.6) | 7% → 6% (-1) |
| Classic | sweaty | 68% → 63% (-5) | +45 → +35 (-10) | 20.0 → 23.2 (+3.2) | 5.3 → 4.6 (-0.7) | 5% → 4% (-1) |
| Classic | perfect | 70% → 66% (-4) | +36 → +43 (+7) | 21.1 → 23.4 (+2.3) | 6.5 → 4.0 (-2.5) | 5% → 3% (-2) |
| Classic | **all** | 47% → 43% (-4) | +28 → +24 (-4) | 17.2 → 19.5 (+2.3) | 7.6 → 5.0 (-2.6) | 7% → 5% (-2) |

#### Skelly Belly — W Bone Wall and E Requiem

| Mode | Difficulty | W Points | W Uses/G | W Dmg/G | W Blks/G | E Points | E Uses/G | E Dmg/G |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | +0 → +0 (+0) | 4.6 → 4.8 (+0.2) | 2.4 → 1.9 (-0.5) | 8.3 → 8.9 (+0.6) | -3 → -1 (+2) | 4.3 → 4.4 (+0.1) | 16.0 → 11.5 (-4.5) |
| Standard | normal | +0 → +1 (+1) | 7.0 → 7.3 (+0.3) | 4.4 → 4.4 (+0.0) | 12.3 → 12.8 (+0.5) | -6 → -6 (+0) | 6.7 → 6.8 (+0.1) | 26.3 → 22.4 (-3.9) |
| Standard | sweaty | +34 → +36 (+2) | 8.4 → 8.7 (+0.3) | 6.9 → 7.2 (+0.3) | 13.8 → 14.3 (+0.5) | +18 → +20 (+2) | 8.2 → 8.3 (+0.1) | 38.7 → 34.4 (-4.3) |
| Standard | perfect | +43 → +36 (-7) | 8.2 → 8.8 (+0.6) | 7.9 → 6.7 (-1.2) | 14.4 → 15.0 (+0.6) | +24 → +24 (+0) | 8.1 → 8.6 (+0.5) | 37.9 → 34.6 (-3.3) |
| Standard | **all** | +19 → +18 (-1) | 7.0 → 7.4 (+0.4) | 5.4 → 5.0 (-0.4) | 12.2 → 12.8 (+0.6) | +8 → +9 (+1) | 6.8 → 7.0 (+0.2) | 29.7 → 25.7 (-4.0) |
| Classic | chill | +16 → +14 (-2) | 4.4 → 4.7 (+0.3) | 6.4 → 5.2 (-1.2) | 7.2 → 7.8 (+0.6) | +8 → +12 (+4) | 4.0 → 4.3 (+0.3) | 30.7 → 27.6 (-3.1) |
| Classic | normal | +29 → +25 (-4) | 7.1 → 7.7 (+0.6) | 10.0 → 8.6 (-1.4) | 10.2 → 10.8 (+0.6) | +19 → +23 (+4) | 6.6 → 7.2 (+0.6) | 44.2 → 38.1 (-6.1) |
| Classic | sweaty | +54 → +51 (-3) | 7.9 → 8.6 (+0.7) | 12.0 → 10.9 (-1.1) | 11.4 → 12.4 (+1.0) | +26 → +37 (+11) | 7.5 → 8.0 (+0.5) | 50.8 → 42.9 (-7.9) |
| Classic | perfect | +50 → +47 (-3) | 8.0 → 8.9 (+0.9) | 10.1 → 11.4 (+1.3) | 11.7 → 13.6 (+1.9) | +34 → +33 (-1) | 7.6 → 8.4 (+0.8) | 50.2 → 41.6 (-8.6) |
| Classic | **all** | +37 → +34 (-3) | 6.9 → 7.5 (+0.6) | 9.6 → 9.0 (-0.6) | 10.1 → 11.1 (+1.0) | +22 → +26 (+4) | 6.4 → 7.0 (+0.6) | 43.9 → 37.6 (-6.3) |

#### Every warrior — overall win rate

| Warrior | Standard (all) | Classic (all) |
| --- | --- | --- |
| Boar | 55% → 56% (+1) | 44% → 43% (-1) |
| Cat | 57% → 58% (+1) | 53% → 55% (+2) |
| Demzo | 56% → 58% (+2) | 58% → 60% (+2) |
| Fastboy | 53% → 54% (+1) | 43% → 43% (+0) |
| God's Knight | 48% → 48% (+0) | 45% → 47% (+2) |
| Hentopius | 45% → 45% (+0) | 48% → 48% (+0) |
| Skelly Belly | 28% → 23% (-5) | 47% → 43% (-4) |
| Sun | 50% → 50% (+0) | 52% → 52% (+0) |
| Witch | 57% → 58% (+1) | 61% → 61% (+0) |

#### Context: the skills these rounds touch (all difficulties)

| Mode | Difficulty | Demzo Win% | Hellfire Points | Hellfire Dmg/G |
| --- | --- | --- | --- | --- |
| Standard | **all** | 56% → 58% (+2) | +37 → +39 (+2) | 26.1 → 26.6 (+0.5) |
| Classic | **all** | 58% → 60% (+2) | +44 → +44 (+0) | 24.2 → 24.5 (+0.3) |

#### Context: Hentopius Ink / Witch Mr. Eyeball / God's Knight Aegis (all difficulties)

| Mode | Difficulty | Ink Points | Ink Dmg/G |
| --- | --- | --- | --- |
| Standard | **all** | +35 → +35 (+0) | 11.5 → 11.6 (+0.1) |
| Classic | **all** | +22 → +23 (+1) | 11.5 → 11.6 (+0.1) |

#### Context: Witch Mr. Eyeball (all difficulties)

| Mode | Difficulty | Mr. Eyeball Points | Mr. Eyeball Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +40 → +40 (+0) | 13.4 → 13.0 (-0.4) |
| Classic | **all** | +34 → +34 (+0) | 11.8 → 11.5 (-0.3) |

#### Context: God's Knight Divine Aegis (all difficulties)

| Mode | Difficulty | Aegis Points | Aegis Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +28 → +27 (-1) | 13.6 → 13.6 (+0.0) |
| Classic | **all** | +32 → +33 (+1) | 12.1 → 12.1 (+0.0) |

### Reading the deltas

- **A further nerf, as intended.** Skelly Belly went 28 → 23 % in Standard and 47 → 43 % in Classic.
  - On its own each difference is about 1.5 standard errors. A 320-game win rate here has a standard error
    of about ±2.5 points.
  - All 8 single-difficulty rows moved the same way, by −1 to −8.
- **The knock-back is the larger part.**
  - Q Dmg/G fell in every row: 10.0 → 5.7 in Standard (−43 %) and 7.6 → 5.0 in Classic (−34 %).
  - Q Hit% fell 9 → 6 % and 7 → 5 %.
  - A stopped ball's Skeleton now starts 6–7 back from where the ball hit, so it walks that far again before
    it can swing. More of them die on the way.
  - He throws a little more (Q Uses/G +2.2 / +2.3).
- **Requiem has a little less to raise.** Requiem Dmg/G fell 29.7 → 25.7 and 43.9 → 37.6. The Bone Wall's own
  Skeleton no longer leaves a skull (its Requiem pops never did). Requiem Points moved +1 / +4, within noise.
- **The Bone Wall barely moved.** W Points moved −1 / −3, within noise. W Blks/G rose a little (+0.6 / +1.0).
- **Every other warrior moved 0 to +2.**

### Raw output (`npm run skills`, round-6 after)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1478.7s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    17.7   29.7      1.7   12%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    28.7   81.3      2.8   23%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.3   19.5      1.7   14%       ·       ·     ·
  God's Knight  Sacred Sword      +44  6         49% → 5%    14.5   43.8      3.0   50%       ·       ·     ·
  Demzo         Ember Toss        +43  6        56% → 13%    23.9   41.9      1.8   15%       ·       ·     ·
  Cat           Hairball          +42  6        65% → 23%    21.8   39.6      1.8   14%       ·       ·     ·
  Sun           Solar Orb         +30  5         34% → 4%    18.4   31.4      1.7   15%       ·       ·     ·
  Hentopius     Ink               +30  5         30% → 0%    39.2   19.2      0.5   14%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +0  0          0% → 0%    12.5    5.5      0.4   10%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +50  6        79% → 29%     9.4   13.8      1.5   18%       ·     6.7     ·
  Cat           Yarnball               +38  7        65% → 28%    21.3   41.7      2.0   16%       ·       ·     ·
  Boar          Iron Hide              +38  6        81% → 44%     3.9      ·        ·     ·       ·       ·  46.5
  God's Knight  Divine Aegis           +31  6        49% → 18%     3.9    4.9      1.3     ·       ·     8.3     ·
  Fastboy       Homing Ball            +24  6        56% → 33%     3.3   23.2      7.1   56%       ·       ·     ·
  Sun           Solar Wind             +15  5        34% → 19%     3.1      ·        ·     ·       ·     4.6     ·
  Hentopius     Flick                  +15  4        30% → 15%     4.4   19.6      4.5     ·       ·     3.9     ·
  Demzo         Soul Siphon            +15  5        56% → 41%     3.7      ·        ·     ·       ·     3.7  19.2
  Skelly Belly  Bone Wall               +0  0          0% → 0%     4.8    1.9      0.4    6%       ·     8.9     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +43  6        56% → 14%     3.2   36.9     11.6   19%       ·    <0.1      ·
  Witch         Ritual                 +37  6        79% → 42%     3.0      ·        ·     ·       ·       ·  -15.4
  Boar          Rage                   +28  6        81% → 54%     2.9   65.1     22.1   59%       ·     2.0   27.9
  God's Knight  God's Hand             +26  6        49% → 23%     3.8   29.2      7.8   64%     5.0       ·      ·
  Cat           Cat Leap               +19  6        65% → 46%     3.0    3.6      1.2   46%     2.3     1.3    2.4
  Fastboy       Speed of Sound         +16  7        56% → 40%     1.6   41.5     25.7   55%       ·       ·      ·
  Hentopius     Tentacle Slap          +14  5        30% → 16%     2.9   25.9      8.9   61%       ·       ·      ·
  Sun           Sunray                 +11  5        34% → 23%     2.3   41.9     17.9   89%       ·       ·      ·
  Skelly Belly  Requiem                 -1  1          0% → 1%     4.4   11.5      2.6   30%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +75  5         79% → 4%    30.1   11.5      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         64% → 1%    17.8    9.4      0.5    5%       ·       ·     ·
  Witch         Hex Bolt          +57  6         57% → 0%    56.5   65.7      1.2   11%       ·       ·     ·
  God's Knight  Sacred Sword      +43  6        71% → 29%    20.0   44.2      2.2   44%       ·       ·     ·
  Cat           Hairball          +35  6        51% → 16%    46.1   25.0      0.5    5%       ·       ·     ·
  Hentopius     Ink               +35  5         35% → 0%    67.7    9.2      0.1    6%       ·       ·     ·
  Demzo         Ember Toss        +33  6        54% → 21%    46.1   29.3      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +29  6         38% → 9%    29.7   16.1      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +0  2          1% → 1%    19.3    5.1      0.3    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +48  7        79% → 31%     5.9      ·        ·     ·       ·       ·  64.0
  Witch         Summon Mr. Eyeball     +48  6        57% → 10%    18.6   22.6      1.2   15%       ·    13.3     ·
  Cat           Yarnball               +35  6        51% → 16%    45.8   29.6      0.6    6%       ·       ·     ·
  God's Knight  Divine Aegis           +30  6        71% → 41%     5.5    4.6      0.8     ·       ·    11.3     ·
  Demzo         Soul Siphon            +29  6        54% → 24%     6.9      ·        ·     ·       ·     6.9  37.4
  Hentopius     Flick                  +25  5        35% → 10%     7.8   11.2      1.4     ·       ·     7.2     ·
  Sun           Solar Wind             +24  5        38% → 14%     4.6      ·        ·     ·       ·     8.0     ·
  Fastboy       Homing Ball            +18  6        64% → 46%     5.1   25.2      4.9   43%       ·       ·     ·
  Skelly Belly  Bone Wall               +1  1          1% → 0%     7.3    4.4      0.6    9%       ·    12.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Boar          Rage                   +46  7        79% → 33%     5.0   75.8     15.2   34%       ·     3.6   34.3
  Witch         Ritual                 +46  7        57% → 12%     5.8      ·        ·     ·       ·       ·  -31.8
  Demzo         Hellfire Firestorm     +45  6         54% → 9%     6.3   31.3      4.9   13%       ·     0.1      ·
  God's Knight  God's Hand             +39  6        71% → 33%     6.0   38.9      6.5   54%     6.3       ·      ·
  Cat           Cat Leap               +38  6        51% → 14%     8.1   12.5      1.5   54%     7.8     3.1    5.8
  Sun           Sunray                 +31  7         38% → 6%     4.1   51.3     12.5   71%       ·       ·      ·
  Hentopius     Tentacle Slap          +26  6         35% → 9%     5.6   40.1      7.1   52%       ·       ·      ·
  Fastboy       Speed of Sound         +25  7        64% → 39%     2.9   56.0     19.4   41%       ·       ·      ·
  Skelly Belly  Requiem                 -6  3          1% → 8%     6.8   22.4      3.3   33%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +70  5         71% → 1%    30.2    4.2      0.1    1%       ·       ·     ·
  Hentopius     Ink               +41  6        55% → 14%    79.8    8.6      0.1    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +39  6         44% → 5%    25.0    7.2      0.3    5%       ·       ·     ·
  God's Knight  Sacred Sword      +34  5         38% → 4%    26.7   44.2      1.7   37%       ·       ·     ·
  Cat           Hairball          +32  7        60% → 28%    56.8   12.2      0.2    2%       ·       ·     ·
  Demzo         Ember Toss        +32  6        62% → 30%    55.5   14.6      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +26  6        37% → 11%    34.8    3.2      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +25  6        59% → 34%    33.0    8.7      0.3    2%       ·       ·     ·
  Witch         Hex Bolt          +24  5         24% → 0%    75.8   51.5      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +42  6        62% → 20%     7.3      ·        ·     ·       ·     7.3  36.5
  Fastboy       Homing Ball            +36  7        71% → 35%     8.7   22.9      2.6   30%       ·       ·     ·
  Skelly Belly  Bone Wall              +36  6         44% → 8%     8.7    7.2      0.8   12%       ·    14.3     ·
  Hentopius     Flick                  +35  6        55% → 20%     8.8    9.7      1.1     ·       ·     8.2     ·
  Cat           Yarnball               +31  7        60% → 29%    56.6    9.0      0.2    1%       ·       ·     ·
  God's Knight  Divine Aegis           +26  5        38% → 12%     7.6    3.3      0.4     ·       ·    17.4     ·
  Sun           Solar Wind             +21  6        59% → 38%     5.1      ·        ·     ·       ·     9.2     ·
  Boar          Iron Hide              +18  5        37% → 19%     5.6      ·        ·     ·       ·       ·  62.0
  Witch         Summon Mr. Eyeball     +11  6        24% → 14%    24.9   16.1      0.6    8%       ·    17.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +57  6         60% → 3%     9.8   22.7      2.3   61%    13.4     3.1    5.1
  Fastboy       Speed of Sound         +52  6        71% → 19%     4.9   58.5     11.9   25%       ·       ·      ·
  Sun           Sunray                 +39  6        59% → 20%     4.8   63.6     13.3   60%       ·       ·      ·
  Hentopius     Tentacle Slap          +38  6        55% → 18%     6.5   43.0      6.6   54%       ·       ·      ·
  Demzo         Hellfire Firestorm     +35  6        62% → 27%     7.3   16.7      2.3    9%       ·     0.1      ·
  Skelly Belly  Requiem                +20  7        44% → 24%     8.3   34.4      4.1   37%       ·       ·      ·
  Witch         Ritual                 +19  5         24% → 5%     7.4      ·        ·     ·       ·       ·  -44.7
  Boar          Rage                    +4  5        37% → 33%     5.6   25.7      4.6    9%       ·     3.5   19.5
  God's Knight  God's Hand              -7  5        38% → 45%     6.7    5.2      0.8    6%     0.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +71  5         71% → 0%    68.1   74.5      1.1    9%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +34  5        47% → 13%    25.0    5.2      0.2    4%       ·       ·     ·
  Hentopius     Ink               +33  6        60% → 28%    80.4    9.3      0.1    5%       ·       ·     ·
  Sun           Solar Orb         +31  6        71% → 41%    25.6    6.3      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +30  6         35% → 5%    27.4   44.5      1.6   37%       ·       ·     ·
  Demzo         Ember Toss        +29  6        61% → 31%    52.4   11.0      0.2    2%       ·       ·     ·
  Fastboy       Dash Ball         +24  5         24% → 0%    32.5    2.8      0.1    1%       ·       ·     ·
  Cat           Hairball          +22  6        56% → 34%    54.8    6.2      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +14  5        26% → 12%    33.6    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +50  7        71% → 21%    22.3   13.2      0.6    8%       ·    14.8     ·
  Demzo         Soul Siphon            +43  5        61% → 18%     6.2      ·        ·     ·       ·     6.2  31.7
  Skelly Belly  Bone Wall              +36  5        47% → 11%     8.8    6.7      0.8   13%       ·    15.0     ·
  Hentopius     Flick                  +27  5        60% → 33%     8.6   14.1      1.6     ·       ·     8.0     ·
  Cat           Yarnball               +21  6        56% → 35%    54.6    6.2      0.1    1%       ·       ·     ·
  God's Knight  Divine Aegis           +19  5        35% → 16%     7.8    1.8      0.2     ·       ·    17.6     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.4      ·        ·     ·       ·       ·  60.6
  Sun           Solar Wind              +9  6        71% → 63%     4.1      ·        ·     ·       ·     6.8     ·
  Fastboy       Homing Ball             +9  6        24% → 15%     9.1   10.9      1.2   18%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +64  5         71% → 7%     6.8      ·        ·     ·       ·       ·  -41.0
  Sun           Sunray                 +52  6        71% → 19%     3.9   77.7     19.9   63%       ·       ·      ·
  Cat           Cat Leap               +47  6         56% → 9%     9.7   24.4      2.5   65%    14.2     2.2    3.9
  Demzo         Hellfire Firestorm     +33  6        61% → 28%     6.8   21.6      3.2   14%       ·     0.1      ·
  Hentopius     Tentacle Slap          +25  7        60% → 35%     6.3   37.7      6.0   50%       ·       ·      ·
  Skelly Belly  Requiem                +24  7        47% → 23%     8.6   34.6      4.0   34%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.5    8.6      1.6    4%       ·     4.1   18.0
  Fastboy       Speed of Sound          +7  4        24% → 17%     5.0   33.0      6.6   16%       ·       ·      ·
  God's Knight  God's Hand              -8  6        35% → 43%     6.6    1.3      0.2    2%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +58  3         58% → 0%    57.3   68.3      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +53  3         54% → 0%    22.9    9.0      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +49  3         56% → 7%    29.0   11.1      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +38  3        48% → 11%    22.1   44.2      2.0   41%       ·       ·     ·
  Hentopius     Ink               +35  3        45% → 10%    66.8   11.6      0.2    6%       ·       ·     ·
  Demzo         Ember Toss        +34  3        58% → 24%    44.5   24.2      0.5    5%       ·       ·     ·
  Cat           Hairball          +33  3        58% → 25%    44.9   20.7      0.5    4%       ·       ·     ·
  Sun           Solar Orb         +29  3        50% → 22%    26.7   15.6      0.6    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +18  2         23% → 5%    20.4    5.7      0.3    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +40  3        58% → 18%    18.8   16.4      0.9   11%       ·    13.0     ·
  Demzo         Soul Siphon            +32  3        58% → 26%     6.0      ·        ·     ·       ·     6.0  31.2
  Cat           Yarnball               +31  3        58% → 27%    44.6   21.6      0.5    4%       ·       ·     ·
  Boar          Iron Hide              +30  3        56% → 26%     5.2      ·        ·     ·       ·       ·  58.3
  God's Knight  Divine Aegis           +27  3        48% → 22%     6.2    3.6      0.6     ·       ·    13.6     ·
  Hentopius     Flick                  +25  3        45% → 20%     7.4   13.7      1.8     ·       ·     6.8     ·
  Fastboy       Homing Ball            +22  3        54% → 32%     6.5   20.5      3.1   32%       ·       ·     ·
  Skelly Belly  Bone Wall              +18  2         23% → 5%     7.4    5.0      0.7   11%       ·    12.8     ·
  Sun           Solar Wind             +17  3        50% → 33%     4.2      ·        ·     ·       ·     7.2     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +42  3        58% → 16%     5.7      ·        ·     ·       ·       ·  -33.2
  Cat           Cat Leap               +40  3        58% → 18%     7.6   15.8      2.1   59%     9.4     2.4    4.3
  Demzo         Hellfire Firestorm     +39  3        58% → 19%     5.9   26.6      4.5   13%       ·     0.1      ·
  Sun           Sunray                 +33  3        50% → 17%     3.8   58.6     15.5   68%       ·       ·      ·
  Hentopius     Tentacle Slap          +26  3        45% → 19%     5.3   36.7      6.9   53%       ·       ·      ·
  Fastboy       Speed of Sound         +25  3        54% → 29%     3.6   47.3     13.1   28%       ·       ·      ·
  Boar          Rage                   +22  3        56% → 34%     4.8   43.8      9.2   19%       ·     3.3   24.9
  God's Knight  God's Hand             +13  3        48% → 36%     5.8   18.6      3.2   27%     3.1       ·      ·
  Skelly Belly  Requiem                 +9  3        23% → 14%     7.0   25.7      3.7   34%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +57     +24      +71  +58
  Fastboy · Dash Ball (Q)             +56     +63     +70      +24  +53
  Boar · Mud Throw (Q)                +81     +75     +26      +14  +49
  Witch · Ritual (E)                  +37     +46     +19      +64  +42
  Cat · Cat Leap (E)                  +19     +38     +57      +47  +40
  Witch · Summon Mr. Eyeball (W)      +50     +48     +11      +50  +40
  Demzo · Hellfire Firestorm (E)      +43     +45     +35      +33  +39
  God's Knight · Sacred Sword (Q)     +44     +43     +34      +30  +38
  Hentopius · Ink (Q)                 +30     +35     +41      +33  +35
  Demzo · Ember Toss (Q)              +43     +33     +32      +29  +34
  Sun · Sunray (E)                    +11     +31     +39      +52  +33
  Cat · Hairball (Q)                  +42     +35     +32      +22  +33
  Demzo · Soul Siphon (W)             +15     +29     +42      +43  +32
  Cat · Yarnball (W)                  +38     +35     +31      +21  +31
  Boar · Iron Hide (W)                +38     +48     +18      +17  +30
  Sun · Solar Orb (Q)                 +30     +29     +25      +31  +29
  God's Knight · Divine Aegis (W)     +31     +30     +26      +19  +27
  Hentopius · Tentacle Slap (E)       +14     +26     +38      +25  +26
  Hentopius · Flick (W)               +15     +25     +35      +27  +25
  Fastboy · Speed of Sound (E)        +16     +25     +52       +7  +25
  Fastboy · Homing Ball (W)           +24     +18     +36       +9  +22
  Boar · Rage (E)                     +28     +46      +4       +8  +22
  Skelly Belly · Skeleton Ball (Q)     +0      +0     +39      +34  +18
  Skelly Belly · Bone Wall (W)         +0      +1     +36      +36  +18
  Sun · Solar Wind (W)                +15     +24     +21       +9  +17
  God's Knight · God's Hand (E)       +26     +39      -7       -8  +13
  Skelly Belly · Requiem (E)           -1      -6     +20      +24   +9

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    8.3    11.3    17.4     17.6  13.6
  Witch · Summon Mr. Eyeball (W)     6.7    13.3    17.3     14.8  13.0
  Skelly Belly · Bone Wall (W)       8.9    12.8    14.3     15.0  12.8
  Sun · Solar Wind (W)               4.6     8.0     9.2      6.8   7.2
  Hentopius · Flick (W)              3.9     7.2     8.2      8.0   6.8
  Demzo · Soul Siphon (W)            3.7     6.9     7.3      6.2   6.0
  Boar · Rage (E)                    2.0     3.6     3.5      4.1   3.3
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)    <0.1     0.1     0.1      0.1   0.1

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    22.1   81.5      3.7   30%       ·       ·     ·
  God's Knight  Sacred Sword      +65  5         66% → 1%    16.1   55.8      3.5   45%       ·       ·     ·
  Hentopius     Ink               +51  6         51% → 0%    35.4   27.0      0.8   20%       ·       ·     ·
  Demzo         Ember Toss        +48  6        57% → 10%    18.7   47.1      2.5   23%       ·       ·     ·
  Boar          Mud Throw         +45  6         45% → 0%    15.8   21.4      1.4    9%       ·       ·     ·
  Sun           Solar Orb         +40  6         41% → 1%    15.1   26.4      1.7   18%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.6   13.2      1.7   15%       ·       ·     ·
  Cat           Hairball          +30  6        61% → 31%    19.2   43.4      2.3   20%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +6  4         14% → 8%    11.9    5.6      0.5   11%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +46  6        66% → 20%     3.3    7.7      2.3     ·       ·     5.7     ·
  Witch         Summon Mr. Eyeball     +34  6        79% → 45%     6.1   11.1      1.8   22%       ·     4.1     ·
  Cat           Yarnball               +26  6        61% → 35%    28.2   38.7      1.4   11%       ·       ·     ·
  Sun           Solar Wind             +19  6        41% → 23%     3.3      ·        ·     ·       ·     4.5     ·
  Boar          Iron Hide              +18  6        45% → 28%     4.9      ·        ·     ·       ·       ·  56.4
  Skelly Belly  Bone Wall              +14  4         14% → 0%     4.7    5.2      1.1   19%       ·     7.8     ·
  Hentopius     Flick                  +13  6        51% → 39%     4.9   28.1      5.8     ·       ·     4.3     ·
  Fastboy       Homing Ball            +10  5        35% → 25%     3.1   14.3      4.6   36%       ·       ·     ·
  Demzo         Soul Siphon             +9  4        57% → 49%     1.3      ·        ·     ·       ·     1.3   8.8

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +59  6        79% → 20%     2.7      ·        ·     ·       ·       ·  -12.4
  Demzo         Hellfire Firestorm     +50  6         57% → 8%     3.6   35.5      9.7   22%       ·     0.3      ·
  God's Knight  God's Hand             +36  6        66% → 30%     5.1   22.5      4.4   37%     4.0       ·      ·
  Cat           Cat Leap               +33  6        61% → 28%     3.4    2.3      0.7   28%     1.5     1.2    2.9
  Sun           Sunray                 +28  6        41% → 13%     2.8   51.2     18.3   81%       ·       ·      ·
  Skelly Belly  Requiem                +12  4         14% → 2%     4.3   27.6      6.5   52%       ·       ·      ·
  Fastboy       Speed of Sound          +8  6        35% → 28%     1.9   44.5     23.1   62%       ·       ·      ·
  Hentopius     Tentacle Slap           +4  6        51% → 48%     2.1   21.8     10.2   77%       ·       ·      ·
  Boar          Rage                    +0  7        45% → 45%     3.8   51.3     13.4   46%       ·     2.7   43.1

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +93  3         96% → 3%    39.2   78.7      2.0   18%       ·       ·     ·
  Fastboy       Dash Ball         +54  6         54% → 0%    13.8    2.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +50  6         54% → 4%    22.2    7.4      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +31  7        49% → 19%    24.2   29.6      1.2   22%       ·       ·     ·
  Sun           Solar Orb         +29  6         38% → 9%    25.0    7.5      0.3    3%       ·       ·     ·
  Demzo         Ember Toss        +28  6        54% → 26%    33.1   28.0      0.8    7%       ·       ·     ·
  Cat           Hairball          +20  7        44% → 24%    37.0   25.8      0.7    6%       ·       ·     ·
  Hentopius     Ink               +20  6        35% → 15%    61.5    8.4      0.1    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +10  5        28% → 18%    19.5    5.8      0.3    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +52  6        96% → 44%    13.6   21.5      1.6   17%       ·     7.8     ·
  God's Knight  Divine Aegis           +38  5        49% → 11%     6.2   10.1      1.6     ·       ·    11.9     ·
  Cat           Yarnball               +33  6        44% → 11%    50.1   19.1      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +30  6        54% → 24%     5.3      ·        ·     ·       ·       ·  58.6
  Demzo         Soul Siphon            +30  6        54% → 24%     3.6      ·        ·     ·       ·     3.6  20.0
  Hentopius     Flick                  +26  6         35% → 9%     8.2   22.9      2.8     ·       ·     7.8     ·
  Skelly Belly  Bone Wall              +25  5         28% → 3%     7.7    8.6      1.1   20%       ·    10.8     ·
  Sun           Solar Wind             +13  6        38% → 24%     5.1      ·        ·     ·       ·     7.8     ·
  Fastboy       Homing Ball             +8  7        54% → 46%     6.0   16.3      2.7   24%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +83  4        96% → 13%     4.7      ·        ·     ·       ·       ·  -25.5
  Fastboy       Speed of Sound         +45  6         54% → 9%     3.6   62.4     17.3   47%       ·       ·      ·
  Cat           Cat Leap               +40  6         44% → 4%     8.7   10.3      1.2   41%     6.4     2.9    6.7
  Demzo         Hellfire Firestorm     +39  6        54% → 15%     6.7   25.1      3.7   14%       ·     0.1      ·
  Sun           Sunray                 +33  6         38% → 5%     4.7   54.4     11.5   65%       ·       ·      ·
  Boar          Rage                   +25  7        54% → 29%     5.3   57.0     10.6   31%       ·     3.8   32.2
  Hentopius     Tentacle Slap          +24  6        35% → 11%     4.1   28.6      6.9   63%       ·       ·      ·
  Skelly Belly  Requiem                +23  5         28% → 5%     7.2   38.1      5.3   47%       ·       ·      ·
  God's Knight  God's Hand             +18  6        49% → 31%     7.8   22.9      2.9   24%     3.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +42  6         46% → 4%    23.0    0.6      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +39  5         39% → 0%    69.6   61.7      0.9    7%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +35  6        63% → 28%    23.2    4.6      0.2    4%       ·       ·     ·
  Boar          Mud Throw         +28  6        44% → 16%    23.5    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +25  6        48% → 23%    24.9   21.6      0.9   19%       ·       ·     ·
  Cat           Hairball          +23  6        50% → 28%    45.1    7.5      0.2    1%       ·       ·     ·
  Hentopius     Ink               +11  7        52% → 41%    72.4    5.8      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +8  7        59% → 52%    30.8    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -6  5        50% → 56%    40.0    3.0      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +51  6        63% → 13%     8.6   10.9      1.3   21%       ·    12.4     ·
  God's Knight  Divine Aegis           +36  6        48% → 12%     7.3    8.0      1.1     ·       ·    14.9     ·
  Demzo         Soul Siphon            +30  5        50% → 20%     4.2      ·        ·     ·       ·     4.2  17.5
  Cat           Yarnball               +28  5        50% → 22%    56.5    5.8      0.1    1%       ·       ·     ·
  Hentopius     Flick                  +28  7        52% → 24%     9.2   18.6      2.0     ·       ·     9.0     ·
  Boar          Iron Hide              +25  6        44% → 19%     4.4      ·        ·     ·       ·       ·  49.4
  Sun           Solar Wind             +21  6        59% → 38%     5.6      ·        ·     ·       ·    10.7     ·
  Witch         Summon Mr. Eyeball     +21  6        39% → 18%    25.1   12.3      0.5    7%       ·    16.4     ·
  Fastboy       Homing Ball            +17  6        46% → 29%     9.1   14.6      1.6   17%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +48  6        59% → 12%     5.4   62.9     11.6   48%       ·       ·      ·
  Cat           Cat Leap               +46  6         50% → 4%    10.5   21.2      2.0   54%    12.2     2.0    4.7
  Fastboy       Speed of Sound         +39  6         46% → 6%     5.1   49.2      9.6   24%       ·       ·      ·
  Witch         Ritual                 +38  5         39% → 1%     7.7      ·        ·     ·       ·       ·  -46.7
  Demzo         Hellfire Firestorm     +37  5        50% → 13%     7.6   17.9      2.4   10%       ·     0.2      ·
  Skelly Belly  Requiem                +37  6        63% → 26%     8.0   42.9      5.4   50%       ·       ·      ·
  Hentopius     Tentacle Slap          +33  7        52% → 19%     5.0   29.5      5.9   57%       ·       ·      ·
  God's Knight  God's Hand             +14  7        48% → 33%     8.0   11.3      1.4   11%     2.0       ·      ·
  Boar          Rage                   +12  6        44% → 32%     5.6   25.5      4.6   15%       ·     3.6   22.6

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +43  6        66% → 23%    23.4    4.0      0.2    3%       ·       ·     ·
  Cat           Hairball          +33  5        65% → 33%    45.3    6.0      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +31  5         31% → 0%    72.6   56.2      0.8    6%       ·       ·     ·
  Fastboy       Dash Ball         +28  6         36% → 8%    24.7    1.5      0.1    0%       ·       ·     ·
  Demzo         Ember Toss        +24  6        78% → 54%    41.0    3.6      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +14  4         23% → 9%    24.6   21.0      0.9   19%       ·       ·     ·
  Hentopius     Ink                +9  6        54% → 45%    72.9    5.1      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +5  5        28% → 23%    23.9    0.4      0.0    0%       ·       ·     ·
  Sun           Solar Orb          +3  6        70% → 67%    29.6    0.8      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +51  6        78% → 26%     4.5      ·        ·     ·       ·     4.5  18.9
  Skelly Belly  Bone Wall              +47  6        66% → 19%     8.9   11.4      1.3   22%       ·    13.6     ·
  Hentopius     Flick                  +31  6        54% → 23%     9.3   12.9      1.4     ·       ·     9.4     ·
  Cat           Yarnball               +29  5        65% → 36%    55.4    4.3      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +29  5         31% → 3%    26.1   10.8      0.4    6%       ·    17.9     ·
  Boar          Iron Hide              +25  5         28% → 3%     4.5      ·        ·     ·       ·       ·  49.4
  Sun           Solar Wind             +16  5        70% → 54%     5.2      ·        ·     ·       ·     9.6     ·
  God's Knight  Divine Aegis           +12  4        23% → 11%     7.5    3.1      0.4     ·       ·    15.8     ·
  Fastboy       Homing Ball             +6  6        36% → 29%     9.8    9.1      0.9   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +52  5        65% → 13%    10.1   26.2      2.6   62%    15.0     1.3    4.2
  Demzo         Hellfire Firestorm     +52  5        78% → 26%     7.7   19.5      2.5   10%       ·     0.2      ·
  Sun           Sunray                 +49  6        70% → 21%     5.2   65.9     12.7   43%       ·       ·      ·
  Skelly Belly  Requiem                +33  6        66% → 33%     8.4   41.6      4.9   42%       ·       ·      ·
  Witch         Ritual                 +27  6         31% → 4%     8.0      ·        ·     ·       ·       ·  -48.0
  Hentopius     Tentacle Slap          +24  7        54% → 30%     4.1   26.2      6.4   60%       ·       ·      ·
  Fastboy       Speed of Sound         +24  6        36% → 12%     5.5   41.0      7.5   17%       ·       ·      ·
  Boar          Rage                    -5  5        28% → 33%     5.6    6.2      1.1    5%       ·     4.1   16.2
  God's Knight  God's Hand              -9  5        23% → 33%     7.7    0.5      0.1    0%     0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +60  3         61% → 1%    50.9   69.5      1.4   11%       ·       ·     ·
  Fastboy       Dash Ball         +40  3         43% → 3%    17.3    4.4      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +34  3        47% → 13%    22.4   32.0      1.4   24%       ·       ·     ·
  Boar          Mud Throw         +32  3        43% → 11%    21.4    7.4      0.3    2%       ·       ·     ·
  Cat           Hairball          +26  3        55% → 29%    36.6   20.7      0.6    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +24  3        43% → 19%    19.5    5.0      0.3    5%       ·       ·     ·
  Demzo         Ember Toss        +23  3        60% → 37%    33.2   20.4      0.6    5%       ·       ·     ·
  Hentopius     Ink               +23  3        48% → 25%    60.5   11.6      0.2    7%       ·       ·     ·
  Sun           Solar Orb         +20  3        52% → 32%    25.1    8.7      0.3    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +34  3         43% → 8%     7.5    9.0      1.2   20%       ·    11.1     ·
  Witch         Summon Mr. Eyeball     +34  3        61% → 27%    17.7   13.9      0.8   10%       ·    11.5     ·
  God's Knight  Divine Aegis           +33  3        47% → 14%     6.1    7.2      1.2     ·       ·    12.1     ·
  Demzo         Soul Siphon            +30  3        60% → 30%     3.4      ·        ·     ·       ·     3.4  16.3
  Cat           Yarnball               +29  3        55% → 26%    47.5   17.0      0.4    3%       ·       ·     ·
  Hentopius     Flick                  +24  3        48% → 24%     7.9   20.6      2.6     ·       ·     7.6     ·
  Boar          Iron Hide              +24  3        43% → 18%     4.8      ·        ·     ·       ·       ·  53.4
  Sun           Solar Wind             +17  3        52% → 35%     4.8      ·        ·     ·       ·     8.1     ·
  Fastboy       Homing Ball            +10  3        43% → 32%     7.0   13.6      1.9   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +51  3        61% → 10%     5.8      ·        ·     ·       ·       ·  -33.1
  Demzo         Hellfire Firestorm     +44  3        60% → 15%     6.4   24.5      3.8   12%       ·     0.2      ·
  Cat           Cat Leap               +43  3        55% → 12%     8.2   15.0      1.8   50%     8.8     1.8    4.6
  Sun           Sunray                 +39  3        52% → 13%     4.5   58.6     12.9   56%       ·       ·      ·
  Fastboy       Speed of Sound         +29  3        43% → 14%     4.0   49.3     12.2   31%       ·       ·      ·
  Skelly Belly  Requiem                +26  3        43% → 16%     7.0   37.6      5.4   47%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  3        48% → 27%     3.8   26.5      6.9   62%       ·       ·      ·
  God's Knight  God's Hand             +15  3        47% → 32%     7.2   14.3      2.0   16%     2.5       ·      ·
  Boar          Rage                    +8  3        43% → 35%     5.1   35.0      6.9   23%       ·     3.5   28.5

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +93     +39      +31  +60
  Witch · Ritual (E)                  +59     +83     +38      +27  +51
  Demzo · Hellfire Firestorm (E)      +50     +39     +37      +52  +44
  Cat · Cat Leap (E)                  +33     +40     +46      +52  +43
  Fastboy · Dash Ball (Q)             +35     +54     +42      +28  +40
  Sun · Sunray (E)                    +28     +33     +48      +49  +39
  Skelly Belly · Bone Wall (W)        +14     +25     +51      +47  +34
  Witch · Summon Mr. Eyeball (W)      +34     +52     +21      +29  +34
  God's Knight · Sacred Sword (Q)     +65     +31     +25      +14  +34
  God's Knight · Divine Aegis (W)     +46     +38     +36      +12  +33
  Boar · Mud Throw (Q)                +45     +50     +28       +5  +32
  Demzo · Soul Siphon (W)              +9     +30     +30      +51  +30
  Cat · Yarnball (W)                  +26     +33     +28      +29  +29
  Fastboy · Speed of Sound (E)         +8     +45     +39      +24  +29
  Cat · Hairball (Q)                  +30     +20     +23      +33  +26
  Skelly Belly · Requiem (E)          +12     +23     +37      +33  +26
  Hentopius · Flick (W)               +13     +26     +28      +31  +24
  Boar · Iron Hide (W)                +18     +30     +25      +25  +24
  Skelly Belly · Skeleton Ball (Q)     +6     +10     +35      +43  +24
  Demzo · Ember Toss (Q)              +48     +28      -6      +24  +23
  Hentopius · Ink (Q)                 +51     +20     +11       +9  +23
  Hentopius · Tentacle Slap (E)        +4     +24     +33      +24  +21
  Sun · Solar Orb (Q)                 +40     +29      +8       +3  +20
  Sun · Solar Wind (W)                +19     +13     +21      +16  +17
  God's Knight · God's Hand (E)       +36     +18     +14       -9  +15
  Fastboy · Homing Ball (W)           +10      +8     +17       +6  +10
  Boar · Rage (E)                      +0     +25     +12       -5   +8

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    5.7    11.9    14.9     15.8  12.1
  Witch · Summon Mr. Eyeball (W)     4.1     7.8    16.4     17.9  11.5
  Skelly Belly · Bone Wall (W)       7.8    10.8    12.4     13.6  11.1
  Sun · Solar Wind (W)               4.5     7.8    10.7      9.6   8.1
  Hentopius · Flick (W)              4.3     7.8     9.0      9.4   7.6
  Boar · Rage (E)                    2.7     3.8     3.6      4.1   3.5
  Demzo · Soul Siphon (W)            1.3     3.6     4.2      4.5   3.4
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     0.3     0.1     0.2      0.2   0.2

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1478.7s.
```

## Round 7 — Every Skull Marker drop bounces, with a sideways scatter

Seventh pass. It makes two Skull Marker bounce updates and nothing else, apart from their render-only arc,
comments, tooltips, passive text and unit tests. One constant was added
(`SKULL_BOUNCE_LATERAL_SPREAD = 2.0`). No tuning value changed.

Both skill runs use the same settings as above:

- **Before:** the round-6 after run.
- **After:** the finished round-7 tree. The run started at 01:50 and took 1,556.2 s.

`trainedWeights.json` was not retrained.

### Checks

| Command | Result |
| --- | --- |
| `npm test` | 27/27 PASS (1 new suite below; 5 changed) |
| `npx tsc -b` | exit 0, no errors |
| `npm run build` | exit 0 (only Vite's existing >500 kB chunk-size notice) |
| `npm run lint` | exit 0; 29 warnings, 0 errors (the same warnings as round 6) |
| `npm run skills` | exit 0, seed 1, tables below |

### Unit tests (new and changed suites)

| Suite | Result |
| --- | --- |
| Skeleton Ball: straight throw, hit / clash / side wall knocked back 6-7 into its Skeleton, back-wall shatter (skull bounce), Flick & Aegis returns | PASS (hit 5dmg, knocked back 6.63 -> +1 skel @z=0.90; clash: shot unimpeded, ball back 4.86, skel spared then killed by 2nd; side wall: back 3.18 -> +1 skel @x=4.64; back wall shatter 0 skel, skull bounced 6.63, -1.99 across; aegis: returned intact (0 dmg, owner 1, skeletonTeam 0), skel team 0; flick: no pop, back 5dmg to Skelly, knocked back toward Hentopius, skel team 0) |
| Skeleton latch break: Q / W let go and march on, re-latch with hits kept, Q skull (W heaven) if killed or on the last hit, heaven (no skull) past the far baseline | PASS (q: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; w: let go (1 hit kept), marched, re-latched (windup 0.2s), heaven @z=-6.76; killed after letting go -> Q skull popped back, W heaven; cat leap: shaken off, re-latched on landing; hunter chases & re-latches; last hit after a re-latch -> Q skull bounced back toward his side, W heaven) |
| Back-wall skull bounce: seeded 6-7 unit bounce, up to 2 across its lane, his side, no revive/burn in flight, lifespan after, cap, same-seed replays | PASS (40 seeds: 6.01..6.96 from the wall, -1.99..1.99 across; same seed bit-identical (fresh/reset/snapshot), other seed differs; own back wall after a Flick: skull his, 6.63 in; air+bury: no revive/burn, lifespan after; cap enforced) |
| First-life Q crumble -> Skull Marker bounced back toward his side (warrior / Mr. Eyeball / Bone Wall); second life, a Bone Wall's, far baseline & Aegis -> heaven | PASS (warrior: skull bounced back toward his side (flight, bury, revive, lifespan, cap); eye / wall: skull bounced back toward his side; second life (skull / wall pop) on warrior / eye / wall: heaven; far baseline / Aegis: heaven) |
| Crumble skull bounce: seeded 6-7 units back toward his side, up to 2 across, clamped, no revive/burn in flight, lifespan after, cap, same-seed replays | PASS (30 seeds x 2 sides: 6.01..6.92 back toward his side, up to 2 across, mirrored; clamped at his baseline; air+bury: no revive/burn, lifespan after; cap enforced; same seed bit-identical (fresh/reset/snapshot, 5 crumbles), other seed differs) |
| Every Skull Marker drop bounces: kill (ball / eyeball / slap), crumble, far & reflected own-wall shatter through one seeded bounce, 6-7 back, up to 2 across (reflected off the side limit, distance independent of it), no revive/burn in flight, lifespan after, cap, same-seed replays & snapshots; heaven exits draw nothing; knock-back straight; render arc read-only | PASS (one bounce, exact: ball 6.85/+0.04, eyeball 6.60/-0.21, slap 7.00/-0.89, crumble 6.84/-1.36, far wall 6.04/+1.66, own wall 6.06/+1.66; seed 9: 5 lanes land on z=-1.80, all 1.40 across, the side one reflected to x=3.68; side limit: 18/40 side-lane overshoots reflected back in, never flat; 40 seeds: across -1.99..1.99, along 6.01..6.96; same seed bit-identical (fresh/reset/snapshot, 6 deaths + 4 shatters), launchX in snapshots (older: x), other seed differs; kill skull: no revive/burn in the air or burying, lifespan after, cap; zero flight buries at once; heaven (W, Requiem pop, second life, Aegis, far baseline): no skull, no draw; knock-back: straight down its lane on one draw, landing draws nothing; render arc: take-off -> landing over 41 frames, scatter included, peak 1.40, read-only) |

The Skeleton Ball visuals suite plays an AI match. It lands differently under the new draws (4 knocked
back, 2 burst, 7 shattered) and still runs bit-identical with and without the visuals. The other 20
suites passed unchanged, the deterministic replay suite included.

**Browser smoke:** two AI vs AI matches ran on the Vite dev server in headless Chrome: Skelly Belly vs
Skelly Belly for 150 s, then Skelly Belly vs Witch until 8 kill skulls had flown (52 s). Each drop was read
off the live sim as it took off, and the drawn skull was compared with `skullArcPose` right after each frame.

- 22 drops: 13 back-wall shatters and 9 kill skulls. Every one met its rule:
  - the shatter skulls landed 6–7 in from their wall (|z| 1.01–1.86);
  - 2 kill skulls flew 6.25 and 6.49 back toward their owner;
  - the other 7 kill skulls fell on Skelly Belly's own half (z 0.95–5.64), so they landed on his baseline
    (z 6.2), 0.56–5.25 along the court from where they fell;
  - the sideways scatter ran from −1.99 to +1.98, and every skull landed inside the side limits.
- The drawn skull sat exactly on its arc in all 207 frame checks, and stayed visible all the way.
- The page logged no errors other than headless Chrome's autoplay and vibrate notices.

### What changed

**1. One shared bounce for every Skull Marker drop.** `bounceSkullMarker` in the simulation sends every
skull a match drops. That covers:

- a first-life Q skeleton killed by anything: a ball, a beam, a Tentacle Slap, a Mr. Eyeball's eyeball;
- a first-life Q skeleton crumbling on its last hit;
- a back-wall shatter: off the far wall, or off his own after a reflect, still with 0 Skeletons and one
  skull of his.

Each drop goes the same way:

- **Along the court:** `SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX` (6–7, seeded). From where the skeleton
  fell it goes back toward its owner's baseline. For a shatter it goes inward from the wall. The landing z is
  held between the baselines.
- **The flight:** from where it took off (`launchX`, `launchZ`) straight to where it lands, taking
  `hypot(Δx, Δz) / SKELLY_BALL_SPEED` seconds. With nowhere to fly, it starts burying at once.
- **Lifecycle:**
  - unrevivable and unburnable in the air and while it buries;
  - its lifespan starts after the bury;
  - `SKULL_MAX_PER_TEAM` applies as always.
- **What this changes:**
  - A killed skeleton's skull used to drop where it fell.
  - A shatter's skull used to fly at the ball's own speed, which differs for a reflected ball. Now it flies
    at `SKELLY_BALL_SPEED`, as the spec's formula has it.
- **Unchanged (heaven, no skull):** Bone Wall skeletons, second-life and Requiem skeletons, Divine Aegis,
  the far baseline. They draw nothing from the RNG.

**2. A bounded sideways scatter.** A second seeded draw in the same helper, independent of the first, scatters
each skull across its lane.

- `dx` is uniform in ±`SKULL_BOUNCE_LATERAL_SPREAD` (2.0).
- The landing x is where it took off plus `dx`. `skullBounceLandingX` reflects an overshoot past the side
  limit (±(`ARENA_HALF_WIDTH` − `SKELETON_RADIUS`) = ±4.64) back in, at 2·limit − x, then holds it inside the
  limit. Skulls never stack flat against a wall.
- The distance along the court never depends on it.
- The Skeleton Ball's knock-back stays straight down its lane: one draw, no scatter.

Each skull drop now takes two draws (distance, then scatter). A knock-back takes one.

**Render only.** `skullArcPose` in `skeletonBallVisuals.ts` gives `SkellyLayer` the arc from
(`launchX`, `launchZ`) to the landing spot, scatter included, under the same 1.4 parabola. It reads the
skull and never writes it.

**State and network.**

- `SkullMarker.launchX` is new and goes through clone, export and apply. An older snapshot without it takes
  off from where it lands across the court.
- `NET_PROTOCOL_VERSION` 6 → 7.

**Text.** These were updated:

- the passive and Q tooltip in `skellyBelly.ts`;
- the docs in `skelly_belly_skills.ts`;
- the HUD skeleton badge;
- the type docs for `SkullMarker` and `skeleton_death`.

**Decision:** the landing z is held between the baselines (±6.2), as round 5's crumble bounce did. That is
inside `spawnSkullMarker`'s own ±7.6 margin. A skeleton that falls on its own half therefore sends its skull to
its baseline, short of 6 (7 of the 9 kill skulls in the browser smoke).

### Before / after (round-6 after → round-7 after, Δ)

The columns are the same as above. The report's `±` for Skelly Belly is 2–3 on the **all** rows and 0–7 on single difficulties.

#### Skelly Belly — win rate and Q Skeleton Ball

| Mode | Difficulty | Win% | Q Points | Q Uses/G | Q Dmg/G | Q Hit% |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 0% → 0% (+0) | +0 → +0 (+0) | 12.5 → 10.8 (-1.7) | 5.5 → 4.1 (-1.4) | 10% → 10% (+0) |
| Standard | normal | 1% → 3% (+2) | +0 → +2 (+2) | 19.3 → 18.0 (-1.3) | 5.1 → 5.0 (-0.1) | 5% → 6% (+1) |
| Standard | sweaty | 44% → 38% (-6) | +39 → +33 (-6) | 25.0 → 24.1 (-0.9) | 7.2 → 6.3 (-0.9) | 5% → 5% (+0) |
| Standard | perfect | 47% → 53% (+6) | +34 → +40 (+6) | 25.0 → 24.1 (-0.9) | 5.2 → 6.0 (+0.8) | 4% → 5% (+1) |
| Standard | **all** | 23% → 23% (+0) | +18 → +19 (+1) | 20.4 → 19.3 (-1.1) | 5.7 → 5.3 (-0.4) | 6% → 6% (+0) |
| Classic | chill | 14% → 8% (-6) | +6 → +0 (-6) | 11.9 → 10.4 (-1.5) | 5.6 → 4.9 (-0.7) | 11% → 11% (+0) |
| Classic | normal | 28% → 38% (+10) | +10 → +21 (+11) | 19.5 → 18.8 (-0.7) | 5.8 → 5.5 (-0.3) | 6% → 6% (+0) |
| Classic | sweaty | 63% → 62% (-1) | +35 → +34 (-1) | 23.2 → 22.3 (-0.9) | 4.6 → 4.6 (+0.0) | 4% → 4% (+0) |
| Classic | perfect | 66% → 62% (-4) | +43 → +39 (-4) | 23.4 → 22.5 (-0.9) | 4.0 → 4.6 (+0.6) | 3% → 4% (+1) |
| Classic | **all** | 43% → 42% (-1) | +24 → +23 (-1) | 19.5 → 18.5 (-1.0) | 5.0 → 4.9 (-0.1) | 5% → 6% (+1) |

#### Skelly Belly — W Bone Wall and E Requiem

| Mode | Difficulty | W Points | W Uses/G | W Dmg/G | W Blks/G | E Points | E Uses/G | E Dmg/G |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | +0 → +0 (+0) | 4.8 → 4.7 (-0.1) | 1.9 → 2.3 (+0.4) | 8.9 → 8.8 (-0.1) | -1 → -2 (-1) | 4.4 → 4.4 (+0.0) | 11.5 → 8.7 (-2.8) |
| Standard | normal | +1 → +3 (+2) | 7.3 → 7.0 (-0.3) | 4.4 → 4.9 (+0.5) | 12.8 → 12.0 (-0.8) | -6 → +1 (+7) | 6.8 → 6.6 (-0.2) | 22.4 → 16.3 (-6.1) |
| Standard | sweaty | +36 → +31 (-5) | 8.7 → 8.8 (+0.1) | 7.2 → 7.9 (+0.7) | 14.3 → 14.6 (+0.3) | +20 → +12 (-8) | 8.3 → 8.3 (+0.0) | 34.4 → 30.8 (-3.6) |
| Standard | perfect | +36 → +39 (+3) | 8.8 → 8.6 (-0.2) | 6.7 → 7.2 (+0.5) | 15.0 → 14.5 (-0.5) | +24 → +30 (+6) | 8.6 → 8.5 (-0.1) | 34.6 → 33.3 (-1.3) |
| Standard | **all** | +18 → +18 (+0) | 7.4 → 7.3 (-0.1) | 5.0 → 5.6 (+0.6) | 12.8 → 12.5 (-0.3) | +9 → +10 (+1) | 7.0 → 7.0 (+0.0) | 25.7 → 22.3 (-3.4) |
| Classic | chill | +14 → +8 (-6) | 4.7 → 4.5 (-0.2) | 5.2 → 3.9 (-1.3) | 7.8 → 7.6 (-0.2) | +12 → +1 (-11) | 4.3 → 4.1 (-0.2) | 27.6 → 21.0 (-6.6) |
| Classic | normal | +25 → +38 (+13) | 7.7 → 7.8 (+0.1) | 8.6 → 9.6 (+1.0) | 10.8 → 11.0 (+0.2) | +23 → +33 (+10) | 7.2 → 7.3 (+0.1) | 38.1 → 39.0 (+0.9) |
| Classic | sweaty | +51 → +48 (-3) | 8.6 → 8.5 (-0.1) | 10.9 → 10.6 (-0.3) | 12.4 → 12.7 (+0.3) | +37 → +33 (-4) | 8.0 → 8.0 (+0.0) | 42.9 → 40.1 (-2.8) |
| Classic | perfect | +47 → +45 (-2) | 8.9 → 8.5 (-0.4) | 11.4 → 11.4 (+0.0) | 13.6 → 12.7 (-0.9) | +33 → +31 (-2) | 8.4 → 8.0 (-0.4) | 41.6 → 37.8 (-3.8) |
| Classic | **all** | +34 → +35 (+1) | 7.5 → 7.3 (-0.2) | 9.0 → 8.9 (-0.1) | 11.1 → 11.0 (-0.1) | +26 → +24 (-2) | 7.0 → 6.9 (-0.1) | 37.6 → 34.5 (-3.1) |

#### Every warrior — overall win rate

| Warrior | Standard (all) | Classic (all) |
| --- | --- | --- |
| Boar | 56% → 56% (+0) | 43% → 43% (+0) |
| Cat | 58% → 59% (+1) | 55% → 54% (-1) |
| Demzo | 58% → 58% (+0) | 60% → 60% (+0) |
| Fastboy | 54% → 54% (+0) | 43% → 43% (+0) |
| God's Knight | 48% → 48% (+0) | 47% → 45% (-2) |
| Hentopius | 45% → 45% (+0) | 48% → 50% (+2) |
| Skelly Belly | 23% → 23% (+0) | 43% → 42% (-1) |
| Sun | 50% → 50% (+0) | 52% → 52% (+0) |
| Witch | 58% → 57% (-1) | 61% → 62% (+1) |

#### Context: the skills these rounds touch (all difficulties)

| Mode | Difficulty | Demzo Win% | Hellfire Points | Hellfire Dmg/G |
| --- | --- | --- | --- | --- |
| Standard | **all** | 58% → 58% (+0) | +39 → +38 (-1) | 26.6 → 26.7 (+0.1) |
| Classic | **all** | 60% → 60% (+0) | +44 → +44 (+0) | 24.5 → 24.5 (+0.0) |

#### Context: Hentopius Ink / Witch Mr. Eyeball / God's Knight Aegis (all difficulties)

| Mode | Difficulty | Ink Points | Ink Dmg/G |
| --- | --- | --- | --- |
| Standard | **all** | +35 → +35 (+0) | 11.6 → 11.5 (-0.1) |
| Classic | **all** | +23 → +24 (+1) | 11.6 → 11.9 (+0.3) |

#### Context: Witch Mr. Eyeball (all difficulties)

| Mode | Difficulty | Mr. Eyeball Points | Mr. Eyeball Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +40 → +39 (-1) | 13.0 → 12.9 (-0.1) |
| Classic | **all** | +34 → +34 (+0) | 11.5 → 11.5 (+0.0) |

#### Context: God's Knight Divine Aegis (all difficulties)

| Mode | Difficulty | Aegis Points | Aegis Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +27 → +26 (-1) | 13.6 → 13.6 (+0.0) |
| Classic | **all** | +33 → +30 (-3) | 12.1 → 12.1 (+0.0) |

### Reading the deltas

- **No change overall.** Skelly Belly went 23 → 23 % in Standard and 43 → 42 % in Classic, well inside one
  standard error (about ±2.5 points on these 320-game rates).
  - The single-difficulty rows went both ways, from −6 to +10. Each rests on 80 games, a standard error of
    about ±5 points a run, so none of them stands out.
- **Requiem raises its skeletons farther back.** Requiem Dmg/G fell 25.7 → 22.3 in Standard and 37.6 → 34.5
  in Classic. 7 of the 8 single-difficulty rows fell; Classic normal rose 0.9.
  - A killed skeleton's skull now lands 6–7 back toward Skelly Belly's side, or on his baseline, not where it
    fell. The skeleton Requiem raises from it walks that much farther to reach the enemy.
  - The skull can't be raised while it flies (about 0.7 s), on top of its 0.5 s bury.
  - Requiem Points moved +1 / −2, within noise.
- **The Skeleton Ball barely moved.** Q Dmg/G went 5.7 → 5.3 and 5.0 → 4.9, Q Hit% 6 → 6 % and 5 → 6 %. He
  threw a little less in every row (Q Uses/G −1.1 / −1.0).
- **The Bone Wall barely moved.** W Points moved +0 / +1, W Dmg/G +0.6 / −0.1.
- **Every other warrior moved −2 to +2.**

### Raw output (`npm run skills`, round-7 after)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1556.2s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    17.6   28.6      1.6   11%       ·       ·     ·
  Witch         Hex Bolt          +78  5         79% → 1%    27.7   80.9      2.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.2   20.2      1.8   15%       ·       ·     ·
  Demzo         Ember Toss        +45  6        56% → 11%    24.0   42.0      1.7   15%       ·       ·     ·
  God's Knight  Sacred Sword      +44  6         49% → 5%    14.6   43.5      3.0   49%       ·       ·     ·
  Cat           Hairball          +41  6        65% → 24%    21.7   39.3      1.8   14%       ·       ·     ·
  Sun           Solar Orb         +31  5         34% → 3%    18.4   31.9      1.7   15%       ·       ·     ·
  Hentopius     Ink               +30  5         30% → 0%    39.0   17.7      0.5   13%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +0  0          0% → 0%    10.8    4.1      0.4   10%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +50  6        79% → 29%     9.1   14.3      1.6   20%       ·     6.6     ·
  Boar          Iron Hide              +38  6        81% → 44%     3.9      ·        ·     ·       ·       ·  46.5
  Cat           Yarnball               +35  7        65% → 30%    21.3   42.1      2.0   16%       ·       ·     ·
  God's Knight  Divine Aegis           +30  6        49% → 19%     3.9    4.9      1.3     ·       ·     8.3     ·
  Fastboy       Homing Ball            +24  6        56% → 33%     3.2   23.6      7.4   58%       ·       ·     ·
  Hentopius     Flick                  +15  4        30% → 15%     4.3   19.6      4.5     ·       ·     3.9     ·
  Demzo         Soul Siphon            +15  5        56% → 41%     3.6      ·        ·     ·       ·     3.6  18.9
  Sun           Solar Wind             +14  5        34% → 20%     3.1      ·        ·     ·       ·     4.3     ·
  Skelly Belly  Bone Wall               +0  0          0% → 0%     4.7    2.3      0.5    8%       ·     8.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +39  6        56% → 17%     3.2   36.9     11.6   19%       ·     0.1      ·
  Witch         Ritual                 +34  6        79% → 45%     2.9      ·        ·     ·       ·       ·  -14.7
  Boar          Rage                   +30  6        81% → 51%     2.9   66.1     22.7   59%       ·     2.0   28.0
  God's Knight  God's Hand             +27  6        49% → 22%     3.8   29.6      7.7   64%     5.0       ·      ·
  Cat           Cat Leap               +19  6        65% → 46%     3.0    3.6      1.2   46%     2.3     1.3    2.3
  Fastboy       Speed of Sound         +16  7        56% → 40%     1.6   40.4     25.6   55%       ·       ·      ·
  Sun           Sunray                 +11  5        34% → 23%     2.3   41.3     17.8   88%       ·       ·      ·
  Hentopius     Tentacle Slap          +11  4        30% → 19%     3.0   26.3      8.9   62%       ·       ·      ·
  Skelly Belly  Requiem                 -2  1          0% → 2%     4.4    8.7      2.0   26%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +75  5         79% → 4%    29.8   11.2      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         64% → 1%    17.4    9.6      0.6    5%       ·       ·     ·
  Witch         Hex Bolt          +56  6         56% → 0%    57.3   65.0      1.1   11%       ·       ·     ·
  God's Knight  Sacred Sword      +43  6        71% → 29%    19.8   44.5      2.2   44%       ·       ·     ·
  Cat           Hairball          +35  6        51% → 16%    46.4   26.4      0.6    5%       ·       ·     ·
  Hentopius     Ink               +35  5         35% → 0%    67.5    9.6      0.1    6%       ·       ·     ·
  Demzo         Ember Toss        +33  6        53% → 21%    45.9   29.0      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +29  6         38% → 9%    29.3   15.9      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +2  2          3% → 1%    18.0    5.0      0.3    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +48  7        79% → 31%     5.8      ·        ·     ·       ·       ·  63.4
  Witch         Summon Mr. Eyeball     +45  6        56% → 11%    18.9   22.7      1.2   15%       ·    13.4     ·
  Cat           Yarnball               +34  6        51% → 18%    46.0   27.6      0.6    5%       ·       ·     ·
  God's Knight  Divine Aegis           +30  6        71% → 41%     5.4    4.6      0.9     ·       ·    11.2     ·
  Demzo         Soul Siphon            +28  6        53% → 26%     6.8      ·        ·     ·       ·     6.8  36.9
  Sun           Solar Wind             +25  5        38% → 13%     4.6      ·        ·     ·       ·     7.3     ·
  Hentopius     Flick                  +24  5        35% → 11%     7.7   11.2      1.4     ·       ·     7.2     ·
  Fastboy       Homing Ball            +15  6        64% → 49%     5.0   25.9      5.1   44%       ·       ·     ·
  Skelly Belly  Bone Wall               +3  2          3% → 0%     7.0    4.9      0.7   13%       ·    12.0     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Boar          Rage                   +48  7        79% → 31%     4.9   76.4     15.5   34%       ·     3.6   33.6
  Demzo         Hellfire Firestorm     +44  6         53% → 9%     6.3   32.9      5.2   14%       ·     0.1      ·
  Witch         Ritual                 +44  7        56% → 12%     5.8      ·        ·     ·       ·       ·  -32.4
  God's Knight  God's Hand             +39  6        71% → 32%     6.0   38.7      6.5   55%     6.3       ·      ·
  Cat           Cat Leap               +36  6        51% → 15%     8.2   12.8      1.6   55%     8.0     3.1    5.8
  Sun           Sunray                 +30  7         38% → 8%     4.0   51.4     12.7   71%       ·       ·      ·
  Fastboy       Speed of Sound         +27  7        64% → 37%     2.8   55.1     19.6   42%       ·       ·      ·
  Hentopius     Tentacle Slap          +24  6        35% → 11%     5.6   41.0      7.3   53%       ·       ·      ·
  Skelly Belly  Requiem                 +1  2          3% → 3%     6.6   16.3      2.5   27%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +69  5         70% → 1%    30.1    4.0      0.1    1%       ·       ·     ·
  Hentopius     Ink               +42  6        56% → 14%    79.8    9.3      0.1    5%       ·       ·     ·
  God's Knight  Sacred Sword      +36  5         39% → 4%    26.6   43.9      1.6   37%       ·       ·     ·
  Cat           Hairball          +33  7        61% → 28%    56.8   12.8      0.2    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +33  6         38% → 5%    24.1    6.3      0.3    5%       ·       ·     ·
  Demzo         Ember Toss        +33  6        64% → 32%    55.5   15.0      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +27  6        38% → 11%    35.0    3.2      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +25  6        59% → 34%    33.5    8.7      0.3    2%       ·       ·     ·
  Witch         Hex Bolt          +24  5         24% → 0%    75.6   51.7      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +41  6        64% → 24%     7.3      ·        ·     ·       ·     7.3  36.4
  Hentopius     Flick                  +36  6        56% → 20%     8.7    9.7      1.1     ·       ·     8.2     ·
  Fastboy       Homing Ball            +33  7        70% → 38%     8.6   22.1      2.6   30%       ·       ·     ·
  Cat           Yarnball               +31  7        61% → 30%    56.6    8.4      0.1    1%       ·       ·     ·
  Skelly Belly  Bone Wall              +31  6         38% → 8%     8.8    7.9      0.9   15%       ·    14.6     ·
  God's Knight  Divine Aegis           +28  5        39% → 12%     7.5    3.3      0.4     ·       ·    17.2     ·
  Sun           Solar Wind             +18  6        59% → 41%     5.2      ·        ·     ·       ·     9.1     ·
  Boar          Iron Hide              +18  5        38% → 19%     5.6      ·        ·     ·       ·       ·  62.1
  Witch         Summon Mr. Eyeball     +12  6        24% → 13%    24.9   15.9      0.6    8%       ·    17.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +58  6         61% → 3%     9.8   23.0      2.4   62%    13.5     3.1    5.3
  Fastboy       Speed of Sound         +50  6        70% → 20%     4.9   59.2     12.1   26%       ·       ·      ·
  Hentopius     Tentacle Slap          +40  6        56% → 16%     6.5   43.2      6.7   54%       ·       ·      ·
  Sun           Sunray                 +39  6        59% → 20%     4.8   63.6     13.2   61%       ·       ·      ·
  Demzo         Hellfire Firestorm     +38  6        64% → 27%     7.3   16.0      2.2    9%       ·     0.1      ·
  Witch         Ritual                 +19  5         24% → 5%     7.4      ·        ·     ·       ·       ·  -44.5
  Skelly Belly  Requiem                +12  7        38% → 26%     8.3   30.8      3.7   34%       ·       ·      ·
  Boar          Rage                    +5  5        38% → 33%     5.6   25.9      4.6    9%       ·     3.5   20.3
  God's Knight  God's Hand              -7  5        39% → 46%     6.6    5.5      0.8    6%     0.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +69  5         69% → 0%    67.8   74.8      1.1    9%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +40  5        53% → 13%    24.1    6.0      0.2    5%       ·       ·     ·
  Hentopius     Ink               +33  6        60% → 28%    80.4    9.2      0.1    5%       ·       ·     ·
  Sun           Solar Orb         +31  6        71% → 41%    25.2    6.3      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +28  5         33% → 5%    27.1   43.8      1.6   36%       ·       ·     ·
  Demzo         Ember Toss        +26  6        57% → 32%    52.4   10.8      0.2    2%       ·       ·     ·
  Fastboy       Dash Ball         +25  5         25% → 0%    33.0    2.6      0.1    1%       ·       ·     ·
  Cat           Hairball          +23  6        57% → 34%    54.3    6.5      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +14  5        26% → 12%    33.6    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +48  7        69% → 21%    22.2   12.3      0.6    8%       ·    14.5     ·
  Demzo         Soul Siphon            +41  5        57% → 17%     6.2      ·        ·     ·       ·     6.2  32.0
  Skelly Belly  Bone Wall              +39  5        53% → 14%     8.6    7.2      0.8   13%       ·    14.5     ·
  Hentopius     Flick                  +28  5        60% → 33%     8.6   14.1      1.6     ·       ·     8.0     ·
  Cat           Yarnball               +22  6        57% → 35%    54.2    7.7      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.3      ·        ·     ·       ·       ·  60.0
  God's Knight  Divine Aegis           +17  5        33% → 16%     7.8    1.8      0.2     ·       ·    17.9     ·
  Fastboy       Homing Ball            +10  6        25% → 15%     9.2   10.7      1.2   18%       ·       ·     ·
  Sun           Solar Wind              +9  6        71% → 63%     4.0      ·        ·     ·       ·     6.6     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +62  6         69% → 7%     6.8      ·        ·     ·       ·       ·  -40.6
  Sun           Sunray                 +52  6        71% → 19%     3.8   77.7     20.2   63%       ·       ·      ·
  Cat           Cat Leap               +48  6         57% → 9%     9.6   23.6      2.5   64%    13.8     2.2    4.1
  Demzo         Hellfire Firestorm     +30  6        57% → 28%     6.8   20.9      3.1   14%       ·    <0.1      ·
  Skelly Belly  Requiem                +30  6        53% → 23%     8.5   33.3      3.9   35%       ·       ·      ·
  Hentopius     Tentacle Slap          +25  7        60% → 35%     6.2   39.0      6.3   52%       ·       ·      ·
  Fastboy       Speed of Sound          +8  4        25% → 17%     5.1   34.3      6.7   16%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.5    8.6      1.6    4%       ·     4.1   18.3
  God's Knight  God's Hand              -8  6        33% → 40%     6.5    1.1      0.2    1%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +57  3         57% → 0%    57.1   68.1      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +53  3         54% → 0%    22.9    9.1      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +49  3         56% → 7%    29.0   10.8      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +37  3        48% → 11%    22.0   43.9      2.0   40%       ·       ·     ·
  Hentopius     Ink               +35  3        45% → 10%    66.7   11.5      0.2    6%       ·       ·     ·
  Demzo         Ember Toss        +34  3        58% → 24%    44.5   24.2      0.5    5%       ·       ·     ·
  Cat           Hairball          +33  3        59% → 25%    44.8   21.2      0.5    4%       ·       ·     ·
  Sun           Solar Orb         +29  3        50% → 21%    26.6   15.7      0.6    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +19  2         23% → 5%    19.3    5.3      0.3    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +39  3        57% → 18%    18.8   16.3      0.9   11%       ·    12.9     ·
  Demzo         Soul Siphon            +31  3        58% → 27%     6.0      ·        ·     ·       ·     6.0  31.0
  Cat           Yarnball               +30  3        59% → 28%    44.5   21.4      0.5    4%       ·       ·     ·
  Boar          Iron Hide              +30  3        56% → 26%     5.2      ·        ·     ·       ·       ·  58.0
  God's Knight  Divine Aegis           +26  3        48% → 22%     6.2    3.6      0.6     ·       ·    13.6     ·
  Hentopius     Flick                  +26  3        45% → 20%     7.3   13.7      1.9     ·       ·     6.8     ·
  Fastboy       Homing Ball            +20  3        54% → 33%     6.5   20.6      3.2   32%       ·       ·     ·
  Skelly Belly  Bone Wall              +18  2         23% → 5%     7.3    5.6      0.8   13%       ·    12.5     ·
  Sun           Solar Wind             +16  3        50% → 34%     4.2      ·        ·     ·       ·     6.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +40  3        59% → 18%     7.6   15.7      2.1   59%     9.4     2.4    4.4
  Witch         Ritual                 +40  3        57% → 17%     5.7      ·        ·     ·       ·       ·  -33.1
  Demzo         Hellfire Firestorm     +38  3        58% → 20%     5.9   26.7      4.5   13%       ·     0.1      ·
  Sun           Sunray                 +33  3        50% → 17%     3.8   58.5     15.6   68%       ·       ·      ·
  Fastboy       Speed of Sound         +25  3        54% → 28%     3.6   47.2     13.1   28%       ·       ·      ·
  Hentopius     Tentacle Slap          +25  3        45% → 20%     5.3   37.4      7.0   54%       ·       ·      ·
  Boar          Rage                   +23  3        56% → 33%     4.7   44.3      9.3   19%       ·     3.3   25.1
  God's Knight  God's Hand             +13  3        48% → 35%     5.7   18.7      3.3   27%     3.1       ·      ·
  Skelly Belly  Requiem                +10  3        23% → 13%     7.0   22.3      3.2   31%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +78     +56     +24      +69  +57
  Fastboy · Dash Ball (Q)             +56     +63     +69      +25  +53
  Boar · Mud Throw (Q)                +81     +75     +27      +14  +49
  Cat · Cat Leap (E)                  +19     +36     +58      +48  +40
  Witch · Ritual (E)                  +34     +44     +19      +62  +40
  Witch · Summon Mr. Eyeball (W)      +50     +45     +12      +48  +39
  Demzo · Hellfire Firestorm (E)      +39     +44     +38      +30  +38
  God's Knight · Sacred Sword (Q)     +44     +43     +36      +28  +37
  Hentopius · Ink (Q)                 +30     +35     +42      +33  +35
  Demzo · Ember Toss (Q)              +45     +33     +33      +26  +34
  Cat · Hairball (Q)                  +41     +35     +33      +23  +33
  Sun · Sunray (E)                    +11     +30     +39      +52  +33
  Demzo · Soul Siphon (W)             +15     +28     +41      +41  +31
  Cat · Yarnball (W)                  +35     +34     +31      +22  +30
  Boar · Iron Hide (W)                +38     +48     +18      +17  +30
  Sun · Solar Orb (Q)                 +31     +29     +25      +31  +29
  God's Knight · Divine Aegis (W)     +30     +30     +28      +17  +26
  Hentopius · Flick (W)               +15     +24     +36      +28  +26
  Fastboy · Speed of Sound (E)        +16     +27     +50       +8  +25
  Hentopius · Tentacle Slap (E)       +11     +24     +40      +25  +25
  Boar · Rage (E)                     +30     +48      +5       +8  +23
  Fastboy · Homing Ball (W)           +24     +15     +33      +10  +20
  Skelly Belly · Skeleton Ball (Q)     +0      +2     +33      +40  +19
  Skelly Belly · Bone Wall (W)         +0      +3     +31      +39  +18
  Sun · Solar Wind (W)                +14     +25     +18       +9  +16
  God's Knight · God's Hand (E)       +27     +39      -7       -8  +13
  Skelly Belly · Requiem (E)           -2      +1     +12      +30  +10

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    8.3    11.2    17.2     17.9  13.6
  Witch · Summon Mr. Eyeball (W)     6.6    13.4    17.3     14.5  12.9
  Skelly Belly · Bone Wall (W)       8.8    12.0    14.6     14.5  12.5
  Sun · Solar Wind (W)               4.3     7.3     9.1      6.6   6.8
  Hentopius · Flick (W)              3.9     7.2     8.2      8.0   6.8
  Demzo · Soul Siphon (W)            3.6     6.8     7.3      6.2   6.0
  Boar · Rage (E)                    2.0     3.6     3.5      4.1   3.3
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     0.1     0.1     0.1     <0.1   0.1

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    21.8   82.0      3.8   31%       ·       ·     ·
  God's Knight  Sacred Sword      +64  5         65% → 1%    16.2   55.6      3.4   44%       ·       ·     ·
  Hentopius     Ink               +55  6         55% → 0%    35.5   27.9      0.8   20%       ·       ·     ·
  Boar          Mud Throw         +49  6         49% → 0%    15.7   21.9      1.4   10%       ·       ·     ·
  Demzo         Ember Toss        +48  6        57% → 10%    18.7   46.5      2.5   23%       ·       ·     ·
  Sun           Solar Orb         +40  6         41% → 1%    14.9   26.2      1.8   18%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.5   12.7      1.7   14%       ·       ·     ·
  Cat           Hairball          +30  6        61% → 31%    19.2   43.0      2.2   20%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +0  3          8% → 8%    10.4    4.9      0.5   11%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +41  6        65% → 24%     3.4    7.7      2.3     ·       ·     5.7     ·
  Witch         Summon Mr. Eyeball     +31  6        79% → 48%     6.0   10.6      1.8   22%       ·     4.1     ·
  Cat           Yarnball               +29  6        61% → 33%    28.1   39.2      1.4   11%       ·       ·     ·
  Boar          Iron Hide              +24  6        49% → 25%     4.7      ·        ·     ·       ·       ·  54.7
  Sun           Solar Wind             +19  6        41% → 23%     3.2      ·        ·     ·       ·     4.4     ·
  Hentopius     Flick                  +19  6        55% → 36%     4.9   28.0      5.8     ·       ·     4.3     ·
  Fastboy       Homing Ball            +10  5        35% → 25%     3.0   14.7      4.8   38%       ·       ·     ·
  Demzo         Soul Siphon             +9  4        57% → 49%     1.2      ·        ·     ·       ·     1.2   8.4
  Skelly Belly  Bone Wall               +8  3          8% → 0%     4.5    3.9      0.9   15%       ·     7.6     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +57  6        79% → 21%     2.7      ·        ·     ·       ·       ·  -12.4
  Demzo         Hellfire Firestorm     +48  6         57% → 9%     3.6   36.1      9.9   22%       ·     0.1      ·
  Cat           Cat Leap               +33  6        61% → 28%     3.4    2.1      0.6   27%     1.4     1.2    2.7
  God's Knight  God's Hand             +33  7        65% → 33%     5.2   22.0      4.3   36%     4.0       ·      ·
  Sun           Sunray                 +24  5        41% → 17%     2.8   51.4     18.4   81%       ·       ·      ·
  Hentopius     Tentacle Slap           +8  6        55% → 48%     2.2   22.0     10.2   76%       ·       ·      ·
  Fastboy       Speed of Sound          +8  6        35% → 28%     1.9   44.8     23.6   63%       ·       ·      ·
  Skelly Belly  Requiem                 +1  4          8% → 6%     4.1   21.0      5.1   43%       ·       ·      ·
  Boar          Rage                    +1  6        49% → 48%     3.8   51.8     13.6   48%       ·     2.7   42.0

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +92  3         94% → 3%    39.3   79.2      2.0   18%       ·       ·     ·
  Fastboy       Dash Ball         +53  6         53% → 0%    13.8    2.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +48  6         52% → 4%    22.4    8.0      0.4    2%       ·       ·     ·
  Sun           Solar Orb         +33  6         39% → 6%    25.5    6.8      0.3    3%       ·       ·     ·
  Demzo         Ember Toss        +27  6        54% → 27%    33.0   29.0      0.9    7%       ·       ·     ·
  God's Knight  Sacred Sword      +26  7        44% → 19%    24.2   28.8      1.2   22%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +21  5        38% → 18%    18.8    5.5      0.3    6%       ·       ·     ·
  Hentopius     Ink               +19  6        34% → 15%    61.3    8.7      0.1    6%       ·       ·     ·
  Cat           Hairball          +18  7        43% → 25%    36.5   25.7      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +49  6        94% → 45%    13.7   20.5      1.5   16%       ·     7.7     ·
  Skelly Belly  Bone Wall              +38  5         38% → 0%     7.8    9.6      1.2   20%       ·    11.0     ·
  God's Knight  Divine Aegis           +34  5        44% → 10%     6.2   10.1      1.6     ·       ·    11.9     ·
  Cat           Yarnball               +32  6        43% → 11%    49.8   18.3      0.4    3%       ·       ·     ·
  Demzo         Soul Siphon            +30  6        54% → 24%     3.5      ·        ·     ·       ·     3.5  19.3
  Boar          Iron Hide              +27  5        52% → 25%     5.4      ·        ·     ·       ·       ·  59.8
  Hentopius     Flick                  +25  6         34% → 9%     8.2   23.0      2.8     ·       ·     7.8     ·
  Sun           Solar Wind             +17  6        39% → 22%     5.2      ·        ·     ·       ·     7.8     ·
  Fastboy       Homing Ball             +5  7        53% → 48%     6.0   16.1      2.7   23%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +81  5        94% → 13%     4.7      ·        ·     ·       ·       ·  -25.6
  Fastboy       Speed of Sound         +41  6        53% → 11%     3.6   62.5     17.3   47%       ·       ·      ·
  Demzo         Hellfire Firestorm     +39  6        54% → 14%     6.7   24.1      3.6   14%       ·     0.2      ·
  Cat           Cat Leap               +38  6         43% → 4%     8.7    9.7      1.1   40%     6.1     2.9    6.8
  Sun           Sunray                 +34  6         39% → 5%     4.8   55.7     11.5   65%       ·       ·      ·
  Skelly Belly  Requiem                +33  5         38% → 6%     7.3   39.0      5.3   47%       ·       ·      ·
  Boar          Rage                   +23  7        52% → 29%     5.4   55.5     10.3   31%       ·     3.8   31.9
  Hentopius     Tentacle Slap          +23  6        34% → 11%     4.1   27.9      6.8   63%       ·       ·      ·
  God's Knight  God's Hand             +12  6        44% → 33%     7.8   22.4      2.9   23%     3.8       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +44  6         48% → 4%    22.9    0.6      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +40  6         40% → 0%    69.6   61.9      0.9    7%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +34  6        62% → 28%    22.3    4.6      0.2    4%       ·       ·     ·
  Boar          Mud Throw         +28  6        44% → 16%    23.6    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +24  6        46% → 23%    25.0   22.0      0.9   19%       ·       ·     ·
  Cat           Hairball          +19  6        46% → 28%    45.0    7.7      0.2    1%       ·       ·     ·
  Hentopius     Ink               +12  7        53% → 41%    72.2    5.8      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +6  6        59% → 53%    30.3    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -3  6        52% → 55%    40.0    3.2      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +48  6        62% → 14%     8.5   10.6      1.2   21%       ·    12.7     ·
  God's Knight  Divine Aegis           +34  6        46% → 12%     7.3    8.0      1.1     ·       ·    14.9     ·
  Demzo         Soul Siphon            +30  6        52% → 22%     4.2      ·        ·     ·       ·     4.2  17.5
  Hentopius     Flick                  +28  7        53% → 24%     9.2   18.6      2.0     ·       ·     9.1     ·
  Boar          Iron Hide              +25  6        44% → 19%     4.4      ·        ·     ·       ·       ·  49.6
  Cat           Yarnball               +24  5        46% → 22%    56.4    5.6      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +23  6        40% → 18%    25.1   12.1      0.5    7%       ·    16.4     ·
  Sun           Solar Wind             +20  6        59% → 39%     5.5      ·        ·     ·       ·    10.2     ·
  Fastboy       Homing Ball            +18  6        48% → 30%     9.1   15.0      1.7   17%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +48  6        59% → 12%     5.3   63.2     11.8   47%       ·       ·      ·
  Cat           Cat Leap               +42  6         46% → 4%    10.5   20.8      2.0   53%    11.9     2.0    4.8
  Fastboy       Speed of Sound         +42  6         48% → 6%     5.2   49.2      9.5   24%       ·       ·      ·
  Demzo         Hellfire Firestorm     +39  5        52% → 13%     7.6   18.6      2.4   10%       ·     0.1      ·
  Witch         Ritual                 +39  5         40% → 1%     7.7      ·        ·     ·       ·       ·  -46.8
  Hentopius     Tentacle Slap          +34  7        53% → 19%     5.0   29.8      6.0   57%       ·       ·      ·
  Skelly Belly  Requiem                +33  6        62% → 29%     8.0   40.1      5.0   45%       ·       ·      ·
  God's Knight  God's Hand             +14  7        46% → 32%     8.0   11.8      1.5   12%     2.1       ·      ·
  Boar          Rage                   +12  6        44% → 32%     5.6   25.9      4.6   15%       ·     3.6   23.1

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +39  6        62% → 23%    22.5    4.6      0.2    4%       ·       ·     ·
  Witch         Hex Bolt          +35  5         35% → 0%    72.5   57.5      0.8    6%       ·       ·     ·
  Cat           Hairball          +33  5        66% → 33%    45.1    5.8      0.1    1%       ·       ·     ·
  Fastboy       Dash Ball         +26  5         34% → 8%    24.7    1.5      0.1    0%       ·       ·     ·
  Demzo         Ember Toss        +21  6        76% → 54%    41.0    3.9      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +14  4         23% → 9%    24.4   20.0      0.8   19%       ·       ·     ·
  Hentopius     Ink               +12  6        57% → 45%    72.9    5.4      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +5  5        28% → 23%    24.0    0.4      0.0    0%       ·       ·     ·
  Sun           Solar Orb          +4  6        70% → 66%    28.3    0.6      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +47  6        76% → 29%     4.4      ·        ·     ·       ·     4.4  18.3
  Skelly Belly  Bone Wall              +45  7        62% → 17%     8.5   11.4      1.3   23%       ·    12.7     ·
  Hentopius     Flick                  +35  6        57% → 22%     9.3   12.9      1.4     ·       ·     9.4     ·
  Witch         Summon Mr. Eyeball     +33  5         35% → 3%    26.1   11.1      0.4    6%       ·    17.9     ·
  Cat           Yarnball               +30  5        66% → 36%    55.4    4.7      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +25  5         28% → 3%     4.5      ·        ·     ·       ·       ·  50.1
  Sun           Solar Wind             +15  5        70% → 55%     5.0      ·        ·     ·       ·     8.7     ·
  God's Knight  Divine Aegis           +12  4        23% → 11%     7.5    3.1      0.4     ·       ·    15.9     ·
  Fastboy       Homing Ball             +5  6        34% → 29%     9.8    8.7      0.9   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +53  5        66% → 13%    10.1   25.2      2.5   61%    14.6     1.3    4.4
  Demzo         Hellfire Firestorm     +50  5        76% → 26%     7.7   19.4      2.5    9%       ·     0.1      ·
  Sun           Sunray                 +49  6        70% → 21%     5.0   66.7     13.5   42%       ·       ·      ·
  Witch         Ritual                 +31  6         35% → 4%     8.0      ·        ·     ·       ·       ·  -47.9
  Skelly Belly  Requiem                +31  6        62% → 31%     8.0   37.8      4.7   41%       ·       ·      ·
  Hentopius     Tentacle Slap          +27  7        57% → 30%     4.2   27.0      6.5   61%       ·       ·      ·
  Fastboy       Speed of Sound         +23  6        34% → 12%     5.5   41.1      7.4   17%       ·       ·      ·
  Boar          Rage                    -5  5        28% → 33%     5.6    6.2      1.1    5%       ·     4.1   16.9
  God's Knight  God's Hand              -7  5        23% → 30%     7.7    0.3      0.0    0%     0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +61  3         62% → 1%    50.8   70.1      1.4   11%       ·       ·     ·
  Fastboy       Dash Ball         +40  3         43% → 3%    17.2    4.3      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +32  3        43% → 11%    21.4    7.7      0.4    2%       ·       ·     ·
  God's Knight  Sacred Sword      +32  3        45% → 13%    22.5   31.6      1.4   24%       ·       ·     ·
  Cat           Hairball          +25  3        54% → 29%    36.5   20.5      0.6    5%       ·       ·     ·
  Hentopius     Ink               +24  3        50% → 25%    60.5   11.9      0.2    7%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +23  3        42% → 19%    18.5    4.9      0.3    6%       ·       ·     ·
  Demzo         Ember Toss        +23  3        60% → 37%    33.2   20.6      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +21  3        52% → 32%    24.7    8.5      0.3    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +35  3         42% → 8%     7.3    8.9      1.2   20%       ·    11.0     ·
  Witch         Summon Mr. Eyeball     +34  3        62% → 28%    17.7   13.6      0.8    9%       ·    11.5     ·
  God's Knight  Divine Aegis           +30  3        45% → 14%     6.1    7.2      1.2     ·       ·    12.1     ·
  Demzo         Soul Siphon            +29  3        60% → 31%     3.3      ·        ·     ·       ·     3.3  15.9
  Cat           Yarnball               +29  3        54% → 25%    47.4   16.9      0.4    3%       ·       ·     ·
  Hentopius     Flick                  +27  3        50% → 23%     7.9   20.6      2.6     ·       ·     7.7     ·
  Boar          Iron Hide              +25  3        43% → 18%     4.8      ·        ·     ·       ·       ·  53.5
  Sun           Solar Wind             +18  3        52% → 35%     4.7      ·        ·     ·       ·     7.8     ·
  Fastboy       Homing Ball            +10  3        43% → 33%     7.0   13.6      1.9   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +52  3        62% → 10%     5.8      ·        ·     ·       ·       ·  -33.2
  Demzo         Hellfire Firestorm     +44  3        60% → 16%     6.4   24.5      3.8   12%       ·     0.1      ·
  Cat           Cat Leap               +41  3        54% → 13%     8.2   14.5      1.8   49%     8.5     1.8    4.7
  Sun           Sunray                 +39  3        52% → 14%     4.5   59.2     13.2   56%       ·       ·      ·
  Fastboy       Speed of Sound         +28  3        43% → 14%     4.1   49.4     12.2   31%       ·       ·      ·
  Skelly Belly  Requiem                +24  3        42% → 18%     6.9   34.5      5.0   44%       ·       ·      ·
  Hentopius     Tentacle Slap          +23  3        50% → 27%     3.9   26.7      6.9   62%       ·       ·      ·
  God's Knight  God's Hand             +13  3        45% → 32%     7.2   14.1      2.0   16%     2.5       ·      ·
  Boar          Rage                    +8  3        43% → 35%     5.1   34.8      6.9   23%       ·     3.5   28.5

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +92     +40      +35  +61
  Witch · Ritual (E)                  +57     +81     +39      +31  +52
  Demzo · Hellfire Firestorm (E)      +48     +39     +39      +50  +44
  Cat · Cat Leap (E)                  +33     +38     +42      +53  +41
  Fastboy · Dash Ball (Q)             +35     +53     +44      +26  +40
  Sun · Sunray (E)                    +24     +34     +48      +49  +39
  Skelly Belly · Bone Wall (W)         +8     +38     +48      +45  +35
  Witch · Summon Mr. Eyeball (W)      +31     +49     +23      +33  +34
  Boar · Mud Throw (Q)                +49     +48     +28       +5  +32
  God's Knight · Sacred Sword (Q)     +64     +26     +24      +14  +32
  God's Knight · Divine Aegis (W)     +41     +34     +34      +12  +30
  Demzo · Soul Siphon (W)              +9     +30     +30      +47  +29
  Cat · Yarnball (W)                  +29     +32     +24      +30  +29
  Fastboy · Speed of Sound (E)         +8     +41     +42      +23  +28
  Hentopius · Flick (W)               +19     +25     +28      +35  +27
  Boar · Iron Hide (W)                +24     +27     +25      +25  +25
  Cat · Hairball (Q)                  +30     +18     +19      +33  +25
  Hentopius · Ink (Q)                 +55     +19     +12      +12  +24
  Skelly Belly · Requiem (E)           +1     +33     +33      +31  +24
  Skelly Belly · Skeleton Ball (Q)     +0     +21     +34      +39  +23
  Demzo · Ember Toss (Q)              +48     +27      -3      +21  +23
  Hentopius · Tentacle Slap (E)        +8     +23     +34      +27  +23
  Sun · Solar Orb (Q)                 +40     +33      +6       +4  +21
  Sun · Solar Wind (W)                +19     +17     +20      +15  +18
  God's Knight · God's Hand (E)       +33     +12     +14       -7  +13
  Fastboy · Homing Ball (W)           +10      +5     +18       +5  +10
  Boar · Rage (E)                      +1     +23     +12       -5   +8

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    5.7    11.9    14.9     15.9  12.1
  Witch · Summon Mr. Eyeball (W)     4.1     7.7    16.4     17.9  11.5
  Skelly Belly · Bone Wall (W)       7.6    11.0    12.7     12.7  11.0
  Sun · Solar Wind (W)               4.4     7.8    10.2      8.7   7.8
  Hentopius · Flick (W)              4.3     7.8     9.1      9.4   7.7
  Boar · Rage (E)                    2.7     3.8     3.6      4.1   3.5
  Demzo · Soul Siphon (W)            1.2     3.5     4.2      4.4   3.3
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     0.1     0.2     0.1      0.1   0.1

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1556.2s.
```

## Round 8 — Requiem AI: his skeletons alone no longer keep it on

Eighth pass. It changes one AI rule and nothing else, apart from its comments, one sentence of
`docs/ai-training.md` and unit tests. It changes no game rule and no constant. `trainedWeights.json` was not
retrained.

One tuning value did change between the round-7 run and this round, by hand, outside the round:
`SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX` went from 6–7 to 4–5. It sets all three seeded distances: the
back-wall skull bounce, a first-life Q skeleton's skull popping back toward his side, and the Skeleton Ball's
knock-back off an unblocked hit. It was kept, so it is part of the tree measured here. Its share of the deltas
is measured below, apart from the fix's.

Both skill runs use the same settings as above:

- **Before:** the round-7 after run.
- **After:** the finished round-8 tree, run from a frozen copy of it (so later edits to the working tree
  could not reach the run). The run started at 07:39 and took 1,336.8 s.

### Checks

| Command | Result |
| --- | --- |
| `npm test` | 27/27 PASS (2 suites changed by the fix, 5 renamed for the hand edit, 1 of them also fixed; below) |
| `npx tsc -b` | exit 0, no errors |
| `npm run build` | exit 0 (only Vite's existing >500 kB chunk-size notice) |
| `npm run lint` | exit 0; 29 warnings, 0 errors (the same warnings as round 7) |
| `npm run skills` | exit 0, seed 1, tables below |

### Unit tests (changed suites)

| Suite | Result |
| --- | --- |
| Requiem AI: payoff only (3+ ready skulls or a wall in lane), never 1-2 expiring, off when empty | PASS (payoff: 3+ ready skulls or a wall in lane; 1-2 expiring never; off when no skull or wall is left (his skeletons alone never keep it on)) |
| Requiem AI off: kept while a skull / his wall pays (never his skeletons alone), off the first empty tick at every difficulty (trained & scripted) | PASS (kept on for a skull / wall (4 levels x trained & scripted); never for his skeletons alone: off 1 tick after the last skull, his skeleton still out, for all (tc1 tn1 ts1 tp1 sc1 sn1 ss1 sp1); full Requiem off at tick 31 everywhere, its hunter still out) |
| Skeleton Ball: straight throw, hit / clash / side wall knocked back 4-5 into its Skeleton, back-wall shatter (skull bounce), Flick & Aegis returns | PASS (hit 5dmg, knocked back 4.63 -> +1 skel @z=-1.10; clash: shot unimpeded, ball back 4.63, skel spared then killed by 2nd; side wall: back 3.18 -> +1 skel @x=4.64; back wall shatter 0 skel, skull bounced 4.63, -1.99 across; aegis: returned intact (0 dmg, owner 1, skeletonTeam 0), skel team 0; flick: no pop, back 5dmg to Skelly, knocked back toward Hentopius, skel team 0) |
| Back-wall skull bounce: seeded 4-5 unit bounce, up to 2 across its lane, his side, no revive/burn in flight, lifespan after, cap, same-seed replays | PASS (40 seeds: 4.01..4.96 from the wall, -1.99..1.99 across; same seed bit-identical (fresh/reset/snapshot), other seed differs; own back wall after a Flick: skull his, 4.63 in; air+bury: no revive/burn, lifespan after; cap enforced) |
| Crumble skull bounce: seeded 4-5 units back toward his side, up to 2 across, clamped, no revive/burn in flight, lifespan after, cap, same-seed replays | PASS (30 seeds x 2 sides: 4.01..4.92 back toward his side, up to 2 across, mirrored; clamped at his baseline; air+bury: no revive/burn, lifespan after; cap enforced; same seed bit-identical (fresh/reset/snapshot, 5 crumbles), other seed differs) |
| Skeleton Ball knock-back: hit / Bone Wall / Mr. Eyeball / side wall / clash land at once, 4-5 back (seeded, its lane, baselines), inert in the air, its Skeleton on landing; Wind / Siphon / Flick / Aegis / back wall unchanged; reset / KO; same-seed replays | PASS (bone wall: 7 at once (Ink 2), back 4.63; eyeball: back 4.63; ball-vs-ball clash: both back (4.57 / -4.36), one Skeleton each; inert in the air: wall under it, shot through it, Flick and Aegis over it -> same landing, nothing touched; no slot in the air (10 spawned meanwhile), cap on landing; 30 seeds: 4.01..4.92 back down its lane, repeatable; held at either baseline, lane guard; Solar Wind / Soul Siphon: burst on the spot; reset / KO clear it, KO-ing hit: none; same seed bit-identical (fresh/reset/snapshot, 6 landed), other seed differs) |
| Every Skull Marker drop bounces: kill (ball / eyeball / slap), crumble, far & reflected own-wall shatter through one seeded bounce, 4-5 back, up to 2 across (reflected off the side limit, distance independent of it), no revive/burn in flight, lifespan after, cap, same-seed replays & snapshots; heaven exits draw nothing; knock-back straight; render arc read-only | PASS (one bounce, exact: ball 4.85/+0.04, eyeball 4.60/-0.21, slap 5.00/-0.89, crumble 4.84/-1.36, far wall 4.04/+1.66, own wall 4.06/+1.66; seed 9: 5 lanes land on z=-3.80, all 1.40 across, the side one reflected to x=3.68; side limit: 18/40 side-lane overshoots reflected back in, never flat; 40 seeds: across -1.99..1.99, along 4.01..4.96; same seed bit-identical (fresh/reset/snapshot, 6 deaths + 4 shatters), launchX in snapshots (older: x), other seed differs; kill skull: no revive/burn in the air or burying, lifespan after, cap; zero flight buries at once; heaven (W, Requiem pop, second life, Aegis, far baseline): no skull, no draw; knock-back: straight down its lane on one draw, landing draws nothing; render arc: take-off -> landing over 28 frames, scatter included, peak 1.40, read-only) |

- **The fix (the first two rows).** The `requiemWorthKeeping` asserts no longer pass a skeleton count. The
  Requiem AI off suite plays the fix out on the trained network and the scripted AI at all four levels:
  - kept on for a skull, or his wall (round 5's third reason, a skeleton of his, is gone);
  - with a skeleton of his out all along, the last skull times out after 40 ticks of Requiem, and it goes off
    on the first tick after, the skeleton still out;
  - a whole Requiem raising one skull goes off the tick after that skull is up, its hunter still chasing
    her: tick 31, not 124 (rounds 5–7), which waited for the hunter to crumble.
- **The hand edit (the other five).** Their names printed "6-7"; they now print the range from the
  constants. Their checks already read the constants, apart from one: the back-wall bounce's cap test sent
  "the bounced skull itself" to heaven only if it landed past z = −3, which a 4–5 bounce (z −4 to −3) never
  does. It now checks that the skull went MIN..MAX in from the far wall, like the crumble suite's cap test.
- Two suites play AI matches and land differently under both changes, still passing: the Skeleton Ball
  visuals match (14 balls: 9 knocked back, 9 burst, 5 shattered, 1 reflected) and the deterministic replay
  (6,845 active SkillEntity frames, was 7,183). The other 18 suites passed unchanged.

### What changed

**1. `requiemWorthKeeping(skulls, wallUp)`.** A running Requiem is worth keeping on for skulls left to raise
(flying and still burying ones included, as before) or a Bone Wall of his standing. Round 5's third reason,
any skeleton of his out (`skeletons > 0`), is gone, along with the parameter. With neither left, he presses E
off on the first tick and goes back to Skeleton Balls.

- **Who reads it:** every Requiem decision of his AI.
  - The scripted AI's E press (`ai.ts`).
  - The trained network's planned E press and its first-empty-tick off press (`skellyPlannedPress`,
    `skellyRequiemUlt` in `policyNet.ts`). That off press reads the live state at every difficulty, as round 5
    made it.
  - The network's two Requiem inputs: whether the teacher wants it on now, and whether it would press E now
    (`observation.ts`). In the commit that holds the trained weights (59d8286), `requiemWorthKeeping`
    counted skulls only. With no wall standing, both inputs follow that rule again.
- **His skeletons once it is off:** they fight on, only without the `REQUIEM_SKELETON_SPEED_MULT` (1.5×)
  boost. A raised hunter still chases its target anywhere. A Q / W skeleton goes back to charging forward.
- **Unchanged:**
  - when it starts (`requiemWorthStarting`: 3+ skulls ready to raise, or a wall in his lane with pops left);
  - dropping the crawl early for a hit or a God's Hand;
  - the anti-flick (never two presses running);
  - the game rule. A human player can still hold Requiem on to drive his skeletons faster, which the HUD and
    the barks show as "commanding" (`GO ×N`).

**Text.** These were updated:

- the comments on the rule in `tactics.ts`, `ai.ts`, `observation.ts` and `policyNet.ts`;
- one sentence in `docs/ai-training.md`: the crawl ends once every skull is up and no wall of his still stands
  (his skeletons alone never keep it on).

**Left alone:**

- every tuning value, the hand edit above included;
- the game rules, `SkillEntityManager` and the Pass 1 handlers;
- the network protocol, which has no new state and stays at version 7.

### Before / after (round-7 after → round-8 after, Δ)

The columns are the same as above. The report's `±` for Skelly Belly is 2–3 on the **all** rows and 0–7 on single difficulties.

#### Skelly Belly — win rate and Q Skeleton Ball

| Mode | Difficulty | Win% | Q Points | Q Uses/G | Q Dmg/G | Q Hit% |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 0% → 0% (+0) | +0 → +0 (+0) | 10.8 → 16.8 (+6.0) | 4.1 → 7.8 (+3.7) | 10% → 10% (+0) |
| Standard | normal | 3% → 16% (+13) | +2 → +16 (+14) | 18.0 → 25.8 (+7.8) | 5.0 → 8.6 (+3.6) | 6% → 7% (+1) |
| Standard | sweaty | 38% → 67% (+29) | +33 → +57 (+24) | 24.1 → 30.9 (+6.8) | 6.3 → 10.5 (+4.2) | 5% → 6% (+1) |
| Standard | perfect | 53% → 68% (+15) | +40 → +54 (+14) | 24.1 → 29.2 (+5.1) | 6.0 → 7.8 (+1.8) | 5% → 5% (+0) |
| Standard | **all** | 23% → 38% (+15) | +19 → +32 (+13) | 19.3 → 25.7 (+6.4) | 5.3 → 8.7 (+3.4) | 6% → 7% (+1) |
| Classic | chill | 8% → 20% (+12) | +0 → +15 (+15) | 10.4 → 17.5 (+7.1) | 4.9 → 9.8 (+4.9) | 11% → 11% (+0) |
| Classic | normal | 38% → 48% (+10) | +21 → +37 (+16) | 18.8 → 25.7 (+6.9) | 5.5 → 7.3 (+1.8) | 6% → 6% (+0) |
| Classic | sweaty | 62% → 84% (+22) | +34 → +68 (+34) | 22.3 → 28.3 (+6.0) | 4.6 → 6.1 (+1.5) | 4% → 5% (+1) |
| Classic | perfect | 62% → 75% (+13) | +39 → +48 (+9) | 22.5 → 27.0 (+4.5) | 4.6 → 5.6 (+1.0) | 4% → 4% (+0) |
| Classic | **all** | 42% → 57% (+15) | +23 → +42 (+19) | 18.5 → 24.6 (+6.1) | 4.9 → 7.2 (+2.3) | 6% → 6% (+0) |

#### Skelly Belly — W Bone Wall and E Requiem

| Mode | Difficulty | W Points | W Uses/G | W Dmg/G | W Blks/G | E Points | E Uses/G | E Dmg/G |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | +0 → -1 (-1) | 4.7 → 5.0 (+0.3) | 2.3 → 2.2 (-0.1) | 8.8 → 9.4 (+0.6) | -2 → -2 (+0) | 4.4 → 4.8 (+0.4) | 8.7 → 18.2 (+9.5) |
| Standard | normal | +3 → +16 (+13) | 7.0 → 7.6 (+0.6) | 4.9 → 4.2 (-0.7) | 12.0 → 13.0 (+1.0) | +1 → +10 (+9) | 6.6 → 7.3 (+0.7) | 16.3 → 36.1 (+19.8) |
| Standard | sweaty | +31 → +59 (+28) | 8.8 → 8.6 (-0.2) | 7.9 → 6.0 (-1.9) | 14.6 → 14.7 (+0.1) | +12 → +44 (+32) | 8.3 → 8.4 (+0.1) | 30.8 → 47.1 (+16.3) |
| Standard | perfect | +39 → +56 (+17) | 8.6 → 8.1 (-0.5) | 7.2 → 5.7 (-1.5) | 14.5 → 13.9 (-0.6) | +30 → +43 (+13) | 8.5 → 8.4 (-0.1) | 33.3 → 47.7 (+14.4) |
| Standard | **all** | +18 → +33 (+15) | 7.3 → 7.3 (+0.0) | 5.6 → 4.5 (-1.1) | 12.5 → 12.7 (+0.2) | +10 → +24 (+14) | 7.0 → 7.2 (+0.2) | 22.3 → 37.3 (+15.0) |
| Classic | chill | +8 → +20 (+12) | 4.5 → 5.3 (+0.8) | 3.9 → 4.7 (+0.8) | 7.6 → 9.2 (+1.6) | +1 → +15 (+14) | 4.1 → 4.8 (+0.7) | 21.0 → 32.0 (+11.0) |
| Classic | normal | +38 → +47 (+9) | 7.8 → 7.7 (-0.1) | 9.6 → 8.4 (-1.2) | 11.0 → 11.3 (+0.3) | +33 → +37 (+4) | 7.3 → 7.3 (+0.0) | 39.0 → 51.3 (+12.3) |
| Classic | sweaty | +48 → +68 (+20) | 8.5 → 8.2 (-0.3) | 10.6 → 11.3 (+0.7) | 12.7 → 12.0 (-0.7) | +33 → +56 (+23) | 8.0 → 7.8 (-0.2) | 40.1 → 59.3 (+19.2) |
| Classic | perfect | +45 → +54 (+9) | 8.5 → 7.8 (-0.7) | 11.4 → 9.1 (-2.3) | 12.7 → 11.7 (-1.0) | +31 → +40 (+9) | 8.0 → 7.6 (-0.4) | 37.8 → 58.8 (+21.0) |
| Classic | **all** | +35 → +47 (+12) | 7.3 → 7.3 (+0.0) | 8.9 → 8.4 (-0.5) | 11.0 → 11.1 (+0.1) | +24 → +37 (+13) | 6.9 → 6.9 (+0.0) | 34.5 → 50.3 (+15.8) |

#### Every warrior — overall win rate

| Warrior | Standard (all) | Classic (all) |
| --- | --- | --- |
| Boar | 56% → 54% (-2) | 43% → 41% (-2) |
| Cat | 59% → 55% (-4) | 54% → 51% (-3) |
| Demzo | 58% → 56% (-2) | 60% → 59% (-1) |
| Fastboy | 54% → 52% (-2) | 43% → 40% (-3) |
| God's Knight | 48% → 47% (-1) | 45% → 44% (-1) |
| Hentopius | 45% → 44% (-1) | 50% → 48% (-2) |
| Skelly Belly | 23% → 38% (+15) | 42% → 57% (+15) |
| Sun | 50% → 49% (-1) | 52% → 50% (-2) |
| Witch | 57% → 56% (-1) | 62% → 60% (-2) |

#### Context: the skills these rounds touch (all difficulties)

| Mode | Difficulty | Demzo Win% | Hellfire Points | Hellfire Dmg/G |
| --- | --- | --- | --- | --- |
| Standard | **all** | 58% → 56% (-2) | +38 → +37 (-1) | 26.7 → 26.5 (-0.2) |
| Classic | **all** | 60% → 59% (-1) | +44 → +45 (+1) | 24.5 → 24.5 (+0.0) |

#### Context: Hentopius Ink / Witch Mr. Eyeball / God's Knight Aegis (all difficulties)

| Mode | Difficulty | Ink Points | Ink Dmg/G |
| --- | --- | --- | --- |
| Standard | **all** | +35 → +33 (-2) | 11.5 → 10.9 (-0.6) |
| Classic | **all** | +24 → +22 (-2) | 11.9 → 11.1 (-0.8) |

#### Context: Witch Mr. Eyeball (all difficulties)

| Mode | Difficulty | Mr. Eyeball Points | Mr. Eyeball Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +39 → +39 (+0) | 12.9 → 13.3 (+0.4) |
| Classic | **all** | +34 → +33 (-1) | 11.5 → 11.8 (+0.3) |

#### Context: God's Knight Divine Aegis (all difficulties)

| Mode | Difficulty | Aegis Points | Aegis Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +26 → +26 (+0) | 13.6 → 13.7 (+0.1) |
| Classic | **all** | +30 → +32 (+2) | 12.1 → 12.1 (+0.0) |

### Where the round-8 change comes from

Each row plays the same matches on a scratch copy of the round-8 tree, with the fix and the hand edit each in
or out: `scripts/skill-sim.mjs --no-worth`, seed 1, 10 games per matchup. The first row reproduces the
round-7 run and the last row the round-8 run.

| Variant | Standard chill / normal / sweaty / perfect | Standard **all** | Classic chill / normal / sweaty / perfect | Classic **all** |
| --- | --- | --- | --- | --- |
| Round 7 as built (6–7, his skeletons keep it on) | 0 / 3 / 38 / 53 | 23.4 % | 8 / 38 / 62 / 62 | 42.3 % |
| **The fix alone** (6–7) | 1 / 4 / 45 / 55 | 26.3 % (+2.8) | 11 / 39 / 67 / 64 | 45.2 % (+2.8) |
| The fix + the network's own off press (round 5's "Round 4's Requiem AI" row; 6–7) | 0 / 4 / 41 / 52 | 24.2 % (+0.8) | 10 / 43 / 73 / 63 | 47.0 % (+4.7) |
| The hand edit alone (4–5, his skeletons keep it on) | 0 / 4 / 52 / 64 | 30.0 % (+6.6) | 6 / 38 / 72 / 76 | 48.0 % (+5.6) |
| Round 8 as built (the fix + the hand edit, 4–5) | 0 / 16 / 67 / 68 | 37.5 % (+14.1) | 20 / 48 / 84 / 75 | 56.9 % (+14.5) |

- **A large buff, larger than the estimate.** Skelly Belly went 23 → 38 % in Standard (37.5 %) and 42 → 57 %
  in Classic (56.9 %). That is about six standard errors each; a 320-game win rate here has one of about ±2.5
  points.
  - 7 of the 8 single-difficulty rows rose, by +10 to +29. Standard chill stayed at 0 %.
  - The estimate for the fix was ~30–32 % / ~50–52 %. The fix alone measured 26.3 / 45.2 % (+2.8 / +2.8),
    below it. The round as built measured above it, because of the hand edit.
- **The fix frees his Q.** With the fix alone he threw about six more Skeleton Balls a game: Q shots/G
  19.3 → 25.4 in Standard and 18.5 → 25.6 in Classic. Q Dmg/G rose 5.3 → 6.8 and 4.9 → 7.3, and Requiem's
  rose a little (22.3 → 26.3, 34.5 → 38.3). Requiem now goes off once nothing is left to raise, so he is back
  to throwing sooner.
- **The hand edit makes Requiem hit harder.** With 4–5 alone (his skeletons still keeping Requiem on), he
  threw no more (19.5 / 18.5 shots), but Requiem Dmg/G rose 22.3 → 30.9 and 34.5 → 44.3. Skulls land 4–5
  back instead of 6–7, and a knock-back is 4–5 too, so every skeleton it raises, and every Q skeleton,
  starts that much nearer the enemy.
- **Together they add up to more than their sum:** +14.1 / +14.5 against +9.4 / +8.4. The balls the fix
  frees up each start their skeletons nearer under 4–5, and their skulls give Requiem more to raise nearby.
  - Q Dmg/G 5.3 → 8.7 and 4.9 → 7.2, Q Points +19 → +32 and +23 → +42.
  - E Dmg/G 22.3 → 37.3 and 34.5 → 50.3, E Points +10 → +24 and +24 → +37. He turns Requiem on as often as
    before (E Uses/G 7.0 → 7.2, 6.9 → 6.9).
  - The Bone Wall barely moved: W Dmg/G −1.1 / −0.5, W Blks/G +0.2 / +0.1.
- **Every other warrior paid for it, −1 to −4.** Cat moved most (−4 / −3). His +15 spread over eight
  opponents is about −2 each.
- **The network's own off press is no better.** That row (the fix with the trained network choosing its own
  off press) measured 24.2 / 47.0 %: 2.1 below the fix in Standard and 1.8 above it in Classic, within noise
  both times. Its Q shots/G (23.6 / 23.0) sit between round 7's and the fix's. Round 8 keeps the
  first-empty-tick off press.

### Raw output (`npm run skills`, round-8 after)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1336.8s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +81  4         81% → 0%    17.8   29.6      1.7   12%       ·       ·     ·
  Witch         Hex Bolt          +79  5         79% → 0%    28.4   79.8      2.8   23%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.3   19.5      1.7   14%       ·       ·     ·
  Cat           Hairball          +48  6        65% → 18%    22.2   39.6      1.8   14%       ·       ·     ·
  Demzo         Ember Toss        +45  6        56% → 11%    24.4   42.2      1.7   15%       ·       ·     ·
  God's Knight  Sacred Sword      +44  6         49% → 5%    14.7   43.6      3.0   49%       ·       ·     ·
  Sun           Solar Orb         +34  5         34% → 0%    18.5   32.4      1.7   15%       ·       ·     ·
  Hentopius     Ink               +30  5         30% → 0%    39.3   17.8      0.5   13%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +0  0          0% → 0%    16.8    7.8      0.5   10%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +54  6        79% → 25%     9.3   15.4      1.6   20%       ·     6.7     ·
  Boar          Iron Hide              +41  6        81% → 40%     4.0      ·        ·     ·       ·       ·  47.2
  Cat           Yarnball               +39  7        65% → 26%    21.8   41.9      1.9   16%       ·       ·     ·
  God's Knight  Divine Aegis           +35  6        49% → 14%     4.0    4.9      1.2     ·       ·     8.3     ·
  Fastboy       Homing Ball            +24  6        56% → 33%     3.2   23.5      7.3   57%       ·       ·     ·
  Hentopius     Flick                  +19  5        30% → 11%     4.5   19.6      4.3     ·       ·     3.9     ·
  Sun           Solar Wind             +16  5        34% → 18%     3.1      ·        ·     ·       ·     4.9     ·
  Demzo         Soul Siphon            +16  5        56% → 40%     3.8      ·        ·     ·       ·     3.8  19.7
  Skelly Belly  Bone Wall               -1  1          0% → 1%     5.0    2.2      0.4    8%       ·     9.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +44  6        56% → 13%     3.2   36.3     11.2   19%       ·     0.2      ·
  Witch         Ritual                 +43  6        79% → 36%     2.9      ·        ·     ·       ·       ·  -15.1
  God's Knight  God's Hand             +36  6        49% → 13%     3.8   29.4      7.7   65%     5.0       ·      ·
  Boar          Rage                   +35  6        81% → 46%     3.0   65.1     22.1   59%       ·     2.0   28.7
  Cat           Cat Leap               +21  6        65% → 44%     3.1    3.5      1.1   43%     2.2     1.3    2.7
  Fastboy       Speed of Sound         +18  7        56% → 39%     1.6   41.2     25.5   54%       ·       ·      ·
  Sun           Sunray                 +15  5        34% → 19%     2.4   40.9     17.4   89%       ·       ·      ·
  Hentopius     Tentacle Slap          +15  5        30% → 15%     2.9   27.4      9.3   64%       ·       ·      ·
  Skelly Belly  Requiem                 -2  1          0% → 2%     4.8   18.2      3.8   42%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +69  5         73% → 4%    30.5   10.9      0.4    2%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         64% → 1%    18.0   10.0      0.6    5%       ·       ·     ·
  Witch         Hex Bolt          +57  6         57% → 0%    57.0   65.0      1.1   11%       ·       ·     ·
  God's Knight  Sacred Sword      +39  6        68% → 29%    19.9   43.1      2.2   43%       ·       ·     ·
  Cat           Hairball          +35  6        50% → 15%    46.6   24.1      0.5    5%       ·       ·     ·
  Hentopius     Ink               +34  5         34% → 0%    68.1    8.8      0.1    5%       ·       ·     ·
  Demzo         Ember Toss        +34  6        52% → 18%    45.8   27.6      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +33  6         38% → 5%    30.2   15.7      0.5    5%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +16  4         16% → 0%    25.8    8.6      0.3    7%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +48  6        57% → 10%    18.7   23.6      1.3   15%       ·    13.7     ·
  Boar          Iron Hide              +44  7        73% → 28%     6.1      ·        ·     ·       ·       ·  66.3
  Cat           Yarnball               +34  6        50% → 16%    46.3   28.1      0.6    5%       ·       ·     ·
  Hentopius     Flick                  +33  5         34% → 1%     7.9   11.2      1.4     ·       ·     7.4     ·
  Sun           Solar Wind             +30  5         38% → 8%     4.7      ·        ·     ·       ·     8.5     ·
  Demzo         Soul Siphon            +28  6        52% → 24%     6.9      ·        ·     ·       ·     6.9  37.7
  God's Knight  Divine Aegis           +28  6        68% → 40%     5.5    4.6      0.8     ·       ·    11.3     ·
  Fastboy       Homing Ball            +21  6        64% → 43%     5.2   26.3      5.1   44%       ·       ·     ·
  Skelly Belly  Bone Wall              +16  4         16% → 0%     7.6    4.2      0.6   10%       ·    13.0     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +46  7        57% → 12%     5.8      ·        ·     ·       ·       ·  -32.3
  God's Knight  God's Hand             +44  6        68% → 24%     6.0   38.9      6.5   55%     6.3       ·      ·
  Demzo         Hellfire Firestorm     +43  6         52% → 9%     6.3   33.2      5.3   14%       ·     0.3      ·
  Boar          Rage                   +42  7        73% → 31%     5.0   75.8     15.1   33%       ·     3.6   35.6
  Cat           Cat Leap               +40  6        50% → 10%     8.3   12.6      1.5   53%     7.9     3.1    6.8
  Fastboy       Speed of Sound         +35  7        64% → 29%     2.9   54.3     18.8   40%       ·       ·      ·
  Sun           Sunray                 +31  7         38% → 6%     4.2   51.6     12.4   71%       ·       ·      ·
  Hentopius     Tentacle Slap          +25  6         34% → 9%     5.6   38.1      6.8   51%       ·       ·      ·
  Skelly Belly  Requiem                +10  5         16% → 6%     7.3   36.1      4.9   47%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +64  5         65% → 1%    29.9    4.1      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +57  5         67% → 9%    30.9   10.5      0.3    6%       ·       ·     ·
  Hentopius     Ink               +39  6        53% → 14%    79.8    7.8      0.1    5%       ·       ·     ·
  God's Knight  Sacred Sword      +34  5         38% → 4%    26.5   44.2      1.7   37%       ·       ·     ·
  Demzo         Ember Toss        +30  6        60% → 30%    55.5   14.6      0.3    2%       ·       ·     ·
  Cat           Hairball          +27  7        55% → 28%    56.8   12.0      0.2    2%       ·       ·     ·
  Sun           Solar Orb         +25  6        55% → 30%    33.5    8.7      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +24  6        35% → 11%    34.7    3.2      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +22  5         22% → 0%    75.6   50.8      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +59  5         67% → 8%     8.6    6.0      0.7   13%       ·    14.7     ·
  Hentopius     Flick                  +42  6        53% → 11%     8.9    9.7      1.1     ·       ·     8.3     ·
  Demzo         Soul Siphon            +40  6        60% → 20%     7.5      ·        ·     ·       ·     7.5  37.5
  Fastboy       Homing Ball            +33  7        65% → 33%     8.5   21.1      2.5   29%       ·       ·     ·
  Cat           Yarnball               +26  7        55% → 29%    56.6    7.9      0.1    1%       ·       ·     ·
  God's Knight  Divine Aegis           +26  5        38% → 12%     7.5    3.3      0.4     ·       ·    17.3     ·
  Sun           Solar Wind             +19  7        55% → 36%     5.2      ·        ·     ·       ·     9.4     ·
  Boar          Iron Hide              +16  5        35% → 19%     5.6      ·        ·     ·       ·       ·  62.1
  Witch         Summon Mr. Eyeball      +9  5        22% → 13%    24.9   15.0      0.6    8%       ·    17.7     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +52  6         55% → 3%     9.8   23.7      2.4   62%    13.8     3.1    6.2
  Fastboy       Speed of Sound         +46  6        65% → 19%     4.8   57.3     11.9   25%       ·       ·      ·
  Skelly Belly  Requiem                +44  6        67% → 23%     8.4   47.1      5.6   49%       ·       ·      ·
  Hentopius     Tentacle Slap          +37  6        53% → 16%     6.5   41.3      6.4   53%       ·       ·      ·
  Sun           Sunray                 +35  6        55% → 20%     4.8   62.3     12.9   59%       ·       ·      ·
  Demzo         Hellfire Firestorm     +33  6        60% → 27%     7.2   15.4      2.1    9%       ·     0.3      ·
  Witch         Ritual                 +17  5         22% → 5%     7.4      ·        ·     ·       ·       ·  -44.3
  Boar          Rage                    +3  5        35% → 33%     5.5   24.8      4.5    9%       ·     3.6   20.4
  God's Knight  God's Hand              +1  4        38% → 38%     6.5    5.5      0.8    6%     0.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +68  5         68% → 0%    68.0   74.3      1.1    9%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +54  5        68% → 13%    29.2    7.8      0.3    5%       ·       ·     ·
  Sun           Solar Orb         +31  6        71% → 41%    25.0    6.3      0.3    2%       ·       ·     ·
  Hentopius     Ink               +30  6        57% → 28%    80.4    9.4      0.1    5%       ·       ·     ·
  God's Knight  Sacred Sword      +28  5         33% → 5%    26.4   42.2      1.6   36%       ·       ·     ·
  Demzo         Ember Toss        +27  6        56% → 29%    52.4   10.4      0.2    2%       ·       ·     ·
  Fastboy       Dash Ball         +24  5         24% → 0%    31.9    2.6      0.1    1%       ·       ·     ·
  Cat           Hairball          +15  6        49% → 34%    54.7    5.6      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +14  5        26% → 12%    33.5    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +56  5        68% → 11%     8.1    5.7      0.7   12%       ·    13.9     ·
  Witch         Summon Mr. Eyeball     +46  7        68% → 21%    22.3   11.3      0.5    7%       ·    15.1     ·
  Demzo         Soul Siphon            +36  6        56% → 19%     6.4      ·        ·     ·       ·     6.4  33.1
  Hentopius     Flick                  +35  5        57% → 23%     8.8   14.1      1.6     ·       ·     8.2     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.4      ·        ·     ·       ·       ·  60.6
  God's Knight  Divine Aegis           +17  5        33% → 16%     7.6    1.8      0.2     ·       ·    17.8     ·
  Cat           Yarnball               +14  5        49% → 35%    54.6    6.2      0.1    1%       ·       ·     ·
  Sun           Solar Wind              +9  6        71% → 63%     4.0      ·        ·     ·       ·     6.5     ·
  Fastboy       Homing Ball             +9  6        24% → 15%     8.9   10.5      1.2   18%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +61  6         68% → 7%     6.8      ·        ·     ·       ·       ·  -40.9
  Sun           Sunray                 +52  6        71% → 19%     3.8   77.7     20.4   64%       ·       ·      ·
  Skelly Belly  Requiem                +43  7        68% → 25%     8.4   47.7      5.7   49%       ·       ·      ·
  Cat           Cat Leap               +40  6         49% → 9%     9.7   24.2      2.5   64%    14.0     2.2    4.6
  Demzo         Hellfire Firestorm     +28  6        56% → 28%     6.8   21.1      3.1   14%       ·     0.3      ·
  Hentopius     Tentacle Slap          +24  7        57% → 34%     6.2   36.6      5.9   50%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.5    8.6      1.6    4%       ·     4.2   18.0
  Fastboy       Speed of Sound          +7  4        24% → 17%     4.9   31.6      6.4   15%       ·       ·      ·
  God's Knight  God's Hand              -2  5        33% → 34%     6.2    1.4      0.2    2%     0.3       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +56  3         56% → 0%    57.3   67.5      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +52  3         52% → 0%    22.8    9.0      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +47  3         54% → 7%    29.1   11.0      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +36  3        47% → 11%    21.9   43.3      2.0   40%       ·       ·     ·
  Demzo         Ember Toss        +34  3        56% → 22%    44.5   23.7      0.5    5%       ·       ·     ·
  Hentopius     Ink               +33  3        44% → 10%    66.9   10.9      0.2    6%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +32  3         38% → 6%    25.7    8.7      0.3    7%       ·       ·     ·
  Cat           Hairball          +31  3        55% → 24%    45.1   20.3      0.5    4%       ·       ·     ·
  Sun           Solar Orb         +30  3        49% → 19%    26.8   15.8      0.6    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +39  3        56% → 17%    18.8   16.3      0.9   11%       ·    13.3     ·
  Skelly Belly  Bone Wall              +33  3         38% → 5%     7.3    4.5      0.6   11%       ·    12.7     ·
  Hentopius     Flick                  +32  3        44% → 12%     7.5   13.7      1.8     ·       ·     6.9     ·
  Demzo         Soul Siphon            +30  3        56% → 26%     6.2      ·        ·     ·       ·     6.2  32.0
  Boar          Iron Hide              +30  3        54% → 24%     5.3      ·        ·     ·       ·       ·  59.0
  Cat           Yarnball               +28  3        55% → 27%    44.8   21.0      0.5    4%       ·       ·     ·
  God's Knight  Divine Aegis           +26  3        47% → 20%     6.1    3.6      0.6     ·       ·    13.7     ·
  Fastboy       Homing Ball            +22  3        52% → 31%     6.5   20.4      3.2   32%       ·       ·     ·
  Sun           Solar Wind             +19  3        49% → 31%     4.3      ·        ·     ·       ·     7.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +42  3        56% → 15%     5.7      ·        ·     ·       ·       ·  -33.1
  Cat           Cat Leap               +38  3        55% → 17%     7.7   16.0      2.1   58%     9.5     2.4    5.1
  Demzo         Hellfire Firestorm     +37  3        56% → 19%     5.9   26.5      4.5   13%       ·     0.3      ·
  Sun           Sunray                 +33  3        49% → 16%     3.8   58.1     15.3   68%       ·       ·      ·
  Fastboy       Speed of Sound         +26  3        52% → 26%     3.6   46.1     13.0   28%       ·       ·      ·
  Hentopius     Tentacle Slap          +25  3        44% → 18%     5.3   35.9      6.7   53%       ·       ·      ·
  Skelly Belly  Requiem                +24  3        38% → 14%     7.2   37.3      5.2   47%       ·       ·      ·
  Boar          Rage                   +22  3        54% → 32%     4.7   43.6      9.2   19%       ·     3.4   25.7
  God's Knight  God's Hand             +20  3        47% → 27%     5.6   18.8      3.3   28%     3.1       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +57     +22      +68  +56
  Fastboy · Dash Ball (Q)             +56     +63     +64      +24  +52
  Boar · Mud Throw (Q)                +81     +69     +24      +14  +47
  Witch · Ritual (E)                  +43     +46     +17      +61  +42
  Witch · Summon Mr. Eyeball (W)      +54     +48      +9      +46  +39
  Cat · Cat Leap (E)                  +21     +40     +52      +40  +38
  Demzo · Hellfire Firestorm (E)      +44     +43     +33      +28  +37
  God's Knight · Sacred Sword (Q)     +44     +39     +34      +28  +36
  Demzo · Ember Toss (Q)              +45     +34     +30      +27  +34
  Sun · Sunray (E)                    +15     +31     +35      +52  +33
  Hentopius · Ink (Q)                 +30     +34     +39      +30  +33
  Skelly Belly · Bone Wall (W)         -1     +16     +59      +56  +33
  Hentopius · Flick (W)               +19     +33     +42      +35  +32
  Skelly Belly · Skeleton Ball (Q)     +0     +16     +57      +54  +32
  Cat · Hairball (Q)                  +48     +35     +27      +15  +31
  Sun · Solar Orb (Q)                 +34     +33     +25      +31  +30
  Demzo · Soul Siphon (W)             +16     +28     +40      +36  +30
  Boar · Iron Hide (W)                +41     +44     +16      +17  +30
  Cat · Yarnball (W)                  +39     +34     +26      +14  +28
  God's Knight · Divine Aegis (W)     +35     +28     +26      +17  +26
  Fastboy · Speed of Sound (E)        +18     +35     +46       +7  +26
  Hentopius · Tentacle Slap (E)       +15     +25     +37      +24  +25
  Skelly Belly · Requiem (E)           -2     +10     +44      +43  +24
  Boar · Rage (E)                     +35     +42      +3       +8  +22
  Fastboy · Homing Ball (W)           +24     +21     +33       +9  +22
  God's Knight · God's Hand (E)       +36     +44      +1       -2  +20
  Sun · Solar Wind (W)                +16     +30     +19       +9  +19

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    8.3    11.3    17.3     17.8  13.7
  Witch · Summon Mr. Eyeball (W)     6.7    13.7    17.7     15.1  13.3
  Skelly Belly · Bone Wall (W)       9.4    13.0    14.7     13.9  12.7
  Sun · Solar Wind (W)               4.9     8.5     9.4      6.5   7.3
  Hentopius · Flick (W)              3.9     7.4     8.3      8.2   6.9
  Demzo · Soul Siphon (W)            3.8     6.9     7.5      6.4   6.2
  Boar · Rage (E)                    2.0     3.6     3.6      4.2   3.4
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     0.2     0.3     0.3      0.3   0.3

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    21.9   81.6      3.7   30%       ·       ·     ·
  God's Knight  Sacred Sword      +60  6         61% → 1%    16.2   54.8      3.4   44%       ·       ·     ·
  Hentopius     Ink               +51  6         51% → 0%    36.5   25.4      0.7   18%       ·       ·     ·
  Demzo         Ember Toss        +50  6         57% → 8%    19.1   45.2      2.4   22%       ·       ·     ·
  Boar          Mud Throw         +45  6         45% → 0%    16.3   22.6      1.4   10%       ·       ·     ·
  Cat           Hairball          +38  6        61% → 24%    19.4   42.9      2.2   20%       ·       ·     ·
  Sun           Solar Orb         +38  5         40% → 3%    15.3   25.6      1.7   17%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.7   12.8      1.7   14%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +15  4         20% → 5%    17.5    9.8      0.6   11%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +45  6        61% → 16%     3.4    7.7      2.3     ·       ·     5.7     ·
  Cat           Yarnball               +36  7        61% → 25%    28.4   39.4      1.4   11%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +33  6        79% → 46%     6.0   11.1      1.8   23%       ·     4.2     ·
  Sun           Solar Wind             +24  6        40% → 16%     3.4      ·        ·     ·       ·     5.1     ·
  Boar          Iron Hide              +24  6        45% → 21%     5.0      ·        ·     ·       ·       ·  57.5
  Skelly Belly  Bone Wall              +20  5         20% → 0%     5.3    4.7      0.9   15%       ·     9.2     ·
  Hentopius     Flick                  +15  6        51% → 36%     5.0   28.1      5.6     ·       ·     4.3     ·
  Fastboy       Homing Ball            +11  5        35% → 24%     3.1   14.2      4.5   37%       ·       ·     ·
  Demzo         Soul Siphon             +9  4        57% → 49%     1.2      ·        ·     ·       ·     1.2   8.6

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +61  5        79% → 18%     2.7      ·        ·     ·       ·       ·  -12.5
  Demzo         Hellfire Firestorm     +55  6         57% → 3%     3.7   37.3     10.1   24%       ·     0.4      ·
  Cat           Cat Leap               +37  6        61% → 24%     3.5    2.1      0.6   25%     1.4     1.2    3.1
  Sun           Sunray                 +33  6         40% → 7%     2.9   51.5     18.0   82%       ·       ·      ·
  God's Knight  God's Hand             +33  6        61% → 29%     5.1   22.6      4.4   36%     4.0       ·      ·
  Skelly Belly  Requiem                +15  4         20% → 5%     4.8   32.0      6.6   53%       ·       ·      ·
  Fastboy       Speed of Sound         +11  7        35% → 24%     1.9   45.1     23.4   61%       ·       ·      ·
  Boar          Rage                    +8  7        45% → 38%     3.9   50.3     12.9   46%       ·     2.7   44.2
  Hentopius     Tentacle Slap           +4  6        51% → 48%     2.2   20.3      9.2   72%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +93  3         96% → 3%    38.9   78.7      2.0   18%       ·       ·     ·
  Fastboy       Dash Ball         +54  6         54% → 0%    13.9    2.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +43  6         47% → 4%    22.4    8.2      0.4    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +37  5        48% → 11%    25.7    7.3      0.3    6%       ·       ·     ·
  Demzo         Ember Toss        +33  6        54% → 21%    33.3   26.2      0.8    7%       ·       ·     ·
  Sun           Solar Orb         +29  6         36% → 8%    25.3    7.8      0.3    3%       ·       ·     ·
  God's Knight  Sacred Sword      +27  7        46% → 19%    23.6   28.6      1.2   22%       ·       ·     ·
  Hentopius     Ink               +18  6        33% → 15%    61.8    8.2      0.1    5%       ·       ·     ·
  Cat           Hairball          +15  6        38% → 23%    36.7   24.0      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +52  6        96% → 44%    13.5   21.4      1.6   17%       ·     8.0     ·
  Skelly Belly  Bone Wall              +47  6         48% → 1%     7.7    8.4      1.1   19%       ·    11.3     ·
  God's Knight  Divine Aegis           +36  5        46% → 10%     6.1   10.1      1.7     ·       ·    11.9     ·
  Demzo         Soul Siphon            +31  6        54% → 23%     3.6      ·        ·     ·       ·     3.6  20.1
  Cat           Yarnball               +27  6        38% → 11%    50.0   18.8      0.4    3%       ·       ·     ·
  Hentopius     Flick                  +24  6         33% → 9%     8.3   22.9      2.8     ·       ·     7.6     ·
  Boar          Iron Hide              +23  5        47% → 24%     5.4      ·        ·     ·       ·       ·  59.4
  Sun           Solar Wind             +17  6        36% → 19%     5.2      ·        ·     ·       ·     8.4     ·
  Fastboy       Homing Ball            +13  7        54% → 41%     6.0   17.0      2.8   25%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +84  4        96% → 11%     4.7      ·        ·     ·       ·       ·  -25.6
  Fastboy       Speed of Sound         +48  6         54% → 6%     3.6   61.6     17.0   46%       ·       ·      ·
  Demzo         Hellfire Firestorm     +39  6        54% → 14%     6.8   23.9      3.5   13%       ·     0.7      ·
  Skelly Belly  Requiem                +37  6        48% → 11%     7.3   51.3      7.0   56%       ·       ·      ·
  Cat           Cat Leap               +34  6         38% → 4%     8.7    9.6      1.1   39%     6.0     2.9    8.0
  Sun           Sunray                 +31  6         36% → 5%     4.8   54.5     11.3   65%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  6        33% → 11%     4.2   27.5      6.6   60%       ·       ·      ·
  Boar          Rage                   +18  7        47% → 29%     5.3   53.4     10.0   30%       ·     3.9   32.9
  God's Knight  God's Hand             +14  6        46% → 31%     7.5   23.0      3.1   25%     3.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +68  5        84% → 17%    28.3    6.1      0.2    5%       ·       ·     ·
  Witch         Hex Bolt          +38  5         38% → 0%    69.5   60.5      0.9    7%       ·       ·     ·
  Fastboy       Dash Ball         +34  6         38% → 4%    23.1    0.6      0.0    0%       ·       ·     ·
  Boar          Mud Throw         +28  6        44% → 16%    23.5    0.6      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +24  6        46% → 23%    24.4   19.9      0.8   18%       ·       ·     ·
  Cat           Hairball          +15  6        43% → 28%    44.4    6.6      0.1    1%       ·       ·     ·
  Hentopius     Ink               +13  7        53% → 41%    71.3    5.8      0.1    4%       ·       ·     ·
  Sun           Solar Orb          +6  6        56% → 49%    30.8    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -4  5        49% → 53%    39.8    3.2      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +68  5        84% → 17%     8.2   11.3      1.4   25%       ·    12.0     ·
  God's Knight  Divine Aegis           +34  6        46% → 12%     7.2    8.0      1.1     ·       ·    14.9     ·
  Demzo         Soul Siphon            +30  6        49% → 19%     4.3      ·        ·     ·       ·     4.3  18.3
  Hentopius     Flick                  +29  7        53% → 24%     9.1   18.6      2.0     ·       ·     9.1     ·
  Boar          Iron Hide              +25  6        44% → 19%     4.4      ·        ·     ·       ·       ·  49.0
  Cat           Yarnball               +21  5        43% → 22%    55.8    4.9      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +20  6        38% → 18%    25.1   12.2      0.5    7%       ·    16.7     ·
  Sun           Solar Wind             +18  6        56% → 38%     5.6      ·        ·     ·       ·    10.9     ·
  Fastboy       Homing Ball             +9  5        38% → 29%     9.1   13.3      1.5   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Skelly Belly  Requiem                +56  6        84% → 29%     7.8   59.3      7.6   61%       ·       ·      ·
  Sun           Sunray                 +44  6        56% → 12%     5.4   61.4     11.3   48%       ·       ·      ·
  Cat           Cat Leap               +38  6         43% → 4%    10.4   21.3      2.0   53%    12.2     2.0    6.0
  Witch         Ritual                 +36  5         38% → 1%     7.7      ·        ·     ·       ·       ·  -46.7
  Demzo         Hellfire Firestorm     +36  5        49% → 13%     7.5   18.1      2.4   10%       ·     0.5      ·
  Hentopius     Tentacle Slap          +34  7        53% → 19%     4.9   28.3      5.8   55%       ·       ·      ·
  Fastboy       Speed of Sound         +32  5         38% → 6%     5.2   48.8      9.4   24%       ·       ·      ·
  God's Knight  God's Hand             +14  7        46% → 32%     7.7   11.6      1.5   12%     2.1       ·      ·
  Boar          Rage                   +12  6        44% → 32%     5.5   25.7      4.6   15%       ·     3.7   22.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +48  5        75% → 27%    27.0    5.6      0.2    4%       ·       ·     ·
  Cat           Hairball          +31  5        64% → 33%    44.8    6.2      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +29  5         29% → 0%    72.4   56.4      0.8    6%       ·       ·     ·
  Fastboy       Dash Ball         +26  5         34% → 8%    23.9    1.5      0.1    0%       ·       ·     ·
  Demzo         Ember Toss        +22  6        74% → 53%    40.6    3.9      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +14  4         23% → 9%    24.0   18.7      0.8   18%       ·       ·     ·
  Sun           Solar Orb         +11  7        70% → 59%    29.1    0.6      0.0    0%       ·       ·     ·
  Hentopius     Ink                +8  5        53% → 45%    71.6    5.0      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +5  5        28% → 23%    23.2    0.4      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +54  6        75% → 21%     7.8    9.1      1.2   21%       ·    11.7     ·
  Demzo         Soul Siphon            +49  6        74% → 25%     4.6      ·        ·     ·       ·     4.6  19.4
  Hentopius     Flick                  +31  6        53% → 22%     9.2   12.9      1.4     ·       ·     9.5     ·
  Cat           Yarnball               +28  5        64% → 36%    55.0    4.3      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +26  5         29% → 3%    26.1   10.4      0.4    6%       ·    18.2     ·
  Boar          Iron Hide              +25  5         28% → 3%     4.4      ·        ·     ·       ·       ·  49.1
  Sun           Solar Wind             +18  5        70% → 53%     5.2      ·        ·     ·       ·     9.8     ·
  God's Knight  Divine Aegis           +12  4        23% → 11%     7.3    3.1      0.4     ·       ·    15.7     ·
  Fastboy       Homing Ball             +5  6        34% → 29%     9.5    8.7      0.9   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +51  5        64% → 13%    10.0   25.1      2.5   60%    14.5     1.3    5.5
  Sun           Sunray                 +49  6        70% → 21%     5.1   66.7     13.0   42%       ·       ·      ·
  Demzo         Hellfire Firestorm     +49  5        74% → 26%     7.7   18.7      2.4    9%       ·     0.5      ·
  Skelly Belly  Requiem                +40  6        75% → 35%     7.6   58.8      7.7   57%       ·       ·      ·
  Witch         Ritual                 +24  5         29% → 4%     8.0      ·        ·     ·       ·       ·  -47.9
  Hentopius     Tentacle Slap          +23  7        53% → 30%     3.9   23.6      6.0   57%       ·       ·      ·
  Fastboy       Speed of Sound         +23  6        34% → 12%     5.3   39.1      7.3   17%       ·       ·      ·
  Boar          Rage                    -5  5        28% → 33%     5.4    6.2      1.1    5%       ·     4.2   14.7
  God's Knight  God's Hand              -6  5        23% → 29%     7.5    0.1      0.0    0%    <0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +60  3         60% → 1%    50.7   69.3      1.4   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +42  3        57% → 15%    24.6    7.2      0.3    6%       ·       ·     ·
  Fastboy       Dash Ball         +37  3         40% → 3%    17.1    4.3      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +31  3        44% → 13%    22.1   30.5      1.4   24%       ·       ·     ·
  Boar          Mud Throw         +30  3        41% → 11%    21.4    7.9      0.4    3%       ·       ·     ·
  Demzo         Ember Toss        +25  3        59% → 33%    33.2   19.6      0.6    5%       ·       ·     ·
  Cat           Hairball          +25  3        51% → 27%    36.3   19.9      0.5    5%       ·       ·     ·
  Hentopius     Ink               +22  3        48% → 25%    60.3   11.1      0.2    6%       ·       ·     ·
  Sun           Solar Orb         +21  3        50% → 30%    25.1    8.6      0.3    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +47  3        57% → 10%     7.3    8.4      1.2   20%       ·    11.1     ·
  Witch         Summon Mr. Eyeball     +33  3        60% → 28%    17.7   13.8      0.8   10%       ·    11.8     ·
  God's Knight  Divine Aegis           +32  3        44% → 12%     6.0    7.2      1.2     ·       ·    12.1     ·
  Demzo         Soul Siphon            +30  3        59% → 29%     3.5      ·        ·     ·       ·     3.5  16.6
  Cat           Yarnball               +28  3        51% → 23%    47.3   16.9      0.4    3%       ·       ·     ·
  Hentopius     Flick                  +25  3        48% → 23%     7.9   20.6      2.6     ·       ·     7.6     ·
  Boar          Iron Hide              +24  3        41% → 17%     4.8      ·        ·     ·       ·       ·  53.8
  Sun           Solar Wind             +19  3        50% → 32%     4.8      ·        ·     ·       ·     8.6     ·
  Fastboy       Homing Ball            +10  3        40% → 31%     6.9   13.3      1.9   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +52  3         60% → 9%     5.7      ·        ·     ·       ·       ·  -33.2
  Demzo         Hellfire Firestorm     +45  3        59% → 14%     6.4   24.5      3.8   13%       ·     0.5      ·
  Cat           Cat Leap               +40  3        51% → 11%     8.2   14.5      1.8   48%     8.5     1.8    5.7
  Sun           Sunray                 +39  3        50% → 11%     4.6   58.5     12.8   56%       ·       ·      ·
  Skelly Belly  Requiem                +37  3        57% → 20%     6.9   50.3      7.3   57%       ·       ·      ·
  Fastboy       Speed of Sound         +28  3        40% → 12%     4.0   48.7     12.1   31%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  3        48% → 27%     3.8   24.9      6.6   60%       ·       ·      ·
  God's Knight  God's Hand             +14  3        44% → 30%     7.0   14.3      2.1   17%     2.5       ·      ·
  Boar          Rage                    +8  3        41% → 33%     5.0   33.9      6.7   22%       ·     3.6   28.7

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +93     +38      +29  +60
  Witch · Ritual (E)                  +61     +84     +36      +24  +52
  Skelly Belly · Bone Wall (W)        +20     +47     +68      +54  +47
  Demzo · Hellfire Firestorm (E)      +55     +39     +36      +49  +45
  Skelly Belly · Skeleton Ball (Q)    +15     +37     +68      +48  +42
  Cat · Cat Leap (E)                  +37     +34     +38      +51  +40
  Sun · Sunray (E)                    +33     +31     +44      +49  +39
  Fastboy · Dash Ball (Q)             +35     +54     +34      +26  +37
  Skelly Belly · Requiem (E)          +15     +37     +56      +40  +37
  Witch · Summon Mr. Eyeball (W)      +33     +52     +20      +26  +33
  God's Knight · Divine Aegis (W)     +45     +36     +34      +12  +32
  God's Knight · Sacred Sword (Q)     +60     +27     +24      +14  +31
  Boar · Mud Throw (Q)                +45     +43     +28       +5  +30
  Demzo · Soul Siphon (W)              +9     +31     +30      +49  +30
  Fastboy · Speed of Sound (E)        +11     +48     +32      +23  +28
  Cat · Yarnball (W)                  +36     +27     +21      +28  +28
  Demzo · Ember Toss (Q)              +50     +33      -4      +22  +25
  Cat · Hairball (Q)                  +38     +15     +15      +31  +25
  Hentopius · Flick (W)               +15     +24     +29      +31  +25
  Boar · Iron Hide (W)                +24     +23     +25      +25  +24
  Hentopius · Ink (Q)                 +51     +18     +13       +8  +22
  Sun · Solar Orb (Q)                 +38     +29      +6      +11  +21
  Hentopius · Tentacle Slap (E)        +4     +21     +34      +23  +21
  Sun · Solar Wind (W)                +24     +17     +18      +18  +19
  God's Knight · God's Hand (E)       +33     +14     +14       -6  +14
  Fastboy · Homing Ball (W)           +11     +13      +9       +5  +10
  Boar · Rage (E)                      +8     +18     +12       -5   +8

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    5.7    11.9    14.9     15.7  12.1
  Witch · Summon Mr. Eyeball (W)     4.2     8.0    16.7     18.2  11.8
  Skelly Belly · Bone Wall (W)       9.2    11.3    12.0     11.7  11.1
  Sun · Solar Wind (W)               5.1     8.4    10.9      9.8   8.6
  Hentopius · Flick (W)              4.3     7.6     9.1      9.5   7.6
  Boar · Rage (E)                    2.7     3.9     3.7      4.2   3.6
  Demzo · Soul Siphon (W)            1.2     3.6     4.3      4.6   3.5
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     0.4     0.7     0.5      0.5   0.5

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1336.8s.
```

## Round 9 — A clash cracks the Skeleton Ball open, Sunray ramps per target, 2–3 bounces off anything but a back wall

Ninth pass, in three parts:

1. **A clash cracks the Skeleton Ball open** (render only). Only its mini skeleton flies the knock-back arc,
   then touches down on the turf.
2. **Sunray ramps per target.** Each target the beam strikes counts its own ticks. The beam no longer counts
   every tick of the cast.
3. **The bounce split.** A back-wall shatter's skull keeps 4–5. Every knock-back and every kill / crumble
   skull now bounces 2–3. Every render arc peaks in proportion to its length.

One constant pair was added: `SKELLY_NON_BACKWALL_BOUNCE_MIN = 2.0` and `SKELLY_NON_BACKWALL_BOUNCE_MAX = 3.0`.
No tuning value changed. `SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX` stays 4–5, now for the back-wall
shatter's skull only. Sunray's `SUNRAY_TICK_DAMAGE` (3), `SUNRAY_TICK_DAMAGE_INCREMENT` (1),
`SUNRAY_TICK_SEC` (0.25) and `SUNRAY_DURATION_SEC` (3.0) stay. The render-only constants are in
`src/scene/skeletonBallVisuals.ts`.

Both skill runs use the same settings as above:

- **Before:** the round-8 after run.
- **After:** the finished round-9 tree, run from a frozen copy of it (so later edits to the working tree
  could not reach the run). The run started at 08:30 and took 1,321.3 s.

`trainedWeights.json` was not retrained.

### Checks

| Command | Result |
| --- | --- |
| `npm test` | 30/30 PASS (3 new suites, 6 changed; below) |
| `npx tsc -b` | exit 0, no errors |
| `npm run build` | exit 0 (only Vite's existing >500 kB chunk-size notice) |
| `npm run lint` | exit 0; 29 warnings, 0 errors (the same warnings as round 8) |
| `npm run skills` | exit 0, seed 1, tables below |

### Unit tests (new and changed suites)

| Suite | Result |
| --- | --- |
| Skeleton Ball: straight throw, hit / clash / side wall knocked back 2-3 into its Skeleton, back-wall shatter (skull bounce 4-5), Flick & Aegis returns | PASS (hit 5dmg, knocked back 2.63 -> +1 skel @z=-3.10; clash: shot unimpeded, ball back 2.63, skel spared then killed by 2nd; side wall: back 2.63 -> +1 skel @x=4.64; back wall shatter 0 skel, skull bounced 4.63, -1.99 across; aegis: returned intact (0 dmg, owner 1, skeletonTeam 0), skel team 0; flick: no pop, back 5dmg to Skelly, knocked back toward Hentopius, skel team 0) |
| Skeleton Ball visuals: roll, rider, knock-back arc & drop-off are renderer-only (sim bit-identical with and without them) | PASS (1800 frames bit-identical with/without (16 balls: 9 knocked back, 9 burst, 7 shattered, 2 reflected), never written; rolled 1.55rad over 0.60u; flick: roll & rider reversed, team colors kept; hit -> knocked back on a 0.79u arc (20 frames) -> burst, skel live; back wall -> shatter; drop-off 0.28s from 0.75u up; no visual fields in sim state (knock-backs included), reset clears; knocked back on its first tick: picked up on its arc) |
| Crumble skull bounce: seeded 2-3 units back toward his side, up to 2 across, clamped, no revive/burn in flight, lifespan after, cap, same-seed replays | PASS (30 seeds x 2 sides: 2.01..2.92 back toward his side, up to 2 across, mirrored; clamped at his baseline; air+bury: no revive/burn, lifespan after; cap enforced; same seed bit-identical (fresh/reset/snapshot, 5 crumbles), other seed differs) |
| Skeleton Ball knock-back: hit / Bone Wall / Mr. Eyeball / side wall / clash land at once, 2-3 back (seeded, its lane, baselines), inert in the air, its Skeleton on landing; Wind / Siphon / Flick / Aegis / back wall unchanged; reset / KO; same-seed replays | PASS (bone wall: 7 at once (Ink 2), back 2.63; eyeball: back 2.63; ball-vs-ball clash: both back (2.57 / -2.36), one Skeleton each; inert in the air: wall under it, shot through it, Flick and Aegis over it -> same landing, nothing touched; no slot in the air (10 spawned meanwhile), cap on landing; 30 seeds: 2.01..2.92 back down its lane, repeatable; held at either baseline, lane guard; Solar Wind / Soul Siphon: burst on the spot; reset / KO clear it, KO-ing hit: none; same seed bit-identical (fresh/reset/snapshot, 6 landed), other seed differs) |
| Every Skull Marker drop bounces: kill (ball / eyeball / slap), crumble, far & reflected own-wall shatter through one seeded bounce, 2-3 back (shatters 4-5 in), up to 2 across (reflected off the side limit, distance independent of it), no revive/burn in flight, lifespan after, cap, same-seed replays & snapshots; heaven exits draw nothing; knock-back straight; render arc proportional & read-only | PASS (one bounce, exact: ball 2.85/+0.04, eyeball 2.60/-0.21, slap 3.00/-0.89, crumble 2.84/-1.36, far wall 4.04/+1.66, own wall 4.06/+1.66; seed 9: 5 lanes land on z=-3.80, all 1.40 across, the side one reflected to x=3.68; side limit: 18/40 side-lane overshoots reflected back in, never flat; 40 seeds: across -1.99..1.99, along 4.01..4.96; same seed bit-identical (fresh/reset/snapshot, 6 deaths + 4 shatters), launchX in snapshots (older: x), other seed differs; kill skull: no revive/burn in the air or burying, lifespan after, cap; zero flight buries at once; heaven (W, Requiem pop, second life, Aegis, far baseline): no skull, no draw; knock-back: straight down its lane on one draw, landing draws nothing; render arc: take-off -> landing over 28 frames, scatter included, peak 1.23 over 4.11, read-only; kill hop peak 0.85 over 2.85 < ricochet 1.23, a baseline-held 0.4 hop 0.20) |
| Back-to-back deterministic replay consistency (fresh vs reset) | PASS (16 matchups (14400 frames, 6727 active SkillEntity frames) bit-identical) |
| Skeleton Ball clash visuals: cracked open where it clashed, only its mini skeleton flies the 2-3 arc (team colors, posed), touches down on the turf (no rider drop); other knock-backs intact; ball vs ball, mid-flight, reset / KO / time-up clean; read-only (AI replays bit-identical) | PASS (clash: cracked at (0.00, 1.34), only its skeleton flew 18 frames up to 0.79 over 2.63, touched down from 0 (not 0.75) in 0.18s; pose: pop 1.03 in 0.07s, pitch -0.7 -> 0.42, flailing & kicking; touchdown squash 0.74 over 0.18s; intact (bones + 0.75u drop-off): hit 0.79, bone_wall 0.79, winion 0.79, side_wall 0.79; back wall dissolves; ball vs ball: 2 cracks (z 0.44 / -0.44), 2 skeletons in their own colors up to 0.77 / 0.71; mid-flight / first-tick clash: flying skeleton from the first frame; reset / KO / time-up: no clash visual left (epoch bumped); 5131 AI frames bit-identical with/without (23 clash cracks, both sides at once in a match)) |
| Sunray per-target ramp: empty court never ramps, base on each target's first tick then +1 a tick on it, warrior / Mr. Eyeball / Bone Wall isolated both ways, 2 walls / 2 eyes apart, Ink, cleared on end / cancel / interrupt / death / break / expiry / KO / reset, snapshots (protocol 8), replays | PASS (empty court: 4 ticks ramp nothing, then 3,4,5,6,7,8,9,10; same warrior: 3,4,5,6,7,8,9,10,11,12,13,14; warrior 3,4,5 -> eye 3,4,5 -> her 6; eye 3,4,5,6 -> her 3; inked wall 5,6,4 (break) -> him 3; him 3,4,5 -> wall 3,4; 2 walls: A3 A4 B3 B4 B5 A5; 2 eyes: apart; cleared: cast end / cancel / interrupt / death / break / expiry / KO / reset; snapshots carry it (older: none), protocol 8; 4731 AI frames bit-identical fresh/reset (ramps up to 8 on a warrior, 3 on a guard); AI wall estimate from its own stacks) |
| Bounce arcs: one proportional peak (~0.3 x ground) for knock-backs, clash flights and skulls, 2-3 hops under 4-5 ricochets, clamped short hops | PASS (peaks: 2-3 hops 0.60-0.90, 4-5 ricochets 1.20-1.50, a 0.4 baseline hop 0.20; one arc for ball / clash skeleton / skull) |

- **New (the last three rows):**
  - the clash render, against the live sim, with every visual decision in pure helpers;
  - the Sunray ramp, tick by tick, on the warrior, Mr. Eyeball and Bone Walls, including every clear, the
    snapshots and AI replays;
  - one proportional arc for every bounce.
- **Renamed (four rows):** their names printed one 4-5 range for every bounce. They now print 2-3 for a
  knock-back or a kill / crumble skull and 4-5 for a back-wall shatter, read from the constants.
- **Moved to the new range, same output:** the checks in every other suite that read the old shared range
  now read the range for their bounce. `SKELLY_NON_BACKWALL_BOUNCE_*` covers a knock-back and a kill /
  crumble skull, and `SKELLY_BALL_BACKWALL_SKULL_BOUNCE_*` covers a back-wall shatter.
- **AI matches:** two suites play AI matches and land differently under the shorter bounces, still passing:
  - the Skeleton Ball visuals match: 16 balls, 9 knocked back, 9 burst, 7 shattered, 2 reflected (round 8: 14 balls, 9 knocked back, 9 burst,
    5 shattered, 1 reflected);
  - the deterministic replay: 6,727 active SkillEntity frames (was 6,845).
- **Unchanged:** the other 21 suites print exactly what they printed in round 8.

**Browser smoke:** two AI vs AI matches ran on the Vite dev server in headless Chrome, clicked through with real
(trusted) mouse events. Skelly Belly vs Skelly Belly ran for 300 s (9 rematches). Sun vs Skelly Belly ran
until Sun had cast Sunray 3 times (31 s). After every drawn frame the script read the live sim, the ball
tracker and the drawn meshes, and compared them with the app's own helpers.

- **Console:** zero errors or exceptions in either run. The only entries were Vite's two connect lines and
  three.js's `THREE.Clock` deprecation warning, on the menu.
- **Clashes:** 8, 3 of them ball vs ball.
  - Each cracked open where it was stopped: the crack burst sat there, in its team's colors.
  - The ball was hidden while only its skeleton flew, ringed and shadowed, at exactly `bounceArcLift`.
  - All 8 touched down from lift 0.00 with the clash landing. None used the 0.75 rider drop.
- **Other knock-backs:** 3 (two off a Bone Wall, one off a hit). Each flew the ball whole with its rider and
  landed with the 0.75 rider drop-off. Knock-backs went 2.07–2.77.
- **Skulls:** 30, and every arc peaked at exactly 0.30 × its ground length.
  - 10 kill hops landed 2.04–2.98 back toward their owner, peaking 0.62–1.06.
  - 20 back-wall ricochets landed 4.05–4.99 in from the wall, peaking 1.12–1.43.
  - 732 drawn-skull checks put the skull exactly where `skullArcPose` does.
- **Sunray:** 3 casts, of 8, 3 and 11 ticks.
  - The warrior's stacks reached 3, 1 and 6, and a Bone Wall's reached 3 (twice).
  - The stacks never summed above the ticks so far, no stack showed on anything else, and every stack was 0
    once its cast ended.
  - Every single-tick step seen dealt base + stacks: 6 of 6 (3, 3, 4, 5, 5, 6).
- **Frames:** the crops show the crack (shards and the two shell halves at the impact point, the skeletons
  flying off over their team rings), the flight and the touchdown puff. The Sunray frames show the beam
  running clean to its target.

### What changed

**1. A clash cracks the ball open (render only).** A Skeleton Ball stopped by a clash (`cause === 'clash'`)
cracks open where it was stopped, instead of flying its knock-back intact. Only its mini skeleton flies the
arc.

- **The crack** (`SkeletonBallLayer`), all fading in place over `CLASH_CRACK_SEC` (0.45 s):
  - bone shards and dust;
  - the bubble shell splitting into two halves, flung apart across the ball's line;
  - a quick flare in its team's glow;
  - team-tinted flecks.
- **The flight:**
  - the shared mini skeleton model, in its `skeletonTeam` colors, on the same arc the ball would have
    flown;
  - a shadow on the turf below it, ringed in its team's color;
  - posed by `flyingSkeletonPose`:
    - it pops out at once (a small overshoot to full size within `CLASH_POP_SEC`, 0.07 s);
    - it is thrown back on launch and pitches forward to land;
    - its arms splay and flail, and its legs kick out of step and tuck at the top;
    - a twist unwinds before it lands;
    - Less Animation keeps the pitch and a still splay.
  - A 2–3 knock-back flies about 13–20 frames (the suite's: 18 frames up to 0.79 over 2.63).
- **The landing** (`SkellyLayer`): no `RIDER_DROP_SEC` drop from the ball's top (about 0.75 up). The Skeleton
  starts on the turf where its flying skeleton came down. `clashLandingFrame` squashes it in a dust puff and
  rebounds it into its run over `CLASH_LAND_SEC` (0.18 s), ending exactly on the Skeleton's own pose.
- **Every case:**
  - ball vs ball: both balls crack and fly, keyed by their ids;
  - a clash first seen mid-flight or on its first tick goes straight into the flying state, its crack clock
    read from the sim;
  - a reset (the tracker's epoch moves on), a KO or the time running out drops every clash visual at once,
    with no dissolve and no landing.
- **Other knock-backs** (hit, Bone Wall, Mr. Eyeball, side wall) and the back-wall dissolve are drawn as
  before.
- **Pure helpers in `skeletonBallVisuals.ts`.** The tracker's `SkeletonBallVisual` gained render-only
  fields: `clash`, `crackX` / `crackZ`, `crackAge`, `airP` and `arcDist`. The layers ask small pure helpers
  what to draw, and the tests ask the same ones:
  - `skeletonBallLook`: the ball, or the flying skeleton;
  - `skeletonBallExitFx`: bone shards, the rider burst, or the landing dust;
  - `keepSkeletonBallDrawn`;
  - `skeletonLandingStart`: where and how the Skeleton's landing starts;
  - `flyingSkeletonPose` and `clashLandingFrame`.
- **Read-only:** no new sim field. The tracker only reads the sim's tick, projectiles, skeletons,
  `skellyBounces` and match status. AI matches play bit-identical with and without it.

**2. Sunray ramps per target.** Before this round, Sun's `sunrayTicks` counted every tick of the cast. Tick
*k* dealt 3 + *k* to whatever it struck, so ticks on empty court, a Bone Wall or Mr. Eyeball still ramped
the next hit on the warrior.

- **The rule now.** Each target carries its own `sunrayStacks`: the warrior (`FighterCoreState`), each
  `BoneWall` and each `Winion`. A tick deals `sunrayTickDamage(stacks)` to the target it strikes, then adds
  one to that target's stacks. `sunrayTickDamage(stacks)` is `SUNRAY_TICK_DAMAGE + stacks ×
  SUNRAY_TICK_DAMAGE_INCREMENT`, in `sunray.ts`. So a target takes 3 on its first tick and +1 for each tick
  on it after: up to 14 on a full 12-tick cast, the same cap as before.
- **Nothing ramps:**
  - an empty-court tick;
  - the beam's slide off a blocker;
  - a tick blocked by a Divine Aegis or a Flick, or dodged (invulnerable);
  - a Demzo gulp.
- **Isolation.** Two walls, or two Mr. Eyeballs, ramp apart. Moving the beam to another target never moves
  a stack.
- **Unchanged:**
  - Ink still adds on top (the warrior's `lingering` hit, a wall's `boneWallHitDamage`);
  - breaks work as before;
  - a Mr. Eyeball (1 HP) still dies to its first, base tick.
- **Clears.** There is no decay timer. The warrior's stack holds while a guard blocks the beam, and every
  stack clears:
  - when the cast ends, is cancelled or is cut (`clearSunrayStacks`: the foe warrior, its Winions and its
    walls);
  - when that target dies, breaks or expires (a new one starts at 0);
  - on a KO or the time running out (`emitKo`);
  - on a reset.
- **AI.** `sunrayBlockerWillExpireBeforeBreak` (`tactics.ts`) now estimates a wall's break from that
  wall's own stacks, not from the beam's tick count.
- **Network.** Snapshots carry `sunrayStacks` on fighters, Winions and walls, and an older snapshot without
  it reads 0. `NET_PROTOCOL_VERSION` went 7 → 8. Sun's `sunrayTicks` is gone.

**3. Two bounce ranges, proportional arcs.**

- **`SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX` (4.0–5.0)** now covers only the skull a Skeleton Ball leaves
  when it shatters on a back wall (`shatterSkeletonBall`), measured in from the wall.
- **The new `SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX` (2.0–3.0)** covers:
  - the Skeleton Ball's knock-back off an unblocked hit (`bounceSkeletonBall`: hit, clash, Bone Wall,
    Mr. Eyeball, side wall);
  - a first-life Q skeleton's skull, killed or crumbling (`dropSkeletonSkull`).
- Each bounce still draws as many numbers from the match's RNG as before (a skull 2, a knock-back 1). Only
  the range they map to changed.
- **Render arcs** (`bounceArcPeak`, `bounceArcLift`):
  - an arc covering *d* units of ground peaks at `BOUNCE_ARC_PEAK_PER_UNIT` (0.3) × *d*, within
    `BOUNCE_ARC_MIN_PEAK` (0.35) to `BOUNCE_ARC_MAX_PEAK` (1.5), and never above `BOUNCE_ARC_MAX_RISE` (0.5)
    × *d*;
  - this replaces the fixed tops of 1.25 for the ball (`BALL_BOUNCE_ARC_HEIGHT`) and 1.4 for the skull
    (`SKULL_BOUNCE_ARC_HEIGHT`), both removed;
  - the knocked-back ball, the clash's flying skeleton and every Skull Marker (`skullArcPose`) use it;
  - a 2–3 hop peaks 0.6–0.9 (a skull's sideways scatter adds a little), a 4–5 back-wall ricochet about
    1.1–1.5, and a short hop held at a baseline barely leaves the turf (0.4 units: 0.2 up).

**Text.** These were updated:

- Sun's Sunray tooltip (`sun.ts`), now: "3 dmg on the first tick it lands on a target, +1 for each tick that
  same target has already taken this cast (the enemy, each Mr. Eyeball and each Bone Wall ramp on their
  own; sweeping empty court never ramps it, and every ramp resets when the beam ends)";
- Skelly Belly's passive and Q text (`skellyBelly.ts`) and his skeleton badge (`GameHud.tsx`): 2–3 for
  knock-backs and kill / crumble skulls, 4–5 for a back-wall shatter;
- the constant docs (`skelly_belly_skills.ts`, `sun_skills.ts`), `types.ts` and the comments in
  `simulation.ts`, `tactics.ts` and `ai.ts`.

**Left alone:**

- every tuning value;
- the clash's sim logic (`sparedProjId`, its damage, the `skellyBounces` lifecycle);
- `SkillEntityManager` and the Pass 1 handlers (`skillEntity.ts` and `pass1Skills.ts` still never name a
  warrior);
- every other visual.

### Before / after (round-8 after → round-9 after, Δ)

The columns are the same as above. The report's `±` for Skelly Belly is 3 on the **all** rows and 0–7 on single difficulties. Sun's Sunray gets its own
table this round.

#### Skelly Belly — win rate and Q Skeleton Ball

| Mode | Difficulty | Win% | Q Points | Q Uses/G | Q Dmg/G | Q Hit% |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 0% → 4% (+4) | +0 → +4 (+4) | 16.8 → 18.5 (+1.7) | 7.8 → 10.2 (+2.4) | 10% → 11% (+1) |
| Standard | normal | 16% → 18% (+2) | +16 → +18 (+2) | 25.8 → 26.5 (+0.7) | 8.6 → 8.8 (+0.2) | 7% → 6% (-1) |
| Standard | sweaty | 67% → 63% (-4) | +57 → +54 (-3) | 30.9 → 31.4 (+0.5) | 10.5 → 9.7 (-0.8) | 6% → 6% (+0) |
| Standard | perfect | 68% → 69% (+1) | +54 → +56 (+2) | 29.2 → 29.7 (+0.5) | 7.8 → 8.7 (+0.9) | 5% → 5% (+0) |
| Standard | **all** | 38% → 38% (+0) | +32 → +33 (+1) | 25.7 → 26.5 (+0.8) | 8.7 → 9.3 (+0.6) | 7% → 7% (+0) |
| Classic | chill | 20% → 29% (+9) | +15 → +24 (+9) | 17.5 → 17.7 (+0.2) | 9.8 → 10.7 (+0.9) | 11% → 11% (+0) |
| Classic | normal | 48% → 61% (+13) | +37 → +49 (+12) | 25.7 → 26.8 (+1.1) | 7.3 → 8.8 (+1.5) | 6% → 6% (+0) |
| Classic | sweaty | 84% → 84% (+0) | +68 → +68 (+0) | 28.3 → 27.7 (-0.6) | 6.1 → 7.4 (+1.3) | 5% → 5% (+0) |
| Classic | perfect | 75% → 84% (+9) | +48 → +57 (+9) | 27.0 → 27.2 (+0.2) | 5.6 → 7.7 (+2.1) | 4% → 5% (+1) |
| Classic | **all** | 57% → 65% (+8) | +42 → +50 (+8) | 24.6 → 24.9 (+0.3) | 7.2 → 8.6 (+1.4) | 6% → 6% (+0) |

#### Skelly Belly — W Bone Wall and E Requiem

| Mode | Difficulty | W Points | W Uses/G | W Dmg/G | W Blks/G | E Points | E Uses/G | E Dmg/G |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | -1 → +4 (+5) | 5.0 → 5.5 (+0.5) | 2.2 → 2.3 (+0.1) | 9.4 → 10.4 (+1.0) | -2 → +3 (+5) | 4.8 → 5.2 (+0.4) | 18.2 → 22.7 (+4.5) |
| Standard | normal | +16 → +18 (+2) | 7.6 → 7.7 (+0.1) | 4.2 → 4.5 (+0.3) | 13.0 → 13.9 (+0.9) | +10 → +13 (+3) | 7.3 → 7.5 (+0.2) | 36.1 → 36.9 (+0.8) |
| Standard | sweaty | +59 → +57 (-2) | 8.6 → 8.7 (+0.1) | 6.0 → 5.6 (-0.4) | 14.7 → 14.6 (-0.1) | +44 → +37 (-7) | 8.4 → 8.4 (+0.0) | 47.1 → 50.7 (+3.6) |
| Standard | perfect | +56 → +51 (-5) | 8.1 → 8.3 (+0.2) | 5.7 → 6.3 (+0.6) | 13.9 → 14.2 (+0.3) | +43 → +43 (+0) | 8.4 → 8.4 (+0.0) | 47.7 → 48.0 (+0.3) |
| Standard | **all** | +33 → +32 (-1) | 7.3 → 7.5 (+0.2) | 4.5 → 4.6 (+0.1) | 12.7 → 13.3 (+0.6) | +24 → +24 (+0) | 7.2 → 7.4 (+0.2) | 37.3 → 39.6 (+2.3) |
| Classic | chill | +20 → +28 (+8) | 5.3 → 5.4 (+0.1) | 4.7 → 5.7 (+1.0) | 9.2 → 9.9 (+0.7) | +15 → +20 (+5) | 4.8 → 5.0 (+0.2) | 32.0 → 40.1 (+8.1) |
| Classic | normal | +47 → +61 (+14) | 7.7 → 8.0 (+0.3) | 8.4 → 11.4 (+3.0) | 11.3 → 11.8 (+0.5) | +37 → +51 (+14) | 7.3 → 7.7 (+0.4) | 51.3 → 57.0 (+5.7) |
| Classic | sweaty | +68 → +67 (-1) | 8.2 → 8.1 (-0.1) | 11.3 → 10.3 (-1.0) | 12.0 → 11.3 (-0.7) | +56 → +47 (-9) | 7.8 → 7.7 (-0.1) | 59.3 → 63.0 (+3.7) |
| Classic | perfect | +54 → +64 (+10) | 7.8 → 8.0 (+0.2) | 9.1 → 9.3 (+0.2) | 11.7 → 11.5 (-0.2) | +40 → +51 (+11) | 7.6 → 7.8 (+0.2) | 58.8 → 61.1 (+2.3) |
| Classic | **all** | +47 → +55 (+8) | 7.3 → 7.4 (+0.1) | 8.4 → 9.2 (+0.8) | 11.1 → 11.1 (+0.0) | +37 → +42 (+5) | 6.9 → 7.1 (+0.2) | 50.3 → 55.3 (+5.0) |

#### Sun — win rate and E Sunray

| Mode | Difficulty | Win% | E Points | E Uses/G | E Dmg/G | E Dmg/Use | E Hit% |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | chill | 34% → 31% (-3) | +15 → +16 (+1) | 2.4 → 2.6 (+0.2) | 40.9 → 34.1 (-6.8) | 17.4 → 13.1 (-4.3) | 89% → 88% (-1) |
| Standard | normal | 38% → 21% (-17) | +31 → +14 (-17) | 4.2 → 4.5 (+0.3) | 51.6 → 44.4 (-7.2) | 12.4 → 9.9 (-2.5) | 71% → 72% (+1) |
| Standard | sweaty | 55% → 43% (-12) | +35 → +23 (-12) | 4.8 → 5.3 (+0.5) | 62.3 → 55.7 (-6.6) | 12.9 → 10.5 (-2.4) | 59% → 59% (+0) |
| Standard | perfect | 71% → 63% (-8) | +52 → +44 (-8) | 3.8 → 4.7 (+0.9) | 77.7 → 65.0 (-12.7) | 20.4 → 13.9 (-6.5) | 64% → 55% (-9) |
| Standard | **all** | 49% → 39% (-10) | +33 → +24 (-9) | 3.8 → 4.3 (+0.5) | 58.1 → 49.8 (-8.3) | 15.3 → 11.7 (-3.6) | 68% → 66% (-2) |
| Classic | chill | 40% → 21% (-19) | +33 → +13 (-20) | 2.9 → 3.0 (+0.1) | 51.5 → 37.0 (-14.5) | 18.0 → 12.2 (-5.8) | 82% → 83% (+1) |
| Classic | normal | 36% → 21% (-15) | +31 → +16 (-15) | 4.8 → 4.9 (+0.1) | 54.5 → 40.1 (-14.4) | 11.3 → 8.2 (-3.1) | 65% → 63% (-2) |
| Classic | sweaty | 56% → 44% (-12) | +44 → +33 (-11) | 5.4 → 5.6 (+0.2) | 61.4 → 51.6 (-9.8) | 11.3 → 9.2 (-2.1) | 48% → 52% (+4) |
| Classic | perfect | 70% → 60% (-10) | +49 → +39 (-10) | 5.1 → 5.4 (+0.3) | 66.7 → 57.8 (-8.9) | 13.0 → 10.8 (-2.2) | 42% → 41% (-1) |
| Classic | **all** | 50% → 37% (-13) | +39 → +25 (-14) | 4.6 → 4.7 (+0.1) | 58.5 → 46.6 (-11.9) | 12.8 → 9.9 (-2.9) | 56% → 57% (+1) |

#### Every warrior — overall win rate

| Warrior | Standard (all) | Classic (all) |
| --- | --- | --- |
| Boar | 54% → 55% (+1) | 41% → 42% (+1) |
| Cat | 55% → 57% (+2) | 51% → 54% (+3) |
| Demzo | 56% → 57% (+1) | 59% → 58% (-1) |
| Fastboy | 52% → 53% (+1) | 40% → 40% (+0) |
| God's Knight | 47% → 48% (+1) | 44% → 45% (+1) |
| Hentopius | 44% → 45% (+1) | 48% → 49% (+1) |
| Skelly Belly | 38% → 38% (+0) | 57% → 65% (+8) |
| Sun | 49% → 39% (-10) | 50% → 37% (-13) |
| Witch | 56% → 58% (+2) | 60% → 60% (+0) |

#### Context: the skills these rounds touch (all difficulties)

| Mode | Difficulty | Demzo Win% | Hellfire Points | Hellfire Dmg/G |
| --- | --- | --- | --- | --- |
| Standard | **all** | 56% → 57% (+1) | +37 → +38 (+1) | 26.5 → 26.3 (-0.2) |
| Classic | **all** | 59% → 58% (-1) | +45 → +44 (-1) | 24.5 → 24.6 (+0.1) |

#### Context: Hentopius Ink / Witch Mr. Eyeball / God's Knight Aegis (all difficulties)

| Mode | Difficulty | Ink Points | Ink Dmg/G |
| --- | --- | --- | --- |
| Standard | **all** | +33 → +35 (+2) | 10.9 → 11.0 (+0.1) |
| Classic | **all** | +22 → +23 (+1) | 11.1 → 11.0 (-0.1) |

#### Context: Witch Mr. Eyeball (all difficulties)

| Mode | Difficulty | Mr. Eyeball Points | Mr. Eyeball Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +39 → +41 (+2) | 13.3 → 13.3 (+0.0) |
| Classic | **all** | +33 → +32 (-1) | 11.8 → 11.9 (+0.1) |

#### Context: God's Knight Divine Aegis (all difficulties)

| Mode | Difficulty | Aegis Points | Aegis Blks/G |
| --- | --- | --- | --- |
| Standard | **all** | +26 → +27 (+1) | 13.7 → 13.8 (+0.1) |
| Classic | **all** | +32 → +31 (-1) | 12.1 → 12.1 (+0.0) |

### Reading the deltas

- **Sun: a large nerf.** Sun went 49 → 39 % in Standard and 50 → 37 % in Classic. That is four to five
  standard errors; a 320-game win rate here has one of about ±2.5 points.
  - All 8 single-difficulty rows fell, by −3 to −19.
  - Sunray lands as often as before (E Hit% 68 → 66 % and 56 → 57 %) and is cast a little more (E Uses/G
    3.8 → 4.3 and 4.6 → 4.7). It deals about a quarter less a cast: E Dmg/Use 15.3 → 11.7 and 12.8 → 9.9,
    E Dmg/G 58.1 → 49.8 and 58.5 → 46.6.
  - That is the ramp moving from the beam to each target. Under the old rule, a beam that spent its first
    ticks on empty court, on a Bone Wall or on Mr. Eyeball, or sliding off one, reached the warrior already
    ramped: its 9th tick dealt 11, whatever it had struck before. Now the warrior's ramp starts at 3 on the
    first tick that lands on them, so a beam steered onto them late in the cast deals 3, 4, 5 and so on.
  - Sunray Points fell +33 → +24 and +39 → +25.
  - Solar Orb and Solar Wind did not change, but their Points fell with his win rate: Solar Orb +30 → +28
    and +21 → +16, Solar Wind +19 → +17 and +19 → +13. He threw more orbs (Q Uses/G 26.8 → 30.8 and
    25.1 → 26.8).
  - No tuning value was changed to make up for it.
- **Skelly Belly: up in Classic, flat in Standard.** He went 38 → 38 % in Standard and 57 → 65 % in Classic,
  about three standard errors.
  - In Standard the single-difficulty rows went both ways (−4 to +4). In Classic three rose (+9, +13, +9)
    and sweaty held at 84 %.
  - **The shorter knock-back** starts every Q Skeleton 2–3 back from where its ball was stopped, instead of
    4–5. Q Dmg/G (the ball and its Skeleton's swings) rose 8.7 → 9.3 and 7.2 → 8.6, on about as many throws
    (Q Uses/G +0.8 / +0.3).
  - **The shorter kill / crumble hop** lands skulls 2–3 back instead of 4–5, so the skeletons Requiem
    raises start nearer the enemy. E Dmg/G rose 37.3 → 39.6 and 50.3 → 55.3, with E Uses/G +0.2 / +0.2.
  - **The Bone Wall barely moved:** W Dmg/G +0.1 / +0.8, W Blks/G +0.6 / +0.0. His walls now take Sunray
    from 3 on their own first tick.
  - Some of the gain is Sun's loss, shared by every warrior who plays him.
- **Every other warrior moved −1 to +3, mostly up.** Sun's −10 / −13 spread over his eight opponents is about
  +1 to +2 each. Cat moved most (+2 / +3).

### Raw output (`npm run skills`, round-9 after)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1321.3s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +81  4         81% → 0%    28.5   81.5      2.9   23%       ·       ·     ·
  Boar          Mud Throw         +80  5         80% → 0%    18.4   30.0      1.6   11%       ·       ·     ·
  Fastboy       Dash Ball         +55  6         55% → 0%    11.4   20.1      1.8   14%       ·       ·     ·
  Demzo         Ember Toss        +49  6         55% → 6%    24.2   41.0      1.7   15%       ·       ·     ·
  Cat           Hairball          +46  6        66% → 20%    22.1   38.8      1.8   14%       ·       ·     ·
  God's Knight  Sacred Sword      +40  6         46% → 6%    15.2   43.0      2.8   47%       ·       ·     ·
  Sun           Solar Orb         +31  5         31% → 0%    21.1   36.2      1.7   14%       ·       ·     ·
  Hentopius     Ink               +31  5         31% → 0%    41.3   17.1      0.4   12%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +4  2          4% → 0%    18.5   10.2      0.6   11%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +55  6        81% → 26%     9.4   14.1      1.5   19%       ·     6.7     ·
  Boar          Iron Hide              +40  6        80% → 40%     4.0      ·        ·     ·       ·       ·  47.5
  Cat           Yarnball               +36  7        66% → 30%    21.7   42.6      2.0   16%       ·       ·     ·
  God's Knight  Divine Aegis           +34  6        46% → 13%     4.1    5.0      1.2     ·       ·     8.4     ·
  Fastboy       Homing Ball            +23  6        55% → 33%     3.3   23.5      7.2   58%       ·       ·     ·
  Sun           Solar Wind             +20  6        31% → 11%     3.5      ·        ·     ·       ·     5.8     ·
  Hentopius     Flick                  +20  5        31% → 11%     4.7   20.0      4.3     ·       ·     4.0     ·
  Demzo         Soul Siphon            +16  5        55% → 39%     3.8      ·        ·     ·       ·     3.8  19.5
  Skelly Belly  Bone Wall               +4  2          4% → 0%     5.5    2.3      0.4    7%       ·    10.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +47  6        81% → 34%     3.0      ·        ·     ·       ·       ·  -15.4
  Demzo         Hellfire Firestorm     +41  6        55% → 14%     3.2   37.6     11.7   20%       ·     0.3      ·
  Boar          Rage                   +35  6        80% → 45%     3.0   64.6     21.5   58%       ·     2.0   29.1
  God's Knight  God's Hand             +34  7        46% → 13%     3.9   30.0      7.6   64%     5.1       ·      ·
  Cat           Cat Leap               +18  6        66% → 49%     3.1    3.6      1.2   47%     2.3     1.3    2.7
  Fastboy       Speed of Sound         +18  7        55% → 38%     1.6   40.3     25.4   54%       ·       ·      ·
  Sun           Sunray                 +16  6        31% → 15%     2.6   34.1     13.1   88%       ·       ·      ·
  Hentopius     Tentacle Slap          +13  5        31% → 18%     3.0   27.6      9.3   67%       ·       ·      ·
  Skelly Belly  Requiem                 +3  2          4% → 1%     5.2   22.7      4.4   45%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +74  5         79% → 5%    30.6   11.7      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +64  5         64% → 0%    18.3   10.1      0.6    5%       ·       ·     ·
  Witch         Hex Bolt          +57  6         57% → 0%    56.0   65.9      1.2   11%       ·       ·     ·
  God's Knight  Sacred Sword      +41  6        71% → 30%    19.5   44.6      2.3   44%       ·       ·     ·
  Hentopius     Ink               +37  5         38% → 1%    69.3    9.7      0.1    6%       ·       ·     ·
  Demzo         Ember Toss        +33  7        52% → 19%    46.3   27.8      0.6    5%       ·       ·     ·
  Cat           Hairball          +29  5        50% → 21%    46.4   25.9      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +21  5         21% → 0%    32.9   14.8      0.4    4%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +18  4         18% → 0%    26.5    8.8      0.3    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +52  7        79% → 27%     6.1      ·        ·     ·       ·       ·  65.8
  Witch         Summon Mr. Eyeball     +48  6        57% → 10%    18.4   22.2      1.2   15%       ·    13.4     ·
  Hentopius     Flick                  +36  5         38% → 3%     8.0   11.7      1.5     ·       ·     7.5     ·
  Cat           Yarnball               +33  6        50% → 18%    46.0   28.2      0.6    5%       ·       ·     ·
  Demzo         Soul Siphon            +31  6        52% → 21%     7.1      ·        ·     ·       ·     7.1  38.3
  God's Knight  Divine Aegis           +29  6        71% → 43%     5.3    4.5      0.8     ·       ·    11.4     ·
  Fastboy       Homing Ball            +21  6        64% → 43%     5.2   26.1      5.0   43%       ·       ·     ·
  Skelly Belly  Bone Wall              +18  4         18% → 1%     7.7    4.5      0.6   10%       ·    13.9     ·
  Sun           Solar Wind             +16  4         21% → 5%     5.1      ·        ·     ·       ·     9.1     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +48  6        71% → 24%     5.9   38.5      6.6   56%     6.2       ·      ·
  Boar          Rage                   +46  7        79% → 33%     5.0   76.4     15.1   33%       ·     3.6   34.5
  Demzo         Hellfire Firestorm     +43  7         52% → 9%     6.4   30.2      4.7   13%       ·     0.4      ·
  Witch         Ritual                 +43  7        57% → 14%     5.7      ·        ·     ·       ·       ·  -31.8
  Cat           Cat Leap               +38  6        50% → 13%     8.2   12.4      1.5   53%     7.7     3.1    6.2
  Fastboy       Speed of Sound         +34  7        64% → 30%     2.9   54.7     18.7   39%       ·       ·      ·
  Hentopius     Tentacle Slap          +29  6         38% → 9%     5.8   40.8      7.0   52%       ·       ·      ·
  Sun           Sunray                 +14  6         21% → 6%     4.5   44.4      9.9   72%       ·       ·      ·
  Skelly Belly  Requiem                +13  5         18% → 6%     7.5   36.9      4.9   48%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +68  5         69% → 1%    30.3    4.0      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +54  5         63% → 9%    31.4    9.7      0.3    6%       ·       ·     ·
  Hentopius     Ink               +40  6        54% → 14%    80.6    7.8      0.1    4%       ·       ·     ·
  God's Knight  Sacred Sword      +38  5         42% → 4%    26.9   45.8      1.7   38%       ·       ·     ·
  Demzo         Ember Toss        +29  6        59% → 30%    55.5   14.3      0.3    2%       ·       ·     ·
  Cat           Hairball          +28  7        59% → 31%    57.6   13.5      0.2    2%       ·       ·     ·
  Sun           Solar Orb         +26  6        43% → 16%    37.0    9.4      0.3    2%       ·       ·     ·
  Witch         Hex Bolt          +26  5         26% → 0%    75.5   51.9      0.7    6%       ·       ·     ·
  Boar          Mud Throw         +24  6        35% → 11%    35.0    3.8      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +57  6         63% → 6%     8.7    5.6      0.6   11%       ·    14.6     ·
  Hentopius     Flick                  +41  6        54% → 13%     9.1    9.7      1.1     ·       ·     8.5     ·
  Demzo         Soul Siphon            +39  6        59% → 20%     7.5      ·        ·     ·       ·     7.5  37.7
  Fastboy       Homing Ball            +34  7        69% → 35%     8.7   23.1      2.7   31%       ·       ·     ·
  God's Knight  Divine Aegis           +30  5        42% → 12%     7.6    3.5      0.5     ·       ·    17.5     ·
  Cat           Yarnball               +28  7        59% → 31%    57.5    8.1      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +21  6        43% → 21%     5.7      ·        ·     ·       ·    10.2     ·
  Boar          Iron Hide              +16  5        35% → 19%     5.7      ·        ·     ·       ·       ·  63.0
  Witch         Summon Mr. Eyeball     +14  6        26% → 11%    24.8   15.3      0.6    8%       ·    17.7     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +56  6         59% → 3%     9.9   23.0      2.3   61%    13.5     3.1    6.1
  Fastboy       Speed of Sound         +47  6        69% → 22%     4.9   58.1     11.8   25%       ·       ·      ·
  Skelly Belly  Requiem                +37  6        63% → 26%     8.4   50.7      6.0   51%       ·       ·      ·
  Hentopius     Tentacle Slap          +36  6        54% → 19%     6.5   43.1      6.7   56%       ·       ·      ·
  Demzo         Hellfire Firestorm     +33  6        59% → 27%     7.2   15.6      2.2    9%       ·     0.4      ·
  Sun           Sunray                 +23  7        43% → 20%     5.3   55.7     10.5   59%       ·       ·      ·
  Witch         Ritual                 +21  5         26% → 5%     7.4      ·        ·     ·       ·       ·  -44.5
  God's Knight  God's Hand              +4  5        42% → 38%     6.7    6.5      1.0    7%     1.1       ·      ·
  Boar          Rage                    +3  5        35% → 33%     5.6   24.6      4.4    9%       ·     3.6   21.4

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +66  5         66% → 0%    68.5   74.8      1.1    9%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +56  5        69% → 13%    29.7    8.7      0.3    5%       ·       ·     ·
  Demzo         Ember Toss        +33  5        61% → 29%    54.5   10.8      0.2    2%       ·       ·     ·
  Sun           Solar Orb         +32  6        63% → 31%    32.1    7.1      0.2    2%       ·       ·     ·
  Hentopius     Ink               +30  6        57% → 28%    80.7    9.5      0.1    5%       ·       ·     ·
  God's Knight  Sacred Sword      +26  5         31% → 5%    26.9   43.4      1.6   36%       ·       ·     ·
  Fastboy       Dash Ball         +24  5         24% → 0%    32.2    3.0      0.1    1%       ·       ·     ·
  Cat           Hairball          +16  6        53% → 36%    57.6    6.0      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +14  4        26% → 11%    33.4    0.4      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +51  6        69% → 18%     8.3    6.3      0.8   13%       ·    14.2     ·
  Witch         Summon Mr. Eyeball     +46  7        66% → 20%    22.5   11.7      0.5    7%       ·    15.3     ·
  Demzo         Soul Siphon            +43  6        61% → 18%     6.7      ·        ·     ·       ·     6.7  33.1
  Hentopius     Flick                  +34  5        57% → 23%     8.8   13.7      1.6     ·       ·     8.3     ·
  Cat           Yarnball               +18  6        53% → 35%    57.5    7.3      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +17  4         26% → 9%     5.3      ·        ·     ·       ·       ·  60.3
  God's Knight  Divine Aegis           +16  5        31% → 16%     7.7    2.2      0.3     ·       ·    17.9     ·
  Sun           Solar Wind             +11  5        63% → 53%     5.0      ·        ·     ·       ·     8.5     ·
  Fastboy       Homing Ball             +9  6        24% → 15%     9.0   10.7      1.2   19%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +59  6         66% → 7%     6.8      ·        ·     ·       ·       ·  -41.1
  Cat           Cat Leap               +44  6         53% → 9%    10.0   25.1      2.5   65%    14.6     2.2    5.0
  Sun           Sunray                 +44  6        63% → 19%     4.7   65.0     13.9   55%       ·       ·      ·
  Skelly Belly  Requiem                +43  7        69% → 26%     8.4   48.0      5.7   50%       ·       ·      ·
  Demzo         Hellfire Firestorm     +34  5        61% → 28%     7.1   21.7      3.0   14%       ·     0.3      ·
  Hentopius     Tentacle Slap          +24  7        57% → 34%     6.2   37.4      6.0   51%       ·       ·      ·
  Boar          Rage                    +8  4        26% → 18%     5.5    8.4      1.5    4%       ·     4.2   17.9
  Fastboy       Speed of Sound          +7  4        24% → 17%     5.0   32.1      6.5   16%       ·       ·      ·
  God's Knight  God's Hand              -3  5        31% → 34%     6.4    1.7      0.3    2%     0.3       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +58  3         58% → 0%    57.1   68.5      1.2   10%       ·       ·     ·
  Fastboy       Dash Ball         +53  3         53% → 0%    23.0    9.3      0.4    3%       ·       ·     ·
  Boar          Mud Throw         +48  3         55% → 7%    29.3   11.5      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +36  3        48% → 11%    22.1   44.2      2.0   40%       ·       ·     ·
  Demzo         Ember Toss        +36  3        57% → 21%    45.1   23.5      0.5    4%       ·       ·     ·
  Hentopius     Ink               +35  3        45% → 11%    68.0   11.0      0.2    6%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +33  3         38% → 6%    26.5    9.3      0.4    7%       ·       ·     ·
  Cat           Hairball          +30  3        57% → 27%    45.9   21.1      0.5    4%       ·       ·     ·
  Sun           Solar Orb         +28  3        39% → 12%    30.8   16.9      0.5    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +41  3        58% → 17%    18.8   15.8      0.8   11%       ·    13.3     ·
  Hentopius     Flick                  +33  3        45% → 13%     7.6   13.8      1.8     ·       ·     7.1     ·
  Demzo         Soul Siphon            +33  3        57% → 24%     6.3      ·        ·     ·       ·     6.3  32.2
  Skelly Belly  Bone Wall              +32  3         38% → 6%     7.5    4.6      0.6   11%       ·    13.3     ·
  Boar          Iron Hide              +31  3        55% → 24%     5.3      ·        ·     ·       ·       ·  59.1
  Cat           Yarnball               +29  3        57% → 28%    45.7   21.5      0.5    4%       ·       ·     ·
  God's Knight  Divine Aegis           +27  3        48% → 21%     6.2    3.8      0.6     ·       ·    13.8     ·
  Fastboy       Homing Ball            +22  3        53% → 31%     6.5   20.9      3.2   32%       ·       ·     ·
  Sun           Solar Wind             +17  3        39% → 23%     4.8      ·        ·     ·       ·     8.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +43  3        58% → 15%     5.7      ·        ·     ·       ·       ·  -33.2
  Cat           Cat Leap               +39  3        57% → 18%     7.8   16.1      2.1   59%     9.5     2.4    5.0
  Demzo         Hellfire Firestorm     +38  3        57% → 19%     6.0   26.3      4.4   13%       ·     0.3      ·
  Fastboy       Speed of Sound         +26  3        53% → 27%     3.6   46.3     12.9   28%       ·       ·      ·
  Hentopius     Tentacle Slap          +25  3        45% → 20%     5.4   37.2      6.9   55%       ·       ·      ·
  Sun           Sunray                 +24  3        39% → 15%     4.3   49.8     11.7   66%       ·       ·      ·
  Skelly Belly  Requiem                +24  3        38% → 15%     7.4   39.6      5.4   49%       ·       ·      ·
  Boar          Rage                   +23  3        55% → 32%     4.8   43.5      9.1   19%       ·     3.4   25.7
  God's Knight  God's Hand             +21  3        48% → 27%     5.7   19.2      3.3   28%     3.2       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +81     +57     +26      +66  +58
  Fastboy · Dash Ball (Q)             +55     +64     +68      +24  +53
  Boar · Mud Throw (Q)                +80     +74     +24      +14  +48
  Witch · Ritual (E)                  +47     +43     +21      +59  +43
  Witch · Summon Mr. Eyeball (W)      +55     +48     +14      +46  +41
  Cat · Cat Leap (E)                  +18     +38     +56      +44  +39
  Demzo · Hellfire Firestorm (E)      +41     +43     +33      +34  +38
  God's Knight · Sacred Sword (Q)     +40     +41     +38      +26  +36
  Demzo · Ember Toss (Q)              +49     +33     +29      +33  +36
  Hentopius · Ink (Q)                 +31     +37     +40      +30  +35
  Hentopius · Flick (W)               +20     +36     +41      +34  +33
  Skelly Belly · Skeleton Ball (Q)     +4     +18     +54      +56  +33
  Demzo · Soul Siphon (W)             +16     +31     +39      +43  +33
  Skelly Belly · Bone Wall (W)         +4     +18     +57      +51  +32
  Boar · Iron Hide (W)                +40     +52     +16      +17  +31
  Cat · Hairball (Q)                  +46     +29     +28      +16  +30
  Cat · Yarnball (W)                  +36     +33     +28      +18  +29
  Sun · Solar Orb (Q)                 +31     +21     +26      +32  +28
  God's Knight · Divine Aegis (W)     +34     +29     +30      +16  +27
  Fastboy · Speed of Sound (E)        +18     +34     +47       +7  +26
  Hentopius · Tentacle Slap (E)       +13     +29     +36      +24  +25
  Sun · Sunray (E)                    +16     +14     +23      +44  +24
  Skelly Belly · Requiem (E)           +3     +13     +37      +43  +24
  Boar · Rage (E)                     +35     +46      +3       +8  +23
  Fastboy · Homing Ball (W)           +23     +21     +34       +9  +22
  God's Knight · God's Hand (E)       +34     +48      +4       -3  +21
  Sun · Solar Wind (W)                +20     +16     +21      +11  +17

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    8.4    11.4    17.5     17.9  13.8
  Witch · Summon Mr. Eyeball (W)     6.7    13.4    17.7     15.3  13.3
  Skelly Belly · Bone Wall (W)      10.4    13.9    14.6     14.2  13.3
  Sun · Solar Wind (W)               5.8     9.1    10.2      8.5   8.4
  Hentopius · Flick (W)              4.0     7.5     8.5      8.3   7.1
  Demzo · Soul Siphon (W)            3.8     7.1     7.5      6.7   6.3
  Boar · Rage (E)                    2.0     3.6     3.6      4.2   3.4
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.2   2.4
  Demzo · Hellfire Firestorm (E)     0.3     0.4     0.4      0.3   0.3

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    22.1   81.2      3.7   30%       ·       ·     ·
  God's Knight  Sacred Sword      +63  5         64% → 1%    15.9   54.3      3.4   44%       ·       ·     ·
  Demzo         Ember Toss        +55  6         60% → 5%    19.0   44.6      2.4   22%       ·       ·     ·
  Hentopius     Ink               +53  6         54% → 1%    37.6   24.8      0.7   18%       ·       ·     ·
  Boar          Mud Throw         +45  6         45% → 0%    16.4   20.9      1.3    9%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.7   13.6      1.8   15%       ·       ·     ·
  Cat           Hairball          +31  6        64% → 33%    19.1   42.5      2.2   20%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +24  5         29% → 5%    17.7   10.7      0.6   11%       ·       ·     ·
  Sun           Solar Orb         +20  5         21% → 1%    17.0   30.1      1.8   18%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +44  6        64% → 20%     3.3    8.0      2.4     ·       ·     5.6     ·
  Cat           Yarnball               +38  7        64% → 26%    28.1   40.1      1.4   12%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +33  6        79% → 46%     6.1   11.4      1.9   23%       ·     4.1     ·
  Boar          Iron Hide              +28  6        45% → 18%     5.1      ·        ·     ·       ·       ·  58.0
  Skelly Belly  Bone Wall              +28  5         29% → 1%     5.4    5.7      1.0   19%       ·     9.9     ·
  Hentopius     Flick                  +15  6        54% → 39%     5.1   27.7      5.4     ·       ·     4.3     ·
  Fastboy       Homing Ball            +13  5        35% → 23%     3.1   13.9      4.5   35%       ·       ·     ·
  Demzo         Soul Siphon            +13  4        60% → 48%     1.3      ·        ·     ·       ·     1.3   8.9
  Sun           Solar Wind             +10  5        21% → 11%     3.6      ·        ·     ·       ·     5.7     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +56  6         60% → 4%     3.7   38.7     10.4   24%       ·     0.4      ·
  Witch         Ritual                 +56  6        79% → 23%     2.7      ·        ·     ·       ·       ·  -12.4
  Cat           Cat Leap               +38  6        64% → 26%     3.5    2.4      0.7   28%     1.5     1.2    3.3
  God's Knight  God's Hand             +36  6        64% → 28%     5.0   22.1      4.5   37%     4.0       ·      ·
  Skelly Belly  Requiem                +20  5         29% → 9%     5.0   40.1      7.9   62%       ·       ·      ·
  Sun           Sunray                 +13  6         21% → 8%     3.0   37.0     12.2   83%       ·       ·      ·
  Fastboy       Speed of Sound          +9  6        35% → 26%     2.0   44.5     22.7   61%       ·       ·      ·
  Hentopius     Tentacle Slap           +8  6        54% → 46%     2.2   21.3      9.8   75%       ·       ·      ·
  Boar          Rage                    +6  6        45% → 39%     4.0   50.4     12.7   45%       ·     2.7   44.9

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +92  3         94% → 3%    41.5   78.4      1.9   17%       ·       ·     ·
  Fastboy       Dash Ball         +50  6         50% → 0%    13.8    2.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +49  6         53% → 3%    21.8    6.3      0.3    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +49  6        61% → 11%    26.8    8.8      0.3    6%       ·       ·     ·
  Demzo         Ember Toss        +30  6        54% → 24%    33.0   25.9      0.8    7%       ·       ·     ·
  God's Knight  Sacred Sword      +22  7        47% → 25%    23.6   27.8      1.2   21%       ·       ·     ·
  Sun           Solar Orb         +19  4         21% → 1%    26.0   10.2      0.4    4%       ·       ·     ·
  Hentopius     Ink               +18  6        34% → 16%    61.9    8.5      0.1    5%       ·       ·     ·
  Cat           Hairball           +9  6        38% → 29%    36.4   24.7      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +61  5         61% → 0%     8.0   11.4      1.4   25%       ·    11.8     ·
  Witch         Summon Mr. Eyeball     +49  6        94% → 45%    14.5   20.4      1.4   15%       ·     8.5     ·
  Demzo         Soul Siphon            +35  6        54% → 19%     3.9      ·        ·     ·       ·     3.9  20.4
  God's Knight  Divine Aegis           +34  5        47% → 13%     6.1   10.1      1.7     ·       ·    11.8     ·
  Boar          Iron Hide              +29  6        53% → 24%     5.4      ·        ·     ·       ·       ·  59.6
  Hentopius     Flick                  +26  6         34% → 8%     8.2   21.3      2.6     ·       ·     7.6     ·
  Cat           Yarnball               +21  5        38% → 17%    49.7   18.2      0.4    3%       ·       ·     ·
  Fastboy       Homing Ball            +10  7        50% → 40%     6.0   15.9      2.7   23%       ·       ·     ·
  Sun           Solar Wind              +8  5        21% → 13%     5.3      ·        ·     ·       ·     9.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +81  4        94% → 14%     4.9      ·        ·     ·       ·       ·  -27.1
  Skelly Belly  Requiem                +51  6         61% → 9%     7.7   57.0      7.4   57%       ·       ·      ·
  Fastboy       Speed of Sound         +45  6         50% → 5%     3.7   62.5     17.0   46%       ·       ·      ·
  Demzo         Hellfire Firestorm     +39  6        54% → 14%     6.8   23.3      3.4   13%       ·     0.6      ·
  Cat           Cat Leap               +34  6         38% → 4%     8.6    9.9      1.1   39%     6.1     2.9    7.7
  Boar          Rage                   +22  7        53% → 31%     5.3   56.5     10.7   32%       ·     3.9   32.0
  Hentopius     Tentacle Slap          +20  5        34% → 14%     4.2   28.8      6.8   61%       ·       ·      ·
  Sun           Sunray                 +16  5         21% → 5%     4.9   40.1      8.2   63%       ·       ·      ·
  God's Knight  God's Hand             +13  6        47% → 34%     7.5   22.0      2.9   24%     3.7       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +68  5        84% → 17%    27.7    7.4      0.3    5%       ·       ·     ·
  Witch         Hex Bolt          +39  5         39% → 0%    69.5   61.7      0.9    7%       ·       ·     ·
  Fastboy       Dash Ball         +38  6         42% → 4%    22.8    0.8      0.0    0%       ·       ·     ·
  Boar          Mud Throw         +27  6        44% → 17%    24.0    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +25  6        48% → 23%    24.5   20.5      0.8   18%       ·       ·     ·
  Cat           Hairball          +15  6        48% → 33%    44.8    6.9      0.2    1%       ·       ·     ·
  Hentopius     Ink               +13  7        53% → 41%    71.1    5.5      0.1    4%       ·       ·     ·
  Sun           Solar Orb         +10  5        44% → 34%    33.0    0.9      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -4  5        48% → 53%    39.8    2.8      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +67  6        84% → 18%     8.1   10.3      1.3   22%       ·    11.3     ·
  God's Knight  Divine Aegis           +36  6        48% → 12%     7.2    8.0      1.1     ·       ·    15.1     ·
  Hentopius     Flick                  +29  7        53% → 24%     9.1   18.6      2.1     ·       ·     9.1     ·
  Demzo         Soul Siphon            +28  6        48% → 21%     4.3      ·        ·     ·       ·     4.3  17.9
  Boar          Iron Hide              +25  6        44% → 19%     4.6      ·        ·     ·       ·       ·  51.2
  Cat           Yarnball               +24  5        48% → 24%    56.2    5.1      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +21  7        39% → 18%    25.1   12.2      0.5    7%       ·    16.8     ·
  Sun           Solar Wind             +14  6        44% → 31%     5.9      ·        ·     ·       ·    11.6     ·
  Fastboy       Homing Ball            +13  6        42% → 29%     9.0   13.7      1.5   16%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Skelly Belly  Requiem                +47  6        84% → 38%     7.7   63.0      8.1   63%       ·       ·      ·
  Cat           Cat Leap               +44  6         48% → 4%    10.5   21.8      2.1   54%    12.5     2.0    6.2
  Witch         Ritual                 +38  5         39% → 1%     7.7      ·        ·     ·       ·       ·  -47.0
  Hentopius     Tentacle Slap          +36  7        53% → 18%     4.8   28.0      5.8   55%       ·       ·      ·
  Fastboy       Speed of Sound         +36  5         42% → 6%     5.1   46.5      9.2   24%       ·       ·      ·
  Demzo         Hellfire Firestorm     +35  5        48% → 13%     7.5   18.0      2.4   10%       ·     0.5      ·
  Sun           Sunray                 +33  6        44% → 12%     5.6   51.6      9.2   52%       ·       ·      ·
  God's Knight  God's Hand             +14  6        48% → 33%     7.8   11.4      1.5   12%     2.0       ·      ·
  Boar          Rage                   +12  6        44% → 32%     5.6   26.8      4.8   15%       ·     3.6   22.3

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +57  5        84% → 27%    27.2    7.7      0.3    5%       ·       ·     ·
  Cat           Hairball          +34  5        67% → 33%    45.6    6.2      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +30  5         30% → 0%    72.0   56.6      0.8    6%       ·       ·     ·
  Fastboy       Dash Ball         +25  5         33% → 8%    23.8    1.5      0.1    0%       ·       ·     ·
  Demzo         Ember Toss        +16  6        71% → 55%    40.9    3.4      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +14  4         23% → 9%    23.7   18.3      0.8   17%       ·       ·     ·
  Sun           Solar Orb         +13  6        60% → 47%    31.0    0.4      0.0    0%       ·       ·     ·
  Hentopius     Ink                +9  6        54% → 45%    71.3    5.2      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +4  5        28% → 23%    23.4    0.4      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +64  5        84% → 20%     8.0    9.3      1.2   21%       ·    11.5     ·
  Demzo         Soul Siphon            +48  6        71% → 23%     4.6      ·        ·     ·       ·     4.6  19.4
  Hentopius     Flick                  +33  6        54% → 22%     9.2   12.9      1.4     ·       ·     9.4     ·
  Cat           Yarnball               +29  5        67% → 38%    55.8    4.7      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +26  5         30% → 4%    25.9   11.3      0.4    6%       ·    18.1     ·
  Boar          Iron Hide              +25  5         28% → 3%     4.4      ·        ·     ·       ·       ·  49.2
  Sun           Solar Wind             +21  5        60% → 39%     5.4      ·        ·     ·       ·    10.7     ·
  God's Knight  Divine Aegis           +12  4        23% → 11%     7.2    3.1      0.4     ·       ·    15.7     ·
  Fastboy       Homing Ball             +4  6        33% → 29%     9.5    8.5      0.9   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +54  5        67% → 13%    10.2   25.6      2.5   60%    14.8     1.3    4.7
  Skelly Belly  Requiem                +51  6        84% → 34%     7.8   61.1      7.9   57%       ·       ·      ·
  Demzo         Hellfire Firestorm     +45  5        71% → 26%     7.6   18.4      2.4    9%       ·     0.4      ·
  Sun           Sunray                 +39  6        60% → 21%     5.4   57.8     10.8   41%       ·       ·      ·
  Witch         Ritual                 +26  5         30% → 4%     7.9      ·        ·     ·       ·       ·  -48.1
  Hentopius     Tentacle Slap          +24  7        54% → 30%     3.9   23.4      6.0   56%       ·       ·      ·
  Fastboy       Speed of Sound         +21  6        33% → 12%     5.3   39.0      7.3   17%       ·       ·      ·
  Boar          Rage                    -5  5        28% → 33%     5.4    6.2      1.1    5%       ·     4.1   15.8
  God's Knight  God's Hand              -6  5        23% → 29%     7.4    0.1      0.0    0%    <0.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +60  3         60% → 1%    51.3   69.5      1.4   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +50  3        65% → 15%    24.9    8.6      0.3    6%       ·       ·     ·
  Fastboy       Dash Ball         +37  3         40% → 3%    17.0    4.6      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +31  3        42% → 11%    21.4    7.0      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +31  3        45% → 14%    21.9   30.2      1.4   23%       ·       ·     ·
  Demzo         Ember Toss        +24  3        58% → 34%    33.2   19.2      0.6    5%       ·       ·     ·
  Hentopius     Ink               +23  3        49% → 26%    60.5   11.0      0.2    6%       ·       ·     ·
  Cat           Hairball          +22  3        54% → 32%    36.5   20.1      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +16  2        37% → 21%    26.8   10.4      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +55  3        65% → 10%     7.4    9.2      1.2   22%       ·    11.1     ·
  Witch         Summon Mr. Eyeball     +32  3        60% → 28%    17.9   13.8      0.8   10%       ·    11.9     ·
  God's Knight  Divine Aegis           +31  3        45% → 14%     6.0    7.3      1.2     ·       ·    12.1     ·
  Demzo         Soul Siphon            +31  3        58% → 27%     3.5      ·        ·     ·       ·     3.5  16.6
  Cat           Yarnball               +28  3        54% → 26%    47.5   17.0      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +27  3        42% → 16%     4.9      ·        ·     ·       ·       ·  54.5
  Hentopius     Flick                  +26  3        49% → 23%     7.9   20.1      2.6     ·       ·     7.6     ·
  Sun           Solar Wind             +13  3        37% → 23%     5.1      ·        ·     ·       ·     9.3     ·
  Fastboy       Homing Ball            +10  3        40% → 30%     6.9   13.0      1.9   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +50  3        60% → 10%     5.8      ·        ·     ·       ·       ·  -33.6
  Demzo         Hellfire Firestorm     +44  3        58% → 14%     6.4   24.6      3.8   13%       ·     0.5      ·
  Cat           Cat Leap               +42  3        54% → 12%     8.2   14.9      1.8   49%     8.7     1.8    5.5
  Skelly Belly  Requiem                +42  3        65% → 22%     7.1   55.3      7.8   60%       ·       ·      ·
  Fastboy       Speed of Sound         +28  3        40% → 12%     4.0   48.1     12.0   30%       ·       ·      ·
  Sun           Sunray                 +25  3        37% → 12%     4.7   46.6      9.9   57%       ·       ·      ·
  Hentopius     Tentacle Slap          +22  3        49% → 27%     3.8   25.4      6.7   60%       ·       ·      ·
  God's Knight  God's Hand             +15  3        45% → 31%     6.9   13.9      2.0   16%     2.4       ·      ·
  Boar          Rage                    +9  3        42% → 33%     5.1   35.0      6.9   23%       ·     3.6   28.8

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +92     +39      +30  +60
  Skelly Belly · Bone Wall (W)        +28     +61     +67      +64  +55
  Witch · Ritual (E)                  +56     +81     +38      +26  +50
  Skelly Belly · Skeleton Ball (Q)    +24     +49     +68      +57  +50
  Demzo · Hellfire Firestorm (E)      +56     +39     +35      +45  +44
  Cat · Cat Leap (E)                  +38     +34     +44      +54  +42
  Skelly Belly · Requiem (E)          +20     +51     +47      +51  +42
  Fastboy · Dash Ball (Q)             +35     +50     +38      +25  +37
  Witch · Summon Mr. Eyeball (W)      +33     +49     +21      +26  +32
  Boar · Mud Throw (Q)                +45     +49     +27       +4  +31
  God's Knight · Divine Aegis (W)     +44     +34     +36      +12  +31
  God's Knight · Sacred Sword (Q)     +63     +22     +25      +14  +31
  Demzo · Soul Siphon (W)             +13     +35     +28      +48  +31
  Cat · Yarnball (W)                  +38     +21     +24      +29  +28
  Fastboy · Speed of Sound (E)         +9     +45     +36      +21  +28
  Boar · Iron Hide (W)                +28     +29     +25      +25  +27
  Hentopius · Flick (W)               +15     +26     +29      +33  +26
  Sun · Sunray (E)                    +13     +16     +33      +39  +25
  Demzo · Ember Toss (Q)              +55     +30      -4      +16  +24
  Hentopius · Ink (Q)                 +53     +18     +13       +9  +23
  Cat · Hairball (Q)                  +31      +9     +15      +34  +22
  Hentopius · Tentacle Slap (E)        +8     +20     +36      +24  +22
  Sun · Solar Orb (Q)                 +20     +19     +10      +13  +16
  God's Knight · God's Hand (E)       +36     +13     +14       -6  +15
  Sun · Solar Wind (W)                +10      +8     +14      +21  +13
  Fastboy · Homing Ball (W)           +13     +10     +13       +4  +10
  Boar · Rage (E)                      +6     +22     +12       -5   +9

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  God's Knight · Divine Aegis (W)    5.6    11.8    15.1     15.7  12.1
  Witch · Summon Mr. Eyeball (W)     4.1     8.5    16.8     18.1  11.9
  Skelly Belly · Bone Wall (W)       9.9    11.8    11.3     11.5  11.1
  Sun · Solar Wind (W)               5.7     9.3    11.6     10.7   9.3
  Hentopius · Flick (W)              4.3     7.6     9.1      9.4   7.6
  Boar · Rage (E)                    2.7     3.9     3.6      4.1   3.6
  Demzo · Soul Siphon (W)            1.3     3.9     4.3      4.6   3.5
  Cat · Cat Leap (E)                 1.2     2.9     2.0      1.3   1.8
  Demzo · Hellfire Firestorm (E)     0.4     0.6     0.5      0.4   0.5

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1321.3s.
```
