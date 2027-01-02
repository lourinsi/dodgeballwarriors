# Hentopius Rework — Baseline & Verification

## Pre-Change Baseline (post-Pass-1) — do not edit

Recorded **before** any Hentopius-rework code change, on branch `dev` at commit
`59d8286` plus the staged Pass 1 `SkillEntity` work (and the uncommitted Skelly Belly tuning in
`skelly_belly_skills.ts`: `SKULL_BURN_SEC 0.8`, `BONE_WALL_FORWARD_OFFSET 5.5`). The skill-sim bundle was
built from that tree before the first edit, so every number below reflects pre-rework behaviour.

### Commands

```
npm test          # node scripts/verify-skill-entity.mjs
npm run skills    # node scripts/skill-sim.mjs (defaults: 10 games/matchup, seed 1)
```

`npm run skills`: 10 games per matchup on Auto (Standard) + Classic × chill, normal, sweaty, perfect =
2,880 matches + 17,280 one-skill-off replays, 9 warriors, trained network AI, seed 1, 15 threads,
20,160 matches in 1309.8 s.

### Unit tests (`npm test`) — 5/5 PASS

| Suite | Result |
| --- | --- |
| Zero warrior-name checks in SkillEntityManager & Pass 1 handlers | PASS |
| Core SkillEntity hitboxes, incremental IDs, immunities & TickHitGuard | PASS |
| Target-agnostic modifiers, locks, poses, movement & auto-teardown | PASS |
| Pass 1 lifecycles, hitTargetIds state reset, canceler & owner death | PASS |
| Back-to-back deterministic replay (16 matchups, 14,400 frames, 6,623 active SkillEntity frames) | PASS, bit-identical |

### Hentopius focus (all difficulties)

| Mode | Warrior | Slot | Skill | Points | ± | Win% (All → Off) | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G |
| --- | --- | --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | Hentopius | Q | Ink | +25 | 3 | 35% → 10% | 65.6 | 11.9 | 0.2 | 7% | · | · |
| Standard | Hentopius | W | Flick | +22 | 3 | 35% → 13% | 6.9 | 12.3 | 1.8 | · | · | 6.3 |
| Standard | Hentopius | E | Tentacle Slap | +19 | 3 | 35% → 15% | 5.1 | 37.5 | 7.3 | 56% | · | · |
| Classic | Hentopius | Q | Ink | +16 | 3 | 41% → 25% | 57.9 | 12.2 | 0.2 | 7% | · | · |
| Classic | Hentopius | W | Flick | +22 | 3 | 41% → 19% | 6.3 | 13.9 | 2.2 | · | · | 6.0 |
| Classic | Hentopius | E | Tentacle Slap | +22 | 3 | 41% → 20% | 3.4 | 25.1 | 7.3 | 63% | · | · |

Hentopius overall win rate: **35 % Standard**, **41 % Classic**.

### Interaction context (God's Knight, all difficulties)

| Mode | Skill | Points | ± | Win% (All → Off) | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | Divine Aegis (W) | +29 | 3 | 50% → 21% | 6.2 | 4.0 | 0.6 | · | · | 12.9 |
| Standard | God's Hand (E) | +19 | 3 | 50% → 31% | 5.7 | 18.8 | 3.3 | 27% | 3.1 | · |
| Classic | Divine Aegis (W) | +37 | 3 | 48% → 11% | 5.4 | 5.9 | 1.1 | · | · | 11.8 |
| Classic | God's Hand (E) | +18 | 3 | 48% → 30% | 7.2 | 14.9 | 2.1 | 17% | 2.6 | · |

### Hentopius per difficulty

| Mode | Difficulty | Win% | Flick pts | Flick Uses/G | Flick Dmg/G | Flick Blks/G | Slap pts | Slap Uses/G | Slap Dmg/G | Slap Dmg/Use | Slap Hit% |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | chill | 23% | +19 | 3.8 | 15.5 | 3.3 | +14 | 3.0 | 27.1 | 9.1 | 58% |
| Standard | normal | 23% | +15 | 7.0 | 11.4 | 6.5 | +16 | 5.4 | 39.9 | 7.3 | 58% |
| Standard | sweaty | 43% | +29 | 8.4 | 10.0 | 7.6 | +25 | 6.2 | 43.0 | 6.9 | 54% |
| Standard | perfect | 51% | +25 | 8.5 | 12.3 | 7.8 | +22 | 5.9 | 39.9 | 6.7 | 55% |
| Classic | chill | 49% | +21 | 2.8 | 21.1 | 2.7 | +9 | 2.1 | 22.6 | 11.0 | 75% |
| Classic | normal | 27% | +21 | 6.3 | 16.8 | 6.0 | +13 | 3.5 | 23.4 | 6.7 | 60% |
| Classic | sweaty | 36% | +13 | 7.7 | 8.0 | 7.5 | +27 | 4.1 | 28.8 | 7.0 | 61% |
| Classic | perfect | 54% | +34 | 8.3 | 9.8 | 8.0 | +38 | 4.1 | 25.6 | 6.3 | 62% |

### Raw output (`npm run skills`, pre-change)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1309.8s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +75  5         75% → 0%    30.0   79.5      2.7   22%       ·       ·     ·
  Boar          Mud Throw         +74  5         74% → 0%    18.7   25.8      1.4   10%       ·       ·     ·
  Demzo         Ember Toss        +66  5         69% → 3%    26.1   46.2      1.8   14%       ·       ·     ·
  Fastboy       Dash Ball         +53  6         53% → 0%    11.0   21.0      1.9   15%       ·       ·     ·
  Sun           Solar Orb         +43  6         49% → 6%    20.1   40.4      2.0   16%       ·       ·     ·
  God's Knight  Sacred Sword      +41  6         50% → 9%    15.5   43.8      2.8   46%       ·       ·     ·
  Cat           Hairball          +29  6        56% → 28%    22.9   39.6      1.7   14%       ·       ·     ·
  Hentopius     Ink               +23  5         23% → 0%    40.1   18.7      0.5   13%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +3  2          3% → 0%    35.0   22.1      0.6   18%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +43  7        75% → 33%     9.9   14.4      1.5   18%       ·     7.3     ·
  Boar          Iron Hide              +36  6        74% → 38%     4.2      ·        ·     ·       ·       ·  49.1
  Demzo         Soul Siphon            +34  6        69% → 35%     4.2      ·        ·     ·       ·     4.2  22.7
  God's Knight  Divine Aegis           +31  6        50% → 19%     4.1    4.4      1.1     ·       ·     7.9     ·
  Cat           Yarnball               +28  7        56% → 29%    22.4   40.8      1.8   15%       ·       ·     ·
  Sun           Solar Wind             +26  6        49% → 23%     3.3      ·        ·     ·       ·     5.0     ·
  Hentopius     Flick                  +19  5         23% → 4%     3.8   15.5      4.1     ·       ·     3.3     ·
  Fastboy       Homing Ball            +11  6        53% → 41%     3.2   23.5      7.3   57%       ·       ·     ·
  Skelly Belly  Bone Wall               +3  2          3% → 0%     7.2    3.3      0.5    8%       ·    14.5     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +53  6        69% → 16%     3.5   38.3     11.1   21%       ·     1.7      ·
  Witch         Ritual                 +40  7        75% → 35%     3.0      ·        ·     ·       ·       ·  -15.5
  Boar          Rage                   +34  6        74% → 40%     3.1   64.4     20.5   56%       ·     1.9   32.0
  Sun           Sunray                 +31  6        49% → 18%     2.6   43.9     17.1   83%       ·       ·      ·
  God's Knight  God's Hand             +28  6        50% → 23%     3.9   29.2      7.6   62%     4.8       ·      ·
  Cat           Cat Leap               +15  6        56% → 41%     3.3    3.6      1.1   39%     2.3     1.5    3.0
  Hentopius     Tentacle Slap          +14  5         23% → 9%     3.0   27.1      9.1   58%       ·       ·      ·
  Fastboy       Speed of Sound          +9  6        53% → 43%     1.6   40.4     24.7   53%       ·       ·      ·
  Skelly Belly  Requiem                 +3  2          3% → 0%     0.4    6.4     15.0   56%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +73  5         73% → 0%    18.6   12.1      0.7    6%       ·       ·     ·
  Boar          Mud Throw         +73  5         77% → 4%    31.1   13.2      0.4    3%       ·       ·     ·
  Witch         Hex Bolt          +51  6         51% → 0%    59.4   64.4      1.1   10%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +43  6         44% → 1%    48.7   30.5      0.6   18%       ·       ·     ·
  God's Knight  Sacred Sword      +34  6        68% → 34%    21.6   43.5      2.0   40%       ·       ·     ·
  Sun           Solar Orb         +30  5         38% → 8%    28.0   13.6      0.5    4%       ·       ·     ·
  Cat           Hairball          +25  6        41% → 16%    46.7   22.6      0.5    4%       ·       ·     ·
  Demzo         Ember Toss        +24  7        36% → 13%    45.2   25.4      0.6    4%       ·       ·     ·
  Hentopius     Ink               +21  5         23% → 1%    67.1    8.4      0.1    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +52  6        77% → 25%     6.1      ·        ·     ·       ·       ·  67.5
  Witch         Summon Mr. Eyeball     +39  5        51% → 13%    19.6   20.1      1.0   14%       ·    14.8     ·
  Skelly Belly  Bone Wall              +38  6         44% → 6%    10.2    7.1      0.7   12%       ·    17.7     ·
  Sun           Solar Wind             +26  6        38% → 11%     4.4      ·        ·     ·       ·     7.1     ·
  God's Knight  Divine Aegis           +26  6        68% → 41%     5.7    3.9      0.7     ·       ·    11.1     ·
  Fastboy       Homing Ball            +25  6        73% → 48%     5.4   25.8      4.8   42%       ·       ·     ·
  Cat           Yarnball               +22  5        41% → 19%    46.3   27.7      0.6    5%       ·       ·     ·
  Hentopius     Flick                  +15  5         23% → 8%     7.0   11.4      1.6     ·       ·     6.5     ·
  Demzo         Soul Siphon            +15  5        36% → 21%     7.1      ·        ·     ·       ·     7.1  36.3

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +40  6        68% → 28%     6.1   37.9      6.2   52%     6.4       ·      ·
  Witch         Ritual                 +39  7        51% → 12%     6.0      ·        ·     ·       ·       ·  -33.4
  Fastboy       Speed of Sound         +38  6        73% → 35%     3.0   55.6     18.4   40%       ·       ·      ·
  Boar          Rage                   +38  7        77% → 39%     5.4   72.0     13.3   31%       ·     3.4   43.1
  Cat           Cat Leap               +33  6         41% → 9%     8.3   12.8      1.5   51%     7.8     2.9    7.1
  Sun           Sunray                 +31  6         38% → 7%     3.8   57.3     15.1   79%       ·       ·      ·
  Skelly Belly  Requiem                +26  5        44% → 19%     1.3   25.9     20.5   71%       ·       ·      ·
  Demzo         Hellfire Firestorm     +23  6        36% → 14%     6.1   31.0      5.1   14%       ·     2.2      ·
  Hentopius     Tentacle Slap          +16  5         23% → 6%     5.4   39.9      7.3   58%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +64  5        74% → 11%    50.5   36.4      0.7   20%       ·       ·     ·
  Fastboy       Dash Ball         +59  5         60% → 1%    31.0    4.2      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +39  6         44% → 4%    26.1   41.9      1.6   34%       ·       ·     ·
  Sun           Solar Orb         +38  6        71% → 34%    29.2    7.0      0.2    2%       ·       ·     ·
  Hentopius     Ink               +30  6        43% → 13%    77.2   10.1      0.1    5%       ·       ·     ·
  Witch         Hex Bolt          +28  5         28% → 0%    73.8   51.5      0.7    6%       ·       ·     ·
  Demzo         Ember Toss        +24  7        53% → 28%    53.6   11.3      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +24  5         33% → 9%    34.1    2.3      0.1    0%       ·       ·     ·
  Cat           Hairball          +19  6        45% → 26%    55.8    9.6      0.2    2%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +55  6        74% → 19%    10.5    8.7      0.8   12%       ·    17.8     ·
  God's Knight  Divine Aegis           +33  5        44% → 11%     7.2    3.3      0.5     ·       ·    15.3     ·
  Hentopius     Flick                  +29  6        43% → 14%     8.4   10.0      1.2     ·       ·     7.6     ·
  Demzo         Soul Siphon            +26  6        53% → 26%     7.3      ·        ·     ·       ·     7.3  39.2
  Fastboy       Homing Ball            +20  7        60% → 40%     8.9   22.1      2.5   29%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +20  5         28% → 8%    24.3   13.6      0.6    8%       ·    18.1     ·
  Boar          Iron Hide              +16  5        33% → 18%     5.8      ·        ·     ·       ·       ·  65.0
  Cat           Yarnball               +15  6        45% → 30%    55.6    6.4      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +11  6        71% → 60%     4.6      ·        ·     ·       ·     8.1     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +51  6        71% → 21%     4.5   79.8     17.9   73%       ·       ·      ·
  Fastboy       Speed of Sound         +45  6        60% → 15%     5.0   57.6     11.6   24%       ·       ·      ·
  Cat           Cat Leap               +41  6         45% → 4%     9.6   21.8      2.3   60%    13.0     2.9    6.3
  Demzo         Hellfire Firestorm     +29  6        53% → 23%     7.1   23.8      3.3   12%       ·     2.0      ·
  Hentopius     Tentacle Slap          +25  5        43% → 18%     6.2   43.0      6.9   54%       ·       ·      ·
  Witch         Ritual                 +21  5         28% → 6%     7.2      ·        ·     ·       ·       ·  -42.9
  Skelly Belly  Requiem                +21  4        74% → 54%     1.5   24.8     16.8   64%       ·       ·      ·
  God's Knight  God's Hand              +5  5        44% → 39%     6.3    6.3      1.0    8%     1.1       ·      ·
  Boar          Rage                    +3  4        33% → 30%     5.8   19.0      3.3    7%       ·     4.0   29.9

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +68  5        83% → 15%    51.1   36.9      0.7   20%       ·       ·     ·
  Witch         Hex Bolt          +53  6         53% → 0%    67.5   65.8      1.0    8%       ·       ·     ·
  Demzo         Ember Toss        +36  6        56% → 20%    52.9    8.4      0.2    1%       ·       ·     ·
  God's Knight  Sacred Sword      +32  6         40% → 8%    27.4   45.2      1.6   36%       ·       ·     ·
  Hentopius     Ink               +26  5        51% → 26%    78.1   10.5      0.1    5%       ·       ·     ·
  Fastboy       Dash Ball         +24  5         24% → 0%    32.5    4.0      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +23  6        76% → 54%    24.4    3.7      0.2    1%       ·       ·     ·
  Cat           Hairball          +14  5        44% → 30%    53.5    3.4      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +12  4        23% → 11%    33.7    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +43  6        83% → 40%    10.6   13.5      1.3   17%       ·    16.9     ·
  Witch         Summon Mr. Eyeball     +34  6        53% → 19%    22.1   12.2      0.6    8%       ·    15.8     ·
  Demzo         Soul Siphon            +26  5        56% → 31%     6.8      ·        ·     ·       ·     6.8  35.0
  God's Knight  Divine Aegis           +26  5        40% → 14%     7.7    4.3      0.6     ·       ·    17.1     ·
  Hentopius     Flick                  +25  5        51% → 26%     8.5   12.3      1.4     ·       ·     7.8     ·
  Sun           Solar Wind             +13  5        76% → 64%     3.9      ·        ·     ·       ·     6.1     ·
  Boar          Iron Hide              +12  4        23% → 11%     5.5      ·        ·     ·       ·       ·  62.2
  Cat           Yarnball                +8  5        44% → 36%    53.3    4.9      0.1    1%       ·       ·     ·
  Fastboy       Homing Ball             +6  5        24% → 18%     9.2   11.8      1.3   19%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +56  6        76% → 20%     3.8   82.8     21.6   65%       ·       ·      ·
  Witch         Ritual                 +47  6         53% → 6%     6.7      ·        ·     ·       ·       ·  -39.0
  Demzo         Hellfire Firestorm     +39  5        56% → 18%     6.9   27.6      4.0   16%       ·     2.0      ·
  Cat           Cat Leap               +37  5         44% → 8%     9.5   22.5      2.4   64%    13.2     2.0    4.7
  Hentopius     Tentacle Slap          +22  7        51% → 29%     5.9   39.9      6.7   55%       ·       ·      ·
  Skelly Belly  Requiem                +11  4        83% → 72%     1.4   24.2     17.0   71%       ·       ·      ·
  God's Knight  God's Hand              +5  5        40% → 35%     6.3    1.8      0.3    2%     0.3       ·      ·
  Fastboy       Speed of Sound          +4  4        24% → 20%     5.0   34.4      6.9   16%       ·       ·      ·
  Boar          Rage                    +1  4        23% → 22%     5.6    8.8      1.6    4%       ·     4.1   25.2

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +52  3         52% → 0%    23.3   10.3      0.4    4%       ·       ·     ·
  Witch         Hex Bolt          +52  3         52% → 0%    57.7   65.3      1.1   10%       ·       ·     ·
  Boar          Mud Throw         +45  3         52% → 6%    29.4   10.4      0.4    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +44  3         51% → 7%    46.3   31.5      0.7   19%       ·       ·     ·
  Demzo         Ember Toss        +38  3        53% → 16%    44.4   22.8      0.5    4%       ·       ·     ·
  God's Knight  Sacred Sword      +37  3        50% → 14%    22.7   43.6      1.9   38%       ·       ·     ·
  Sun           Solar Orb         +33  3        58% → 25%    25.4   16.2      0.6    5%       ·       ·     ·
  Hentopius     Ink               +25  3        35% → 10%    65.6   11.9      0.2    7%       ·       ·     ·
  Cat           Hairball          +22  3        47% → 25%    44.7   18.8      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +35  3        51% → 16%     9.6    8.1      0.8   12%       ·    16.7     ·
  Witch         Summon Mr. Eyeball     +34  3        52% → 18%    19.0   15.1      0.8   11%       ·    14.0     ·
  Boar          Iron Hide              +29  3        52% → 23%     5.4      ·        ·     ·       ·       ·  60.9
  God's Knight  Divine Aegis           +29  3        50% → 21%     6.2    4.0      0.6     ·       ·    12.9     ·
  Demzo         Soul Siphon            +25  3        53% → 28%     6.3      ·        ·     ·       ·     6.3  33.3
  Hentopius     Flick                  +22  3        35% → 13%     6.9   12.3      1.8     ·       ·     6.3     ·
  Sun           Solar Wind             +19  3        58% → 39%     4.1      ·        ·     ·       ·     6.6     ·
  Cat           Yarnball               +18  3        47% → 29%    44.4   19.9      0.4    4%       ·       ·     ·
  Fastboy       Homing Ball            +16  3        52% → 37%     6.7   20.8      3.1   31%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +42  3        58% → 16%     3.7   65.9     18.0   74%       ·       ·      ·
  Witch         Ritual                 +37  3        52% → 15%     5.7      ·        ·     ·       ·       ·  -32.7
  Demzo         Hellfire Firestorm     +36  3        53% → 18%     5.9   30.2      5.1   15%       ·     2.0      ·
  Cat           Cat Leap               +31  3        47% → 15%     7.7   15.2      2.0   57%     9.1     2.3    5.3
  Fastboy       Speed of Sound         +24  3        52% → 28%     3.6   47.0     12.9   28%       ·       ·      ·
  God's Knight  God's Hand             +19  3        50% → 31%     5.7   18.8      3.3   27%     3.1       ·      ·
  Hentopius     Tentacle Slap          +19  3        35% → 15%     5.1   37.5      7.3   56%       ·       ·      ·
  Boar          Rage                   +19  3        52% → 33%     5.0   41.0      8.2   18%       ·     3.4   32.6
  Skelly Belly  Requiem                +15  2        51% → 36%     1.1   20.3     17.7   68%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Fastboy · Dash Ball (Q)             +53     +73     +59      +24  +52
  Witch · Hex Bolt (Q)                +75     +51     +28      +53  +52
  Boar · Mud Throw (Q)                +74     +73     +24      +12  +45
  Skelly Belly · Skeleton Ball (Q)     +3     +43     +64      +68  +44
  Sun · Sunray (E)                    +31     +31     +51      +56  +42
  Demzo · Ember Toss (Q)              +66     +24     +24      +36  +38
  Witch · Ritual (E)                  +40     +39     +21      +47  +37
  God's Knight · Sacred Sword (Q)     +41     +34     +39      +32  +37
  Demzo · Hellfire Firestorm (E)      +53     +23     +29      +39  +36
  Skelly Belly · Bone Wall (W)         +3     +38     +55      +43  +35
  Witch · Summon Mr. Eyeball (W)      +43     +39     +20      +34  +34
  Sun · Solar Orb (Q)                 +43     +30     +38      +23  +33
  Cat · Cat Leap (E)                  +15     +33     +41      +37  +31
  Boar · Iron Hide (W)                +36     +52     +16      +12  +29
  God's Knight · Divine Aegis (W)     +31     +26     +33      +26  +29
  Demzo · Soul Siphon (W)             +34     +15     +26      +26  +25
  Hentopius · Ink (Q)                 +23     +21     +30      +26  +25
  Fastboy · Speed of Sound (E)         +9     +38     +45       +4  +24
  Cat · Hairball (Q)                  +29     +25     +19      +14  +22
  Hentopius · Flick (W)               +19     +15     +29      +25  +22
  God's Knight · God's Hand (E)       +28     +40      +5       +5  +19
  Hentopius · Tentacle Slap (E)       +14     +16     +25      +22  +19
  Sun · Solar Wind (W)                +26     +26     +11      +13  +19
  Boar · Rage (E)                     +34     +38      +3       +1  +19
  Cat · Yarnball (W)                  +28     +22     +15       +8  +18
  Fastboy · Homing Ball (W)           +11     +25     +20       +6  +16
  Skelly Belly · Requiem (E)           +3     +26     +21      +11  +15

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      14.5    17.7    17.8     16.9  16.7
  Witch · Summon Mr. Eyeball (W)     7.3    14.8    18.1     15.8  14.0
  God's Knight · Divine Aegis (W)    7.9    11.1    15.3     17.1  12.9
  Sun · Solar Wind (W)               5.0     7.1     8.1      6.1   6.6
  Demzo · Soul Siphon (W)            4.2     7.1     7.3      6.8   6.3
  Hentopius · Flick (W)              3.3     6.5     7.6      7.8   6.3
  Boar · Rage (E)                    1.9     3.4     4.0      4.1   3.4
  Cat · Cat Leap (E)                 1.5     2.9     2.9      2.0   2.3
  Demzo · Hellfire Firestorm (E)     1.7     2.2     2.0      2.0   2.0

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +79  5         79% → 0%    22.9   82.2      3.6   29%       ·       ·     ·
  God's Knight  Sacred Sword      +57  6         57% → 0%    16.0   54.0      3.4   44%       ·       ·     ·
  Demzo         Ember Toss        +51  6         53% → 3%    18.0   47.3      2.6   23%       ·       ·     ·
  Hentopius     Ink               +49  6         49% → 0%    32.4   27.3      0.8   20%       ·       ·     ·
  Boar          Mud Throw         +48  6         48% → 0%    16.1   22.1      1.4   10%       ·       ·     ·
  Sun           Solar Orb         +36  6         45% → 9%    15.0   28.4      1.9   19%       ·       ·     ·
  Cat           Hairball          +34  6        60% → 26%    19.5   41.9      2.2   19%       ·       ·     ·
  Fastboy       Dash Ball         +30  5         30% → 0%     7.7   12.7      1.7   15%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +24  5         30% → 6%    36.1   38.8      1.1   26%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Cat           Yarnball               +41  6        60% → 19%    29.7   39.9      1.3   11%       ·       ·     ·
  God's Knight  Divine Aegis           +39  6        57% → 18%     2.9    6.7      2.3     ·       ·     5.4     ·
  Witch         Summon Mr. Eyeball     +35  6        79% → 44%     6.5   10.3      1.6   20%       ·     4.5     ·
  Boar          Iron Hide              +26  6        48% → 21%     5.2      ·        ·     ·       ·       ·  59.4
  Sun           Solar Wind             +23  6        45% → 23%     3.2      ·        ·     ·       ·     5.0     ·
  Hentopius     Flick                  +21  5        49% → 28%     2.8   21.1      7.4     ·       ·     2.7     ·
  Skelly Belly  Bone Wall              +18  5        30% → 13%     7.5    9.9      1.3   18%       ·    12.8     ·
  Fastboy       Homing Ball             +5  5        30% → 25%     3.2   14.0      4.4   34%       ·       ·     ·
  Demzo         Soul Siphon             +3  4        53% → 51%     1.5      ·        ·     ·       ·     1.5  11.0

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +65  6        79% → 14%     2.8      ·        ·     ·       ·       ·  -12.9
  Demzo         Hellfire Firestorm     +51  6         53% → 3%     3.8   33.5      8.9   22%       ·     1.7      ·
  Cat           Cat Leap               +43  6        60% → 17%     3.8    2.4      0.6   26%     1.6     1.1    3.3
  Sun           Sunray                 +38  7         45% → 7%     2.9   51.5     18.0   83%       ·       ·      ·
  God's Knight  God's Hand             +21  7        57% → 36%     5.2   21.5      4.1   34%     3.9       ·      ·
  Fastboy       Speed of Sound         +10  6        30% → 20%     1.9   43.9     22.8   61%       ·       ·      ·
  Boar          Rage                    +9  7        48% → 38%     4.0   50.6     12.6   45%       ·     2.4   48.4
  Hentopius     Tentacle Slap           +9  5        49% → 40%     2.1   22.6     11.0   75%       ·       ·      ·
  Skelly Belly  Requiem                 +8  3        30% → 23%     0.4   10.6     26.4   88%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +76  5         77% → 1%    38.9   75.7      1.9   18%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         63% → 0%    13.0    3.2      0.2    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +63  5         71% → 9%    45.1   40.8      0.9   24%       ·       ·     ·
  Boar          Mud Throw         +46  6         49% → 3%    21.1    7.9      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +39  6        61% → 22%    23.7   28.0      1.2   21%       ·       ·     ·
  Demzo         Ember Toss        +31  6        43% → 12%    31.2   22.5      0.7    7%       ·       ·     ·
  Hentopius     Ink               +17  5        27% → 10%    55.4    7.7      0.1    5%       ·       ·     ·
  Sun           Solar Orb         +16  6        28% → 13%    26.3    9.6      0.4    3%       ·       ·     ·
  Cat           Hairball           +9  6        31% → 23%    36.1   22.3      0.6    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +52  6         61% → 9%     5.2    8.9      1.7     ·       ·    11.3     ·
  Skelly Belly  Bone Wall              +40  6        71% → 31%     9.6   12.1      1.3   18%       ·    15.7     ·
  Boar          Iron Hide              +33  5        49% → 16%     5.6      ·        ·     ·       ·       ·  61.7
  Witch         Summon Mr. Eyeball     +29  6        77% → 48%    13.9   16.4      1.2   14%       ·     9.1     ·
  Fastboy       Homing Ball            +24  6        63% → 39%     5.9   15.5      2.6   23%       ·       ·     ·
  Demzo         Soul Siphon            +21  6        43% → 22%     4.1      ·        ·     ·       ·     4.1  23.5
  Hentopius     Flick                  +21  5         27% → 6%     6.3   16.8      2.7     ·       ·     6.0     ·
  Cat           Yarnball               +20  6        31% → 11%    49.9   17.9      0.4    3%       ·       ·     ·
  Sun           Solar Wind             +18  6        28% → 10%     5.5      ·        ·     ·       ·     8.5     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +66  6        77% → 11%     4.7      ·        ·     ·       ·       ·  -25.0
  Fastboy       Speed of Sound         +55  6         63% → 8%     3.6   65.1     17.9   48%       ·       ·      ·
  God's Knight  God's Hand             +34  6        61% → 26%     8.0   25.8      3.2   26%     4.3       ·      ·
  Demzo         Hellfire Firestorm     +28  5        43% → 16%     6.6   27.5      4.2   15%       ·     2.1      ·
  Skelly Belly  Requiem                +26  5        71% → 46%     1.1   29.6     26.9   75%       ·       ·      ·
  Cat           Cat Leap               +24  5         31% → 8%     8.5    9.2      1.1   37%     5.8     2.7    7.1
  Sun           Sunray                 +22  6         28% → 6%     5.0   49.5      9.8   61%       ·       ·      ·
  Hentopius     Tentacle Slap          +13  6        27% → 14%     3.5   23.4      6.7   60%       ·       ·      ·
  Boar          Rage                   +11  7        49% → 39%     5.5   51.3      9.4   29%       ·     3.9   41.0

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +55  6        85% → 30%    48.9   40.3      0.8   23%       ·       ·     ·
  Fastboy       Dash Ball         +38  6         40% → 2%    23.1    1.1      0.0    1%       ·       ·     ·
  Witch         Hex Bolt          +35  5         35% → 0%    68.6   58.2      0.8    7%       ·       ·     ·
  Boar          Mud Throw         +34  6        48% → 13%    23.0    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +34  7        54% → 19%    24.8   21.1      0.8   19%       ·       ·     ·
  Cat           Hairball          +18  6        39% → 21%    43.0    6.6      0.2    1%       ·       ·     ·
  Sun           Solar Orb         +14  6        69% → 55%    28.3    0.9      0.0    0%       ·       ·     ·
  Hentopius     Ink                -3  7        36% → 39%    70.1    5.8      0.1    4%       ·       ·     ·
  Demzo         Ember Toss         -4  4        45% → 49%    37.7    3.2      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +45  6         54% → 9%     6.7    5.1      0.8     ·       ·    15.1     ·
  Skelly Belly  Bone Wall              +33  5        85% → 52%    10.3   12.4      1.2   18%       ·    16.4     ·
  Demzo         Soul Siphon            +28  5        45% → 17%     4.7      ·        ·     ·       ·     4.7  20.6
  Boar          Iron Hide              +23  5        48% → 24%     4.9      ·        ·     ·       ·       ·  53.8
  Cat           Yarnball               +20  5        39% → 19%    55.6    5.1      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +18  6        69% → 51%     5.4      ·        ·     ·       ·     8.9     ·
  Witch         Summon Mr. Eyeball     +18  6        35% → 18%    24.9   10.6      0.4    6%       ·    17.2     ·
  Hentopius     Flick                  +13  6        36% → 23%     7.7    8.0      1.0     ·       ·     7.5     ·
  Fastboy       Homing Ball            +13  6        40% → 28%     9.4   12.3      1.3   14%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +59  6        69% → 11%     5.2   69.3     13.5   48%       ·       ·      ·
  Demzo         Hellfire Firestorm     +36  5         45% → 9%     7.3   20.9      2.9   11%       ·     2.3      ·
  Cat           Cat Leap               +32  6         39% → 7%    10.2   18.5      1.8   50%    10.8     1.5    5.5
  Fastboy       Speed of Sound         +31  6         40% → 9%     5.3   48.7      9.2   23%       ·       ·      ·
  Witch         Ritual                 +31  6         35% → 4%     7.6      ·        ·     ·       ·       ·  -45.6
  Hentopius     Tentacle Slap          +27  6         36% → 9%     4.1   28.8      7.0   61%       ·       ·      ·
  God's Knight  God's Hand             +15  7        54% → 39%     8.2   11.9      1.5   12%     2.0       ·      ·
  Skelly Belly  Requiem                +13  4        85% → 72%     1.3   29.6     22.6   69%       ·       ·      ·
  Boar          Rage                   +12  6        48% → 36%     5.7   24.6      4.3   14%       ·     4.0   29.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +55  5        89% → 34%    48.3   40.7      0.8   23%       ·       ·     ·
  Fastboy       Dash Ball         +32  6         34% → 3%    24.1    1.7      0.1    1%       ·       ·     ·
  Cat           Hairball          +29  5        61% → 31%    43.1    3.4      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +20  4         20% → 0%    70.5   49.8      0.7    6%       ·       ·     ·
  God's Knight  Sacred Sword      +14  4         21% → 6%    24.5   20.0      0.8   19%       ·       ·     ·
  Sun           Solar Orb         +11  6        78% → 66%    27.1    0.6      0.0    0%       ·       ·     ·
  Boar          Mud Throw          +8  5        30% → 23%    23.9    0.2      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         +6  4        64% → 58%    38.9    3.0      0.1    1%       ·       ·     ·
  Hentopius     Ink                +1  5        54% → 53%    73.5    8.1      0.1    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +38  5        64% → 26%     4.7      ·        ·     ·       ·     4.7  19.9
  Hentopius     Flick                  +34  5        54% → 21%     8.3    9.8      1.2     ·       ·     8.0     ·
  Cat           Yarnball               +29  5        61% → 32%    54.7    8.0      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +28  5         30% → 3%     5.0      ·        ·     ·       ·       ·  55.3
  Skelly Belly  Bone Wall              +19  4        89% → 69%    10.2   13.6      1.3   19%       ·    17.1     ·
  Witch         Summon Mr. Eyeball     +18  5         20% → 2%    25.6    9.6      0.4    6%       ·    18.6     ·
  Sun           Solar Wind             +11  5        78% → 66%     5.0      ·        ·     ·       ·     8.4     ·
  God's Knight  Divine Aegis           +11  4        21% → 10%     6.7    3.1      0.5     ·       ·    15.2     ·
  Fastboy       Homing Ball             +6  6        34% → 29%     9.9    6.4      0.6   13%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +56  5        78% → 21%     4.9   69.5     14.1   48%       ·       ·      ·
  Cat           Cat Leap               +40  5        61% → 21%    10.1   21.5      2.1   56%    12.8     1.1    4.9
  Hentopius     Tentacle Slap          +38  6        54% → 16%     4.1   25.6      6.3   62%       ·       ·      ·
  Demzo         Hellfire Firestorm     +36  5        64% → 28%     7.6   21.1      2.8   10%       ·     1.6      ·
  Fastboy       Speed of Sound         +24  6        34% → 10%     5.5   39.0      7.1   16%       ·       ·      ·
  Witch         Ritual                 +12  5         20% → 8%     7.8      ·        ·     ·       ·       ·  -47.0
  Skelly Belly  Requiem                 +5  2        89% → 84%     1.2   29.6     24.9   73%       ·       ·      ·
  God's Knight  God's Hand              +0  5        21% → 21%     7.5    0.5      0.1    0%     0.1       ·      ·
  Boar          Rage                    -3  5        30% → 33%     5.7    6.2      1.1    5%       ·     4.0   25.6

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +52  3         53% → 0%    50.2   66.5      1.3   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +49  3        69% → 20%    44.6   40.1      0.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +41  3         42% → 1%    17.0    4.7      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +36  3        48% → 12%    22.2   30.8      1.4   24%       ·       ·     ·
  Boar          Mud Throw         +34  3        44% → 10%    21.0    7.7      0.4    3%       ·       ·     ·
  Cat           Hairball          +22  3        48% → 25%    35.4   18.5      0.5    5%       ·       ·     ·
  Demzo         Ember Toss        +21  3        51% → 30%    31.5   19.0      0.6    6%       ·       ·     ·
  Sun           Solar Orb         +19  3        55% → 36%    24.2    9.9      0.4    4%       ·       ·     ·
  Hentopius     Ink               +16  3        41% → 25%    57.9   12.2      0.2    7%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +37  3        48% → 11%     5.4    5.9      1.1     ·       ·    11.8     ·
  Cat           Yarnball               +28  3        48% → 20%    47.5   17.7      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +28  3        44% → 16%     5.2      ·        ·     ·       ·       ·  57.5
  Skelly Belly  Bone Wall              +28  3        69% → 41%     9.4   12.0      1.3   18%       ·    15.5     ·
  Witch         Summon Mr. Eyeball     +25  3        53% → 28%    17.7   11.7      0.7    9%       ·    12.3     ·
  Demzo         Soul Siphon            +22  3        51% → 29%     3.8      ·        ·     ·       ·     3.8  18.7
  Hentopius     Flick                  +22  3        41% → 19%     6.3   13.9      2.2     ·       ·     6.0     ·
  Sun           Solar Wind             +18  3        55% → 38%     4.8      ·        ·     ·       ·     7.7     ·
  Fastboy       Homing Ball            +12  3        42% → 30%     7.1   12.0      1.7   18%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +44  3        55% → 11%     4.5   60.0     13.4   57%       ·       ·      ·
  Witch         Ritual                 +43  3         53% → 9%     5.7      ·        ·     ·       ·       ·  -32.6
  Demzo         Hellfire Firestorm     +37  3        51% → 14%     6.3   25.8      4.1   14%       ·     1.9      ·
  Cat           Cat Leap               +35  3        48% → 13%     8.1   12.9      1.6   46%     7.7     1.6    5.2
  Fastboy       Speed of Sound         +30  3        42% → 12%     4.1   49.2     12.0   30%       ·       ·      ·
  Hentopius     Tentacle Slap          +22  3        41% → 20%     3.4   25.1      7.3   63%       ·       ·      ·
  God's Knight  God's Hand             +18  3        48% → 30%     7.2   14.9      2.1   17%     2.6       ·      ·
  Skelly Belly  Requiem                +13  2        69% → 56%     1.0   24.8     24.8   73%       ·       ·      ·
  Boar          Rage                    +7  3        44% → 36%     5.2   33.1      6.3   21%       ·     3.5   36.2

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +79     +76     +35      +20  +52
  Skelly Belly · Skeleton Ball (Q)    +24     +63     +55      +55  +49
  Sun · Sunray (E)                    +38     +22     +59      +56  +44
  Witch · Ritual (E)                  +65     +66     +31      +12  +43
  Fastboy · Dash Ball (Q)             +30     +63     +38      +32  +41
  Demzo · Hellfire Firestorm (E)      +51     +28     +36      +36  +37
  God's Knight · Divine Aegis (W)     +39     +52     +45      +11  +37
  God's Knight · Sacred Sword (Q)     +57     +39     +34      +14  +36
  Cat · Cat Leap (E)                  +43     +24     +32      +40  +35
  Boar · Mud Throw (Q)                +48     +46     +34       +8  +34
  Fastboy · Speed of Sound (E)        +10     +55     +31      +24  +30
  Cat · Yarnball (W)                  +41     +20     +20      +29  +28
  Boar · Iron Hide (W)                +26     +33     +23      +28  +28
  Skelly Belly · Bone Wall (W)        +18     +40     +33      +19  +28
  Witch · Summon Mr. Eyeball (W)      +35     +29     +18      +18  +25
  Cat · Hairball (Q)                  +34      +9     +18      +29  +22
  Demzo · Soul Siphon (W)              +3     +21     +28      +38  +22
  Hentopius · Flick (W)               +21     +21     +13      +34  +22
  Hentopius · Tentacle Slap (E)        +9     +13     +27      +38  +22
  Demzo · Ember Toss (Q)              +51     +31      -4       +6  +21
  Sun · Solar Orb (Q)                 +36     +16     +14      +11  +19
  God's Knight · God's Hand (E)       +21     +34     +15       +0  +18
  Sun · Solar Wind (W)                +23     +18     +18      +11  +18
  Hentopius · Ink (Q)                 +49     +17      -3       +1  +16
  Skelly Belly · Requiem (E)           +8     +26     +13       +5  +13
  Fastboy · Homing Ball (W)            +5     +24     +13       +6  +12
  Boar · Rage (E)                      +9     +11     +12       -3   +7

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      12.8    15.7    16.4     17.1  15.5
  Witch · Summon Mr. Eyeball (W)     4.5     9.1    17.2     18.6  12.3
  God's Knight · Divine Aegis (W)    5.4    11.3    15.1     15.2  11.8
  Sun · Solar Wind (W)               5.0     8.5     8.9      8.4   7.7
  Hentopius · Flick (W)              2.7     6.0     7.5      8.0   6.0
  Demzo · Soul Siphon (W)            1.5     4.1     4.7      4.7   3.8
  Boar · Rage (E)                    2.4     3.9     4.0      4.0   3.5
  Demzo · Hellfire Firestorm (E)     1.7     2.1     2.3      1.6   1.9
  Cat · Cat Leap (E)                 1.1     2.7     1.5      1.1   1.6

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1309.8s.

```

---

## Post-Rework Verification

Same commands, same seed and settings (`npm run skills`: 20,160 matches in 1343.7 s, seed 1, 15 threads),
run on the final rework code. The `±` column of the report is about 2–3 points at all-difficulty level, so point
deltas under ~5 are within noise.

### Checks

| Check | Result |
| --- | --- |
| `npm test` | **7/7 PASS** (5 original suites + 2 new rework suites; 4b updated to stop-and-sweep) |
| Zero warrior-name checks (`skillEntity.ts`, `pass1Skills.ts`) | PASS |
| Deterministic replay (16 matchups, 14,400 frames, 5,597 active SkillEntity frames) | PASS, bit-identical fresh vs reset |
| `npx tsc -b` | clean |
| `npm run build` | success (pre-existing >500 kB chunk warning only) |
| `npm run lint` | 0 errors (warnings are the pre-existing rig ref-mutation pattern) |

### Before / after — Hentopius (all difficulties)

| Mode | Skill | Points | Win% (All → Off) | Uses/G | Dmg/G | Dmg/Use | Hit% | Blks/G |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | Ink (Q) | +25 → +23 (−2) | 35→10% ⇒ 30→6% | 65.6 → 69.3 | 11.9 → 11.9 | 0.2 → 0.2 | 7% → 6% | · |
| Standard | Flick (W) | +22 → +17 (**−5**) | 35→13% ⇒ 30→13% | 6.9 → 7.6 | 12.3 → **1.5** | 1.8 → 0.2 | · | 6.3 → 6.8 |
| Standard | Tentacle Slap (E) | +19 → +19 (0) | 35→15% ⇒ 30→11% | 5.1 → 5.2 | 37.5 → 38.2 | 7.3 → 7.4 | 56% → 60% | · |
| Classic | Ink (Q) | +16 → +13 (−3) | 41→25% ⇒ 30→18% | 57.9 → 58.5 | 12.2 → 12.2 | 0.2 → 0.2 | 7% → 6% | · |
| Classic | Flick (W) | +22 → +11 (**−11**) | 41→19% ⇒ 30→19% | 6.3 → 6.9 | 13.9 → **0.4** | 2.2 → 0.1 | · | 6.0 → 6.3 |
| Classic | Tentacle Slap (E) | +22 → +19 (−3) | 41→20% ⇒ 30→12% | 3.4 → 3.4 | 25.1 → 23.7 | 7.3 → 7.0 | 63% → 62% | · |

Hentopius overall win rate: **Standard 35 % → 30 %**, **Classic 41 % → 30 %**.

### Before / after — God's Knight interaction context (all difficulties)

| Mode | Skill | Points | Win% (All → Off) | Uses/G | Dmg/G | Hit% | CC s/G | Blks/G |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | Divine Aegis (W) | +29 → +24 | 50→21% ⇒ 49→25% | 6.2 → 6.3 | 4.0 → 4.3 | · | · | 12.9 → 13.3 |
| Standard | God's Hand (E) | +19 → +20 | 50→31% ⇒ 49→29% | 5.7 → 5.7 | 18.8 → 19.0 | 27% → 27% | 3.1 → 3.1 | · |
| Classic | Divine Aegis (W) | +37 → +29 | 48→11% ⇒ 44→15% | 5.4 → 5.4 | 5.9 → 6.3 | · | · | 11.8 → 11.7 |
| Classic | God's Hand (E) | +18 → +11 | 48→30% ⇒ 44→33% | 7.2 → 7.1 | 14.9 → 14.1 | 17% → 16% | 2.6 → 2.5 | · |

### Hentopius per difficulty (after)

| Mode | Difficulty | Win% | Flick pts | Flick Uses/G | Flick Dmg/G | Flick Blks/G | Slap pts | Slap Uses/G | Slap Dmg/G | Slap Dmg/Use | Slap Hit% |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | chill | 14% | +9 | 4.7 | 3.6 | 3.7 | +8 | 2.7 | 26.0 | 9.5 | 68% |
| Standard | normal | 20% | +14 | 7.5 | 1.8 | 6.7 | +20 | 5.4 | 39.7 | 7.4 | 59% |
| Standard | sweaty | 40% | +28 | 9.1 | 0.3 | 8.4 | +26 | 6.6 | 44.7 | 6.8 | 56% |
| Standard | perfect | 44% | +18 | 9.0 | 0.2 | 8.2 | +21 | 6.0 | 42.3 | 7.0 | 62% |
| Classic | chill | 41% | +14 | 4.3 | 0.9 | 3.3 | +16 | 2.3 | 23.9 | 10.6 | 76% |
| Classic | normal | 14% | +6 | 7.6 | · | 6.9 | +11 | 3.9 | 26.1 | 6.6 | 61% |
| Classic | sweaty | 28% | +4 | 7.7 | 0.4 | 7.2 | +18 | 3.8 | 24.4 | 6.5 | 58% |
| Classic | perfect | 39% | +21 | 7.9 | 0.3 | 7.7 | +29 | 3.7 | 20.5 | 5.6 | 59% |

### Reading the deltas

- **Flick still blocks as much as before, but its returns no longer do damage.** Blks/G is flat or up (Std 6.3 → 6.8,
  Classic 6.0 → 6.3), and uses rose slightly, so the 0.25 s reflex window catches threats as reliably as the old held
  guard. But Dmg/G fell from ~12–14 to ~0.4–1.5. Before the rework, a flicked ball was aimed at the opponent and could
  ricochet off the side walls. Now it goes where the contact segment sends it (straight along facing, or ±28°) and
  can't bounce, so it rarely lines up with a moving opponent. This accounts for most of Hentopius's lost win rate
  (−5 Std / −11 Classic Flick points). It follows directly from the spec (segment angles, no wall bounce). If this
  should be rebalanced, the knobs are the named constants `FLICK_DEFLECT_ANGLE_DEG`, `TENTACLE_DEFLECT_SPEED_MULT` and
  `FLICK_CENTER_HALF_ANGLE_DEG`; this pass doesn't change them.
- **Tentacle Slap is unchanged in value** (Std +19 → +19, Classic +22 → +19, within noise). Hit% rose slightly in
  Standard (56 → 60 %). Winions no longer shrink it or reduce its damage, and against shields it still sweeps, so it
  doesn't come up empty. Dmg/Use is unchanged.
- **Divine Aegis** dropped a little (Std −5, Classic −8 points; Blks/G unchanged). It now stops the thrust but takes the
  5-damage sweep that reaches just behind the shield, where it used to cancel the whole slap.
- **God's Hand** is unchanged in Standard and lower in Classic (+18 → +11, about 2.5 standard errors). Its usage, hit
  rate and CC are unchanged, so the drop most likely comes from the matchup mix shifting as Hentopius weakened.
  Canceling extending/sweeping tentacles is a rare, small effect.

### Edge cases verified (`npm test` suites 6 & 7)

- Tentacle vs **Divine Aegis**: halts at the shield face (z = −5.60 = GK z + offset 0.3 + half-depth 0.3; the face
  comes from the SkillDefinition `tuning`). Thrust deals 0 damage. The sweep runs from exactly the recorded impact point
  and never past the face, and it hits GK for exactly `TENTACLE_SWEEP_DAMAGE` (5) because the arc geometry reaches
  0.6 units behind the impact. Aegis counts it as a block and flashes at the contact point.
- Tentacle vs **Flick**: the Standard reflex predictor fires Flick in time. The tentacle halts on the C face
  (z = −4.97 = offset 0.95 + band 0.28), sweeps from there, and the caster takes 0 damage, since the C sits 1.23 units
  ahead and the arc can't reach.
- Tentacle vs **Winions**: the Winion in the lane is killed (kill/absorb count and lateral nudge kept). The witch takes
  full 10 (thrust) + 5 (sweep), `sizeMult` stays 1, and the ray width never shrinks. Winion immunity doesn't extend to
  Solar Wind (still shrinks).
- Tentacle vs **God's Hand**: hard-cancels from both `extending` and `sweeping` straight into `retracting` with an
  `interrupt` event, empty tags, and a ray-only hitbox. No damage after the cancel, the entity expires, and cast/move
  locks clear. Cooldown is still paid.
- **Flick** window: exactly 15 live ticks (0.25 s), then 24 ticks (0.4 s) of ink smear with no tags or pose. A ball
  that arrives during the smear isn't reflected and hits Hentopius.
- **Flick** segments: left / center / right go back at +28° / 0° / −28° off facing, at 1.5× speed, angled toward the
  side that was touched. The flash event is on the C-curve at the touched point (matching `data.lastContactX/Z`, which
  the renderer reads). No `wall_bounce` and no vx reversal while the ball is in flight. One reflection per ball: a
  flicked ball forced back into the live C is never flicked again (`hitTargetIds`).

### Fixes found while verifying

- `findExtendingContact` used to OR both overlap orders. The order that treats the 0.85-wide thrust as round-capped
  circles stopped the tentacle tip 0.85 short of thin zones such as the C-curve. It now uses only the flat-fronted lane
  test, which is exact against the rect Aegis and the crescent Flick alike.
- `predictFlickContactSec` (Standard reflex + Classic AI timing) had the same issue and fired ~0.06 s early. It's now
  aligned with the engine halt test.

### Raw output (`npm run skills`, post-rework)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1343.7s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +75  5         75% → 0%    30.3   78.5      2.6   21%       ·       ·     ·
  Boar          Mud Throw         +73  5         73% → 0%    18.5   26.4      1.4   10%       ·       ·     ·
  Demzo         Ember Toss        +65  5         68% → 3%    25.4   44.3      1.7   14%       ·       ·     ·
  Fastboy       Dash Ball         +57  6         57% → 0%    11.6   21.3      1.8   15%       ·       ·     ·
  Sun           Solar Orb         +46  6         51% → 5%    20.3   41.0      2.0   16%       ·       ·     ·
  God's Knight  Sacred Sword      +36  6        49% → 13%    15.5   40.9      2.6   45%       ·       ·     ·
  Cat           Hairball          +28  6        59% → 31%    23.0   41.0      1.8   14%       ·       ·     ·
  Hentopius     Ink               +14  4         14% → 0%    43.3   17.7      0.4   12%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +5  2          5% → 0%    35.3   23.5      0.7   18%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +44  6        75% → 31%    10.0   15.3      1.5   19%       ·     7.5     ·
  Demzo         Soul Siphon            +33  6        68% → 35%     4.0      ·        ·     ·       ·     4.0  22.0
  Boar          Iron Hide              +31  7        73% → 41%     4.2      ·        ·     ·       ·       ·  49.0
  Cat           Yarnball               +29  7        59% → 30%    22.6   39.8      1.8   15%       ·       ·     ·
  Sun           Solar Wind             +28  5        51% → 24%     3.4      ·        ·     ·       ·     5.0     ·
  God's Knight  Divine Aegis           +23  6        49% → 26%     4.1    5.1      1.2     ·       ·     8.1     ·
  Fastboy       Homing Ball            +18  6        57% → 40%     3.4   23.6      7.0   54%       ·       ·     ·
  Hentopius     Flick                   +9  4         14% → 5%     4.7    3.6      0.8     ·       ·     3.7     ·
  Skelly Belly  Bone Wall               +5  2          5% → 0%     7.3    3.3      0.4    7%       ·    13.9     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +53  6        68% → 15%     3.4   39.9     11.9   22%       ·     1.7      ·
  Witch         Ritual                 +41  7        75% → 34%     3.0      ·        ·     ·       ·       ·  -15.7
  Sun           Sunray                 +40  6        51% → 11%     2.6   44.2     17.1   85%       ·       ·      ·
  Boar          Rage                   +30  6        73% → 43%     3.1   64.1     20.6   56%       ·     1.9   32.3
  God's Knight  God's Hand             +30  6        49% → 19%     3.9   29.3      7.4   60%     4.9       ·      ·
  Cat           Cat Leap               +15  5        59% → 44%     3.2    3.5      1.1   39%     2.2     1.2    2.5
  Fastboy       Speed of Sound         +13  6        57% → 44%     1.7   40.9     24.6   53%       ·       ·      ·
  Hentopius     Tentacle Slap           +8  4         14% → 6%     2.7   26.0      9.5   68%       ·       ·      ·
  Skelly Belly  Requiem                 +0  2          5% → 5%     0.5    7.2     16.0   61%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +73  5         73% → 0%    18.3   11.6      0.6    6%       ·       ·     ·
  Boar          Mud Throw         +71  5         76% → 4%    30.8   11.2      0.4    2%       ·       ·     ·
  Witch         Hex Bolt          +51  6         51% → 0%    59.0   65.0      1.1   10%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +46  6         47% → 1%    48.7   31.5      0.6   19%       ·       ·     ·
  God's Knight  Sacred Sword      +40  6        74% → 34%    21.2   41.5      2.0   39%       ·       ·     ·
  Sun           Solar Orb         +26  6         35% → 9%    29.3   15.1      0.5    5%       ·       ·     ·
  Demzo         Ember Toss        +23  7        36% → 13%    45.2   25.0      0.6    4%       ·       ·     ·
  Cat           Hairball          +23  5        39% → 16%    46.4   21.6      0.5    4%       ·       ·     ·
  Hentopius     Ink               +18  5         20% → 2%    68.0   10.1      0.1    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +52  6        76% → 24%     6.0      ·        ·     ·       ·       ·  65.4
  Skelly Belly  Bone Wall              +41  6         47% → 6%    10.2    7.4      0.7   12%       ·    17.6     ·
  Witch         Summon Mr. Eyeball     +40  6        51% → 11%    19.4   20.1      1.0   13%       ·    14.6     ·
  God's Knight  Divine Aegis           +33  6        74% → 42%     5.7    4.7      0.8     ·       ·    11.0     ·
  Sun           Solar Wind             +29  5         35% → 6%     4.5      ·        ·     ·       ·     7.5     ·
  Fastboy       Homing Ball            +26  6        73% → 46%     5.3   24.5      4.6   41%       ·       ·     ·
  Cat           Yarnball               +20  5        39% → 19%    46.0   28.2      0.6    5%       ·       ·     ·
  Hentopius     Flick                  +14  5         20% → 6%     7.5    1.8      0.2     ·       ·     6.7     ·
  Demzo         Soul Siphon            +13  5        36% → 23%     6.9      ·        ·     ·       ·     6.9  35.4

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +47  6        74% → 28%     6.1   38.8      6.3   52%     6.3       ·      ·
  Witch         Ritual                 +41  7        51% → 11%     5.9      ·        ·     ·       ·       ·  -33.2
  Boar          Rage                   +38  7        76% → 38%     5.3   73.9     14.1   32%       ·     3.5   41.1
  Fastboy       Speed of Sound         +34  7        73% → 39%     3.0   56.9     18.7   40%       ·       ·      ·
  Cat           Cat Leap               +29  6        39% → 10%     8.2   12.5      1.5   49%     7.7     2.8    7.0
  Sun           Sunray                 +28  6         35% → 8%     3.9   55.7     14.2   78%       ·       ·      ·
  Skelly Belly  Requiem                +27  5        47% → 20%     1.3   25.7     19.7   72%       ·       ·      ·
  Demzo         Hellfire Firestorm     +23  6        36% → 13%     6.2   30.8      5.0   13%       ·     2.2      ·
  Hentopius     Tentacle Slap          +20  5         20% → 0%     5.4   39.7      7.4   59%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +66  5        77% → 11%    50.4   36.9      0.7   20%       ·       ·     ·
  Fastboy       Dash Ball         +59  5         60% → 1%    31.7    5.0      0.2    1%       ·       ·     ·
  Sun           Solar Orb         +39  6        69% → 30%    31.8    7.7      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +38  6         42% → 4%    27.0   43.3      1.6   35%       ·       ·     ·
  Hentopius     Ink               +34  6         40% → 6%    83.4    9.5      0.1    4%       ·       ·     ·
  Witch         Hex Bolt          +26  5         26% → 0%    75.6   49.3      0.7    6%       ·       ·     ·
  Boar          Mud Throw         +26  6         35% → 9%    35.0    3.2      0.1    1%       ·       ·     ·
  Demzo         Ember Toss        +24  7        56% → 33%    53.9   10.4      0.2    2%       ·       ·     ·
  Cat           Hairball          +15  6        45% → 30%    55.8   10.7      0.2    2%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +57  5        77% → 19%    10.4    9.4      0.9   13%       ·    17.6     ·
  Demzo         Soul Siphon            +34  6        56% → 22%     7.2      ·        ·     ·       ·     7.2  38.7
  Hentopius     Flick                  +28  6        40% → 13%     9.1    0.3      0.0     ·       ·     8.4     ·
  God's Knight  Divine Aegis           +27  5        42% → 15%     7.6    3.6      0.5     ·       ·    16.8     ·
  Fastboy       Homing Ball            +24  7        60% → 36%     9.0   21.8      2.4   28%       ·       ·     ·
  Sun           Solar Wind             +18  6        69% → 51%     5.0      ·        ·     ·       ·     8.9     ·
  Witch         Summon Mr. Eyeball     +18  5         26% → 9%    24.9   14.9      0.6    8%       ·    18.2     ·
  Boar          Iron Hide              +16  5        35% → 19%     5.8      ·        ·     ·       ·       ·  64.3
  Cat           Yarnball               +13  6        45% → 32%    55.6    7.7      0.1    1%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +46  6        69% → 23%     4.7   77.2     16.4   71%       ·       ·      ·
  Fastboy       Speed of Sound         +43  6        60% → 18%     5.1   56.7     11.1   24%       ·       ·      ·
  Cat           Cat Leap               +41  6         45% → 4%     9.7   21.9      2.3   60%    13.1     3.0    5.8
  Demzo         Hellfire Firestorm     +31  6        56% → 25%     7.2   24.2      3.4   13%       ·     2.0      ·
  Hentopius     Tentacle Slap          +26  6        40% → 14%     6.6   44.7      6.8   56%       ·       ·      ·
  Witch         Ritual                 +21  5         26% → 6%     7.4      ·        ·     ·       ·       ·  -43.8
  Skelly Belly  Requiem                +20  4        77% → 57%     1.5   24.0     16.0   63%       ·       ·      ·
  God's Knight  God's Hand              +7  5        42% → 35%     6.5    6.8      1.0    8%     1.1       ·      ·
  Boar          Rage                    +4  5        35% → 31%     5.8   20.6      3.6    8%       ·     3.7   28.6

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +67  5        82% → 15%    51.1   36.7      0.7   19%       ·       ·     ·
  Witch         Hex Bolt          +58  6         58% → 0%    67.3   68.1      1.0    8%       ·       ·     ·
  Sun           Solar Orb         +31  6        85% → 54%    24.4    4.7      0.2    1%       ·       ·     ·
  Demzo         Ember Toss        +30  6        57% → 28%    52.4    9.3      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +28  5         33% → 5%    26.9   39.6      1.5   33%       ·       ·     ·
  Hentopius     Ink               +26  5        44% → 18%    82.5   10.2      0.1    5%       ·       ·     ·
  Fastboy       Dash Ball         +23  5         23% → 0%    33.9    2.8      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +13  4        24% → 11%    34.2    0.2      0.0    0%       ·       ·     ·
  Cat           Hairball          +12  5        44% → 33%    53.5    4.3      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +42  6        82% → 40%    10.6   13.4      1.3   17%       ·    16.3     ·
  Witch         Summon Mr. Eyeball     +37  7        58% → 21%    22.1   12.0      0.5    8%       ·    15.7     ·
  Demzo         Soul Siphon            +29  5        57% → 29%     6.8      ·        ·     ·       ·     6.8  34.7
  Hentopius     Flick                  +18  4        44% → 26%     9.0    0.2      0.0     ·       ·     8.2     ·
  Boar          Iron Hide              +15  4         24% → 9%     5.7      ·        ·     ·       ·       ·  63.0
  God's Knight  Divine Aegis           +14  4        33% → 18%     7.7    3.7      0.5     ·       ·    17.2     ·
  Sun           Solar Wind             +14  5        85% → 71%     4.0      ·        ·     ·       ·     6.3     ·
  Cat           Yarnball                +8  5        44% → 36%    53.3    4.1      0.1    1%       ·       ·     ·
  Fastboy       Homing Ball             +6  6        23% → 16%     9.5    9.6      1.0   17%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +66  5        85% → 19%     3.8   87.5     22.8   65%       ·       ·      ·
  Witch         Ritual                 +51  6         58% → 8%     6.6      ·        ·     ·       ·       ·  -39.5
  Cat           Cat Leap               +37  5         44% → 8%     9.4   22.5      2.4   63%    13.2     1.8    4.6
  Demzo         Hellfire Firestorm     +36  5        57% → 21%     6.9   27.3      4.0   16%       ·     2.0      ·
  Hentopius     Tentacle Slap          +21  6        44% → 23%     6.0   42.3      7.0   62%       ·       ·      ·
  Skelly Belly  Requiem                +11  4        82% → 71%     1.4   23.3     16.4   71%       ·       ·      ·
  Fastboy       Speed of Sound          +6  4        23% → 17%     5.3   34.3      6.5   15%       ·       ·      ·
  Boar          Rage                    +2  5        24% → 22%     5.7    8.4      1.5    4%       ·     3.9   25.5
  God's Knight  God's Hand              -2  5        33% → 34%     6.1    1.3      0.2    2%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +53  3         53% → 0%    23.9   10.2      0.4    4%       ·       ·     ·
  Witch         Hex Bolt          +53  3         53% → 0%    58.0   65.2      1.1   10%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +46  3         53% → 7%    46.4   32.1      0.7   19%       ·       ·     ·
  Boar          Mud Throw         +46  3         52% → 6%    29.6   10.2      0.3    2%       ·       ·     ·
  Sun           Solar Orb         +36  3        60% → 24%    26.4   17.1      0.6    5%       ·       ·     ·
  Demzo         Ember Toss        +35  3        54% → 19%    44.2   22.3      0.5    4%       ·       ·     ·
  God's Knight  Sacred Sword      +35  3        49% → 14%    22.6   41.3      1.8   37%       ·       ·     ·
  Hentopius     Ink               +23  2         30% → 6%    69.3   11.9      0.2    6%       ·       ·     ·
  Cat           Hairball          +19  3        47% → 28%    44.7   19.4      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +36  3        53% → 16%     9.6    8.4      0.9   13%       ·    16.3     ·
  Witch         Summon Mr. Eyeball     +35  3        53% → 18%    19.1   15.6      0.8   11%       ·    14.0     ·
  Boar          Iron Hide              +29  3        52% → 23%     5.4      ·        ·     ·       ·       ·  60.4
  Demzo         Soul Siphon            +27  3        54% → 27%     6.2      ·        ·     ·       ·     6.2  32.7
  God's Knight  Divine Aegis           +24  3        49% → 25%     6.3    4.3      0.7     ·       ·    13.3     ·
  Sun           Solar Wind             +22  3        60% → 38%     4.2      ·        ·     ·       ·     6.9     ·
  Fastboy       Homing Ball            +19  3        53% → 35%     6.8   19.9      2.9   30%       ·       ·     ·
  Cat           Yarnball               +18  3        47% → 29%    44.4   20.0      0.4    4%       ·       ·     ·
  Hentopius     Flick                  +17  2        30% → 13%     7.6    1.5      0.2     ·       ·     6.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +45  3        60% → 15%     3.8   66.1     17.6   74%       ·       ·      ·
  Witch         Ritual                 +38  3        53% → 14%     5.7      ·        ·     ·       ·       ·  -33.1
  Demzo         Hellfire Firestorm     +36  3        54% → 18%     5.9   30.6      5.2   15%       ·     2.0      ·
  Cat           Cat Leap               +30  3        47% → 16%     7.6   15.1      2.0   56%     9.1     2.2    5.0
  Fastboy       Speed of Sound         +24  3        53% → 29%     3.8   47.2     12.5   27%       ·       ·      ·
  God's Knight  God's Hand             +20  3        49% → 29%     5.7   19.0      3.4   27%     3.1       ·      ·
  Hentopius     Tentacle Slap          +19  3        30% → 11%     5.2   38.2      7.4   60%       ·       ·      ·
  Boar          Rage                   +18  3        52% → 33%     5.0   41.8      8.4   18%       ·     3.3   31.9
  Skelly Belly  Requiem                +15  2        53% → 38%     1.2   20.0     17.1   68%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Fastboy · Dash Ball (Q)             +57     +73     +59      +23  +53
  Witch · Hex Bolt (Q)                +75     +51     +26      +58  +53
  Skelly Belly · Skeleton Ball (Q)     +5     +46     +66      +67  +46
  Boar · Mud Throw (Q)                +73     +71     +26      +13  +46
  Sun · Sunray (E)                    +40     +28     +46      +66  +45
  Witch · Ritual (E)                  +41     +41     +21      +51  +38
  Skelly Belly · Bone Wall (W)         +5     +41     +57      +42  +36
  Demzo · Hellfire Firestorm (E)      +53     +23     +31      +36  +36
  Sun · Solar Orb (Q)                 +46     +26     +39      +31  +36
  Demzo · Ember Toss (Q)              +65     +23     +24      +30  +35
  God's Knight · Sacred Sword (Q)     +36     +40     +38      +28  +35
  Witch · Summon Mr. Eyeball (W)      +44     +40     +18      +37  +35
  Cat · Cat Leap (E)                  +15     +29     +41      +37  +30
  Boar · Iron Hide (W)                +31     +52     +16      +15  +29
  Demzo · Soul Siphon (W)             +33     +13     +34      +29  +27
  God's Knight · Divine Aegis (W)     +23     +33     +27      +14  +24
  Fastboy · Speed of Sound (E)        +13     +34     +43       +6  +24
  Hentopius · Ink (Q)                 +14     +18     +34      +26  +23
  Sun · Solar Wind (W)                +28     +29     +18      +14  +22
  God's Knight · God's Hand (E)       +30     +47      +7       -2  +20
  Cat · Hairball (Q)                  +28     +23     +15      +12  +19
  Hentopius · Tentacle Slap (E)        +8     +20     +26      +21  +19
  Fastboy · Homing Ball (W)           +18     +26     +24       +6  +19
  Boar · Rage (E)                     +30     +38      +4       +2  +18
  Cat · Yarnball (W)                  +29     +20     +13       +8  +18
  Hentopius · Flick (W)                +9     +14     +28      +18  +17
  Skelly Belly · Requiem (E)           +0     +27     +20      +11  +15

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      13.9    17.6    17.6     16.3  16.3
  Witch · Summon Mr. Eyeball (W)     7.5    14.6    18.2     15.7  14.0
  God's Knight · Divine Aegis (W)    8.1    11.0    16.8     17.2  13.3
  Sun · Solar Wind (W)               5.0     7.5     8.9      6.3   6.9
  Hentopius · Flick (W)              3.7     6.7     8.4      8.2   6.8
  Demzo · Soul Siphon (W)            4.0     6.9     7.2      6.8   6.2
  Boar · Rage (E)                    1.9     3.5     3.7      3.9   3.3
  Cat · Cat Leap (E)                 1.2     2.8     3.0      1.8   2.2
  Demzo · Hellfire Firestorm (E)     1.7     2.2     2.0      2.0   2.0

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +83  4         83% → 0%    22.9   83.1      3.6   30%       ·       ·     ·
  God's Knight  Sacred Sword      +59  6         59% → 0%    16.0   52.8      3.3   43%       ·       ·     ·
  Demzo         Ember Toss        +48  6         49% → 1%    18.5   48.2      2.6   23%       ·       ·     ·
  Boar          Mud Throw         +47  6         47% → 0%    16.3   23.7      1.5   10%       ·       ·     ·
  Hentopius     Ink               +41  6         41% → 0%    35.6   32.0      0.9   20%       ·       ·     ·
  Sun           Solar Orb         +36  6         45% → 9%    14.9   29.2      2.0   19%       ·       ·     ·
  Cat           Hairball          +35  6        61% → 26%    19.3   41.1      2.1   19%       ·       ·     ·
  Fastboy       Dash Ball         +35  5         35% → 0%     7.7   12.3      1.6   14%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +26  5         30% → 4%    36.5   37.6      1.0   25%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Cat           Yarnball               +43  6        61% → 19%    29.3   40.5      1.4   11%       ·       ·     ·
  God's Knight  Divine Aegis           +41  6        59% → 18%     2.9    7.5      2.6     ·       ·     5.7     ·
  Witch         Summon Mr. Eyeball     +35  6        83% → 48%     6.4   10.5      1.6   20%       ·     4.6     ·
  Boar          Iron Hide              +28  6        47% → 19%     5.3      ·        ·     ·       ·       ·  60.2
  Sun           Solar Wind             +23  6        45% → 23%     3.3      ·        ·     ·       ·     4.8     ·
  Skelly Belly  Bone Wall              +18  5        30% → 12%     7.6    8.7      1.1   16%       ·    13.1     ·
  Hentopius     Flick                  +14  5        41% → 28%     4.3    0.9      0.2     ·       ·     3.3     ·
  Fastboy       Homing Ball            +14  5        35% → 21%     3.2   14.3      4.5   35%       ·       ·     ·
  Demzo         Soul Siphon             +4  4        49% → 46%     1.5      ·        ·     ·       ·     1.5  10.8

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +71  5        83% → 11%     2.8      ·        ·     ·       ·       ·  -12.9
  Demzo         Hellfire Firestorm     +46  6         49% → 4%     3.8   33.3      8.7   21%       ·     1.7      ·
  Cat           Cat Leap               +42  6        61% → 19%     3.8    2.4      0.6   26%     1.6     1.3    3.5
  Sun           Sunray                 +37  7         45% → 8%     2.9   52.8     18.3   84%       ·       ·      ·
  God's Knight  God's Hand             +31  6        59% → 28%     5.1   21.7      4.3   36%     3.9       ·      ·
  Hentopius     Tentacle Slap          +16  5        41% → 25%     2.3   23.9     10.6   76%       ·       ·      ·
  Fastboy       Speed of Sound         +13  7        35% → 23%     1.9   45.1     23.3   61%       ·       ·      ·
  Boar          Rage                    +9  6        47% → 38%     4.0   50.2     12.5   44%       ·     2.4   48.0
  Skelly Belly  Requiem                 +8  3        30% → 23%     0.5   12.3     25.3   85%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +81  4         82% → 1%    42.0   74.5      1.8   16%       ·       ·     ·
  Fastboy       Dash Ball         +65  5         65% → 0%    13.5    3.3      0.2    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +63  5         71% → 9%    45.2   41.8      0.9   25%       ·       ·     ·
  Demzo         Ember Toss        +46  6         53% → 7%    31.7   22.4      0.7    7%       ·       ·     ·
  Boar          Mud Throw         +45  6         48% → 3%    21.3    7.8      0.4    2%       ·       ·     ·
  Sun           Solar Orb         +34  6         43% → 9%    25.8    9.6      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +14  7        41% → 27%    23.6   27.1      1.1   21%       ·       ·     ·
  Cat           Hairball          +13  7        33% → 20%    36.2   21.7      0.6    5%       ·       ·     ·
  Hentopius     Ink               +13  4         14% → 1%    60.3    8.5      0.1    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +37  6        71% → 34%     9.6   11.8      1.2   18%       ·    15.5     ·
  Witch         Summon Mr. Eyeball     +34  6        82% → 48%    14.8   18.8      1.3   15%       ·     9.6     ·
  God's Knight  Divine Aegis           +28  5        41% → 13%     5.3    8.4      1.6     ·       ·    11.2     ·
  Boar          Iron Hide              +26  5        48% → 23%     5.8      ·        ·     ·       ·       ·  63.5
  Sun           Solar Wind             +25  5        43% → 18%     5.5      ·        ·     ·       ·     8.8     ·
  Fastboy       Homing Ball            +25  6        65% → 40%     6.0   15.4      2.6   23%       ·       ·     ·
  Demzo         Soul Siphon            +20  6        53% → 33%     3.9      ·        ·     ·       ·     3.9  22.2
  Cat           Yarnball               +16  5        33% → 16%    50.0   15.6      0.3    3%       ·       ·     ·
  Hentopius     Flick                   +6  4         14% → 8%     7.6      ·        ·     ·       ·     6.9     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +69  5        82% → 13%     5.0      ·        ·     ·       ·       ·  -26.8
  Fastboy       Speed of Sound         +54  6        65% → 11%     3.7   65.8     17.9   47%       ·       ·      ·
  Demzo         Hellfire Firestorm     +37  5        53% → 16%     6.7   28.6      4.3   15%       ·     2.1      ·
  Sun           Sunray                 +36  6         43% → 8%     5.1   56.4     11.1   66%       ·       ·      ·
  Cat           Cat Leap               +24  5         33% → 8%     8.6    9.2      1.1   38%     5.8     2.6    6.8
  Skelly Belly  Requiem                +24  5        71% → 47%     1.1   28.7     25.2   76%       ·       ·      ·
  Boar          Rage                   +13  7        48% → 35%     5.5   51.1      9.3   29%       ·     3.6   41.7
  Hentopius     Tentacle Slap          +11  4         14% → 3%     3.9   26.1      6.6   61%       ·       ·      ·
  God's Knight  God's Hand              +4  6        41% → 37%     7.7   22.3      2.9   23%     3.8       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +63  5        86% → 24%    49.0   40.1      0.8   22%       ·       ·     ·
  Fastboy       Dash Ball         +45  6         47% → 2%    23.2    0.8      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +33  5         33% → 0%    68.6   57.9      0.8    7%       ·       ·     ·
  Boar          Mud Throw         +32  6        45% → 13%    23.4    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +25  6        45% → 20%    24.9   19.0      0.8   18%       ·       ·     ·
  Sun           Solar Orb         +16  5        71% → 55%    28.3    0.9      0.0    0%       ·       ·     ·
  Cat           Hairball          +13  5        40% → 28%    42.8    6.8      0.2    1%       ·       ·     ·
  Demzo         Ember Toss         +6  4        56% → 50%    37.9    3.6      0.1    1%       ·       ·     ·
  Hentopius     Ink                -7  6        28% → 34%    70.2    4.2      0.1    3%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +36  6        86% → 50%    10.4   13.2      1.3   19%       ·    16.7     ·
  God's Knight  Divine Aegis           +32  7        45% → 13%     6.6    6.8      1.0     ·       ·    14.9     ·
  Demzo         Soul Siphon            +31  5        56% → 25%     4.5      ·        ·     ·       ·     4.5  19.4
  Sun           Solar Wind             +19  6        71% → 52%     5.4      ·        ·     ·       ·     8.9     ·
  Cat           Yarnball               +16  5        40% → 24%    55.4    4.1      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +16  5        45% → 29%     4.6      ·        ·     ·       ·       ·  51.3
  Witch         Summon Mr. Eyeball     +16  6        33% → 16%    24.9   10.9      0.4    7%       ·    17.1     ·
  Fastboy       Homing Ball            +13  6        47% → 34%     9.4   13.7      1.4   15%       ·       ·     ·
  Hentopius     Flick                   +4  6        28% → 23%     7.7    0.4      0.0     ·       ·     7.2     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +60  6        71% → 11%     5.2   70.5     13.6   52%       ·       ·      ·
  Demzo         Hellfire Firestorm     +46  5        56% → 11%     7.1   20.9      2.9   11%       ·     2.3      ·
  Cat           Cat Leap               +36  6         40% → 4%    10.0   18.3      1.8   50%    10.6     1.2    5.2
  Fastboy       Speed of Sound         +32  6        47% → 15%     5.3   51.0      9.5   24%       ·       ·      ·
  Witch         Ritual                 +28  6         33% → 4%     7.7      ·        ·     ·       ·       ·  -45.5
  Hentopius     Tentacle Slap          +18  6         28% → 9%     3.8   24.4      6.5   58%       ·       ·      ·
  Skelly Belly  Requiem                +16  4        86% → 70%     1.3   28.4     21.2   68%       ·       ·      ·
  God's Knight  God's Hand              +8  6        45% → 38%     8.1   11.8      1.5   12%     2.1       ·      ·
  Boar          Rage                    +6  6        45% → 39%     5.6   23.8      4.2   14%       ·     3.5   30.2

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +56  5        89% → 33%    48.3   41.1      0.9   23%       ·       ·     ·
  Fastboy       Dash Ball         +31  5         38% → 7%    24.7    0.9      0.0    0%       ·       ·     ·
  Cat           Hairball          +28  5        61% → 33%    43.2    4.1      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +21  5         21% → 0%    71.0   48.0      0.7    5%       ·       ·     ·
  God's Knight  Sacred Sword      +21  5         30% → 9%    24.1   18.4      0.8   18%       ·       ·     ·
  Sun           Solar Orb         +14  5        83% → 69%    23.3    0.2      0.0    0%       ·       ·     ·
  Boar          Mud Throw          +5  5        28% → 23%    23.9    0.2      0.0    0%       ·       ·     ·
  Hentopius     Ink                +4  6        39% → 35%    68.0    4.3      0.1    3%       ·       ·     ·
  Demzo         Ember Toss         +4  5        62% → 58%    39.5    2.1      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +36  5        62% → 26%     4.5      ·        ·     ·       ·     4.5  19.1
  Skelly Belly  Bone Wall              +24  5        89% → 65%    10.2   13.8      1.3   20%       ·    17.3     ·
  Boar          Iron Hide              +23  5         28% → 4%     4.7      ·        ·     ·       ·       ·  52.1
  Hentopius     Flick                  +21  6        39% → 18%     7.9    0.3      0.0     ·       ·     7.7     ·
  Witch         Summon Mr. Eyeball     +20  5         21% → 1%    25.7    9.9      0.4    6%       ·    18.6     ·
  Cat           Yarnball               +18  4        61% → 43%    54.8    3.8      0.1    1%       ·       ·     ·
  God's Knight  Divine Aegis           +15  5        30% → 15%     6.6    2.6      0.4     ·       ·    15.1     ·
  Sun           Solar Wind             +13  4        83% → 70%     4.3      ·        ·     ·       ·     6.8     ·
  Fastboy       Homing Ball            +11  6        38% → 28%    10.1    8.3      0.8   14%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +61  5        83% → 21%     4.3   73.6     17.3   50%       ·       ·      ·
  Cat           Cat Leap               +41  5        61% → 20%    10.0   21.2      2.1   56%    12.7     0.9    4.8
  Demzo         Hellfire Firestorm     +35  5        62% → 27%     7.4   19.8      2.7   10%       ·     1.6      ·
  Hentopius     Tentacle Slap          +29  6        39% → 10%     3.7   20.5      5.6   59%       ·       ·      ·
  Fastboy       Speed of Sound         +23  6        38% → 16%     5.7   39.9      7.1   16%       ·       ·      ·
  Witch         Ritual                 +17  5         21% → 4%     7.9      ·        ·     ·       ·       ·  -46.7
  Skelly Belly  Requiem                 +5  2        89% → 84%     1.2   28.8     24.3   73%       ·       ·      ·
  God's Knight  God's Hand              +1  6        30% → 29%     7.7    0.4      0.0    0%     0.1       ·      ·
  Boar          Rage                    -9  5        28% → 36%     5.6    6.2      1.1    5%       ·     3.9   24.4

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +54  3         55% → 0%    51.1   65.9      1.3   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +52  3        69% → 17%    44.7   40.1      0.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +44  3         46% → 2%    17.3    4.3      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +32  3        42% → 10%    21.2    8.0      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +30  3        44% → 14%    22.2   29.3      1.3   23%       ·       ·     ·
  Demzo         Ember Toss        +26  3        55% → 29%    31.9   19.1      0.6    6%       ·       ·     ·
  Sun           Solar Orb         +25  3        60% → 35%    23.1   10.0      0.4    4%       ·       ·     ·
  Cat           Hairball          +22  3        49% → 27%    35.4   18.4      0.5    5%       ·       ·     ·
  Hentopius     Ink               +13  3        30% → 18%    58.5   12.2      0.2    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +29  3        44% → 15%     5.4    6.3      1.2     ·       ·    11.7     ·
  Skelly Belly  Bone Wall              +29  3        69% → 40%     9.5   11.9      1.3   18%       ·    15.6     ·
  Witch         Summon Mr. Eyeball     +26  3        55% → 28%    18.0   12.6      0.7    9%       ·    12.5     ·
  Cat           Yarnball               +23  3        49% → 25%    47.4   16.0      0.3    3%       ·       ·     ·
  Boar          Iron Hide              +23  3        42% → 19%     5.1      ·        ·     ·       ·       ·  56.8
  Demzo         Soul Siphon            +23  3        55% → 32%     3.6      ·        ·     ·       ·     3.6  17.9
  Sun           Solar Wind             +20  3        60% → 41%     4.6      ·        ·     ·       ·     7.3     ·
  Fastboy       Homing Ball            +16  3        46% → 31%     7.2   12.9      1.8   19%       ·       ·     ·
  Hentopius     Flick                  +11  3        30% → 19%     6.9    0.4      0.1     ·       ·     6.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +48  3        60% → 12%     4.3   63.3     14.6   61%       ·       ·      ·
  Witch         Ritual                 +46  3         55% → 8%     5.8      ·        ·     ·       ·       ·  -33.0
  Demzo         Hellfire Firestorm     +41  3        55% → 14%     6.3   25.6      4.1   14%       ·     1.9      ·
  Cat           Cat Leap               +36  3        49% → 13%     8.1   12.8      1.6   46%     7.7     1.5    5.1
  Fastboy       Speed of Sound         +30  3        46% → 16%     4.2   50.4     12.1   30%       ·       ·      ·
  Hentopius     Tentacle Slap          +19  3        30% → 12%     3.4   23.7      7.0   62%       ·       ·      ·
  Skelly Belly  Requiem                +13  2        69% → 56%     1.0   24.5     23.7   73%       ·       ·      ·
  God's Knight  God's Hand             +11  3        44% → 33%     7.1   14.1      2.0   16%     2.5       ·      ·
  Boar          Rage                    +5  3        42% → 37%     5.2   32.8      6.3   21%       ·     3.4   36.1

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +83     +81     +33      +21  +54
  Skelly Belly · Skeleton Ball (Q)    +26     +63     +63      +56  +52
  Sun · Sunray (E)                    +37     +36     +60      +61  +48
  Witch · Ritual (E)                  +71     +69     +28      +17  +46
  Fastboy · Dash Ball (Q)             +35     +65     +45      +31  +44
  Demzo · Hellfire Firestorm (E)      +46     +37     +46      +35  +41
  Cat · Cat Leap (E)                  +42     +24     +36      +41  +36
  Boar · Mud Throw (Q)                +47     +45     +32       +5  +32
  Fastboy · Speed of Sound (E)        +13     +54     +32      +23  +30
  God's Knight · Sacred Sword (Q)     +59     +14     +25      +21  +30
  God's Knight · Divine Aegis (W)     +41     +28     +32      +15  +29
  Skelly Belly · Bone Wall (W)        +18     +37     +36      +24  +29
  Witch · Summon Mr. Eyeball (W)      +35     +34     +16      +20  +26
  Demzo · Ember Toss (Q)              +48     +46      +6       +4  +26
  Sun · Solar Orb (Q)                 +36     +34     +16      +14  +25
  Cat · Yarnball (W)                  +43     +16     +16      +18  +23
  Boar · Iron Hide (W)                +28     +26     +16      +23  +23
  Demzo · Soul Siphon (W)              +4     +20     +31      +36  +23
  Cat · Hairball (Q)                  +35     +13     +13      +28  +22
  Sun · Solar Wind (W)                +23     +25     +19      +13  +20
  Hentopius · Tentacle Slap (E)       +16     +11     +18      +29  +19
  Fastboy · Homing Ball (W)           +14     +25     +13      +11  +16
  Skelly Belly · Requiem (E)           +8     +24     +16       +5  +13
  Hentopius · Ink (Q)                 +41     +13      -7       +4  +13
  Hentopius · Flick (W)               +14      +6      +4      +21  +11
  God's Knight · God's Hand (E)       +31      +4      +8       +1  +11
  Boar · Rage (E)                      +9     +13      +6       -9   +5

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      13.1    15.5    16.7     17.3  15.6
  Witch · Summon Mr. Eyeball (W)     4.6     9.6    17.1     18.6  12.5
  God's Knight · Divine Aegis (W)    5.7    11.2    14.9     15.1  11.7
  Sun · Solar Wind (W)               4.8     8.8     8.9      6.8   7.3
  Hentopius · Flick (W)              3.3     6.9     7.2      7.7   6.3
  Demzo · Soul Siphon (W)            1.5     3.9     4.5      4.5   3.6
  Boar · Rage (E)                    2.4     3.6     3.5      3.9   3.4
  Demzo · Hellfire Firestorm (E)     1.7     2.1     2.3      1.6   1.9
  Cat · Cat Leap (E)                 1.3     2.6     1.2      0.9   1.5

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1343.7s.

```

---

## Follow-up: Flick returns to sender

Change: a flicked attack no longer takes a fixed segment angle (±28° / straight). It flies a straight line
angled at the enemy who threw it, aimed where they stand at that moment, with no homing and no wall bounce.
The line is clamped to `FLICK_RETURN_MAX_ANGLE_DEG` (55°) off Hentopius's facing. The touched segment
(left / center / right) now only shapes the contact flash. `FLICK_DEFLECT_ANGLE_DEG` was removed.

Checks: `npm test` 7/7 PASS. Suite 7 now covers all three segments with the sender standing on the opposite
side each time: the return bearing equals the sender's bearing exactly and the ball hits the standing sender.
The 55° clamp is also checked. The replay is bit-identical. `tsc -b` is clean, `npm run build` succeeds and
`npm run lint` has 0 errors. `npm run skills` used the same settings (20,160 matches, seed 1, 1059.5 s).

### Baseline → first rework → back to sender (all difficulties)

| Mode | Skill | Points | Dmg/G | Uses/G | Blks/G |
| --- | --- | --- | --- | --- | --- |
| Standard | Flick (W) | +22 → +17 → **+27** | 12.3 → 1.5 → **13.4** | 6.9 → 7.6 → 7.3 | 6.3 → 6.8 → 6.5 |
| Standard | Tentacle Slap (E) | +19 → +19 → **+21** | 37.5 → 38.2 → 39.4 | 5.1 → 5.2 → 5.0 | · |
| Standard | Ink (Q) | +25 → +23 → **+30** | 11.9 → 11.9 → 10.4 | 65.6 → 69.3 → 67.2 | · |
| Classic | Flick (W) | +22 → +11 → **+28** | 13.9 → 0.4 → **15.1** | 6.3 → 6.9 → 6.6 | 6.0 → 6.3 → 6.1 |
| Classic | Tentacle Slap (E) | +22 → +19 → **+22** | 25.1 → 23.7 → 23.5 | 3.4 → 3.4 → 3.2 | · |
| Classic | Ink (Q) | +16 → +13 → **+20** | 12.2 → 12.2 → 11.0 | 57.9 → 58.5 → 56.3 | · |

Hentopius overall win rate: **Standard 35 % → 30 % → 40 %**, **Classic 41 % → 30 % → 47 %**.

God's Knight context (all difficulties, baseline → back to sender): Divine Aegis Std +29 → +26, Classic +37 → +27;
God's Hand Std +19 → +21, Classic +18 → +13. God's Knight's win rate is Std 50 % → 48 % and Classic 48 % → 40 %.

Reading: Flick's damage is now back to the pre-rework level (13–15 per game) and its value is a little above it
(+27 / +28 vs +22 / +22, about two standard errors). Blocks per game didn't change. Hentopius now finishes about
5–6 points above the pre-rework win rate in both modes. The Classic increase (41 % → 47 %) is the one to watch for
balance. The knobs are `FLICK_RETURN_MAX_ANGLE_DEG`, `TENTACLE_DEFLECT_SPEED_MULT` and
`TENTACLE_DEFLECT_COOLDOWN_SEC`.

### Raw output (`npm run skills`, back to sender)

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1059.5s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +74  5         74% → 0%    18.5   27.1      1.5   10%       ·       ·     ·
  Witch         Hex Bolt          +71  5         71% → 0%    30.0   78.0      2.6   21%       ·       ·     ·
  Demzo         Ember Toss        +66  5         69% → 3%    25.4   45.2      1.8   15%       ·       ·     ·
  Fastboy       Dash Ball         +55  6         55% → 0%    11.4   21.5      1.9   15%       ·       ·     ·
  Sun           Solar Orb         +43  6         48% → 5%    20.4   39.0      1.9   16%       ·       ·     ·
  God's Knight  Sacred Sword      +36  6        46% → 10%    15.3   40.8      2.7   45%       ·       ·     ·
  Cat           Hairball          +34  6        59% → 25%    22.9   40.4      1.8   14%       ·       ·     ·
  Hentopius     Ink               +24  5         24% → 0%    41.3   15.2      0.4   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +5  2          5% → 0%    35.3   23.5      0.7   18%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +44  6        71% → 28%     9.9   14.7      1.5   19%       ·     7.4     ·
  Demzo         Soul Siphon            +36  6        69% → 33%     4.1      ·        ·     ·       ·     4.1  22.2
  Boar          Iron Hide              +34  6        74% → 40%     4.2      ·        ·     ·       ·       ·  48.9
  Cat           Yarnball               +28  7        59% → 31%    22.5   40.4      1.8   15%       ·       ·     ·
  God's Knight  Divine Aegis           +28  6        46% → 19%     4.1    5.0      1.2     ·       ·     8.1     ·
  Sun           Solar Wind             +26  5        48% → 21%     3.4      ·        ·     ·       ·     5.0     ·
  Hentopius     Flick                  +19  5         24% → 5%     4.4   18.9      4.3     ·       ·     3.7     ·
  Fastboy       Homing Ball            +16  6        55% → 39%     3.3   23.6      7.2   56%       ·       ·     ·
  Skelly Belly  Bone Wall               +5  2          5% → 0%     7.3    3.3      0.4    7%       ·    13.9     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +55  6        69% → 14%     3.4   39.7     11.8   21%       ·     1.7      ·
  Witch         Ritual                 +40  7        71% → 31%     3.0      ·        ·     ·       ·       ·  -15.6
  Sun           Sunray                 +35  6        48% → 13%     2.6   44.5     17.2   84%       ·       ·      ·
  Boar          Rage                   +31  6        74% → 43%     3.1   63.5     20.7   57%       ·     1.9   32.4
  God's Knight  God's Hand             +31  6        46% → 15%     3.9   28.8      7.4   62%     4.9       ·      ·
  Cat           Cat Leap               +18  6        59% → 41%     3.3    3.5      1.1   39%     2.2     1.3    2.8
  Fastboy       Speed of Sound         +16  7        55% → 39%     1.6   39.9     24.4   52%       ·       ·      ·
  Hentopius     Tentacle Slap          +13  5        24% → 11%     2.8   27.8     10.0   69%       ·       ·      ·
  Skelly Belly  Requiem                 +0  2          5% → 5%     0.5    7.2     16.0   61%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +71  5         76% → 4%    31.0   11.1      0.4    2%       ·       ·     ·
  Fastboy       Dash Ball         +69  5         69% → 0%    18.6   10.8      0.6    5%       ·       ·     ·
  Witch         Hex Bolt          +48  6         48% → 0%    60.1   64.0      1.1   10%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +46  6         47% → 1%    48.7   31.5      0.6   19%       ·       ·     ·
  God's Knight  Sacred Sword      +41  6        74% → 33%    21.1   42.2      2.0   40%       ·       ·     ·
  Hentopius     Ink               +31  5         31% → 0%    70.3    8.8      0.1    5%       ·       ·     ·
  Sun           Solar Orb         +26  6         35% → 9%    29.5   15.0      0.5    5%       ·       ·     ·
  Cat           Hairball          +23  5        39% → 16%    46.5   22.3      0.5    4%       ·       ·     ·
  Demzo         Ember Toss        +17  6        32% → 15%    45.3   25.5      0.6    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +51  6        76% → 25%     6.0      ·        ·     ·       ·       ·  66.3
  Skelly Belly  Bone Wall              +41  6         47% → 6%    10.2    7.4      0.7   12%       ·    17.6     ·
  Witch         Summon Mr. Eyeball     +38  5        48% → 10%    19.8   20.3      1.0   13%       ·    15.0     ·
  God's Knight  Divine Aegis           +33  6        74% → 41%     5.6    4.5      0.8     ·       ·    10.9     ·
  Sun           Solar Wind             +29  5         35% → 6%     4.6      ·        ·     ·       ·     7.5     ·
  Hentopius     Flick                  +25  6         31% → 6%     7.8   12.1      1.6     ·       ·     7.1     ·
  Cat           Yarnball               +24  5        39% → 15%    46.1   27.3      0.6    5%       ·       ·     ·
  Fastboy       Homing Ball            +24  6        69% → 45%     5.4   24.3      4.5   40%       ·       ·     ·
  Demzo         Soul Siphon            +11  5        32% → 21%     7.0      ·        ·     ·       ·     7.0  35.8

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +48  6        74% → 26%     6.1   37.9      6.2   52%     6.2       ·      ·
  Boar          Rage                   +44  7        76% → 32%     5.3   73.0     13.8   32%       ·     3.7   41.5
  Fastboy       Speed of Sound         +39  7        69% → 30%     3.0   57.3     18.9   40%       ·       ·      ·
  Witch         Ritual                 +38  7         48% → 9%     6.0      ·        ·     ·       ·       ·  -33.5
  Cat           Cat Leap               +31  6         39% → 8%     8.3   12.5      1.5   49%     7.7     3.1    7.0
  Sun           Sunray                 +29  6         35% → 6%     4.0   55.9     14.2   79%       ·       ·      ·
  Skelly Belly  Requiem                +27  5        47% → 20%     1.3   25.7     19.7   72%       ·       ·      ·
  Demzo         Hellfire Firestorm     +22  6        32% → 10%     6.2   30.6      5.0   14%       ·     2.2      ·
  Hentopius     Tentacle Slap          +20  6        31% → 11%     5.6   42.3      7.6   58%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +66  5        77% → 11%    50.4   36.9      0.7   20%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         64% → 1%    30.6    4.3      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +40  6        70% → 30%    30.5    7.2      0.2    2%       ·       ·     ·
  God's Knight  Sacred Sword      +36  5         39% → 4%    26.9   42.6      1.6   35%       ·       ·     ·
  Hentopius     Ink               +34  6        46% → 12%    78.3    7.2      0.1    4%       ·       ·     ·
  Boar          Mud Throw         +24  5         34% → 9%    34.5    2.6      0.1    1%       ·       ·     ·
  Demzo         Ember Toss        +21  7        54% → 33%    53.8   10.8      0.2    2%       ·       ·     ·
  Witch         Hex Bolt          +21  5         21% → 0%    75.3   47.8      0.6    5%       ·       ·     ·
  Cat           Hairball          +17  6        45% → 28%    55.8   10.7      0.2    2%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +57  5        77% → 19%    10.4    9.4      0.9   13%       ·    17.6     ·
  Hentopius     Flick                  +34  6        46% → 13%     8.5    9.3      1.1     ·       ·     7.7     ·
  Demzo         Soul Siphon            +33  6        54% → 21%     7.0      ·        ·     ·       ·     7.0  38.1
  Fastboy       Homing Ball            +30  6        64% → 34%     8.8   23.1      2.6   30%       ·       ·     ·
  God's Knight  Divine Aegis           +28  5        39% → 11%     7.6    3.4      0.4     ·       ·    16.8     ·
  Sun           Solar Wind             +17  6        70% → 53%     4.8      ·        ·     ·       ·     8.4     ·
  Cat           Yarnball               +15  6        45% → 30%    55.6    7.3      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +15  5        34% → 19%     5.7      ·        ·     ·       ·       ·  63.3
  Witch         Summon Mr. Eyeball     +13  4         21% → 9%    24.8   15.2      0.6    8%       ·    18.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Fastboy       Speed of Sound         +49  6        64% → 15%     5.0   57.1     11.5   24%       ·       ·      ·
  Sun           Sunray                 +48  6        70% → 23%     4.5   77.0     16.9   70%       ·       ·      ·
  Cat           Cat Leap               +41  6         45% → 4%     9.6   21.4      2.2   60%    12.8     3.1    6.5
  Demzo         Hellfire Firestorm     +28  6        54% → 26%     7.1   23.8      3.4   13%       ·     2.0      ·
  Hentopius     Tentacle Slap          +28  6        46% → 19%     6.1   43.9      7.2   59%       ·       ·      ·
  Skelly Belly  Requiem                +20  4        77% → 57%     1.5   24.0     16.0   63%       ·       ·      ·
  Witch         Ritual                 +16  5         21% → 6%     7.4      ·        ·     ·       ·       ·  -43.4
  God's Knight  God's Hand              +4  5        39% → 35%     6.5    6.4      1.0    8%     1.1       ·      ·
  Boar          Rage                    +3  5        34% → 31%     5.7   20.1      3.5    7%       ·     3.8   27.2

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +67  5        82% → 15%    51.1   36.7      0.7   19%       ·       ·     ·
  Witch         Hex Bolt          +58  6         58% → 0%    67.4   67.6      1.0    8%       ·       ·     ·
  Hentopius     Ink               +32  6        58% → 26%    78.7   10.6      0.1    5%       ·       ·     ·
  Sun           Solar Orb         +26  6        80% → 54%    24.2    5.3      0.2    1%       ·       ·     ·
  God's Knight  Sacred Sword      +26  5         31% → 5%    26.8   39.4      1.5   33%       ·       ·     ·
  Demzo         Ember Toss        +24  6        51% → 28%    51.9    9.5      0.2    2%       ·       ·     ·
  Fastboy       Dash Ball         +23  5         23% → 0%    32.5    2.8      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +13  4        24% → 11%    34.1    0.2      0.0    0%       ·       ·     ·
  Cat           Hairball          +13  5        43% → 31%    53.5    4.3      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +42  6        82% → 40%    10.6   13.4      1.3   17%       ·    16.3     ·
  Witch         Summon Mr. Eyeball     +41  7        58% → 18%    22.1   12.5      0.6    8%       ·    15.9     ·
  Hentopius     Flick                  +32  5        58% → 26%     8.5   13.4      1.6     ·       ·     7.7     ·
  Demzo         Soul Siphon            +26  5        51% → 26%     6.8      ·        ·     ·       ·     6.8  34.8
  God's Knight  Divine Aegis           +16  5        31% → 16%     7.7    2.9      0.4     ·       ·    17.1     ·
  Boar          Iron Hide              +15  4         24% → 9%     5.7      ·        ·     ·       ·       ·  63.3
  Sun           Solar Wind             +11  5        80% → 69%     3.9      ·        ·     ·       ·     6.0     ·
  Cat           Yarnball                +9  5        43% → 34%    53.3    4.5      0.1    1%       ·       ·     ·
  Fastboy       Homing Ball             +6  6        23% → 16%     9.2   10.9      1.2   18%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +61  5        80% → 19%     3.8   83.8     21.9   64%       ·       ·      ·
  Witch         Ritual                 +51  6         58% → 8%     6.6      ·        ·     ·       ·       ·  -39.6
  Cat           Cat Leap               +36  5         43% → 8%     9.4   21.7      2.3   62%    12.8     2.1    5.5
  Demzo         Hellfire Firestorm     +31  5        51% → 21%     6.8   26.9      3.9   16%       ·     2.0      ·
  Hentopius     Tentacle Slap          +23  6        58% → 35%     5.7   43.8      7.7   65%       ·       ·      ·
  Skelly Belly  Requiem                +11  4        82% → 71%     1.4   23.3     16.4   71%       ·       ·      ·
  Fastboy       Speed of Sound          +6  4        23% → 17%     5.0   34.1      6.8   16%       ·       ·      ·
  Boar          Rage                    +5  4        24% → 19%     5.6    8.4      1.5    4%       ·     4.4   24.5
  God's Knight  God's Hand              +1  5        31% → 31%     6.0    1.3      0.2    2%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +52  3         53% → 0%    23.3    9.9      0.4    4%       ·       ·     ·
  Witch         Hex Bolt          +50  3         50% → 0%    58.2   64.4      1.1    9%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +46  3         53% → 7%    46.4   32.1      0.7   19%       ·       ·     ·
  Boar          Mud Throw         +46  3         52% → 6%    29.5   10.3      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +35  3        48% → 13%    22.5   41.2      1.8   37%       ·       ·     ·
  Sun           Solar Orb         +34  3        58% → 24%    26.2   16.6      0.6    5%       ·       ·     ·
  Demzo         Ember Toss        +32  3        51% → 19%    44.1   22.8      0.5    4%       ·       ·     ·
  Hentopius     Ink               +30  3        40% → 10%    67.2   10.4      0.2    6%       ·       ·     ·
  Cat           Hairball          +21  3        46% → 25%    44.6   19.4      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +36  3        53% → 16%     9.6    8.4      0.9   13%       ·    16.3     ·
  Witch         Summon Mr. Eyeball     +34  3        50% → 16%    19.1   15.7      0.8   11%       ·    14.2     ·
  Boar          Iron Hide              +29  3        52% → 23%     5.4      ·        ·     ·       ·       ·  60.5
  Hentopius     Flick                  +27  3        40% → 13%     7.3   13.4      1.8     ·       ·     6.5     ·
  Demzo         Soul Siphon            +26  3        51% → 25%     6.2      ·        ·     ·       ·     6.2  32.7
  God's Knight  Divine Aegis           +26  3        48% → 22%     6.2    4.0      0.6     ·       ·    13.2     ·
  Sun           Solar Wind             +21  3        58% → 37%     4.2      ·        ·     ·       ·     6.7     ·
  Fastboy       Homing Ball            +19  3        53% → 33%     6.7   20.4      3.1   31%       ·       ·     ·
  Cat           Yarnball               +19  3        46% → 28%    44.4   19.9      0.4    4%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +43  3        58% → 15%     3.7   65.3     17.5   73%       ·       ·      ·
  Witch         Ritual                 +36  3        50% → 13%     5.8      ·        ·     ·       ·       ·  -33.0
  Demzo         Hellfire Firestorm     +34  3        51% → 18%     5.9   30.3      5.2   15%       ·     2.0      ·
  Cat           Cat Leap               +31  3        46% → 15%     7.6   14.8      1.9   55%     8.9     2.4    5.5
  Fastboy       Speed of Sound         +27  3        53% → 25%     3.7   47.1     12.8   28%       ·       ·      ·
  God's Knight  God's Hand             +21  3        48% → 27%     5.6   18.6      3.3   27%     3.1       ·      ·
  Hentopius     Tentacle Slap          +21  3        40% → 19%     5.0   39.4      7.8   62%       ·       ·      ·
  Boar          Rage                   +21  3        52% → 31%     4.9   41.3      8.4   18%       ·     3.5   31.4
  Skelly Belly  Requiem                +15  2        53% → 38%     1.2   20.0     17.1   68%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Fastboy · Dash Ball (Q)             +55     +69     +63      +23  +52
  Witch · Hex Bolt (Q)                +71     +48     +21      +58  +50
  Skelly Belly · Skeleton Ball (Q)     +5     +46     +66      +67  +46
  Boar · Mud Throw (Q)                +74     +71     +24      +13  +46
  Sun · Sunray (E)                    +35     +29     +48      +61  +43
  Skelly Belly · Bone Wall (W)         +5     +41     +57      +42  +36
  Witch · Ritual (E)                  +40     +38     +16      +51  +36
  God's Knight · Sacred Sword (Q)     +36     +41     +36      +26  +35
  Demzo · Hellfire Firestorm (E)      +55     +22     +28      +31  +34
  Sun · Solar Orb (Q)                 +43     +26     +40      +26  +34
  Witch · Summon Mr. Eyeball (W)      +44     +38     +13      +41  +34
  Demzo · Ember Toss (Q)              +66     +17     +21      +24  +32
  Cat · Cat Leap (E)                  +18     +31     +41      +36  +31
  Hentopius · Ink (Q)                 +24     +31     +34      +32  +30
  Boar · Iron Hide (W)                +34     +51     +15      +15  +29
  Hentopius · Flick (W)               +19     +25     +34      +32  +27
  Fastboy · Speed of Sound (E)        +16     +39     +49       +6  +27
  Demzo · Soul Siphon (W)             +36     +11     +33      +26  +26
  God's Knight · Divine Aegis (W)     +28     +33     +28      +16  +26
  Cat · Hairball (Q)                  +34     +23     +17      +13  +21
  God's Knight · God's Hand (E)       +31     +48      +4       +1  +21
  Sun · Solar Wind (W)                +26     +29     +17      +11  +21
  Hentopius · Tentacle Slap (E)       +13     +20     +28      +23  +21
  Boar · Rage (E)                     +31     +44      +3       +5  +21
  Fastboy · Homing Ball (W)           +16     +24     +30       +6  +19
  Cat · Yarnball (W)                  +28     +24     +15       +9  +19
  Skelly Belly · Requiem (E)           +0     +27     +20      +11  +15

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      13.9    17.6    17.6     16.3  16.3
  Witch · Summon Mr. Eyeball (W)     7.4    15.0    18.3     15.9  14.2
  God's Knight · Divine Aegis (W)    8.1    10.9    16.8     17.1  13.2
  Sun · Solar Wind (W)               5.0     7.5     8.4      6.0   6.7
  Hentopius · Flick (W)              3.7     7.1     7.7      7.7   6.5
  Demzo · Soul Siphon (W)            4.1     7.0     7.0      6.8   6.2
  Boar · Rage (E)                    1.9     3.7     3.8      4.4   3.5
  Cat · Cat Leap (E)                 1.3     3.1     3.1      2.1   2.4
  Demzo · Hellfire Firestorm (E)     1.7     2.2     2.0      2.0   2.0

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +83  4         83% → 0%    23.1   83.1      3.6   29%       ·       ·     ·
  God's Knight  Sacred Sword      +57  6         57% → 0%    15.8   53.1      3.4   43%       ·       ·     ·
  Demzo         Ember Toss        +52  6         53% → 1%    18.1   48.0      2.7   23%       ·       ·     ·
  Boar          Mud Throw         +47  6         47% → 0%    16.2   24.3      1.5   10%       ·       ·     ·
  Hentopius     Ink               +46  6         46% → 0%    34.1   24.8      0.7   19%       ·       ·     ·
  Sun           Solar Orb         +34  6         43% → 9%    14.9   28.4      1.9   19%       ·       ·     ·
  Fastboy       Dash Ball         +34  5         34% → 0%     7.5   12.5      1.7   14%       ·       ·     ·
  Cat           Hairball          +30  6        57% → 28%    19.3   41.3      2.1   19%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +26  5         30% → 4%    36.5   37.6      1.0   25%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Cat           Yarnball               +39  6        57% → 19%    29.4   39.5      1.3   11%       ·       ·     ·
  God's Knight  Divine Aegis           +39  6        57% → 19%     2.9    7.6      2.6     ·       ·     5.7     ·
  Witch         Summon Mr. Eyeball     +38  6        83% → 45%     6.4   10.5      1.6   20%       ·     4.6     ·
  Boar          Iron Hide              +28  6        47% → 19%     5.2      ·        ·     ·       ·       ·  59.3
  Sun           Solar Wind             +20  6        43% → 23%     3.3      ·        ·     ·       ·     5.0     ·
  Hentopius     Flick                  +19  5        46% → 28%     4.0   22.3      5.5     ·       ·     3.0     ·
  Skelly Belly  Bone Wall              +18  5        30% → 12%     7.6    8.7      1.1   16%       ·    13.1     ·
  Fastboy       Homing Ball            +13  5        34% → 21%     3.1   13.9      4.4   35%       ·       ·     ·
  Demzo         Soul Siphon             +3  4        53% → 51%     1.6      ·        ·     ·       ·     1.6  11.1

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +74  5         83% → 9%     2.8      ·        ·     ·       ·       ·  -13.0
  Demzo         Hellfire Firestorm     +49  6         53% → 4%     3.8   34.3      9.1   22%       ·     1.7      ·
  Cat           Cat Leap               +44  6        57% → 13%     3.8    2.4      0.6   25%     1.6     1.2    3.5
  Sun           Sunray                 +36  7         43% → 7%     2.9   53.1     18.6   84%       ·       ·      ·
  God's Knight  God's Hand             +34  6        57% → 23%     5.1   21.1      4.2   35%     3.9       ·      ·
  Fastboy       Speed of Sound         +14  6        34% → 20%     1.9   43.7     22.6   60%       ·       ·      ·
  Boar          Rage                    +9  6        47% → 38%     4.0   48.1     12.2   44%       ·     2.4   47.3
  Skelly Belly  Requiem                 +8  3        30% → 23%     0.5   12.3     25.3   85%       ·       ·      ·
  Hentopius     Tentacle Slap           +5  5        46% → 41%     2.2   21.9      9.9   74%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +82  4         83% → 1%    40.5   75.6      1.9   17%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +63  5         71% → 9%    45.2   41.8      0.9   25%       ·       ·     ·
  Fastboy       Dash Ball         +60  6         60% → 0%    13.8    2.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +43  6         46% → 3%    21.4    8.5      0.4    3%       ·       ·     ·
  Demzo         Ember Toss        +39  5         46% → 7%    31.4   22.2      0.7    7%       ·       ·     ·
  Sun           Solar Orb         +31  6         39% → 9%    25.9    8.6      0.3    3%       ·       ·     ·
  Hentopius     Ink               +26  6        39% → 14%    58.6   10.5      0.2    6%       ·       ·     ·
  God's Knight  Sacred Sword      +11  7        37% → 26%    23.3   27.4      1.2   21%       ·       ·     ·
  Cat           Hairball           +9  7        29% → 19%    36.2   23.2      0.6    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +37  6        71% → 34%     9.6   11.8      1.2   18%       ·    15.5     ·
  Witch         Summon Mr. Eyeball     +36  6        83% → 48%    14.4   18.4      1.3   15%       ·     9.3     ·
  Hentopius     Flick                  +32  6         39% → 8%     7.5   17.5      2.3     ·       ·     6.9     ·
  God's Knight  Divine Aegis           +29  5         37% → 8%     5.2    8.4      1.6     ·       ·    11.1     ·
  Boar          Iron Hide              +24  5        46% → 21%     5.9      ·        ·     ·       ·       ·  64.8
  Sun           Solar Wind             +23  5        39% → 17%     5.5      ·        ·     ·       ·     8.6     ·
  Demzo         Soul Siphon            +21  6        46% → 24%     4.0      ·        ·     ·       ·     4.0  22.9
  Fastboy       Homing Ball            +19  6        60% → 41%     6.1   16.4      2.7   23%       ·       ·     ·
  Cat           Yarnball               +16  5        29% → 13%    50.0   15.8      0.3    3%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +73  5        83% → 11%     4.9      ·        ·     ·       ·       ·  -25.8
  Fastboy       Speed of Sound         +54  6         60% → 6%     3.7   65.0     17.6   46%       ·       ·      ·
  Sun           Sunray                 +36  6         39% → 4%     5.1   53.6     10.5   62%       ·       ·      ·
  Hentopius     Tentacle Slap          +31  6         39% → 9%     3.9   27.1      7.0   63%       ·       ·      ·
  Demzo         Hellfire Firestorm     +30  5        46% → 16%     6.6   27.8      4.2   15%       ·     2.1      ·
  Cat           Cat Leap               +28  5         29% → 1%     8.6    9.3      1.1   38%     5.8     2.7    7.0
  Skelly Belly  Requiem                +24  5        71% → 47%     1.1   28.7     25.2   76%       ·       ·      ·
  Boar          Rage                   +11  7        46% → 34%     5.5   51.2      9.3   29%       ·     3.8   41.8
  God's Knight  God's Hand              +7  6        37% → 30%     7.7   22.6      2.9   24%     3.9       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +63  5        86% → 24%    49.0   40.1      0.8   22%       ·       ·     ·
  Fastboy       Dash Ball         +39  6         41% → 2%    22.7    0.8      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +33  5         33% → 0%    67.5   55.9      0.8    7%       ·       ·     ·
  Boar          Mud Throw         +31  6        44% → 13%    23.4    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +23  6        43% → 20%    24.9   19.7      0.8   18%       ·       ·     ·
  Sun           Solar Orb         +14  5        69% → 55%    28.3    0.9      0.0    0%       ·       ·     ·
  Hentopius     Ink                +8  6        53% → 45%    67.3    4.9      0.1    4%       ·       ·     ·
  Cat           Hairball           +6  6        31% → 26%    42.8    6.0      0.1    1%       ·       ·     ·
  Demzo         Ember Toss         +1  3        51% → 50%    37.8    3.6      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +36  6        86% → 50%    10.4   13.2      1.3   19%       ·    16.7     ·
  God's Knight  Divine Aegis           +31  7        43% → 12%     6.6    6.6      1.0     ·       ·    14.8     ·
  Demzo         Soul Siphon            +30  6        51% → 21%     4.7      ·        ·     ·       ·     4.7  20.2
  Hentopius     Flick                  +29  6        53% → 23%     7.5   10.7      1.4     ·       ·     7.2     ·
  Sun           Solar Wind             +19  6        69% → 50%     5.4      ·        ·     ·       ·     8.8     ·
  Boar          Iron Hide              +19  5        44% → 25%     4.7      ·        ·     ·       ·       ·  52.2
  Witch         Summon Mr. Eyeball     +16  6        33% → 16%    24.5   10.8      0.4    7%       ·    16.8     ·
  Cat           Yarnball               +13  5        31% → 18%    55.4    4.1      0.1    1%       ·       ·     ·
  Fastboy       Homing Ball            +12  6        41% → 29%     9.2   12.4      1.4   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +59  6        69% → 11%     5.2   70.3     13.6   52%       ·       ·      ·
  Demzo         Hellfire Firestorm     +41  5        51% → 11%     7.3   21.1      2.9   11%       ·     2.3      ·
  Fastboy       Speed of Sound         +31  5        41% → 10%     5.2   48.0      9.2   23%       ·       ·      ·
  Witch         Ritual                 +31  5         33% → 2%     7.5      ·        ·     ·       ·       ·  -44.9
  Hentopius     Tentacle Slap          +30  6        53% → 23%     3.5   25.5      7.4   65%       ·       ·      ·
  Cat           Cat Leap               +27  6         31% → 4%     9.9   18.2      1.8   50%    10.6     1.2    5.4
  Skelly Belly  Requiem                +16  4        86% → 70%     1.3   28.4     21.2   68%       ·       ·      ·
  God's Knight  God's Hand             +14  6        43% → 29%     8.1   12.4      1.5   12%     2.2       ·      ·
  Boar          Rage                    +6  6        44% → 38%     5.6   22.1      3.9   13%       ·     3.6   29.9

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +56  5        89% → 33%    48.3   41.1      0.9   23%       ·       ·     ·
  Fastboy       Dash Ball         +28  5         34% → 7%    23.9    0.9      0.0    0%       ·       ·     ·
  Cat           Hairball          +25  6        58% → 33%    42.9    3.9      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +19  4         19% → 0%    70.7   46.9      0.7    5%       ·       ·     ·
  God's Knight  Sacred Sword      +16  4         24% → 8%    24.1   18.6      0.8   18%       ·       ·     ·
  Sun           Solar Orb         +14  5        83% → 69%    23.3    0.2      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         +8  5        66% → 58%    39.0    2.4      0.1    1%       ·       ·     ·
  Boar          Mud Throw          +4  5        27% → 23%    24.0    0.2      0.0    0%       ·       ·     ·
  Hentopius     Ink                +2  6        51% → 49%    65.2    3.9      0.1    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +35  6        66% → 31%     4.6      ·        ·     ·       ·     4.6  19.5
  Hentopius     Flick                  +33  6        51% → 18%     7.5    9.7      1.3     ·       ·     7.2     ·
  Boar          Iron Hide              +24  5         27% → 3%     4.7      ·        ·     ·       ·       ·  52.9
  Skelly Belly  Bone Wall              +24  5        89% → 65%    10.2   13.8      1.3   20%       ·    17.3     ·
  Cat           Yarnball               +21  5        58% → 37%    54.8    3.4      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +16  5         19% → 3%    25.6   10.1      0.4    6%       ·    18.6     ·
  Sun           Solar Wind             +13  4        83% → 70%     4.4      ·        ·     ·       ·     6.9     ·
  God's Knight  Divine Aegis            +9  5        24% → 14%     6.6    2.5      0.4     ·       ·    15.2     ·
  Fastboy       Homing Ball             +8  6        34% → 26%     9.8    8.1      0.8   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +61  5        83% → 21%     4.3   73.6     17.3   50%       ·       ·      ·
  Cat           Cat Leap               +42  5        58% → 16%    10.0   21.5      2.2   56%    12.8     1.0    5.0
  Demzo         Hellfire Firestorm     +39  5        66% → 27%     7.4   20.3      2.7   10%       ·     1.6      ·
  Fastboy       Speed of Sound         +22  6        34% → 13%     5.4   37.1      6.8   16%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  5        51% → 30%     3.5   19.6      5.7   62%       ·       ·      ·
  Witch         Ritual                 +14  5         19% → 4%     7.8      ·        ·     ·       ·       ·  -46.7
  Skelly Belly  Requiem                 +5  2        89% → 84%     1.2   28.8     24.3   73%       ·       ·      ·
  God's Knight  God's Hand              -3  5        24% → 26%     7.6    0.4      0.0    0%     0.1       ·      ·
  Boar          Rage                    -9  5        27% → 36%     5.6    6.2      1.1    5%       ·     4.0   24.3

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +54  3         54% → 0%    50.5   65.4      1.3   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +52  3        69% → 17%    44.7   40.1      0.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +40  3         42% → 2%    17.0    4.2      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +31  3        41% → 10%    21.3    8.3      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +27  3        40% → 13%    22.0   29.7      1.3   23%       ·       ·     ·
  Demzo         Ember Toss        +25  3        54% → 29%    31.6   19.0      0.6    6%       ·       ·     ·
  Sun           Solar Orb         +23  3        58% → 35%    23.1    9.5      0.4    4%       ·       ·     ·
  Hentopius     Ink               +20  3        47% → 27%    56.3   11.0      0.2    7%       ·       ·     ·
  Cat           Hairball          +18  3        44% → 26%    35.3   18.6      0.5    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +29  3        69% → 40%     9.5   11.9      1.3   18%       ·    15.6     ·
  Hentopius     Flick                  +28  3        47% → 19%     6.6   15.1      2.3     ·       ·     6.1     ·
  God's Knight  Divine Aegis           +27  3        40% → 13%     5.3    6.3      1.2     ·       ·    11.7     ·
  Witch         Summon Mr. Eyeball     +26  3        54% → 28%    17.7   12.4      0.7    9%       ·    12.3     ·
  Boar          Iron Hide              +24  3        41% → 17%     5.1      ·        ·     ·       ·       ·  57.3
  Cat           Yarnball               +22  3        44% → 22%    47.4   15.7      0.3    3%       ·       ·     ·
  Demzo         Soul Siphon            +22  3        54% → 32%     3.7      ·        ·     ·       ·     3.7  18.4
  Sun           Solar Wind             +19  3        58% → 40%     4.6      ·        ·     ·       ·     7.3     ·
  Fastboy       Homing Ball            +13  3        42% → 29%     7.0   12.7      1.8   19%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +48  3        58% → 11%     4.3   62.6     14.4   60%       ·       ·      ·
  Witch         Ritual                 +48  3         54% → 6%     5.8      ·        ·     ·       ·       ·  -32.6
  Demzo         Hellfire Firestorm     +40  3        54% → 14%     6.3   25.9      4.1   14%       ·     1.9      ·
  Cat           Cat Leap               +35  3         44% → 9%     8.1   12.8      1.6   46%     7.7     1.5    5.2
  Fastboy       Speed of Sound         +30  3        42% → 12%     4.1   48.5     11.9   30%       ·       ·      ·
  Hentopius     Tentacle Slap          +22  3        47% → 26%     3.2   23.5      7.3   65%       ·       ·      ·
  Skelly Belly  Requiem                +13  2        69% → 56%     1.0   24.5     23.7   73%       ·       ·      ·
  God's Knight  God's Hand             +13  3        40% → 27%     7.1   14.1      2.0   16%     2.5       ·      ·
  Boar          Rage                    +4  3        41% → 36%     5.2   31.9      6.2   21%       ·     3.4   35.8

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +83     +82     +33      +19  +54
  Skelly Belly · Skeleton Ball (Q)    +26     +63     +63      +56  +52
  Sun · Sunray (E)                    +36     +36     +59      +61  +48
  Witch · Ritual (E)                  +74     +73     +31      +14  +48
  Fastboy · Dash Ball (Q)             +34     +60     +39      +28  +40
  Demzo · Hellfire Firestorm (E)      +49     +30     +41      +39  +40
  Cat · Cat Leap (E)                  +44     +28     +27      +42  +35
  Boar · Mud Throw (Q)                +47     +43     +31       +4  +31
  Fastboy · Speed of Sound (E)        +14     +54     +31      +22  +30
  Skelly Belly · Bone Wall (W)        +18     +37     +36      +24  +29
  Hentopius · Flick (W)               +19     +32     +29      +33  +28
  God's Knight · Divine Aegis (W)     +39     +29     +31       +9  +27
  God's Knight · Sacred Sword (Q)     +57     +11     +23      +16  +27
  Witch · Summon Mr. Eyeball (W)      +38     +36     +16      +16  +26
  Demzo · Ember Toss (Q)              +52     +39      +1       +8  +25
  Boar · Iron Hide (W)                +28     +24     +19      +24  +24
  Sun · Solar Orb (Q)                 +34     +31     +14      +14  +23
  Cat · Yarnball (W)                  +39     +16     +13      +21  +22
  Demzo · Soul Siphon (W)              +3     +21     +30      +35  +22
  Hentopius · Tentacle Slap (E)        +5     +31     +30      +21  +22
  Hentopius · Ink (Q)                 +46     +26      +8       +2  +20
  Sun · Solar Wind (W)                +20     +23     +19      +13  +19
  Cat · Hairball (Q)                  +30      +9      +6      +25  +18
  Skelly Belly · Requiem (E)           +8     +24     +16       +5  +13
  God's Knight · God's Hand (E)       +34      +7     +14       -3  +13
  Fastboy · Homing Ball (W)           +13     +19     +12       +8  +13
  Boar · Rage (E)                      +9     +11      +6       -9   +4

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      13.1    15.5    16.7     17.3  15.6
  Witch · Summon Mr. Eyeball (W)     4.6     9.3    16.8     18.6  12.3
  God's Knight · Divine Aegis (W)    5.7    11.1    14.8     15.2  11.7
  Sun · Solar Wind (W)               5.0     8.6     8.8      6.9   7.3
  Hentopius · Flick (W)              3.0     6.9     7.2      7.2   6.1
  Demzo · Soul Siphon (W)            1.6     4.0     4.7      4.6   3.7
  Boar · Rage (E)                    2.4     3.8     3.6      4.0   3.4
  Demzo · Hellfire Firestorm (E)     1.7     2.1     2.3      1.6   1.9
  Cat · Cat Leap (E)                 1.2     2.7     1.2      1.0   1.5

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1059.5s.

```

## Follow-up: Tentacle knockback on block, and armed Flick

Two changes, measured one after the other (same settings: 20,160 matches, seed 1).

1. **Knockback on block.** Any stop in the tentacle's lane (Divine Aegis, a Flick C, a Bone Wall, a second
   Winion) now halts it, knocks it back `TENTACLE_BLOCK_KNOCKBACK` (1.0) toward Hentopius and then it sweeps from
   there. It never retracts without sweeping. The tip eases back over `TENTACLE_BLOCK_RECOIL_SEC` (0.1 s; visual
   only). A sweep that starts in front of a defense can't reach whoever stands behind it, so Divine Aegis now
   fully protects God's Knight. Run: 1245.2 s.
2. **Armed Flick.** W now arms Flick (`flick_armed`, no hitbox, no tags). It waits with no time limit and no
   cooldown until an enemy attack is about to reach the C (`FLICK_AUTO_TRIGGER_LEAD_SEC`). Then it casts the
   0.25 s C, and the 5 s cooldown starts at the cast. Pressing W again while armed does nothing. Solar Wind
   already worked this way and is unchanged (now covered by its own test). The AI arms Flick whenever W is
   ready. The rig shows the spinning parry wheel while Flick is armed (visual only). Run: 1970.9 s.

Checks: `npm test` 8/8 PASS (suite 6 checks the knockback against Aegis, Flick, Bone Wall and two Winions;
suite 7e checks the armed lifecycle; suite 8 checks armed Solar Wind). The replay is bit-identical. `npm run lint`
has 0 errors. `tsc -b` reports only `simulation.ts` TS2367 (`BONE_WALL_SPAWN_SKELETONS === 2` while the
constant is the literal `1`), which comes from Skelly Belly tuning outside this rework.

Note: the working tree also had Skelly Belly tuning (`skelly_belly_skills.ts`) made outside this rework during
both runs. Matchups against Skelly Belly, and so the overall win rates, are not strictly comparable to the
earlier sections.

### Back to sender → knockback → armed Flick (all difficulties)

| Mode | Skill | Points | Dmg/G | Uses/G | Blks/G |
| --- | --- | --- | --- | --- | --- |
| Standard | Flick (W) | +27 → +29 → **+31** | 13.4 → 13.7 → 13.7 | 7.3 → 7.4 → 7.5 | 6.5 → 6.6 → 6.7 |
| Standard | Tentacle Slap (E) | +21 → +21 → **+26** | 39.4 → 38.7 → 39.8 | 5.0 → 5.1 → 5.1 | · |
| Standard | Ink (Q) | +30 → +30 → **+35** | 10.4 → 10.6 → 11.0 | 67.2 → 67.4 → 67.5 | · |
| Classic | Flick (W) | +28 → +28 → **+28** | 15.1 → 15.2 → **20.3** | 6.6 → 6.6 → **8.1** | 6.1 → 6.1 → **7.4** |
| Classic | Tentacle Slap (E) | +22 → +21 → **+23** | 23.5 → 23.5 → 26.4 | 3.2 → 3.3 → 3.8 | · |
| Classic | Ink (Q) | +20 → +19 → **+24** | 11.0 → 10.9 → 10.7 | 56.3 → 56.4 → 59.2 | · |

Hentopius overall win rate: **Standard 40 % → 40 % → 45 %**, **Classic 47 % → 47 % → 48 %**.

God's Knight context (back to sender → knockback → armed): Divine Aegis Std +26 → +26 → +28, Classic
+27 → +28 → +30; God's Hand Std +21 → +19 → +19, Classic +13 → +13 → +12. God's Knight's win rate: Std
48 % → 48 % → 48 %, Classic 40 % → 41 % → 41 %. Solar Wind (unchanged): Std +21 → +18, Classic +19 → +19.

Reading:
- The knockback barely moves Hentopius's numbers (Slap +21 / +21, the same win rates). Slap damage didn't drop
  much, probably because blocked slaps are a small share of all slaps. The change shows up where it was meant to: a
  slap into Divine Aegis now deals 0 to God's Knight, and Aegis is slightly stronger.
- The armed Flick helps most in Classic, where the trained network used to time W itself: Flick casts 23 %
  more often (6.6 → 8.1 per game), blocks 21 % more (6.1 → 7.4) and deals 34 % more damage (15.2 → 20.3). Its
  Points stay at +28 there, and Classic Hentopius rises to 48 %. In Standard, Flick moves +29 → +31 and
  Hentopius rises 40 % → 45 %, carried as much by Ink and Slap (+5 each, about two standard errors) as by
  Flick. Part of that is noise and the Skelly Belly tuning.
- Hentopius now sits at 45 % / 48 %, inside the usual band. If Classic Flick proves too reliable in play, the
  knobs are `FLICK_AUTO_TRIGGER_LEAD_SEC` (how early an armed Flick fires) and `TENTACLE_DEFLECT_COOLDOWN_SEC` (its 5 s cooldown).

### Raw output (`npm run skills`, armed Flick)

```


  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1970.9s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +76  5         76% → 0%    17.6   28.8      1.6   11%       ·       ·     ·
  Witch         Hex Bolt          +74  5         74% → 0%    30.6   78.3      2.6   21%       ·       ·     ·
  Demzo         Ember Toss        +61  6         68% → 6%    25.9   46.0      1.8   14%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    11.4   20.6      1.8   15%       ·       ·     ·
  Sun           Solar Orb         +36  6         41% → 5%    20.6   36.0      1.8   15%       ·       ·     ·
  Cat           Hairball          +35  7        59% → 24%    22.9   40.3      1.8   14%       ·       ·     ·
  God's Knight  Sacred Sword      +32  6        46% → 14%    15.0   40.3      2.7   47%       ·       ·     ·
  Hentopius     Ink               +28  5         28% → 0%    40.8   16.9      0.4   12%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +3  2          3% → 0%    35.7   16.9      0.5   14%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +46  6        74% → 28%    10.1   14.9      1.5   18%       ·     7.6     ·
  Boar          Iron Hide              +34  6        76% → 43%     3.9      ·        ·     ·       ·       ·  46.5
  God's Knight  Divine Aegis           +31  6        46% → 15%     4.0    5.1      1.3     ·       ·     8.2     ·
  Demzo         Soul Siphon            +30  7        68% → 38%     4.0      ·        ·     ·       ·     4.0  22.1
  Cat           Yarnball               +29  6        59% → 29%    22.4   41.1      1.8   15%       ·       ·     ·
  Fastboy       Homing Ball            +21  6        56% → 35%     3.3   24.2      7.4   57%       ·       ·     ·
  Sun           Solar Wind             +19  6        41% → 23%     3.4      ·        ·     ·       ·     4.9     ·
  Hentopius     Flick                  +18  5        28% → 10%     4.4   17.8      4.0     ·       ·     3.7     ·
  Skelly Belly  Bone Wall               +3  2          3% → 0%     7.3    2.2      0.3    5%       ·    15.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +54  6        68% → 14%     3.4   38.7     11.3   22%       ·     1.6      ·
  Witch         Ritual                 +39  7        74% → 34%     3.1      ·        ·     ·       ·       ·  -15.7
  Boar          Rage                   +33  5        76% → 44%     2.9   62.8     21.4   57%       ·     1.9   29.9
  God's Knight  God's Hand             +25  6        46% → 21%     3.8   29.7      7.8   63%     5.0       ·      ·
  Sun           Sunray                 +22  6        41% → 19%     2.6   41.5     15.7   85%       ·       ·      ·
  Fastboy       Speed of Sound         +16  7        56% → 40%     1.6   40.0     24.4   53%       ·       ·      ·
  Cat           Cat Leap               +15  6        59% → 44%     3.3    3.4      1.1   38%     2.2     1.3    2.7
  Hentopius     Tentacle Slap          +14  5        28% → 14%     2.9   28.4      9.8   64%       ·       ·      ·
  Skelly Belly  Requiem                 +3  2          3% → 0%     0.4    7.0     16.0   69%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +70  5         74% → 4%    30.6   10.8      0.4    2%       ·       ·     ·
  Fastboy       Dash Ball         +64  5         65% → 1%    18.4   10.6      0.6    5%       ·       ·     ·
  Witch         Hex Bolt          +51  6         51% → 0%    59.3   63.2      1.1   10%       ·       ·     ·
  God's Knight  Sacred Sword      +38  6        69% → 32%    21.3   42.0      2.0   40%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +37  5         37% → 0%    47.8   34.3      0.7   19%       ·       ·     ·
  Hentopius     Ink               +36  5         36% → 0%    68.8    9.2      0.1    6%       ·       ·     ·
  Cat           Hairball          +33  6        49% → 16%    46.6   25.2      0.5    5%       ·       ·     ·
  Sun           Solar Orb         +29  6         34% → 5%    31.1   15.7      0.5    5%       ·       ·     ·
  Demzo         Ember Toss        +22  6        35% → 13%    46.3   27.3      0.6    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +44  6        74% → 30%     6.2      ·        ·     ·       ·       ·  67.5
  Witch         Summon Mr. Eyeball     +43  6         51% → 9%    19.5   20.7      1.1   14%       ·    14.9     ·
  Cat           Yarnball               +34  6        49% → 15%    46.2   28.9      0.6    5%       ·       ·     ·
  Hentopius     Flick                  +33  5         36% → 4%     7.9   12.5      1.6     ·       ·     7.1     ·
  God's Knight  Divine Aegis           +32  6        69% → 38%     5.8    4.3      0.7     ·       ·    11.1     ·
  Skelly Belly  Bone Wall              +32  5         37% → 5%    10.1    5.6      0.6   11%       ·    17.2     ·
  Sun           Solar Wind             +23  6        34% → 11%     4.8      ·        ·     ·       ·     7.7     ·
  Fastboy       Homing Ball            +18  6        65% → 48%     5.3   24.1      4.5   40%       ·       ·     ·
  Demzo         Soul Siphon            +15  6        35% → 20%     7.3      ·        ·     ·       ·     7.3  38.1

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +46  6        69% → 24%     6.3   37.9      6.0   50%     6.3       ·      ·
  Boar          Rage                   +43  7        74% → 31%     5.2   74.2     14.3   32%       ·     3.7   40.2
  Witch         Ritual                 +42  7         51% → 9%     6.0      ·        ·     ·       ·       ·  -33.4
  Cat           Cat Leap               +40  6         49% → 9%     8.3   12.6      1.5   51%     7.8     3.1    7.6
  Fastboy       Speed of Sound         +34  7        65% → 31%     3.0   56.7     19.1   40%       ·       ·      ·
  Sun           Sunray                 +28  6         34% → 6%     4.3   49.6     11.7   73%       ·       ·      ·
  Hentopius     Tentacle Slap          +28  6         36% → 9%     5.5   42.8      7.8   57%       ·       ·      ·
  Demzo         Hellfire Firestorm     +26  6         35% → 9%     6.3   31.1      5.0   13%       ·     1.9      ·
  Skelly Belly  Requiem                +24  5        37% → 13%     1.2   21.6     17.6   70%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +66  5         68% → 1%    31.1    4.3      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +60  5         68% → 8%    51.4   36.9      0.7   20%       ·       ·     ·
  Hentopius     Ink               +41  6        54% → 13%    80.4    7.9      0.1    5%       ·       ·     ·
  God's Knight  Sacred Sword      +38  5         41% → 4%    27.1   43.4      1.6   35%       ·       ·     ·
  Boar          Mud Throw         +24  5         34% → 9%    34.9    2.6      0.1    1%       ·       ·     ·
  Demzo         Ember Toss        +23  6        60% → 38%    55.6   11.4      0.2    2%       ·       ·     ·
  Cat           Hairball          +22  6        50% → 28%    56.8   10.9      0.2    2%       ·       ·     ·
  Sun           Solar Orb         +21  6        56% → 35%    34.7    9.4      0.3    2%       ·       ·     ·
  Witch         Hex Bolt          +20  5         20% → 0%    76.0   49.6      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +39  6        60% → 21%     7.2      ·        ·     ·       ·     7.2  36.8
  Hentopius     Flick                  +36  6        54% → 18%     8.8    9.7      1.1     ·       ·     7.9     ·
  Fastboy       Homing Ball            +34  7        68% → 34%     9.0   22.3      2.5   29%       ·       ·     ·
  God's Knight  Divine Aegis           +30  5        41% → 11%     7.7    3.2      0.4     ·       ·    16.9     ·
  Skelly Belly  Bone Wall              +26  6        68% → 42%    10.7    6.9      0.6   12%       ·    18.4     ·
  Cat           Yarnball               +21  6        50% → 29%    56.6    8.1      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +19  6        56% → 37%     5.3      ·        ·     ·       ·     9.2     ·
  Boar          Iron Hide              +15  5        34% → 19%     5.9      ·        ·     ·       ·       ·  64.9
  Witch         Summon Mr. Eyeball     +11  5         20% → 9%    25.0   14.4      0.6    8%       ·    18.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Fastboy       Speed of Sound         +53  6        68% → 15%     5.0   57.5     11.4   24%       ·       ·      ·
  Cat           Cat Leap               +46  6         50% → 4%     9.8   21.6      2.2   61%    12.9     3.0    6.7
  Hentopius     Tentacle Slap          +38  6        54% → 16%     6.2   45.9      7.4   58%       ·       ·      ·
  Sun           Sunray                 +34  6        56% → 23%     5.0   62.5     12.5   59%       ·       ·      ·
  Demzo         Hellfire Firestorm     +33  6        60% → 27%     7.3   22.7      3.1   11%       ·     1.8      ·
  Witch         Ritual                 +14  5         20% → 6%     7.5      ·        ·     ·       ·       ·  -44.0
  God's Knight  God's Hand              +3  5        41% → 38%     6.7    5.8      0.9    7%     1.0       ·      ·
  Skelly Belly  Requiem                 +3  4        68% → 64%     1.5   20.1     13.4   62%       ·       ·      ·
  Boar          Rage                    +3  5        34% → 31%     5.7   22.0      3.8    8%       ·     3.9   25.7

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +64  5         64% → 0%    68.8   70.3      1.0    8%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +63  5         71% → 8%    50.8   31.8      0.6   18%       ·       ·     ·
  Hentopius     Ink               +35  6        61% → 26%    80.0   10.2      0.1    5%       ·       ·     ·
  God's Knight  Sacred Sword      +29  5         34% → 5%    27.3   40.8      1.5   34%       ·       ·     ·
  Sun           Solar Orb         +25  6        71% → 46%    26.7    6.5      0.2    2%       ·       ·     ·
  Fastboy       Dash Ball         +24  5         24% → 0%    33.0    2.6      0.1    1%       ·       ·     ·
  Demzo         Ember Toss        +19  6        54% → 34%    52.6    8.9      0.2    1%       ·       ·     ·
  Cat           Hairball          +16  5        47% → 31%    54.8    5.1      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +12  4        24% → 12%    33.9    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +43  7        64% → 21%    22.6   12.3      0.5    8%       ·    16.0     ·
  Hentopius     Flick                  +36  6        61% → 25%     8.9   15.1      1.7     ·       ·     7.9     ·
  Skelly Belly  Bone Wall              +33  5        71% → 39%    10.5    7.5      0.7   13%       ·    16.6     ·
  Demzo         Soul Siphon            +28  5        54% → 26%     6.8      ·        ·     ·       ·     6.8  35.1
  God's Knight  Divine Aegis           +19  5        34% → 16%     7.8    2.2      0.3     ·       ·    17.4     ·
  Boar          Iron Hide              +15  4         24% → 9%     5.7      ·        ·     ·       ·       ·  63.0
  Cat           Yarnball               +12  5        47% → 35%    54.7    4.1      0.1    1%       ·       ·     ·
  Sun           Solar Wind              +9  6        71% → 61%     4.2      ·        ·     ·       ·     6.8     ·
  Fastboy       Homing Ball             +8  6        24% → 16%     9.4    9.8      1.0   17%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +57  6         64% → 8%     6.9      ·        ·     ·       ·       ·  -41.2
  Sun           Sunray                 +52  6        71% → 19%     4.0   75.4     18.6   61%       ·       ·      ·
  Cat           Cat Leap               +38  6         47% → 9%     9.7   21.9      2.3   61%    13.0     2.2    4.8
  Hentopius     Tentacle Slap          +26  7        61% → 35%     5.8   42.2      7.3   57%       ·       ·      ·
  Demzo         Hellfire Firestorm     +26  6        54% → 28%     6.9   27.3      3.9   16%       ·     2.1      ·
  Skelly Belly  Requiem                 +8  4        71% → 63%     1.5   20.1     13.4   60%       ·       ·      ·
  Fastboy       Speed of Sound          +7  4        24% → 17%     5.1   35.1      6.9   16%       ·       ·      ·
  Boar          Rage                    +5  4        24% → 19%     5.6    8.6      1.5    4%       ·     4.3   23.8
  God's Knight  God's Hand              +1  5        34% → 34%     6.3    1.3      0.2    2%     0.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +53  3         53% → 0%    23.5    9.5      0.4    3%       ·       ·     ·
  Witch         Hex Bolt          +52  3         52% → 0%    58.7   65.4      1.1    9%       ·       ·     ·
  Boar          Mud Throw         +46  3         52% → 6%    29.3   10.6      0.4    3%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +41  3         45% → 4%    46.4   30.0      0.6   18%       ·       ·     ·
  Hentopius     Ink               +35  3        45% → 10%    67.5   11.0      0.2    6%       ·       ·     ·
  God's Knight  Sacred Sword      +34  3        48% → 14%    22.7   41.6      1.8   38%       ·       ·     ·
  Demzo         Ember Toss        +31  3        54% → 23%    45.1   23.4      0.5    4%       ·       ·     ·
  Sun           Solar Orb         +28  3        50% → 23%    28.3   16.9      0.6    5%       ·       ·     ·
  Cat           Hairball          +26  3        51% → 25%    45.2   20.4      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +36  3        52% → 17%    19.3   15.6      0.8   10%       ·    14.3     ·
  Hentopius     Flick                  +31  3        45% → 14%     7.5   13.7      1.8     ·       ·     6.7     ·
  Demzo         Soul Siphon            +28  3        54% → 26%     6.3      ·        ·     ·       ·     6.3  33.0
  God's Knight  Divine Aegis           +28  3        48% → 20%     6.3    3.7      0.6     ·       ·    13.4     ·
  Boar          Iron Hide              +27  3        52% → 25%     5.4      ·        ·     ·       ·       ·  60.5
  Cat           Yarnball               +24  3        51% → 27%    45.0   20.6      0.5    4%       ·       ·     ·
  Skelly Belly  Bone Wall              +23  3        45% → 21%     9.6    5.5      0.6   11%       ·    17.0     ·
  Fastboy       Homing Ball            +20  3        53% → 33%     6.7   20.1      3.0   31%       ·       ·     ·
  Sun           Solar Wind             +18  3        50% → 33%     4.5      ·        ·     ·       ·     7.1     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +38  3        52% → 14%     5.9      ·        ·     ·       ·       ·  -33.6
  Cat           Cat Leap               +35  3        51% → 16%     7.7   14.9      1.9   56%     9.0     2.4    5.4
  Demzo         Hellfire Firestorm     +35  3        54% → 19%     6.0   30.0      5.0   15%       ·     1.8      ·
  Sun           Sunray                 +34  3        50% → 17%     4.0   57.3     14.4   68%       ·       ·      ·
  Fastboy       Speed of Sound         +27  3        53% → 26%     3.7   47.3     12.8   27%       ·       ·      ·
  Hentopius     Tentacle Slap          +26  3        45% → 18%     5.1   39.8      7.8   58%       ·       ·      ·
  Boar          Rage                   +21  3        52% → 31%     4.9   41.9      8.6   18%       ·     3.5   29.9
  God's Knight  God's Hand             +19  3        48% → 29%     5.8   18.7      3.2   26%     3.1       ·      ·
  Skelly Belly  Requiem                 +9  2        45% → 35%     1.2   17.2     14.7   64%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Fastboy · Dash Ball (Q)             +56     +64     +66      +24  +53
  Witch · Hex Bolt (Q)                +74     +51     +20      +64  +52
  Boar · Mud Throw (Q)                +76     +70     +24      +12  +46
  Skelly Belly · Skeleton Ball (Q)     +3     +37     +60      +63  +41
  Witch · Ritual (E)                  +39     +42     +14      +57  +38
  Witch · Summon Mr. Eyeball (W)      +46     +43     +11      +43  +36
  Cat · Cat Leap (E)                  +15     +40     +46      +38  +35
  Hentopius · Ink (Q)                 +28     +36     +41      +35  +35
  Demzo · Hellfire Firestorm (E)      +54     +26     +33      +26  +35
  God's Knight · Sacred Sword (Q)     +32     +38     +38      +29  +34
  Sun · Sunray (E)                    +22     +28     +34      +52  +34
  Demzo · Ember Toss (Q)              +61     +22     +23      +19  +31
  Hentopius · Flick (W)               +18     +33     +36      +36  +31
  Demzo · Soul Siphon (W)             +30     +15     +39      +28  +28
  God's Knight · Divine Aegis (W)     +31     +32     +30      +19  +28
  Sun · Solar Orb (Q)                 +36     +29     +21      +25  +28
  Fastboy · Speed of Sound (E)        +16     +34     +53       +7  +27
  Boar · Iron Hide (W)                +34     +44     +15      +15  +27
  Cat · Hairball (Q)                  +35     +33     +22      +16  +26
  Hentopius · Tentacle Slap (E)       +14     +28     +38      +26  +26
  Cat · Yarnball (W)                  +29     +34     +21      +12  +24
  Skelly Belly · Bone Wall (W)         +3     +32     +26      +33  +23
  Boar · Rage (E)                     +33     +43      +3       +5  +21
  Fastboy · Homing Ball (W)           +21     +18     +34       +8  +20
  God's Knight · God's Hand (E)       +25     +46      +3       +1  +19
  Sun · Solar Wind (W)                +19     +23     +19       +9  +18
  Skelly Belly · Requiem (E)           +3     +24      +3       +8   +9

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      15.8    17.2    18.4     16.6  17.0
  Witch · Summon Mr. Eyeball (W)     7.6    14.9    18.8     16.0  14.3
  God's Knight · Divine Aegis (W)    8.2    11.1    16.9     17.4  13.4
  Sun · Solar Wind (W)               4.9     7.7     9.2      6.8   7.1
  Hentopius · Flick (W)              3.7     7.1     7.9      7.9   6.7
  Demzo · Soul Siphon (W)            4.0     7.3     7.2      6.8   6.3
  Boar · Rage (E)                    1.9     3.7     3.9      4.3   3.5
  Cat · Cat Leap (E)                 1.3     3.1     3.0      2.2   2.4
  Demzo · Hellfire Firestorm (E)     1.6     1.9     1.8      2.1   1.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +81  4         81% → 0%    24.6   81.7      3.3   27%       ·       ·     ·
  God's Knight  Sacred Sword      +53  6         53% → 0%    15.9   50.7      3.2   42%       ·       ·     ·
  Demzo         Ember Toss        +51  6         53% → 3%    17.9   46.2      2.6   23%       ·       ·     ·
  Hentopius     Ink               +49  6         49% → 0%    34.5   23.6      0.7   18%       ·       ·     ·
  Boar          Mud Throw         +48  6         48% → 0%    15.7   21.4      1.4    9%       ·       ·     ·
  Fastboy       Dash Ball         +36  5         36% → 0%     7.7   13.1      1.7   14%       ·       ·     ·
  Cat           Hairball          +35  6        60% → 25%    19.4   42.7      2.2   20%       ·       ·     ·
  Sun           Solar Orb         +35  6         41% → 6%    15.4   28.9      1.9   18%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +28  5         29% → 1%    36.3   41.6      1.1   23%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +38  6        53% → 15%     2.9    7.6      2.6     ·       ·     5.7     ·
  Witch         Summon Mr. Eyeball     +36  7        81% → 45%     6.9   11.4      1.6   21%       ·     5.0     ·
  Cat           Yarnball               +35  6        60% → 25%    29.0   38.7      1.3   11%       ·       ·     ·
  Boar          Iron Hide              +29  6        48% → 19%     5.0      ·        ·     ·       ·       ·  57.9
  Sun           Solar Wind             +25  6        41% → 16%     3.4      ·        ·     ·       ·     4.6     ·
  Hentopius     Flick                  +18  6        49% → 31%     5.2   27.6      5.4     ·       ·     4.0     ·
  Skelly Belly  Bone Wall              +14  4        29% → 15%     7.5    4.3      0.6    9%       ·    14.1     ·
  Fastboy       Homing Ball            +13  5        36% → 24%     3.2   14.4      4.5   35%       ·       ·     ·
  Demzo         Soul Siphon             +9  4        53% → 44%     1.5      ·        ·     ·       ·     1.5  10.4

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +69  5        81% → 13%     3.0      ·        ·     ·       ·       ·  -13.7
  Demzo         Hellfire Firestorm     +51  6         53% → 3%     3.7   33.7      9.2   21%       ·     1.3      ·
  Cat           Cat Leap               +43  6        60% → 17%     3.7    2.1      0.6   22%     1.4     1.2    3.3
  Sun           Sunray                 +34  6         41% → 7%     3.0   48.8     16.3   81%       ·       ·      ·
  God's Knight  God's Hand             +28  6        53% → 25%     5.1   21.5      4.2   35%     3.9       ·      ·
  Fastboy       Speed of Sound         +11  7        36% → 25%     2.0   44.8     22.7   60%       ·       ·      ·
  Boar          Rage                    +9  7        48% → 39%     3.9   51.8     13.1   46%       ·     2.5   45.2
  Skelly Belly  Requiem                 +3  2        29% → 26%     0.4    6.9     16.2   71%       ·       ·      ·
  Hentopius     Tentacle Slap           +1  5        49% → 48%     2.1   21.4     10.2   76%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +89  3         91% → 1%    40.1   77.9      1.9   17%       ·       ·     ·
  Fastboy       Dash Ball         +59  6         59% → 0%    13.7    2.5      0.2    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +53  6         56% → 3%    47.5   35.8      0.8   20%       ·       ·     ·
  Boar          Mud Throw         +43  6         47% → 4%    21.6    7.6      0.4    2%       ·       ·     ·
  Demzo         Ember Toss        +39  6        49% → 11%    31.6   24.5      0.8    7%       ·       ·     ·
  Sun           Solar Orb         +27  6         32% → 5%    26.2    7.0      0.3    3%       ·       ·     ·
  Hentopius     Ink               +23  6        37% → 14%    59.8    8.8      0.1    6%       ·       ·     ·
  God's Knight  Sacred Sword      +23  7        45% → 22%    24.0   28.6      1.2   22%       ·       ·     ·
  Cat           Hairball          +13  7        35% → 23%    36.5   23.9      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +44  6        91% → 46%    14.1   19.1      1.4   15%       ·     9.0     ·
  Skelly Belly  Bone Wall              +39  6        56% → 17%    10.1    5.3      0.5   10%       ·    17.0     ·
  God's Knight  Divine Aegis           +35  6        45% → 10%     5.4    9.0      1.7     ·       ·    11.7     ·
  Hentopius     Flick                  +28  6         37% → 9%     8.4   22.7      2.7     ·       ·     7.4     ·
  Boar          Iron Hide              +28  5        47% → 19%     5.9      ·        ·     ·       ·       ·  64.9
  Cat           Yarnball               +25  6        35% → 10%    50.6   18.1      0.4    3%       ·       ·     ·
  Demzo         Soul Siphon            +24  6        49% → 25%     4.0      ·        ·     ·       ·     4.0  21.9
  Sun           Solar Wind             +15  6        32% → 17%     5.4      ·        ·     ·       ·     8.3     ·
  Fastboy       Homing Ball            +14  6        59% → 45%     6.1   16.7      2.7   23%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +81  4        91% → 10%     4.8      ·        ·     ·       ·       ·  -25.8
  Fastboy       Speed of Sound         +49  6        59% → 10%     3.7   63.1     17.0   45%       ·       ·      ·
  Demzo         Hellfire Firestorm     +34  5        49% → 15%     6.7   29.2      4.4   15%       ·     2.0      ·
  Skelly Belly  Requiem                +34  6        56% → 22%     1.1   26.2     23.5   78%       ·       ·      ·
  Cat           Cat Leap               +31  6         35% → 4%     8.8    9.2      1.0   36%     5.8     3.0    8.0
  Sun           Sunray                 +28  5         32% → 4%     5.1   52.2     10.3   62%       ·       ·      ·
  Hentopius     Tentacle Slap          +28  6         37% → 9%     4.3   29.7      7.0   62%       ·       ·      ·
  Boar          Rage                   +18  7        47% → 29%     5.5   51.0      9.3   28%       ·     3.9   40.3
  God's Knight  God's Hand             +14  7        45% → 31%     8.0   24.7      3.1   25%     4.2       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +65  5        83% → 18%    50.5   39.3      0.8   20%       ·       ·     ·
  Fastboy       Dash Ball         +44  6         46% → 2%    22.9    0.6      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +36  5         36% → 0%    68.5   58.7      0.9    7%       ·       ·     ·
  Boar          Mud Throw         +28  6        43% → 14%    23.3    0.4      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +21  6        43% → 21%    24.9   19.6      0.8   18%       ·       ·     ·
  Hentopius     Ink               +16  7        53% → 37%    71.1    5.7      0.1    4%       ·       ·     ·
  Cat           Hairball          +16  6        43% → 27%    43.5    7.1      0.2    1%       ·       ·     ·
  Sun           Solar Orb          +5  6        57% → 53%    31.5    0.3      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -2  3        48% → 49%    38.3    3.2      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +34  6        83% → 49%    10.6    7.9      0.7   13%       ·    17.8     ·
  God's Knight  Divine Aegis           +33  6         43% → 9%     6.6    7.7      1.2     ·       ·    14.7     ·
  Demzo         Soul Siphon            +31  5        48% → 16%     4.6      ·        ·     ·       ·     4.6  19.5
  Hentopius     Flick                  +30  7        53% → 23%     9.3   17.6      1.9     ·       ·     9.1     ·
  Boar          Iron Hide              +24  6        43% → 19%     4.8      ·        ·     ·       ·       ·  53.1
  Cat           Yarnball               +21  5        43% → 22%    56.4    5.1      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +19  6        57% → 38%     5.8      ·        ·     ·       ·    10.3     ·
  Fastboy       Homing Ball            +17  6        46% → 29%     9.3   14.7      1.6   16%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +15  6        36% → 21%    24.8   11.4      0.5    7%       ·    17.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +47  6        57% → 11%     5.7   61.2     10.7   48%       ·       ·      ·
  Cat           Cat Leap               +38  6         43% → 4%    10.5   19.6      1.9   51%    11.4     1.8    5.8
  Demzo         Hellfire Firestorm     +37  5        48% → 11%     7.4   21.8      2.9   11%       ·     1.9      ·
  Witch         Ritual                 +35  5         36% → 1%     7.7      ·        ·     ·       ·       ·  -45.7
  Fastboy       Speed of Sound         +34  5        46% → 11%     5.3   50.4      9.5   24%       ·       ·      ·
  Hentopius     Tentacle Slap          +34  7        53% → 19%     4.9   29.2      6.0   55%       ·       ·      ·
  Skelly Belly  Requiem                +19  5        83% → 63%     1.3   25.6     19.9   69%       ·       ·      ·
  God's Knight  God's Hand              +9  6        43% → 33%     8.1   12.3      1.5   12%     2.2       ·      ·
  Boar          Rage                    +9  6        43% → 34%     5.7   23.3      4.1   13%       ·     3.9   28.5

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +63  5        90% → 27%    51.2   39.4      0.8   20%       ·       ·     ·
  Fastboy       Dash Ball         +30  5         37% → 7%    24.3    1.7      0.1    1%       ·       ·     ·
  Cat           Hairball          +28  5        61% → 33%    43.4    5.8      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +26  5         26% → 0%    71.8   52.4      0.7    6%       ·       ·     ·
  God's Knight  Sacred Sword      +17  4         25% → 8%    24.8   19.0      0.8   18%       ·       ·     ·
  Hentopius     Ink                +8  5        55% → 48%    71.6    4.7      0.1    4%       ·       ·     ·
  Boar          Mud Throw          +6  5        28% → 21%    23.7    0.4      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         +3  5        61% → 59%    39.7    2.1      0.1    1%       ·       ·     ·
  Sun           Solar Orb          +1  6        68% → 66%    30.0    0.6      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +39  5        61% → 22%     4.8      ·        ·     ·       ·     4.8  20.4
  Skelly Belly  Bone Wall              +36  6        90% → 54%    10.7    6.4      0.6   12%       ·    18.2     ·
  Hentopius     Flick                  +36  6        55% → 19%     9.5   13.3      1.4     ·       ·     9.2     ·
  Cat           Yarnball               +25  5        61% → 36%    55.4    4.7      0.1    1%       ·       ·     ·
  Boar          Iron Hide              +25  5         28% → 3%     4.9      ·        ·     ·       ·       ·  54.2
  Witch         Summon Mr. Eyeball     +24  5         26% → 3%    26.0    9.6      0.4    6%       ·    19.1     ·
  Sun           Solar Wind             +15  6        68% → 53%     5.4      ·        ·     ·       ·     9.2     ·
  God's Knight  Divine Aegis           +14  4        25% → 11%     6.7    3.1      0.5     ·       ·    15.5     ·
  Fastboy       Homing Ball            +11  6        37% → 26%     9.9    8.1      0.8   15%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Cat           Cat Leap               +48  5        61% → 13%    10.1   23.0      2.3   58%    13.5     1.1    5.0
  Sun           Sunray                 +46  5        68% → 21%     5.3   64.2     12.0   42%       ·       ·      ·
  Demzo         Hellfire Firestorm     +34  5        61% → 27%     7.6   21.4      2.8   11%       ·     1.9      ·
  Hentopius     Tentacle Slap          +29  7        55% → 26%     4.2   25.1      6.0   58%       ·       ·      ·
  Fastboy       Speed of Sound         +24  6        37% → 13%     5.6   40.3      7.2   16%       ·       ·      ·
  Witch         Ritual                 +22  5         26% → 4%     8.0      ·        ·     ·       ·       ·  -46.9
  Skelly Belly  Requiem                +12  3        90% → 78%     1.2   24.8     21.1   69%       ·       ·      ·
  God's Knight  God's Hand              -3  5        25% → 28%     7.9    0.5      0.1    0%     0.1       ·      ·
  Boar          Rage                    -5  5        28% → 33%     5.6    6.2      1.1    5%       ·     4.2   22.1

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +58  3         59% → 0%    51.3   67.7      1.3   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +52  3        64% → 12%    46.4   39.0      0.8   21%       ·       ·     ·
  Fastboy       Dash Ball         +42  3         44% → 2%    17.2    4.5      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +31  3        41% → 10%    21.1    7.4      0.4    2%       ·       ·     ·
  God's Knight  Sacred Sword      +28  3        41% → 13%    22.4   29.5      1.3   23%       ·       ·     ·
  Hentopius     Ink               +24  3        48% → 25%    59.2   10.7      0.2    6%       ·       ·     ·
  Cat           Hairball          +23  3        50% → 27%    35.7   19.9      0.6    5%       ·       ·     ·
  Demzo         Ember Toss        +23  3        53% → 30%    31.9   19.0      0.6    6%       ·       ·     ·
  Sun           Solar Orb         +17  3        50% → 33%    25.8    9.2      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +31  3        64% → 34%     9.7    6.0      0.6   11%       ·    16.8     ·
  God's Knight  Divine Aegis           +30  3        41% → 11%     5.4    6.8      1.3     ·       ·    11.9     ·
  Witch         Summon Mr. Eyeball     +30  3        59% → 29%    17.9   12.9      0.7    9%       ·    12.6     ·
  Hentopius     Flick                  +28  3        48% → 21%     8.1   20.3      2.5     ·       ·     7.4     ·
  Boar          Iron Hide              +27  3        41% → 15%     5.2      ·        ·     ·       ·       ·  57.5
  Cat           Yarnball               +26  3        50% → 23%    47.9   16.6      0.3    3%       ·       ·     ·
  Demzo         Soul Siphon            +26  3        53% → 27%     3.7      ·        ·     ·       ·     3.7  18.1
  Sun           Solar Wind             +19  3        50% → 31%     5.0      ·        ·     ·       ·     8.1     ·
  Fastboy       Homing Ball            +13  3        44% → 31%     7.1   13.5      1.9   19%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +52  3         59% → 7%     5.9      ·        ·     ·       ·       ·  -33.0
  Cat           Cat Leap               +40  3         50% → 9%     8.3   13.4      1.6   46%     8.0     1.8    5.5
  Demzo         Hellfire Firestorm     +39  3        53% → 14%     6.3   26.5      4.2   13%       ·     1.8      ·
  Sun           Sunray                 +39  3        50% → 11%     4.8   56.6     11.8   55%       ·       ·      ·
  Fastboy       Speed of Sound         +30  3        44% → 15%     4.1   49.7     12.0   30%       ·       ·      ·
  Hentopius     Tentacle Slap          +23  3        48% → 25%     3.8   26.4      6.9   61%       ·       ·      ·
  Skelly Belly  Requiem                +17  2        64% → 47%     1.0   20.9     20.9   72%       ·       ·      ·
  God's Knight  God's Hand             +12  3        41% → 29%     7.3   14.8      2.0   17%     2.6       ·      ·
  Boar          Rage                    +8  3        41% → 33%     5.2   33.0      6.4   21%       ·     3.6   34.0

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +81     +89     +36      +26  +58
  Skelly Belly · Skeleton Ball (Q)    +28     +53     +65      +63  +52
  Witch · Ritual (E)                  +69     +81     +35      +22  +52
  Fastboy · Dash Ball (Q)             +36     +59     +44      +30  +42
  Cat · Cat Leap (E)                  +43     +31     +38      +48  +40
  Demzo · Hellfire Firestorm (E)      +51     +34     +37      +34  +39
  Sun · Sunray (E)                    +34     +28     +47      +46  +39
  Boar · Mud Throw (Q)                +48     +43     +28       +6  +31
  Skelly Belly · Bone Wall (W)        +14     +39     +34      +36  +31
  God's Knight · Divine Aegis (W)     +38     +35     +33      +14  +30
  Witch · Summon Mr. Eyeball (W)      +36     +44     +15      +24  +30
  Fastboy · Speed of Sound (E)        +11     +49     +34      +24  +30
  God's Knight · Sacred Sword (Q)     +53     +23     +21      +17  +28
  Hentopius · Flick (W)               +18     +28     +30      +36  +28
  Boar · Iron Hide (W)                +29     +28     +24      +25  +27
  Cat · Yarnball (W)                  +35     +25     +21      +25  +26
  Demzo · Soul Siphon (W)              +9     +24     +31      +39  +26
  Hentopius · Ink (Q)                 +49     +23     +16       +8  +24
  Hentopius · Tentacle Slap (E)        +1     +28     +34      +29  +23
  Cat · Hairball (Q)                  +35     +13     +16      +28  +23
  Demzo · Ember Toss (Q)              +51     +39      -2       +3  +23
  Sun · Solar Wind (W)                +25     +15     +19      +15  +19
  Sun · Solar Orb (Q)                 +35     +27      +5       +1  +17
  Skelly Belly · Requiem (E)           +3     +34     +19      +12  +17
  Fastboy · Homing Ball (W)           +13     +14     +17      +11  +13
  God's Knight · God's Hand (E)       +28     +14      +9       -3  +12
  Boar · Rage (E)                      +9     +18      +9       -5   +8

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      14.1    17.0    17.8     18.2  16.8
  Witch · Summon Mr. Eyeball (W)     5.0     9.0    17.3     19.1  12.6
  God's Knight · Divine Aegis (W)    5.7    11.7    14.7     15.5  11.9
  Sun · Solar Wind (W)               4.6     8.3    10.3      9.2   8.1
  Hentopius · Flick (W)              4.0     7.4     9.1      9.2   7.4
  Demzo · Soul Siphon (W)            1.5     4.0     4.6      4.8   3.7
  Boar · Rage (E)                    2.5     3.9     3.9      4.2   3.6
  Cat · Cat Leap (E)                 1.2     3.0     1.8      1.1   1.8
  Demzo · Hellfire Firestorm (E)     1.3     2.0     1.9      1.9   1.8

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1970.9s.

```
