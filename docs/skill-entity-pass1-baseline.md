# SkillEntity Pass 1 — Pre-Refactor Baseline

> **Immutable Pre-Refactor Reference (Step 0)** — Captured on branch `dev` at commit `59d828692f6a8f4ac1d3ef09c7c15642bc148406` before any code edits. Do not overwrite this baseline section; append post-refactor verification below it in Step 7.

- **Command:** `npm run skills` (default options: `-n 10`, modes `standard,classic`, difficulties `chill,normal,sweaty,perfect`, seed `1`, 9 playable warriors, 2,880 base matches + 17,280 single-skill ablation replays = 20,160 total matches)
- **Existing Unit Tests:** None present in repository prior to Pass 1 refactor (`src/**` and `scripts/**` contain 0 `*.test.*` / `*.spec.*` files).

---

## 1. Pass 1 Migrated Skills — Baseline Focus Table (All Difficulties Combined, 320 Games/Warrior/Mode)

| Mode | Warrior | Slot | Skill | Points | ± | Win% (All → Off) | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G | HP/G |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Standard (Auto)** | God's Knight | W | **Divine Aegis** | +33 | 3 | 55% → 22% | 6.1 | 4.8 | 0.8 | · | · | 12.9 | · |
| **Standard (Auto)** | Hentopius | W | **Flick** | +22 | 3 | 35% → 13% | 6.9 | 10.6 | 1.5 | · | · | 6.3 | · |
| **Standard (Auto)** | Hentopius | E | **Tentacle Slap** | +18 | 3 | 35% → 17% | 5.1 | 38.1 | 7.5 | 57% | · | · | · |
| **Standard (Auto)** | God's Knight | E | **God's Hand** | +24 | 3 | 55% → 31% | 5.6 | 18.4 | 3.3 | 27% | 3.0 | · | · |
| **Classic** | God's Knight | W | **Divine Aegis** | +34 | 3 | 48% → 14% | 5.3 | 5.9 | 1.1 | · | · | 11.5 | · |
| **Classic** | Hentopius | W | **Flick** | +22 | 3 | 40% → 18% | 6.4 | 14.0 | 2.2 | · | · | 6.1 | · |
| **Classic** | Hentopius | E | **Tentacle Slap** | +21 | 3 | 40% → 19% | 3.5 | 24.1 | 6.9 | 62% | · | · | · |
| **Classic** | God's Knight | E | **God's Hand** | +16 | 3 | 48% → 32% | 7.2 | 15.3 | 2.1 | 17% | 2.7 | · | · |

### Pass 1 Migrated Skills — Per-Difficulty Breakdown

| Mode | Skill | Slot | Metric | Chill | Normal | Sweaty | Perfect | All |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **Standard (Auto)** | Divine Aegis | W | POINTS / BLKS/G | +33 / 7.7 | +37 / 10.8 | +34 / 15.5 | +29 / 17.5 | +33 / 12.9 |
| **Standard (Auto)** | Flick | W | POINTS / BLKS/G | +13 / 3.4 | +19 / 6.2 | +29 / 7.7 | +26 / 7.8 | +22 / 6.3 |
| **Standard (Auto)** | Tentacle Slap | E | POINTS / DMG/G (HIT%) | +9 / 25.0 (58%) | +20 / 39.1 (61%) | +22 / 44.0 (54%) | +20 / 44.4 (57%) | +18 / 38.1 (57%) |
| **Standard (Auto)** | God's Hand | E | POINTS / DMG/G (HIT%) | +35 / 28.3 (63%) | +48 / 39.1 (53%) | +8 / 4.5 (5%) | +4 / 1.7 (2%) | +24 / 18.4 (27%) |
| **Classic** | Divine Aegis | W | POINTS / BLKS/G | +30 / 5.3 | +47 / 11.2 | +35 / 14.8 | +24 / 14.8 | +34 / 11.5 |
| **Classic** | Flick | W | POINTS / BLKS/G | +20 / 2.7 | +20 / 6.0 | +17 / 7.6 | +30 / 8.1 | +22 / 6.1 |
| **Classic** | Tentacle Slap | E | POINTS / DMG/G (HIT%) | +10 / 22.9 (71%) | +15 / 22.7 (64%) | +23 / 27.7 (59%) | +36 / 23.2 (59%) | +21 / 24.1 (62%) |
| **Classic** | God's Hand | E | POINTS / DMG/G (HIT%) | +13 / 23.4 (36%) | +28 / 25.5 (26%) | +13 / 11.3 (12%) | +9 / 1.3 (1%) | +16 / 15.3 (17%) |

---

## 2. Standard (Auto) Mode — All-Difficulties Summary Table (320 Games/Warrior)

| Slot | Warrior | Skill | Points | ± | Win% (All → Off) | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G | HP/G |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Q | Witch | Hex Bolt | +53 | 3 | 53% → 0% | 57.8 | 66.2 | 1.1 | 10% | · | · | · |
| Q | Fastboy | Dash Ball | +52 | 3 | 52% → 0% | 23.8 | 9.6 | 0.4 | 4% | · | · | · |
| Q | Skelly Belly | Skeleton Ball | +45 | 3 | 49% → 4% | 46.2 | 31.7 | 0.7 | 19% | · | · | · |
| Q | God's Knight | Sacred Sword | +45 | 3 | 55% → 10% | 22.5 | 43.5 | 1.9 | 38% | · | · | · |
| Q | Boar | Mud Throw | +45 | 3 | 50% → 5% | 29.0 | 11.9 | 0.4 | 3% | · | · | · |
| Q | Demzo | Ember Toss | +34 | 3 | 49% → 15% | 43.3 | 22.6 | 0.5 | 4% | · | · | · |
| Q | Sun | Solar Orb | +30 | 3 | 57% → 27% | 25.1 | 14.8 | 0.6 | 5% | · | · | · |
| Q | Cat | Hairball | +26 | 3 | 50% → 24% | 44.8 | 19.7 | 0.4 | 4% | · | · | · |
| Q | Hentopius | Ink | +25 | 3 | 35% → 9% | 65.0 | 10.6 | 0.2 | 6% | · | · | · |
| W | Witch | Summon Mr. Eyeball | +36 | 3 | 53% → 18% | 19.0 | 14.4 | 0.8 | 10% | · | 13.9 | · |
| W | God's Knight | Divine Aegis | +33 | 3 | 55% → 22% | 6.1 | 4.8 | 0.8 | · | · | 12.9 | · |
| W | Skelly Belly | Bone Wall | +31 | 3 | 49% → 18% | 9.6 | 6.7 | 0.7 | 10% | · | 16.8 | · |
| W | Boar | Iron Hide | +28 | 3 | 50% → 21% | 5.4 | · | · | · | · | · | 60.7 |
| W | Cat | Yarnball | +26 | 3 | 50% → 24% | 44.5 | 22.2 | 0.5 | 4% | · | · | · |
| W | Demzo | Soul Siphon | +22 | 3 | 49% → 27% | 6.1 | · | · | · | · | 6.1 | 32.0 |
| W | Hentopius | Flick | +22 | 3 | 35% → 13% | 6.9 | 10.6 | 1.5 | · | · | 6.3 | · |
| W | Fastboy | Homing Ball | +17 | 3 | 52% → 35% | 6.8 | 22.1 | 3.3 | 32% | · | · | · |
| W | Sun | Solar Wind | +16 | 3 | 57% → 41% | 4.0 | · | · | · | · | 6.4 | · |
| E | Witch | Ritual | +41 | 3 | 53% → 13% | 5.7 | · | · | · | · | · | -33.0 |
| E | Sun | Sunray | +39 | 3 | 57% → 18% | 3.6 | 66.8 | 18.4 | 75% | · | · | · |
| E | Cat | Cat Leap | +34 | 3 | 50% → 16% | 7.7 | 14.6 | 1.9 | 56% | 8.8 | 2.2 | 5.1 |
| E | Demzo | Hellfire Firestorm | +33 | 3 | 49% → 16% | 5.8 | 30.7 | 5.3 | 15% | · | 1.8 | · |
| E | Fastboy | Speed of Sound | +25 | 3 | 52% → 27% | 3.7 | 45.9 | 12.3 | 27% | · | · | · |
| E | God's Knight | God's Hand | +24 | 3 | 55% → 31% | 5.6 | 18.4 | 3.3 | 27% | 3.0 | · | · |
| E | Boar | Rage | +19 | 3 | 50% → 30% | 4.9 | 40.0 | 8.2 | 18% | · | 3.4 | 33.1 |
| E | Hentopius | Tentacle Slap | +18 | 3 | 35% → 17% | 5.1 | 38.1 | 7.5 | 57% | · | · | · |
| E | Skelly Belly | Requiem | +16 | 2 | 49% → 33% | 1.2 | 19.9 | 16.6 | 61% | · | · | · |

---

## 3. Classic Mode — All-Difficulties Summary Table (320 Games/Warrior)

| Slot | Warrior | Skill | Points | ± | Win% (All → Off) | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G | HP/G |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Q | Witch | Hex Bolt | +54 | 3 | 54% → 0% | 50.2 | 67.3 | 1.3 | 11% | · | · | · |
| Q | Skelly Belly | Skeleton Ball | +51 | 3 | 66% → 15% | 44.7 | 41.2 | 0.9 | 24% | · | · | · |
| Q | Fastboy | Dash Ball | +38 | 3 | 39% → 1% | 17.1 | 4.8 | 0.3 | 2% | · | · | · |
| Q | Boar | Mud Throw | +38 | 3 | 46% → 8% | 21.3 | 8.8 | 0.4 | 3% | · | · | · |
| Q | God's Knight | Sacred Sword | +31 | 3 | 48% → 17% | 22.1 | 30.1 | 1.4 | 23% | · | · | · |
| Q | Sun | Solar Orb | +22 | 3 | 59% → 37% | 23.6 | 9.8 | 0.4 | 4% | · | · | · |
| Q | Demzo | Ember Toss | +22 | 3 | 52% → 30% | 31.5 | 18.7 | 0.6 | 5% | · | · | · |
| Q | Cat | Hairball | +19 | 3 | 46% → 27% | 35.1 | 18.9 | 0.5 | 5% | · | · | · |
| Q | Hentopius | Ink | +15 | 3 | 40% → 25% | 58.4 | 13.0 | 0.2 | 7% | · | · | · |
| W | God's Knight | Divine Aegis | +34 | 3 | 48% → 14% | 5.3 | 5.9 | 1.1 | · | · | 11.5 | · |
| W | Boar | Iron Hide | +32 | 3 | 46% → 14% | 5.1 | · | · | · | · | · | 57.8 |
| W | Skelly Belly | Bone Wall | +27 | 3 | 66% → 39% | 9.4 | 9.7 | 1.0 | 15% | · | 15.2 | · |
| W | Witch | Summon Mr. Eyeball | +25 | 3 | 54% → 29% | 17.6 | 12.5 | 0.7 | 9% | · | 12.3 | · |
| W | Cat | Yarnball | +24 | 3 | 46% → 22% | 47.4 | 17.0 | 0.4 | 3% | · | · | · |
| W | Demzo | Soul Siphon | +22 | 3 | 52% → 30% | 3.7 | · | · | · | · | 3.7 | 18.8 |
| W | Hentopius | Flick | +22 | 3 | 40% → 18% | 6.4 | 14.0 | 2.2 | · | · | 6.1 | · |
| W | Sun | Solar Wind | +21 | 3 | 59% → 38% | 4.7 | · | · | · | · | 7.6 | · |
| W | Fastboy | Homing Ball | +7 | 3 | 39% → 33% | 7.1 | 12.8 | 1.8 | 19% | · | · | · |
| E | Sun | Sunray | +47 | 3 | 59% → 12% | 4.4 | 63.5 | 14.3 | 59% | · | · | · |
| E | Witch | Ritual | +45 | 3 | 54% → 10% | 5.8 | · | · | · | · | · | -32.6 |
| E | Demzo | Hellfire Firestorm | +38 | 3 | 52% → 13% | 6.3 | 26.0 | 4.1 | 13% | · | 1.6 | · |
| E | Cat | Cat Leap | +33 | 3 | 46% → 13% | 8.1 | 12.8 | 1.6 | 45% | 7.6 | 1.5 | 4.8 |
| E | Fastboy | Speed of Sound | +25 | 3 | 39% → 14% | 4.1 | 47.6 | 11.6 | 29% | · | · | · |
| E | Hentopius | Tentacle Slap | +21 | 3 | 40% → 19% | 3.5 | 24.1 | 6.9 | 62% | · | · | · |
| E | God's Knight | God's Hand | +16 | 3 | 48% → 32% | 7.2 | 15.3 | 2.1 | 17% | 2.7 | · | · |
| E | Boar | Rage | +13 | 3 | 46% → 34% | 5.3 | 33.0 | 6.3 | 21% | · | 3.8 | 35.4 |
| E | Skelly Belly | Requiem | +10 | 2 | 66% → 56% | 1.0 | 22.7 | 22.0 | 68% | · | · | · |

---

## 4. Full Raw Output (`npm run skills`)

```text

> dodgeball-warriors@0.0.0 skills
> node scripts/skill-sim.mjs


  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1343.3s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +78  5         78% → 0%    30.5   78.8      2.6   21%       ·       ·     ·
  Boar          Mud Throw         +73  5         73% → 0%    18.5   29.3      1.6   11%       ·       ·     ·
  Demzo         Ember Toss        +56  6         59% → 3%    23.9   43.6      1.8   15%       ·       ·     ·
  Fastboy       Dash Ball         +51  6         51% → 0%    11.3   20.9      1.8   16%       ·       ·     ·
  God's Knight  Sacred Sword      +51  6         56% → 5%    14.7   43.7      3.0   47%       ·       ·     ·
  Sun           Solar Orb         +40  6         44% → 4%    20.3   36.2      1.8   15%       ·       ·     ·
  Cat           Hairball          +37  6        60% → 23%    23.2   40.0      1.7   14%       ·       ·     ·
  Hentopius     Ink               +21  5         21% → 0%    40.0   14.9      0.4   12%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +9  3          9% → 0%    34.3   21.4      0.6   17%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +45  7        78% → 33%     9.9   15.4      1.5   20%       ·     7.4     ·
  Cat           Yarnball               +36  6        60% → 24%    22.6   40.1      1.8   16%       ·       ·     ·
  Boar          Iron Hide              +34  6        73% → 39%     4.1      ·        ·     ·       ·       ·  49.1
  God's Knight  Divine Aegis           +33  6        56% → 24%     3.9    5.3      1.4     ·       ·     7.7     ·
  Sun           Solar Wind             +25  6        44% → 19%     3.3      ·        ·     ·       ·     5.0     ·
  Demzo         Soul Siphon            +24  7        59% → 35%     3.6      ·        ·     ·       ·     3.6  19.7
  Fastboy       Homing Ball            +16  6        51% → 35%     3.3   24.9      7.6   57%       ·       ·     ·
  Hentopius     Flick                  +13  5         21% → 8%     3.8   15.3      4.0     ·       ·     3.4     ·
  Skelly Belly  Bone Wall               +9  3          9% → 0%     7.0    2.7      0.4    6%       ·    14.5     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +49  7        78% → 29%     3.0      ·        ·     ·       ·       ·  -15.7
  Demzo         Hellfire Firestorm     +43  7        59% → 16%     3.2   37.9     11.8   20%       ·     1.4      ·
  God's Knight  God's Hand             +35  6        56% → 21%     3.7   28.3      7.6   63%     4.5       ·      ·
  Boar          Rage                   +29  6        73% → 44%     3.1   61.7     20.1   56%       ·     1.9   31.3
  Sun           Sunray                 +24  6        44% → 20%     2.7   43.6     16.4   82%       ·       ·      ·
  Cat           Cat Leap               +21  6        60% → 39%     3.3    2.9      0.9   35%     1.9     1.3    2.7
  Hentopius     Tentacle Slap           +9  5        21% → 12%     2.8   25.0      8.8   58%       ·       ·      ·
  Skelly Belly  Requiem                 +6  3          9% → 4%     0.4    7.1     19.7   62%       ·       ·      ·
  Fastboy       Speed of Sound          +1  6        51% → 50%     1.7   40.2     24.0   53%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +73  5         73% → 0%    18.9   10.9      0.6    5%       ·       ·     ·
  Boar          Mud Throw         +67  5         69% → 2%    29.9   14.6      0.5    3%       ·       ·     ·
  God's Knight  Sacred Sword      +51  6        76% → 24%    21.3   42.9      2.0   38%       ·       ·     ·
  Witch         Hex Bolt          +49  6         49% → 0%    59.0   61.1      1.0   10%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +38  5         38% → 0%    49.0   32.3      0.7   20%       ·       ·     ·
  Sun           Solar Orb         +31  6         36% → 5%    28.4   13.5      0.5    4%       ·       ·     ·
  Demzo         Ember Toss        +26  7        39% → 13%    43.8   26.9      0.6    5%       ·       ·     ·
  Cat           Hairball          +25  5        46% → 21%    48.4   21.6      0.4    4%       ·       ·     ·
  Hentopius     Ink               +24  5         25% → 1%    63.5    8.2      0.1    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +40  7        69% → 29%     6.3      ·        ·     ·       ·       ·  69.1
  Witch         Summon Mr. Eyeball     +38  5        49% → 11%    19.4   20.9      1.1   14%       ·    14.3     ·
  God's Knight  Divine Aegis           +37  6        76% → 39%     5.6    5.0      0.9     ·       ·    10.8     ·
  Skelly Belly  Bone Wall              +34  6         38% → 4%    10.3    7.0      0.7   10%       ·    17.5     ·
  Cat           Yarnball               +29  5        46% → 18%    48.0   33.5      0.7    6%       ·       ·     ·
  Sun           Solar Wind             +23  6        36% → 14%     4.4      ·        ·     ·       ·     6.8     ·
  Demzo         Soul Siphon            +23  6        39% → 16%     6.9      ·        ·     ·       ·     6.9  35.5
  Fastboy       Homing Ball            +20  7        73% → 53%     5.6   28.0      5.0   44%       ·       ·     ·
  Hentopius     Flick                  +19  5         25% → 6%     6.7    9.4      1.4     ·       ·     6.2     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +48  6        76% → 28%     6.1   39.1      6.4   53%     6.5       ·      ·
  Fastboy       Speed of Sound         +43  7        73% → 29%     3.2   55.5     17.2   37%       ·       ·      ·
  Witch         Ritual                 +37  6        49% → 12%     5.9      ·        ·     ·       ·       ·  -34.1
  Boar          Rage                   +36  7        69% → 33%     5.2   68.4     13.2   30%       ·     3.9   45.0
  Cat           Cat Leap               +34  5        46% → 13%     8.4   13.4      1.6   53%     8.2     2.8    7.5
  Demzo         Hellfire Firestorm     +29  6        39% → 10%     6.0   30.2      5.1   14%       ·     1.9      ·
  Sun           Sunray                 +28  6         36% → 9%     3.9   56.3     14.4   78%       ·       ·      ·
  Hentopius     Tentacle Slap          +20  5         25% → 5%     5.1   39.1      7.7   61%       ·       ·      ·
  Skelly Belly  Requiem                +19  5        38% → 19%     1.3   21.6     16.1   64%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +63  5         68% → 6%    50.6   36.1      0.7   20%       ·       ·     ·
  Fastboy       Dash Ball         +60  6         61% → 1%    31.1    4.5      0.1    2%       ·       ·     ·
  God's Knight  Sacred Sword      +41  5         48% → 7%    26.1   43.3      1.7   36%       ·       ·     ·
  Sun           Solar Orb         +31  7        71% → 40%    26.9    5.1      0.2    1%       ·       ·     ·
  Hentopius     Ink               +31  6        43% → 12%    77.6    9.3      0.1    5%       ·       ·     ·
  Witch         Hex Bolt          +28  5         28% → 0%    74.4   55.0      0.7    6%       ·       ·     ·
  Demzo         Ember Toss        +24  6        51% → 26%    52.7   12.2      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +24  5        34% → 10%    33.9    3.4      0.1    1%       ·       ·     ·
  Cat           Hairball          +23  6        48% → 25%    54.8   13.5      0.2    2%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +43  7        68% → 26%    10.5    7.1      0.7   10%       ·    18.0     ·
  God's Knight  Divine Aegis           +34  6        48% → 14%     7.2    4.2      0.6     ·       ·    15.5     ·
  Hentopius     Flick                  +29  6        43% → 13%     8.4    8.0      1.0     ·       ·     7.7     ·
  Demzo         Soul Siphon            +25  5        51% → 26%     7.1      ·        ·     ·       ·     7.1  37.9
  Fastboy       Homing Ball            +24  6        61% → 38%     8.9   23.9      2.7   28%       ·       ·     ·
  Boar          Iron Hide              +24  5        34% → 10%     5.7      ·        ·     ·       ·       ·  63.0
  Cat           Yarnball               +20  6        48% → 28%    54.7    9.4      0.2    2%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +18  5        28% → 10%    24.4   11.4      0.5    7%       ·    18.3     ·
  Sun           Solar Wind              +9  7        71% → 63%     4.2      ·        ·     ·       ·     7.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +49  6        71% → 23%     4.1   84.0     20.5   75%       ·       ·      ·
  Fastboy       Speed of Sound         +49  6        61% → 13%     5.0   53.9     10.8   24%       ·       ·      ·
  Cat           Cat Leap               +41  6         48% → 6%     9.5   21.3      2.2   60%    12.7     2.8    5.5
  Demzo         Hellfire Firestorm     +28  6        51% → 23%     7.0   26.0      3.7   13%       ·     1.7      ·
  Witch         Ritual                 +23  5         28% → 4%     7.3      ·        ·     ·       ·       ·  -42.7
  Hentopius     Tentacle Slap          +22  6        43% → 21%     6.5   44.0      6.8   54%       ·       ·      ·
  Skelly Belly  Requiem                +22  5        68% → 46%     1.5   25.4     16.9   62%       ·       ·      ·
  God's Knight  God's Hand              +8  5        48% → 39%     6.2    4.5      0.7    5%     0.8       ·      ·
  Boar          Rage                    +8  5        34% → 26%     5.7   21.9      3.9    8%       ·     4.0   32.2

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +71  5        81% → 11%    50.8   37.1      0.7   20%       ·       ·     ·
  Witch         Hex Bolt          +60  6         60% → 0%    67.2   69.8      1.0    8%       ·       ·     ·
  God's Knight  Sacred Sword      +36  6         41% → 6%    27.7   44.3      1.6   34%       ·       ·     ·
  Demzo         Ember Toss        +29  6        49% → 20%    53.0    7.5      0.1    1%       ·       ·     ·
  Hentopius     Ink               +25  6        50% → 25%    78.7   10.0      0.1    5%       ·       ·     ·
  Fastboy       Dash Ball         +23  5         23% → 0%    33.6    2.3      0.1    1%       ·       ·     ·
  Cat           Hairball          +19  7        46% → 26%    52.7    3.6      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +16  5        76% → 61%    25.0    4.3      0.2    1%       ·       ·     ·
  Boar          Mud Throw         +15  4         24% → 9%    33.6    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +43  6        60% → 18%    22.0   10.0      0.5    7%       ·    15.4     ·
  Skelly Belly  Bone Wall              +38  6        81% → 43%    10.6   10.2      1.0   13%       ·    17.1     ·
  God's Knight  Divine Aegis           +29  5        41% → 13%     7.8    4.9      0.6     ·       ·    17.5     ·
  Hentopius     Flick                  +26  5        50% → 24%     8.6    9.9      1.2     ·       ·     7.8     ·
  Cat           Yarnball               +19  6        46% → 27%    52.5    5.8      0.1    1%       ·       ·     ·
  Demzo         Soul Siphon            +17  5        49% → 33%     6.7      ·        ·     ·       ·     6.7  34.7
  Boar          Iron Hide              +16  4         24% → 8%     5.6      ·        ·     ·       ·       ·  61.7
  Fastboy       Homing Ball             +9  4        23% → 13%     9.3   11.6      1.2   18%       ·       ·     ·
  Sun           Solar Wind              +9  5        76% → 68%     4.0      ·        ·     ·       ·     6.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +55  5        76% → 21%     3.9   83.3     21.5   66%       ·       ·      ·
  Witch         Ritual                 +55  5         60% → 5%     6.7      ·        ·     ·       ·       ·  -39.6
  Cat           Cat Leap               +39  5         46% → 7%     9.4   20.9      2.2   62%    12.5     2.0    4.9
  Demzo         Hellfire Firestorm     +33  5        49% → 17%     7.0   28.7      4.1   17%       ·     2.0      ·
  Hentopius     Tentacle Slap          +20  7        50% → 30%     6.0   44.4      7.4   57%       ·       ·      ·
  Skelly Belly  Requiem                +16  4        81% → 65%     1.6   25.3     15.8   59%       ·       ·      ·
  Fastboy       Speed of Sound          +6  4        23% → 17%     5.0   34.0      6.8   16%       ·       ·      ·
  Boar          Rage                    +4  4        24% → 19%     5.6    7.8      1.4    4%       ·     3.9   24.1
  God's Knight  God's Hand              +4  5        41% → 38%     6.3    1.7      0.3    2%     0.3       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +53  3         53% → 0%    57.8   66.2      1.1   10%       ·       ·     ·
  Fastboy       Dash Ball         +52  3         52% → 0%    23.8    9.6      0.4    4%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +45  3         49% → 4%    46.2   31.7      0.7   19%       ·       ·     ·
  God's Knight  Sacred Sword      +45  3        55% → 10%    22.5   43.5      1.9   38%       ·       ·     ·
  Boar          Mud Throw         +45  3         50% → 5%    29.0   11.9      0.4    3%       ·       ·     ·
  Demzo         Ember Toss        +34  3        49% → 15%    43.3   22.6      0.5    4%       ·       ·     ·
  Sun           Solar Orb         +30  3        57% → 27%    25.1   14.8      0.6    5%       ·       ·     ·
  Cat           Hairball          +26  3        50% → 24%    44.8   19.7      0.4    4%       ·       ·     ·
  Hentopius     Ink               +25  3         35% → 9%    65.0   10.6      0.2    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +36  3        53% → 18%    19.0   14.4      0.8   10%       ·    13.9     ·
  God's Knight  Divine Aegis           +33  3        55% → 22%     6.1    4.8      0.8     ·       ·    12.9     ·
  Skelly Belly  Bone Wall              +31  3        49% → 18%     9.6    6.7      0.7   10%       ·    16.8     ·
  Boar          Iron Hide              +28  3        50% → 21%     5.4      ·        ·     ·       ·       ·  60.7
  Cat           Yarnball               +26  3        50% → 24%    44.5   22.2      0.5    4%       ·       ·     ·
  Demzo         Soul Siphon            +22  3        49% → 27%     6.1      ·        ·     ·       ·     6.1  32.0
  Hentopius     Flick                  +22  3        35% → 13%     6.9   10.6      1.5     ·       ·     6.3     ·
  Fastboy       Homing Ball            +17  3        52% → 35%     6.8   22.1      3.3   32%       ·       ·     ·
  Sun           Solar Wind             +16  3        57% → 41%     4.0      ·        ·     ·       ·     6.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +41  3        53% → 13%     5.7      ·        ·     ·       ·       ·  -33.0
  Sun           Sunray                 +39  3        57% → 18%     3.6   66.8     18.4   75%       ·       ·      ·
  Cat           Cat Leap               +34  3        50% → 16%     7.7   14.6      1.9   56%     8.8     2.2    5.1
  Demzo         Hellfire Firestorm     +33  3        49% → 16%     5.8   30.7      5.3   15%       ·     1.8      ·
  Fastboy       Speed of Sound         +25  3        52% → 27%     3.7   45.9     12.3   27%       ·       ·      ·
  God's Knight  God's Hand             +24  3        55% → 31%     5.6   18.4      3.3   27%     3.0       ·      ·
  Boar          Rage                   +19  3        50% → 30%     4.9   40.0      8.2   18%       ·     3.4   33.1
  Hentopius     Tentacle Slap          +18  3        35% → 17%     5.1   38.1      7.5   57%       ·       ·      ·
  Skelly Belly  Requiem                +16  2        49% → 33%     1.2   19.9     16.6   61%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +78     +49     +28      +60  +53
  Fastboy · Dash Ball (Q)             +51     +73     +60      +23  +52
  Skelly Belly · Skeleton Ball (Q)     +9     +38     +63      +71  +45
  God's Knight · Sacred Sword (Q)     +51     +51     +41      +36  +45
  Boar · Mud Throw (Q)                +73     +67     +24      +15  +45
  Witch · Ritual (E)                  +49     +37     +23      +55  +41
  Sun · Sunray (E)                    +24     +28     +49      +55  +39
  Witch · Summon Mr. Eyeball (W)      +45     +38     +18      +43  +36
  Demzo · Ember Toss (Q)              +56     +26     +24      +29  +34
  Cat · Cat Leap (E)                  +21     +34     +41      +39  +34
  Demzo · Hellfire Firestorm (E)      +43     +29     +28      +33  +33
  God's Knight · Divine Aegis (W)     +33     +37     +34      +29  +33
  Skelly Belly · Bone Wall (W)         +9     +34     +43      +38  +31
  Sun · Solar Orb (Q)                 +40     +31     +31      +16  +30
  Boar · Iron Hide (W)                +34     +40     +24      +16  +28
  Cat · Hairball (Q)                  +37     +25     +23      +19  +26
  Cat · Yarnball (W)                  +36     +29     +20      +19  +26
  Hentopius · Ink (Q)                 +21     +24     +31      +25  +25
  Fastboy · Speed of Sound (E)         +1     +43     +49       +6  +25
  God's Knight · God's Hand (E)       +35     +48      +8       +4  +24
  Demzo · Soul Siphon (W)             +24     +23     +25      +17  +22
  Hentopius · Flick (W)               +13     +19     +29      +26  +22
  Boar · Rage (E)                     +29     +36      +8       +4  +19
  Hentopius · Tentacle Slap (E)        +9     +20     +22      +20  +18
  Fastboy · Homing Ball (W)           +16     +20     +24       +9  +17
  Sun · Solar Wind (W)                +25     +23      +9       +9  +16
  Skelly Belly · Requiem (E)           +6     +19     +22      +16  +16

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      14.5    17.5    18.0     17.1  16.8
  Witch · Summon Mr. Eyeball (W)     7.4    14.3    18.3     15.4  13.9
  God's Knight · Divine Aegis (W)    7.7    10.8    15.5     17.5  12.9
  Sun · Solar Wind (W)               5.0     6.8     7.3      6.4   6.4
  Hentopius · Flick (W)              3.4     6.2     7.7      7.8   6.3
  Demzo · Soul Siphon (W)            3.6     6.9     7.1      6.7   6.1
  Boar · Rage (E)                    1.9     3.9     4.0      3.9   3.4
  Cat · Cat Leap (E)                 1.3     2.8     2.8      2.0   2.2
  Demzo · Hellfire Firestorm (E)     1.4     1.9     1.7      2.0   1.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +84  4         84% → 0%    23.4   85.1      3.6   30%       ·       ·     ·
  Boar          Mud Throw         +53  6         53% → 0%    16.1   26.3      1.6   11%       ·       ·     ·
  God's Knight  Sacred Sword      +50  6         51% → 1%    16.3   50.9      3.1   40%       ·       ·     ·
  Hentopius     Ink               +49  6         49% → 0%    33.3   29.6      0.9   21%       ·       ·     ·
  Demzo         Ember Toss        +49  6         51% → 3%    18.1   45.8      2.5   22%       ·       ·     ·
  Sun           Solar Orb         +44  6         53% → 9%    15.6   28.9      1.9   18%       ·       ·     ·
  Fastboy       Dash Ball         +34  5         34% → 0%     8.1   12.4      1.5   13%       ·       ·     ·
  Cat           Hairball          +28  6        53% → 25%    19.7   41.4      2.1   19%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +23  5         23% → 0%    35.3   39.0      1.1   26%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +33  7        84% → 51%     6.5   10.6      1.6   21%       ·     4.5     ·
  Cat           Yarnball               +32  7        53% → 21%    29.8   36.4      1.2   10%       ·       ·     ·
  Boar          Iron Hide              +32  6        53% → 21%     5.1      ·        ·     ·       ·       ·  58.7
  God's Knight  Divine Aegis           +30  6        51% → 21%     2.9    4.8      1.6     ·       ·     5.3     ·
  Sun           Solar Wind             +23  6        53% → 30%     3.4      ·        ·     ·       ·     4.5     ·
  Hentopius     Flick                  +20  6        49% → 29%     2.9   19.1      6.5     ·       ·     2.7     ·
  Skelly Belly  Bone Wall              +16  5         23% → 6%     7.3    6.9      1.0   13%       ·    12.2     ·
  Fastboy       Homing Ball             +8  5        34% → 26%     3.3   15.5      4.7   37%       ·       ·     ·
  Demzo         Soul Siphon             +8  5        51% → 44%     1.5      ·        ·     ·       ·     1.5  11.0

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +69  6        84% → 15%     2.8      ·        ·     ·       ·       ·  -13.3
  Demzo         Hellfire Firestorm     +46  6         51% → 5%     3.8   34.1      8.9   21%       ·     1.4      ·
  Sun           Sunray                 +41  7        53% → 12%     2.9   55.5     19.1   85%       ·       ·      ·
  Cat           Cat Leap               +35  6        53% → 18%     3.9    2.2      0.6   24%     1.5     1.1    3.1
  Boar          Rage                   +17  7        53% → 36%     4.0   48.7     12.1   43%       ·     2.7   46.2
  God's Knight  God's Hand             +13  7        51% → 38%     5.3   23.4      4.4   36%     4.1       ·      ·
  Fastboy       Speed of Sound         +11  6        34% → 23%     2.1   45.2     21.5   58%       ·       ·      ·
  Hentopius     Tentacle Slap          +10  6        49% → 39%     2.2   22.9     10.5   71%       ·       ·      ·
  Skelly Belly  Requiem                 +1  1        23% → 21%     0.3    4.3     13.8   72%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +73  5         74% → 1%    39.9   76.2      1.9   17%       ·       ·     ·
  Fastboy       Dash Ball         +56  6         56% → 0%    13.7    3.9      0.3    3%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +53  6        64% → 12%    45.8   41.1      0.9   24%       ·       ·     ·
  Boar          Mud Throw         +50  6         53% → 3%    21.9    8.4      0.4    3%       ·       ·     ·
  Demzo         Ember Toss        +41  6        51% → 11%    31.2   21.9      0.7    7%       ·       ·     ·
  God's Knight  Sacred Sword      +34  7        56% → 22%    23.7   27.8      1.2   21%       ·       ·     ·
  Sun           Solar Orb         +25  5         33% → 8%    24.9    8.8      0.4    3%       ·       ·     ·
  Hentopius     Ink               +19  6         28% → 9%    56.9   10.0      0.2    6%       ·       ·     ·
  Cat           Hairball          +15  6        35% → 20%    36.0   25.4      0.7    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +47  6         56% → 9%     5.1    9.2      1.8     ·       ·    11.2     ·
  Boar          Iron Hide              +39  6        53% → 14%     5.8      ·        ·     ·       ·       ·  63.6
  Skelly Belly  Bone Wall              +37  6        64% → 28%     9.7   10.8      1.1   16%       ·    15.7     ·
  Witch         Summon Mr. Eyeball     +36  6        74% → 38%    14.1   17.4      1.2   15%       ·     9.5     ·
  Demzo         Soul Siphon            +24  6        51% → 27%     4.0      ·        ·     ·       ·     4.0  23.7
  Cat           Yarnball               +24  6        35% → 11%    50.9   17.6      0.3    3%       ·       ·     ·
  Hentopius     Flick                  +20  5         28% → 8%     6.4   17.5      2.7     ·       ·     6.0     ·
  Sun           Solar Wind             +18  6        33% → 14%     5.3      ·        ·     ·       ·     8.3     ·
  Fastboy       Homing Ball            +11  6        56% → 45%     6.1   14.1      2.3   20%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +61  6        74% → 13%     4.8      ·        ·     ·       ·       ·  -25.5
  Demzo         Hellfire Firestorm     +41  6        51% → 11%     6.6   27.6      4.2   15%       ·     1.6      ·
  Fastboy       Speed of Sound         +39  7        56% → 17%     3.7   62.6     17.0   46%       ·       ·      ·
  Sun           Sunray                 +28  5         33% → 5%     4.9   54.8     11.2   63%       ·       ·      ·
  God's Knight  God's Hand             +28  7        56% → 29%     8.0   25.5      3.2   26%     4.5       ·      ·
  Cat           Cat Leap               +25  6        35% → 10%     8.7    8.5      1.0   35%     5.4     2.1    6.6
  Boar          Rage                   +21  8        53% → 33%     5.6   50.2      8.9   28%       ·     4.4   39.8
  Skelly Belly  Requiem                +19  4        64% → 46%     1.2   26.6     22.7   65%       ·       ·      ·
  Hentopius     Tentacle Slap          +15  6        28% → 13%     3.6   22.7      6.3   64%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +64  5        89% → 25%    48.8   42.5      0.9   23%       ·       ·     ·
  Boar          Mud Throw         +41  6        53% → 12%    23.0    0.7      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +36  5         36% → 0%    67.2   58.0      0.9    7%       ·       ·     ·
  Fastboy       Dash Ball         +31  5         34% → 3%    23.0    1.9      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +20  7        49% → 29%    24.5   20.2      0.8   19%       ·       ·     ·
  Cat           Hairball          +16  5        42% → 26%    42.9    5.1      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +11  6        73% → 62%    28.4    0.6      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -6  5        41% → 46%    37.6    4.3      0.1    1%       ·       ·     ·
  Hentopius     Ink                -9  6        34% → 43%    70.0    5.0      0.1    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +36  6        53% → 18%     4.7      ·        ·     ·       ·       ·  52.9
  God's Knight  Divine Aegis           +35  7        49% → 14%     6.5    5.8      0.9     ·       ·    14.8     ·
  Skelly Belly  Bone Wall              +31  5        89% → 59%    10.4   10.3      1.0   14%       ·    16.4     ·
  Sun           Solar Wind             +28  6        73% → 46%     5.4      ·        ·     ·       ·     9.5     ·
  Cat           Yarnball               +21  7        42% → 21%    55.7    7.3      0.1    1%       ·       ·     ·
  Demzo         Soul Siphon            +20  5        41% → 21%     4.6      ·        ·     ·       ·     4.6  20.1
  Hentopius     Flick                  +17  6        34% → 17%     7.7    8.2      1.1     ·       ·     7.6     ·
  Witch         Summon Mr. Eyeball     +16  6        36% → 20%    24.5   10.3      0.4    6%       ·    16.6     ·
  Fastboy       Homing Ball             +0  6        34% → 34%     9.2   14.1      1.5   17%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +62  6        73% → 11%     5.2   70.4     13.4   49%       ·       ·      ·
  Cat           Cat Leap               +38  6         42% → 4%    10.2   19.6      1.9   53%    11.5     1.6    5.8
  Witch         Ritual                 +33  6         36% → 3%     7.5      ·        ·     ·       ·       ·  -44.5
  Demzo         Hellfire Firestorm     +28  6        41% → 13%     7.3   19.8      2.7   10%       ·     1.8      ·
  Fastboy       Speed of Sound         +26  5         34% → 8%     5.2   44.1      8.5   22%       ·       ·      ·
  Hentopius     Tentacle Slap          +23  6        34% → 11%     4.2   27.7      6.5   59%       ·       ·      ·
  Boar          Rage                   +19  6        53% → 34%     5.7   27.1      4.8   15%       ·     3.8   29.2
  Skelly Belly  Requiem                +13  4        89% → 76%     1.4   30.9     22.4   70%       ·       ·      ·
  God's Knight  God's Hand             +13  7        49% → 36%     7.9   11.3      1.4   12%     2.0       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +66  5        89% → 23%    48.9   42.3      0.9   23%       ·       ·     ·
  Fastboy       Dash Ball         +32  5         33% → 1%    23.7    1.1      0.0    0%       ·       ·     ·
  Witch         Hex Bolt          +24  5         24% → 0%    70.3   50.1      0.7    6%       ·       ·     ·
  God's Knight  Sacred Sword      +19  5        34% → 14%    24.0   21.3      0.9   18%       ·       ·     ·
  Cat           Hairball          +18  5        53% → 36%    41.8    3.6      0.1    1%       ·       ·     ·
  Boar          Mud Throw          +9  5        26% → 17%    24.1      ·        ·     ·       ·       ·     ·
  Sun           Solar Orb          +8  6        79% → 71%    25.4    1.0      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         +4  4        63% → 59%    39.0    2.8      0.1    1%       ·       ·     ·
  Hentopius     Ink                +1  6        50% → 49%    73.3    7.4      0.1    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +36  6        63% → 28%     4.8      ·        ·     ·       ·     4.8  20.5
  Hentopius     Flick                  +30  6        50% → 20%     8.5   11.1      1.3     ·       ·     8.1     ·
  God's Knight  Divine Aegis           +24  5        34% → 10%     6.5    3.8      0.6     ·       ·    14.8     ·
  Skelly Belly  Bone Wall              +24  5        89% → 65%    10.3   10.7      1.0   15%       ·    16.5     ·
  Boar          Iron Hide              +21  4         26% → 5%     5.0      ·        ·     ·       ·       ·  56.0
  Cat           Yarnball               +19  6        53% → 34%    53.3    6.8      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +18  5        79% → 61%     4.7      ·        ·     ·       ·     8.1     ·
  Witch         Summon Mr. Eyeball     +18  5         24% → 6%    25.4   11.7      0.5    7%       ·    18.5     ·
  Fastboy       Homing Ball             +8  7        33% → 26%     9.8    7.6      0.8   14%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +59  5        79% → 19%     4.7   73.3     15.7   50%       ·       ·      ·
  Demzo         Hellfire Firestorm     +39  5        63% → 24%     7.6   22.6      3.0   11%       ·     1.6      ·
  Hentopius     Tentacle Slap          +36  6        50% → 14%     4.0   23.2      5.8   59%       ·       ·      ·
  Cat           Cat Leap               +33  6        53% → 21%     9.8   20.8      2.1   54%    11.9     1.0    3.7
  Fastboy       Speed of Sound         +26  6         33% → 8%     5.5   38.6      7.0   16%       ·       ·      ·
  Witch         Ritual                 +16  5         24% → 8%     7.8      ·        ·     ·       ·       ·  -47.0
  God's Knight  God's Hand              +9  5        34% → 24%     7.5    1.3      0.2    1%     0.2       ·      ·
  Skelly Belly  Requiem                 +6  3        89% → 83%     1.3   28.8     22.8   67%       ·       ·      ·
  Boar          Rage                    -7  5        26% → 33%     5.8    6.1      1.1    5%       ·     4.3   26.3

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +54  3         54% → 0%    50.2   67.3      1.3   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +51  3        66% → 15%    44.7   41.2      0.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +38  3         39% → 1%    17.1    4.8      0.3    2%       ·       ·     ·
  Boar          Mud Throw         +38  3         46% → 8%    21.3    8.8      0.4    3%       ·       ·     ·
  God's Knight  Sacred Sword      +31  3        48% → 17%    22.1   30.1      1.4   23%       ·       ·     ·
  Sun           Solar Orb         +22  3        59% → 37%    23.6    9.8      0.4    4%       ·       ·     ·
  Demzo         Ember Toss        +22  3        52% → 30%    31.5   18.7      0.6    5%       ·       ·     ·
  Cat           Hairball          +19  3        46% → 27%    35.1   18.9      0.5    5%       ·       ·     ·
  Hentopius     Ink               +15  3        40% → 25%    58.4   13.0      0.2    7%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +34  3        48% → 14%     5.3    5.9      1.1     ·       ·    11.5     ·
  Boar          Iron Hide              +32  3        46% → 14%     5.1      ·        ·     ·       ·       ·  57.8
  Skelly Belly  Bone Wall              +27  3        66% → 39%     9.4    9.7      1.0   15%       ·    15.2     ·
  Witch         Summon Mr. Eyeball     +25  3        54% → 29%    17.6   12.5      0.7    9%       ·    12.3     ·
  Cat           Yarnball               +24  3        46% → 22%    47.4   17.0      0.4    3%       ·       ·     ·
  Demzo         Soul Siphon            +22  3        52% → 30%     3.7      ·        ·     ·       ·     3.7  18.8
  Hentopius     Flick                  +22  3        40% → 18%     6.4   14.0      2.2     ·       ·     6.1     ·
  Sun           Solar Wind             +21  3        59% → 38%     4.7      ·        ·     ·       ·     7.6     ·
  Fastboy       Homing Ball             +7  3        39% → 33%     7.1   12.8      1.8   19%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +47  3        59% → 12%     4.4   63.5     14.3   59%       ·       ·      ·
  Witch         Ritual                 +45  3        54% → 10%     5.8      ·        ·     ·       ·       ·  -32.6
  Demzo         Hellfire Firestorm     +38  3        52% → 13%     6.3   26.0      4.1   13%       ·     1.6      ·
  Cat           Cat Leap               +33  3        46% → 13%     8.1   12.8      1.6   45%     7.6     1.5    4.8
  Fastboy       Speed of Sound         +25  3        39% → 14%     4.1   47.6     11.6   29%       ·       ·      ·
  Hentopius     Tentacle Slap          +21  3        40% → 19%     3.5   24.1      6.9   62%       ·       ·      ·
  God's Knight  God's Hand             +16  3        48% → 32%     7.2   15.3      2.1   17%     2.7       ·      ·
  Boar          Rage                   +13  3        46% → 34%     5.3   33.0      6.3   21%       ·     3.8   35.4
  Skelly Belly  Requiem                +10  2        66% → 56%     1.0   22.7     22.0   68%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +84     +73     +36      +24  +54
  Skelly Belly · Skeleton Ball (Q)    +23     +53     +64      +66  +51
  Sun · Sunray (E)                    +41     +28     +62      +59  +47
  Witch · Ritual (E)                  +69     +61     +33      +16  +45
  Demzo · Hellfire Firestorm (E)      +46     +41     +28      +39  +38
  Fastboy · Dash Ball (Q)             +34     +56     +31      +32  +38
  Boar · Mud Throw (Q)                +53     +50     +41       +9  +38
  God's Knight · Divine Aegis (W)     +30     +47     +35      +24  +34
  Cat · Cat Leap (E)                  +35     +25     +38      +33  +33
  Boar · Iron Hide (W)                +32     +39     +36      +21  +32
  God's Knight · Sacred Sword (Q)     +50     +34     +20      +19  +31
  Skelly Belly · Bone Wall (W)        +16     +37     +31      +24  +27
  Fastboy · Speed of Sound (E)        +11     +39     +26      +26  +25
  Witch · Summon Mr. Eyeball (W)      +33     +36     +16      +18  +25
  Cat · Yarnball (W)                  +32     +24     +21      +19  +24
  Sun · Solar Orb (Q)                 +44     +25     +11       +8  +22
  Demzo · Ember Toss (Q)              +49     +41      -6       +4  +22
  Demzo · Soul Siphon (W)              +8     +24     +20      +36  +22
  Hentopius · Flick (W)               +20     +20     +17      +30  +22
  Sun · Solar Wind (W)                +23     +18     +28      +18  +21
  Hentopius · Tentacle Slap (E)       +10     +15     +23      +36  +21
  Cat · Hairball (Q)                  +28     +15     +16      +18  +19
  God's Knight · God's Hand (E)       +13     +28     +13       +9  +16
  Hentopius · Ink (Q)                 +49     +19      -9       +1  +15
  Boar · Rage (E)                     +17     +21     +19       -7  +13
  Skelly Belly · Requiem (E)           +1     +19     +13       +6  +10
  Fastboy · Homing Ball (W)            +8     +11      +0       +8   +7

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      12.2    15.7    16.4     16.5  15.2
  Witch · Summon Mr. Eyeball (W)     4.5     9.5    16.6     18.5  12.3
  God's Knight · Divine Aegis (W)    5.3    11.2    14.8     14.8  11.5
  Sun · Solar Wind (W)               4.5     8.3     9.5      8.1   7.6
  Hentopius · Flick (W)              2.7     6.0     7.6      8.1   6.1
  Boar · Rage (E)                    2.7     4.4     3.8      4.3   3.8
  Demzo · Soul Siphon (W)            1.5     4.0     4.6      4.8   3.7
  Demzo · Hellfire Firestorm (E)     1.4     1.6     1.8      1.6   1.6
  Cat · Cat Leap (E)                 1.1     2.1     1.6      1.0   1.5

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1343.3s.
```



---

## 5. Post-Refactor Verification (Step 7)

### 5.1 Architectural, Determinism & Teardown Verification (`npm test`)

Executed `npm test` (`node scripts/verify-skill-entity.mjs`), `npm run build` (`tsc -b && vite build`), and `npm run lint` (`oxlint`):

| Check | Status | Details |
| :--- | :---: | :--- |
| **Zero Warrior-Name Checks** | PASS | Automated AST/source scan of `src/engine/skillEntity.ts` and `src/engine/skills/pass1Skills.ts` confirmed **0** references to `warriorId`, `warrior.name`, `warrior.type`, or warrior ID string literals. |
| **Core Model, Hitboxes & 2-Level Hit Guard** | PASS | Verified `circle`, `rect`, `arc`, `ray`, and `cone` geometry overlap helpers, incremental entity IDs starting at `1`, `isDamageReductionImmune` / `isSizeReductionImmune` tag integration, and `TickHitGuard` per-tick substep deduplication. |
| **Target-Agnostic Modifiers & Auto-Teardown** | PASS | Verified `sourceEntityId`-scoped `cdrMultiplier`, `speedMultiplier`, `armorLayers`, and `hpDrainPerSec` attached to both **enemy warriors** and **`SkillEntity`** instances, plus `moveLock` / `castLock` / `cancelLock`, `CasterPose` (`turnAround`, `cast`, `block`), `applyMovement`, reciprocal `links`, and 100% automatic cleanup on `onCancel` / `onExpire`. |
| **Pass 1 Lifecycles, Canceler & Owner Death** | PASS | Verified `Tentacle Slap` `extending -> sweeping` `hitTargetIds` reset (10 thrust + 5 sweep = 15 dmg without multi-tick double-hits), `onCancel -> retracting` against `Divine Aegis`, `Flick`, and `Bone Wall`, active `God's Hand` (`canceler`) interrupting enemy `startup` entities + releasing `castLock`, and owner death stripping all `offsetFromOwner` / `attachedToOwner` entities and hooks. |
| **Deterministic Replay Consistency** | PASS | Back-to-back runs across 16 matchups (`standard` + `classic`, fresh `GameSimulation` vs `sim.reset()`) produced **14,400 / 14,400** bit-identical frame snapshots (including **6,751** active `SkillEntity` frames) and identical `SimEvent` streams. |
| **Telemetry & Trained Policy Compatibility** | PASS | `OBS_SIZE` and `WORLD_SIZE` preserved unchanged; `trainedWeights.json` loaded for all 9 warriors with **0** warnings and **0** unattributed damage events (0 matches for warning/unattributed keywords). |

---

### 5.2 Pass 1 Migrated Skills — Before vs After Side-by-Side Delta (All Difficulties Combined, 320 Games/Warrior/Mode)

| Mode | Warrior | Slot | Skill | Points (Before → After) | Win% (Before / After) | Uses/G | Dmg/G | Dmg/Use | Hit% | CC s/G | Blks/G |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Standard (Auto)** | God's Knight | W | **Divine Aegis** | +33 → +29 (-4) | 55% → 22% / 50% → 22% | 6.1 → 6.1 (0) | 4.8 → 4.0 (-0.8) | 0.8 → 0.6 (-0.2) | · | · | 12.9 → 12.9 (0) |
| **Standard (Auto)** | Hentopius | W | **Flick** | +22 → +24 (+2) | 35% → 13% / 36% → 12% | 6.9 → 6.9 (0) | 10.6 → 12.3 (+1.7) | 1.5 → 1.8 (+0.3) | · | · | 6.3 → 6.3 (0) |
| **Standard (Auto)** | Hentopius | E | **Tentacle Slap** | +18 → +20 (+2) | 35% → 17% / 36% → 16% | 5.1 → 5.1 (0) | 38.1 → 37.9 (-0.2) | 7.5 → 7.4 (-0.1) | 57% → 57% (0%) | · | · |
| **Standard (Auto)** | God's Knight | E | **God's Hand** | +24 → +18 (-6) | 55% → 31% / 50% → 33% | 5.6 → 5.7 (+0.1) | 18.4 → 18.9 (+0.5) | 3.3 → 3.3 (0) | 27% → 27% (0%) | 3.0 → 3.1 (+0.1) | · |
| **Classic** | God's Knight | W | **Divine Aegis** | +34 → +37 (+3) | 48% → 14% / 49% → 12% | 5.3 → 5.4 (+0.1) | 5.9 → 5.9 (0) | 1.1 → 1.1 (0) | · | · | 11.5 → 11.8 (+0.3) |
| **Classic** | Hentopius | W | **Flick** | +22 → +22 (0) | 40% → 18% / 41% → 19% | 6.4 → 6.3 (-0.1) | 14.0 → 13.9 (-0.1) | 2.2 → 2.2 (0) | · | · | 6.1 → 6.0 (-0.1) |
| **Classic** | Hentopius | E | **Tentacle Slap** | +21 → +22 (+1) | 40% → 19% / 41% → 20% | 3.5 → 3.4 (-0.1) | 24.1 → 24.4 (+0.3) | 6.9 → 7.2 (+0.3) | 62% → 63% (+1%) | · | · |
| **Classic** | God's Knight | E | **God's Hand** | +16 → +18 (+2) | 48% → 32% / 49% → 30% | 7.2 → 7.3 (+0.1) | 15.3 → 15.2 (-0.1) | 2.1 → 2.1 (0) | 17% → 17% (0%) | 2.7 → 2.6 (-0.1) | · |

#### Pass 1 Migrated Skills — Per-Difficulty Before → After Breakdown

| Mode | Skill | Slot | Metric | Chill | Normal | Sweaty | Perfect | All |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **Standard (Auto)** | **Divine Aegis** | W | POINTS / BLKS/G | +33/7.7 → +31/7.9 | +37/10.8 → +28/11.1 | +34/15.5 → +30/15.3 | +29/17.5 → +26/17.1 | +33/12.9 → +29/12.9 |
| **Standard (Auto)** | **Flick** | W | POINTS / BLKS/G | +13/3.4 → +15/3.3 | +19/6.2 → +20/6.5 | +29/7.7 → +34/7.6 | +26/7.8 → +28/7.8 | +22/6.3 → +24/6.3 |
| **Standard (Auto)** | **Tentacle Slap** | E | POINTS / DMG/G (HIT%) | +9/25.0(58%) → +13/27.1(60%) | +20/39.1(61%) → +18/41.4(60%) | +22/44.0(54%) → +25/42.6(55%) | +20/44.4(57%) → +24/40.6(56%) | +18/38.1(57%) → +20/37.9(57%) |
| **Standard (Auto)** | **God's Hand** | E | POINTS / DMG/G (HIT%) | +35/28.3(63%) → +25/29.8(62%) | +48/39.1(53%) → +38/38.0(52%) | +8/4.5(5%) → +4/6.0(7%) | +4/1.7(2%) → +5/1.8(2%) | +24/18.4(27%) → +18/18.9(27%) |
| **Classic** | **Divine Aegis** | W | POINTS / BLKS/G | +30/5.3 → +39/5.4 | +47/11.2 → +52/11.3 | +35/14.8 → +45/15.1 | +24/14.8 → +11/15.2 | +34/11.5 → +37/11.8 |
| **Classic** | **Flick** | W | POINTS / BLKS/G | +20/2.7 → +24/2.7 | +20/6.0 → +21/6.0 | +17/7.6 → +11/7.5 | +30/8.1 → +34/8.0 | +22/6.1 → +22/6.0 |
| **Classic** | **Tentacle Slap** | E | POINTS / DMG/G (HIT%) | +10/22.9(71%) → +10/22.8(74%) | +15/22.7(64%) → +13/22.3(60%) | +23/27.7(59%) → +26/26.6(60%) | +36/23.2(59%) → +38/26.1(63%) | +21/24.1(62%) → +22/24.4(63%) |
| **Classic** | **God's Hand** | E | POINTS / DMG/G (HIT%) | +13/23.4(36%) → +21/22.4(35%) | +28/25.5(26%) → +37/26.2(27%) | +13/11.3(12%) → +15/11.9(12%) | +9/1.3(1%) → +0/0.5(0%) | +16/15.3(17%) → +18/15.2(17%) |

---

### 5.3 Full Standard (Auto) Mode — Before vs After Side-by-Side Comparison (All 27 Skills)

| Slot | Warrior | Skill | Points | Win% (Before / After) | Uses/G | Dmg/G | Hit% | CC s/G | Blks/G | HP/G |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Q | Witch | Hex Bolt | +53 → +52 (-1) | 53% → 0% / 52% → 0% | 57.8 → 57.8 (0) | 66.2 → 65.2 (-1.0) | 10% → 10% (0%) | · | · | · |
| Q | Fastboy | Dash Ball | +52 → +53 (+1) | 52% → 0% / 53% → 0% | 23.8 → 23.4 (-0.4) | 9.6 → 10.3 (+0.7) | 4% → 4% (0%) | · | · | · |
| Q | Skelly Belly | Skeleton Ball | +45 → +42 (-3) | 49% → 4% / 47% → 5% | 46.2 → 46.2 (0) | 31.7 → 31.6 (-0.1) | 19% → 19% (0%) | · | · | · |
| Q | God's Knight | Sacred Sword | +45 → +36 (-9) | 55% → 10% / 50% → 14% | 22.5 → 22.6 (+0.1) | 43.5 → 43.6 (+0.1) | 38% → 37% (-1%) | · | · | · |
| Q | Boar | Mud Throw | +45 → +47 (+2) | 50% → 5% / 53% → 6% | 29.0 → 29.2 (+0.2) | 11.9 → 10.4 (-1.5) | 3% → 2% (-1%) | · | · | · |
| Q | Demzo | Ember Toss | +34 → +39 (+5) | 49% → 15% / 55% → 16% | 43.3 → 44.3 (+1.0) | 22.6 → 23.1 (+0.5) | 4% → 4% (0%) | · | · | · |
| Q | Sun | Solar Orb | +30 → +33 (+3) | 57% → 27% / 57% → 25% | 25.1 → 25.7 (+0.6) | 14.8 → 15.9 (+1.1) | 5% → 5% (0%) | · | · | · |
| Q | Cat | Hairball | +26 → +23 (-3) | 50% → 24% / 47% → 24% | 44.8 → 44.6 (-0.2) | 19.7 → 18.7 (-1.0) | 4% → 4% (0%) | · | · | · |
| Q | Hentopius | Ink | +25 → +26 (+1) | 35% → 9% / 36% → 10% | 65.0 → 65.5 (+0.5) | 10.6 → 11.4 (+0.8) | 6% → 6% (0%) | · | · | · |
| W | Witch | Summon Mr. Eyeball | +36 → +35 (-1) | 53% → 18% / 52% → 18% | 19.0 → 19.0 (0) | 14.4 → 15.3 (+0.9) | 10% → 11% (+1%) | · | 13.9 → 14.1 (+0.2) | · |
| W | God's Knight | Divine Aegis | +33 → +29 (-4) | 55% → 22% / 50% → 22% | 6.1 → 6.1 (0) | 4.8 → 4.0 (-0.8) | · | · | 12.9 → 12.9 (0) | · |
| W | Skelly Belly | Bone Wall | +31 → +30 (-1) | 49% → 18% / 47% → 17% | 9.6 → 9.6 (0) | 6.7 → 6.2 (-0.5) | 10% → 10% (0%) | · | 16.8 → 16.9 (+0.1) | · |
| W | Boar | Iron Hide | +28 → +29 (+1) | 50% → 21% / 53% → 24% | 5.4 → 5.4 (0) | · | · | · | · | 60.7 → 60.3 (-0.4) |
| W | Cat | Yarnball | +26 → +19 (-7) | 50% → 24% / 47% → 28% | 44.5 → 44.3 (-0.2) | 22.2 → 20.7 (-1.5) | 4% → 4% (0%) | · | · | · |
| W | Demzo | Soul Siphon | +22 → +26 (+4) | 49% → 27% / 55% → 29% | 6.1 → 6.3 (+0.2) | · | · | · | 6.1 → 6.3 (+0.2) | 32.0 → 32.9 (+0.9) |
| W | Hentopius | Flick | +22 → +24 (+2) | 35% → 13% / 36% → 12% | 6.9 → 6.9 (0) | 10.6 → 12.3 (+1.7) | · | · | 6.3 → 6.3 (0) | · |
| W | Fastboy | Homing Ball | +17 → +16 (-1) | 52% → 35% / 53% → 37% | 6.8 → 6.7 (-0.1) | 22.1 → 20.9 (-1.2) | 32% → 31% (-1%) | · | · | · |
| W | Sun | Solar Wind | +16 → +18 (+2) | 57% → 41% / 57% → 39% | 4.0 → 4.1 (+0.1) | · | · | · | 6.4 → 6.7 (+0.3) | · |
| E | Witch | Ritual | +41 → +37 (-4) | 53% → 13% / 52% → 15% | 5.7 → 5.7 (0) | · | · | · | · | -33.0 → -33.0 (0) |
| E | Sun | Sunray | +39 → +41 (+2) | 57% → 18% / 57% → 17% | 3.6 → 3.7 (+0.1) | 66.8 → 65.3 (-1.5) | 75% → 74% (-1%) | · | · | · |
| E | Cat | Cat Leap | +34 → +32 (-2) | 50% → 16% / 47% → 15% | 7.7 → 7.7 (0) | 14.6 → 15.2 (+0.6) | 56% → 57% (+1%) | 8.8 → 9.1 (+0.3) | 2.2 → 2.3 (+0.1) | 5.1 → 5.2 (+0.1) |
| E | Demzo | Hellfire Firestorm | +33 → +37 (+4) | 49% → 16% / 55% → 17% | 5.8 → 5.9 (+0.1) | 30.7 → 31.4 (+0.7) | 15% → 16% (+1%) | · | 1.8 → 1.8 (0) | · |
| E | Fastboy | Speed of Sound | +25 → +24 (-1) | 52% → 27% / 53% → 29% | 3.7 → 3.7 (0) | 45.9 → 47.5 (+1.6) | 27% → 28% (+1%) | · | · | · |
| E | God's Knight | God's Hand | +24 → +18 (-6) | 55% → 31% / 50% → 33% | 5.6 → 5.7 (+0.1) | 18.4 → 18.9 (+0.5) | 27% → 27% (0%) | 3.0 → 3.1 (+0.1) | · | · |
| E | Boar | Rage | +19 → +19 (0) | 50% → 30% / 53% → 34% | 4.9 → 5.0 (+0.1) | 40.0 → 41.7 (+1.7) | 18% → 18% (0%) | · | 3.4 → 3.4 (0) | 33.1 → 32.0 (-1.1) |
| E | Hentopius | Tentacle Slap | +18 → +20 (+2) | 35% → 17% / 36% → 16% | 5.1 → 5.1 (0) | 38.1 → 37.9 (-0.2) | 57% → 57% (0%) | · | · | · |
| E | Skelly Belly | Requiem | +16 → +15 (-1) | 49% → 33% / 47% → 32% | 1.2 → 1.2 (0) | 19.9 → 19.7 (-0.2) | 61% → 61% (0%) | · | · | · |

---

### 5.4 Full Classic Mode — Before vs After Side-by-Side Comparison (All 27 Skills)

| Slot | Warrior | Skill | Points | Win% (Before / After) | Uses/G | Dmg/G | Hit% | CC s/G | Blks/G | HP/G |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Q | Witch | Hex Bolt | +54 → +53 (-1) | 54% → 0% / 54% → 0% | 50.2 → 50.2 (0) | 67.3 → 66.8 (-0.5) | 11% → 11% (0%) | · | · | · |
| Q | Skelly Belly | Skeleton Ball | +51 → +53 (+2) | 66% → 15% / 67% → 13% | 44.7 → 44.6 (-0.1) | 41.2 → 41.4 (+0.2) | 24% → 24% (0%) | · | · | · |
| Q | Fastboy | Dash Ball | +38 → +41 (+3) | 39% → 1% / 42% → 1% | 17.1 → 17.0 (-0.1) | 4.8 → 4.7 (-0.1) | 2% → 2% (0%) | · | · | · |
| Q | Boar | Mud Throw | +38 → +34 (-4) | 46% → 8% / 44% → 10% | 21.3 → 21.1 (-0.2) | 8.8 → 7.7 (-1.1) | 3% → 3% (0%) | · | · | · |
| Q | God's Knight | Sacred Sword | +31 → +37 (+6) | 48% → 17% / 49% → 12% | 22.1 → 22.3 (+0.2) | 30.1 → 31.1 (+1.0) | 23% → 23% (0%) | · | · | · |
| Q | Sun | Solar Orb | +22 → +21 (-1) | 59% → 37% / 54% → 33% | 23.6 → 24.2 (+0.6) | 9.8 → 9.9 (+0.1) | 4% → 4% (0%) | · | · | · |
| Q | Demzo | Ember Toss | +22 → +22 (0) | 52% → 30% / 52% → 30% | 31.5 → 31.5 (0) | 18.7 → 18.8 (+0.1) | 5% → 6% (+1%) | · | · | · |
| Q | Cat | Hairball | +19 → +22 (+3) | 46% → 27% / 48% → 26% | 35.1 → 35.5 (+0.4) | 18.9 → 19.3 (+0.4) | 5% → 5% (0%) | · | · | · |
| Q | Hentopius | Ink | +15 → +16 (+1) | 40% → 25% / 41% → 25% | 58.4 → 57.9 (-0.5) | 13.0 → 12.8 (-0.2) | 7% → 7% (0%) | · | · | · |
| W | God's Knight | Divine Aegis | +34 → +37 (+3) | 48% → 14% / 49% → 12% | 5.3 → 5.4 (+0.1) | 5.9 → 5.9 (0) | · | · | 11.5 → 11.8 (+0.3) | · |
| W | Boar | Iron Hide | +32 → +27 (-5) | 46% → 14% / 44% → 16% | 5.1 → 5.1 (0) | · | · | · | · | 57.8 → 57.3 (-0.5) |
| W | Skelly Belly | Bone Wall | +27 → +25 (-2) | 66% → 39% / 67% → 41% | 9.4 → 9.4 (0) | 9.7 → 9.9 (+0.2) | 15% → 15% (0%) | · | 15.2 → 15.1 (-0.1) | · |
| W | Witch | Summon Mr. Eyeball | +25 → +25 (0) | 54% → 29% / 54% → 28% | 17.6 → 17.6 (0) | 12.5 → 11.9 (-0.6) | 9% → 9% (0%) | · | 12.3 → 12.2 (-0.1) | · |
| W | Cat | Yarnball | +24 → +28 (+4) | 46% → 22% / 48% → 20% | 47.4 → 47.5 (+0.1) | 17.0 → 17.8 (+0.8) | 3% → 3% (0%) | · | · | · |
| W | Demzo | Soul Siphon | +22 → +23 (+1) | 52% → 30% / 52% → 29% | 3.7 → 3.7 (0) | · | · | · | 3.7 → 3.7 (0) | 18.8 → 18.7 (-0.1) |
| W | Hentopius | Flick | +22 → +22 (0) | 40% → 18% / 41% → 19% | 6.4 → 6.3 (-0.1) | 14.0 → 13.9 (-0.1) | · | · | 6.1 → 6.0 (-0.1) | · |
| W | Sun | Solar Wind | +21 → +17 (-4) | 59% → 38% / 54% → 37% | 4.7 → 4.8 (+0.1) | · | · | · | 7.6 → 7.7 (+0.1) | · |
| W | Fastboy | Homing Ball | +7 → +12 (+5) | 39% → 33% / 42% → 30% | 7.1 → 7.1 (0) | 12.8 → 11.8 (-1.0) | 19% → 18% (-1%) | · | · | · |
| E | Sun | Sunray | +47 → +43 (-4) | 59% → 12% / 54% → 11% | 4.4 → 4.5 (+0.1) | 63.5 → 59.6 (-3.9) | 59% → 57% (-2%) | · | · | · |
| E | Witch | Ritual | +45 → +44 (-1) | 54% → 10% / 54% → 10% | 5.8 → 5.8 (0) | · | · | · | · | -32.6 → -32.5 (+0.1) |
| E | Demzo | Hellfire Firestorm | +38 → +38 (0) | 52% → 13% / 52% → 14% | 6.3 → 6.3 (0) | 26.0 → 25.9 (-0.1) | 13% → 14% (+1%) | · | 1.6 → 1.6 (0) | · |
| E | Cat | Cat Leap | +33 → +35 (+2) | 46% → 13% / 48% → 13% | 8.1 → 8.2 (+0.1) | 12.8 → 13.1 (+0.3) | 45% → 46% (+1%) | 7.6 → 7.8 (+0.2) | 1.5 → 1.6 (+0.1) | 4.8 → 4.9 (+0.1) |
| E | Fastboy | Speed of Sound | +25 → +30 (+5) | 39% → 14% / 42% → 12% | 4.1 → 4.1 (0) | 47.6 → 49.3 (+1.7) | 29% → 30% (+1%) | · | · | · |
| E | Hentopius | Tentacle Slap | +21 → +22 (+1) | 40% → 19% / 41% → 20% | 3.5 → 3.4 (-0.1) | 24.1 → 24.4 (+0.3) | 62% → 63% (+1%) | · | · | · |
| E | God's Knight | God's Hand | +16 → +18 (+2) | 48% → 32% / 49% → 30% | 7.2 → 7.3 (+0.1) | 15.3 → 15.2 (-0.1) | 17% → 17% (0%) | 2.7 → 2.6 (-0.1) | · | · |
| E | Boar | Rage | +13 → +7 (-6) | 46% → 34% / 44% → 36% | 5.3 → 5.2 (-0.1) | 33.0 → 33.3 (+0.3) | 21% → 21% (0%) | · | 3.8 → 3.5 (-0.3) | 35.4 → 35.5 (+0.1) |
| E | Skelly Belly | Requiem | +10 → +12 (+2) | 66% → 56% / 67% → 55% | 1.0 → 1.0 (0) | 22.7 → 23.5 (+0.8) | 68% → 71% (+3%) | · | · | · |

---

### 5.5 Parity Summary & Edge-Case Notes

- **Pass 1 Mechanical Parity:** Across all 8 Standard + Classic rows for the 4 migrated skills (`Divine Aegis`, `Flick`, `Tentacle Slap`, `God's Hand`), maximum deltas were **±0.1 Uses/G**, **±1% Hit%**, **±0.1 CC s/G**, **±0.3 Blks/G**, **±1.7 Dmg/G**, and **±6 Points** (within `skill-sim`'s reported `±3` 1-SE sampling band; `±2 SE = ±6` Points).
- **Source of Minor Trajectory Drift (6-Step Phase Pipeline vs Legacy Team-Interleaved Loop):** Prior to Pass 1, `stepWithInputs` executed movement, ability casts, and skill ticks interleaved per team (`team 0` moved, cast, and ticked before `team 1` moved) and updated `Yarn Patches` before Step 1. Standardizing onto the deterministic 6-step phase pipeline (1. Inputs/AI → 2. Both warriors move → 3. Anchored `SkillEntity` transform sync → 4. `SkillEntity` & legacy skill ticks → 5. Ascending-`id` collision resolution → 6. Expiry/cancel teardown) removes team-slot ordering asymmetry on simultaneous frame boundaries, which introduces small chaotic trajectory butterfly variance over 90-second neural-network matches without altering any skill's tuning, hitboxes, or mechanics.
- **Canceler vs Startup Edge Case:** During verification, `SkillEntityManager.resolveCollisions` was confirmed to include `startup` entities in Step 5a (`SkillEntity` vs `SkillEntity`) while excluding them from Step 5b (`SkillEntity` vs `Warrior`), ensuring an active `canceler` (`God's Hand`) cleanly interrupts overlapping enemy `startup` entities and immediately strips their `sourceEntityId` `castLock` and `casterPose`.
- **Temporary Legacy Compatibility Bridge:** Read-only non-enumerable getters on `FighterState` (`aegisActive`, `gkShieldUp`, `tentacleFlickArmed`, etc.) remain backed directly by `SkillEntityManager` so unmigrated systems and `scripts/skill-sim.ts` read live `SkillEntity` state with zero duplicated mutable state on `FighterState`.

---

### 5.6 Post-Refactor Full Raw Output (`npm run skills`)

```text

  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 899.4s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +75  5         75% → 0%    18.5   26.0      1.4   10%       ·       ·     ·
  Witch         Hex Bolt          +75  5         75% → 0%    30.1   77.9      2.6   21%       ·       ·     ·
  Demzo         Ember Toss        +65  5         68% → 3%    25.5   44.8      1.8   14%       ·       ·     ·
  Fastboy       Dash Ball         +53  6         53% → 0%    11.1   20.5      1.8   15%       ·       ·     ·
  Sun           Solar Orb         +43  6         46% → 4%    20.5   39.7      1.9   16%       ·       ·     ·
  God's Knight  Sacred Sword      +41  6         50% → 9%    15.5   43.6      2.8   46%       ·       ·     ·
  Cat           Hairball          +31  6        56% → 25%    22.9   40.4      1.8   14%       ·       ·     ·
  Hentopius     Ink               +21  5         21% → 0%    40.3   16.4      0.4   12%       ·       ·     ·
  Skelly Belly  Skeleton Ball      +6  3          6% → 0%    35.1   20.6      0.6   17%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +44  7        75% → 31%     9.9   15.9      1.6   20%       ·     7.5     ·
  Boar          Iron Hide              +34  6        75% → 41%     4.0      ·        ·     ·       ·       ·  47.8
  Cat           Yarnball               +31  7        56% → 25%    22.4   40.3      1.8   15%       ·       ·     ·
  Demzo         Soul Siphon            +31  6        68% → 36%     4.0      ·        ·     ·       ·     4.0  21.9
  God's Knight  Divine Aegis           +31  6        50% → 19%     4.1    4.4      1.1     ·       ·     7.9     ·
  Sun           Solar Wind             +25  6        46% → 21%     3.4      ·        ·     ·       ·     5.1     ·
  Hentopius     Flick                  +15  5         21% → 6%     3.9   15.5      4.0     ·       ·     3.3     ·
  Fastboy       Homing Ball            +11  6        53% → 41%     3.3   24.0      7.3   57%       ·       ·     ·
  Skelly Belly  Bone Wall               +6  3          6% → 0%     7.2    2.3      0.3    6%       ·    14.9     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +53  6        68% → 15%     3.4   39.6     11.6   21%       ·     1.4      ·
  Witch         Ritual                 +40  7        75% → 35%     3.0      ·        ·     ·       ·       ·  -15.3
  Boar          Rage                   +33  6        75% → 43%     3.1   64.8     20.7   57%       ·     1.9   31.7
  Sun           Sunray                 +28  6        46% → 19%     2.6   43.9     16.8   83%       ·       ·      ·
  God's Knight  God's Hand             +25  6        50% → 25%     4.0   29.8      7.5   62%     4.9       ·      ·
  Cat           Cat Leap               +18  6        56% → 39%     3.3    3.6      1.1   40%     2.3     1.5    2.9
  Hentopius     Tentacle Slap          +13  5         21% → 8%     2.9   27.1      9.3   60%       ·       ·      ·
  Fastboy       Speed of Sound          +5  6        53% → 48%     1.7   40.4     24.3   53%       ·       ·      ·
  Skelly Belly  Requiem                 +5  2          6% → 1%     0.4    7.1     16.8   50%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +74  5         78% → 4%    30.9   13.0      0.4    3%       ·       ·     ·
  Fastboy       Dash Ball         +73  5         73% → 0%    18.6   12.7      0.7    6%       ·       ·     ·
  Witch         Hex Bolt          +53  6         53% → 0%    59.6   64.7      1.1   10%       ·       ·     ·
  God's Knight  Sacred Sword      +34  6        69% → 35%    21.6   44.3      2.1   39%       ·       ·     ·
  Sun           Solar Orb         +33  6         38% → 5%    28.2   13.4      0.5    4%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +31  5         31% → 0%    47.9   31.8      0.7   20%       ·       ·     ·
  Demzo         Ember Toss        +30  7        43% → 13%    45.1   27.9      0.6    5%       ·       ·     ·
  Cat           Hairball          +26  6        43% → 16%    46.6   21.1      0.5    4%       ·       ·     ·
  Hentopius     Ink               +24  5         25% → 1%    66.5    8.5      0.1    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +52  6        78% → 26%     6.1      ·        ·     ·       ·       ·  67.1
  Witch         Summon Mr. Eyeball     +40  6        53% → 13%    19.6   20.8      1.1   14%       ·    15.0     ·
  God's Knight  Divine Aegis           +28  6        69% → 41%     5.6    3.9      0.7     ·       ·    11.1     ·
  Sun           Solar Wind             +25  5        38% → 13%     4.4      ·        ·     ·       ·     7.0     ·
  Skelly Belly  Bone Wall              +24  6         31% → 6%    10.1    5.5      0.5    9%       ·    17.2     ·
  Fastboy       Homing Ball            +24  6        73% → 49%     5.3   26.0      4.9   42%       ·       ·     ·
  Cat           Yarnball               +23  5        43% → 19%    46.2   30.0      0.6    6%       ·       ·     ·
  Demzo         Soul Siphon            +21  6        43% → 21%     7.1      ·        ·     ·       ·     7.1  36.1
  Hentopius     Flick                  +20  5         25% → 5%     7.0   11.4      1.6     ·       ·     6.5     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +41  7        53% → 12%     6.0      ·        ·     ·       ·       ·  -34.4
  Boar          Rage                   +38  7        78% → 40%     5.4   73.5     13.7   31%       ·     3.5   42.7
  Fastboy       Speed of Sound         +38  6        73% → 35%     3.0   54.9     18.1   39%       ·       ·      ·
  God's Knight  God's Hand             +38  6        69% → 31%     6.2   38.0      6.1   52%     6.4       ·      ·
  Cat           Cat Leap               +34  6         43% → 9%     8.2   13.0      1.6   53%     7.9     2.9    7.1
  Sun           Sunray                 +31  6         38% → 7%     3.8   56.3     14.8   77%       ·       ·      ·
  Demzo         Hellfire Firestorm     +29  6        43% → 14%     6.1   33.0      5.4   15%       ·     1.9      ·
  Hentopius     Tentacle Slap          +18  5         25% → 8%     5.4   41.4      7.6   60%       ·       ·      ·
  Skelly Belly  Requiem                +16  5        31% → 15%     1.3   21.8     16.9   64%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +63  5         64% → 1%    31.5    4.2      0.1    1%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +58  6        69% → 11%    50.8   37.9      0.7   21%       ·       ·     ·
  God's Knight  Sacred Sword      +38  6         43% → 4%    26.1   42.0      1.6   34%       ·       ·     ·
  Sun           Solar Orb         +35  6        71% → 36%    29.4    6.8      0.2    2%       ·       ·     ·
  Hentopius     Ink               +30  6        43% → 13%    77.0   10.2      0.1    5%       ·       ·     ·
  Witch         Hex Bolt          +28  5         28% → 0%    73.5   51.7      0.7    6%       ·       ·     ·
  Boar          Mud Throw         +26  6         35% → 9%    34.0    2.4      0.1    0%       ·       ·     ·
  Demzo         Ember Toss        +24  7        53% → 28%    53.5   11.1      0.2    2%       ·       ·     ·
  Cat           Hairball          +21  6        46% → 26%    55.8    9.9      0.2    2%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +49  6        69% → 19%    10.7    7.9      0.7   11%       ·    18.1     ·
  Hentopius     Flick                  +34  6         43% → 9%     8.3   10.0      1.2     ·       ·     7.6     ·
  God's Knight  Divine Aegis           +30  5        43% → 13%     7.2    3.3      0.5     ·       ·    15.3     ·
  Demzo         Soul Siphon            +26  6        53% → 26%     7.2      ·        ·     ·       ·     7.2  38.8
  Fastboy       Homing Ball            +24  7        64% → 40%     9.1   22.9      2.5   29%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +20  5         28% → 8%    24.1   12.4      0.5    7%       ·    18.3     ·
  Boar          Iron Hide              +18  5        35% → 18%     5.9      ·        ·     ·       ·       ·  65.2
  Cat           Yarnball               +16  6        46% → 30%    55.6    6.4      0.1    1%       ·       ·     ·
  Sun           Solar Wind             +10  6        71% → 61%     4.6      ·        ·     ·       ·     8.1     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +51  6        71% → 21%     4.5   79.6     17.8   73%       ·       ·      ·
  Fastboy       Speed of Sound         +49  6        64% → 15%     5.0   58.6     11.6   24%       ·       ·      ·
  Cat           Cat Leap               +42  6         46% → 4%     9.6   21.9      2.3   61%    13.0     2.9    6.2
  Demzo         Hellfire Firestorm     +29  6        53% → 23%     7.1   24.5      3.4   12%       ·     1.7      ·
  Hentopius     Tentacle Slap          +25  5        43% → 18%     6.2   42.6      6.9   55%       ·       ·      ·
  Witch         Ritual                 +21  5         28% → 6%     7.2      ·        ·     ·       ·       ·  -42.5
  Skelly Belly  Requiem                +21  5        69% → 48%     1.6   25.3     15.4   61%       ·       ·      ·
  Boar          Rage                    +5  5        35% → 30%     5.7   19.5      3.4    7%       ·     4.0   28.8
  God's Knight  God's Hand              +4  6        43% → 39%     6.4    6.0      0.9    7%     1.0       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +73  5        83% → 10%    51.1   36.0      0.7   19%       ·       ·     ·
  Witch         Hex Bolt          +53  6         53% → 0%    67.8   66.3      1.0    8%       ·       ·     ·
  Demzo         Ember Toss        +36  6        56% → 20%    53.0    8.8      0.2    1%       ·       ·     ·
  God's Knight  Sacred Sword      +32  6         40% → 8%    27.4   44.5      1.6   35%       ·       ·     ·
  Hentopius     Ink               +28  5        54% → 26%    78.1   10.6      0.1    5%       ·       ·     ·
  Fastboy       Dash Ball         +24  5         24% → 0%    32.5    3.9      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +21  6        75% → 54%    24.8    3.9      0.2    1%       ·       ·     ·
  Cat           Hairball          +13  4        43% → 30%    53.3    3.2      0.1    1%       ·       ·     ·
  Boar          Mud Throw         +12  4        23% → 11%    33.6    0.2      0.0    0%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +42  6        83% → 41%    10.6    9.0      0.8   13%       ·    17.4     ·
  Witch         Summon Mr. Eyeball     +34  6        53% → 19%    22.2   12.0      0.5    8%       ·    15.8     ·
  Hentopius     Flick                  +28  5        54% → 26%     8.5   12.3      1.5     ·       ·     7.8     ·
  God's Knight  Divine Aegis           +26  5        40% → 14%     7.7    4.3      0.6     ·       ·    17.1     ·
  Demzo         Soul Siphon            +24  5        56% → 32%     6.7      ·        ·     ·       ·     6.7  34.6
  Sun           Solar Wind             +14  6        75% → 61%     4.0      ·        ·     ·       ·     6.5     ·
  Boar          Iron Hide              +12  4        23% → 11%     5.4      ·        ·     ·       ·       ·  60.9
  Cat           Yarnball                +7  5        43% → 36%    53.1    6.0      0.1    1%       ·       ·     ·
  Fastboy       Homing Ball             +6  5        24% → 18%     9.2   10.7      1.2   18%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +55  6        75% → 20%     3.9   81.3     21.0   65%       ·       ·      ·
  Witch         Ritual                 +47  6         53% → 6%     6.7      ·        ·     ·       ·       ·  -39.9
  Demzo         Hellfire Firestorm     +39  5        56% → 18%     6.9   28.6      4.1   17%       ·     2.0      ·
  Cat           Cat Leap               +36  5         43% → 8%     9.5   22.4      2.4   63%    13.1     2.0    4.6
  Hentopius     Tentacle Slap          +24  7        54% → 29%     6.0   40.6      6.8   56%       ·       ·      ·
  Skelly Belly  Requiem                +20  4        83% → 63%     1.6   24.6     15.5   60%       ·       ·      ·
  God's Knight  God's Hand              +5  5        40% → 35%     6.3    1.8      0.3    2%     0.3       ·      ·
  Fastboy       Speed of Sound          +4  4        24% → 20%     5.0   36.0      7.2   16%       ·       ·      ·
  Boar          Rage                    +1  4        23% → 22%     5.6    8.8      1.6    4%       ·     4.1   24.9

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +53  3         53% → 0%    23.4   10.3      0.4    4%       ·       ·     ·
  Witch         Hex Bolt          +52  3         52% → 0%    57.8   65.2      1.1   10%       ·       ·     ·
  Boar          Mud Throw         +47  3         53% → 6%    29.2   10.4      0.4    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +42  3         47% → 5%    46.2   31.6      0.7   19%       ·       ·     ·
  Demzo         Ember Toss        +39  3        55% → 16%    44.3   23.1      0.5    4%       ·       ·     ·
  God's Knight  Sacred Sword      +36  3        50% → 14%    22.6   43.6      1.9   37%       ·       ·     ·
  Sun           Solar Orb         +33  3        57% → 25%    25.7   15.9      0.6    5%       ·       ·     ·
  Hentopius     Ink               +26  3        36% → 10%    65.5   11.4      0.2    6%       ·       ·     ·
  Cat           Hairball          +23  3        47% → 24%    44.6   18.7      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +35  3        52% → 18%    19.0   15.3      0.8   11%       ·    14.1     ·
  Skelly Belly  Bone Wall              +30  3        47% → 17%     9.6    6.2      0.6   10%       ·    16.9     ·
  Boar          Iron Hide              +29  3        53% → 24%     5.4      ·        ·     ·       ·       ·  60.3
  God's Knight  Divine Aegis           +29  3        50% → 22%     6.1    4.0      0.6     ·       ·    12.9     ·
  Demzo         Soul Siphon            +26  3        55% → 29%     6.3      ·        ·     ·       ·     6.3  32.9
  Hentopius     Flick                  +24  3        36% → 12%     6.9   12.3      1.8     ·       ·     6.3     ·
  Cat           Yarnball               +19  3        47% → 28%    44.3   20.7      0.5    4%       ·       ·     ·
  Sun           Solar Wind             +18  3        57% → 39%     4.1      ·        ·     ·       ·     6.7     ·
  Fastboy       Homing Ball            +16  3        53% → 37%     6.7   20.9      3.1   31%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +41  3        57% → 17%     3.7   65.3     17.7   74%       ·       ·      ·
  Demzo         Hellfire Firestorm     +37  3        55% → 17%     5.9   31.4      5.3   16%       ·     1.8      ·
  Witch         Ritual                 +37  3        52% → 15%     5.7      ·        ·     ·       ·       ·  -33.0
  Cat           Cat Leap               +32  3        47% → 15%     7.7   15.2      2.0   57%     9.1     2.3    5.2
  Fastboy       Speed of Sound         +24  3        53% → 29%     3.7   47.5     12.9   28%       ·       ·      ·
  Hentopius     Tentacle Slap          +20  3        36% → 16%     5.1   37.9      7.4   57%       ·       ·      ·
  Boar          Rage                   +19  3        53% → 34%     5.0   41.7      8.4   18%       ·     3.4   32.0
  God's Knight  God's Hand             +18  3        50% → 33%     5.7   18.9      3.3   27%     3.1       ·      ·
  Skelly Belly  Requiem                +15  2        47% → 32%     1.2   19.7     15.9   61%       ·       ·      ·

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Fastboy · Dash Ball (Q)             +53     +73     +63      +24  +53
  Witch · Hex Bolt (Q)                +75     +53     +28      +53  +52
  Boar · Mud Throw (Q)                +75     +74     +26      +12  +47
  Skelly Belly · Skeleton Ball (Q)     +6     +31     +58      +73  +42
  Sun · Sunray (E)                    +28     +31     +51      +55  +41
  Demzo · Ember Toss (Q)              +65     +30     +24      +36  +39
  Demzo · Hellfire Firestorm (E)      +53     +29     +29      +39  +37
  Witch · Ritual (E)                  +40     +41     +21      +47  +37
  God's Knight · Sacred Sword (Q)     +41     +34     +38      +32  +36
  Witch · Summon Mr. Eyeball (W)      +44     +40     +20      +34  +35
  Sun · Solar Orb (Q)                 +43     +33     +35      +21  +33
  Cat · Cat Leap (E)                  +18     +34     +42      +36  +32
  Skelly Belly · Bone Wall (W)         +6     +24     +49      +42  +30
  Boar · Iron Hide (W)                +34     +52     +18      +12  +29
  God's Knight · Divine Aegis (W)     +31     +28     +30      +26  +29
  Hentopius · Ink (Q)                 +21     +24     +30      +28  +26
  Demzo · Soul Siphon (W)             +31     +21     +26      +24  +26
  Hentopius · Flick (W)               +15     +20     +34      +28  +24
  Fastboy · Speed of Sound (E)         +5     +38     +49       +4  +24
  Cat · Hairball (Q)                  +31     +26     +21      +13  +23
  Hentopius · Tentacle Slap (E)       +13     +18     +25      +24  +20
  Cat · Yarnball (W)                  +31     +23     +16       +7  +19
  Boar · Rage (E)                     +33     +38      +5       +1  +19
  Sun · Solar Wind (W)                +25     +25     +10      +14  +18
  God's Knight · God's Hand (E)       +25     +38      +4       +5  +18
  Fastboy · Homing Ball (W)           +11     +24     +24       +6  +16
  Skelly Belly · Requiem (E)           +5     +16     +21      +20  +15

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      14.9    17.2    18.1     17.4  16.9
  Witch · Summon Mr. Eyeball (W)     7.5    15.0    18.3     15.8  14.1
  God's Knight · Divine Aegis (W)    7.9    11.1    15.3     17.1  12.9
  Sun · Solar Wind (W)               5.1     7.0     8.1      6.5   6.7
  Hentopius · Flick (W)              3.3     6.5     7.6      7.8   6.3
  Demzo · Soul Siphon (W)            4.0     7.1     7.2      6.7   6.3
  Boar · Rage (E)                    1.9     3.5     4.0      4.1   3.4
  Cat · Cat Leap (E)                 1.5     2.9     2.9      2.0   2.3
  Demzo · Hellfire Firestorm (E)     1.4     1.9     1.7      2.0   1.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +80  5         80% → 0%    22.7   82.7      3.6   30%       ·       ·     ·
  God's Knight  Sacred Sword      +57  6         57% → 0%    16.1   54.5      3.4   44%       ·       ·     ·
  Demzo         Ember Toss        +52  6         53% → 1%    18.2   47.1      2.6   23%       ·       ·     ·
  Hentopius     Ink               +50  6         50% → 0%    32.8   29.2      0.9   21%       ·       ·     ·
  Boar          Mud Throw         +48  6         48% → 0%    16.1   22.5      1.4   10%       ·       ·     ·
  Sun           Solar Orb         +39  5         45% → 6%    14.9   27.7      1.9   19%       ·       ·     ·
  Cat           Hairball          +31  6        60% → 29%    19.7   43.5      2.2   19%       ·       ·     ·
  Fastboy       Dash Ball         +30  5         30% → 0%     7.8   12.9      1.7   14%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +28  5         28% → 0%    36.3   42.2      1.2   27%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Cat           Yarnball               +40  6        60% → 20%    29.6   38.5      1.3   11%       ·       ·     ·
  God's Knight  Divine Aegis           +39  6        57% → 18%     2.9    6.7      2.3     ·       ·     5.4     ·
  Witch         Summon Mr. Eyeball     +34  6        80% → 46%     6.3   10.2      1.6   20%       ·     4.3     ·
  Boar          Iron Hide              +25  6        48% → 23%     5.1      ·        ·     ·       ·       ·  58.6
  Hentopius     Flick                  +24  5        50% → 26%     2.9   21.1      7.3     ·       ·     2.7     ·
  Sun           Solar Wind             +20  6        45% → 25%     3.2      ·        ·     ·       ·     4.7     ·
  Skelly Belly  Bone Wall              +15  5        28% → 13%     7.5    6.3      0.8   13%       ·    12.5     ·
  Fastboy       Homing Ball             +6  5        30% → 24%     3.3   13.9      4.3   33%       ·       ·     ·
  Demzo         Soul Siphon             +4  4        53% → 49%     1.5      ·        ·     ·       ·     1.5  10.7

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +65  6        80% → 15%     2.8      ·        ·     ·       ·       ·  -12.7
  Demzo         Hellfire Firestorm     +49  6         53% → 4%     3.8   34.0      8.9   23%       ·     1.4      ·
  Cat           Cat Leap               +42  6        60% → 18%     3.8    2.3      0.6   24%     1.6     1.1    3.2
  Sun           Sunray                 +38  7         45% → 7%     2.8   51.9     18.4   83%       ·       ·      ·
  God's Knight  God's Hand             +21  7        57% → 36%     5.3   22.4      4.2   35%     4.0       ·      ·
  Hentopius     Tentacle Slap          +10  6        50% → 40%     2.1   22.8     10.7   74%       ·       ·      ·
  Boar          Rage                    +9  7        48% → 38%     4.0   50.8     12.8   44%       ·     2.4   47.8
  Fastboy       Speed of Sound          +9  6        30% → 21%     2.0   43.7     21.9   58%       ·       ·      ·
  Skelly Belly  Requiem                 +6  3        28% → 21%     0.3    6.1     18.0   74%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +78  5         79% → 1%    38.7   76.7      2.0   18%       ·       ·     ·
  Fastboy       Dash Ball         +63  5         63% → 0%    13.2    3.1      0.2    2%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +54  6        64% → 10%    45.4   41.7      0.9   24%       ·       ·     ·
  Boar          Mud Throw         +46  6         49% → 3%    21.2    7.6      0.4    2%       ·       ·     ·
  God's Knight  Sacred Sword      +41  7        63% → 22%    23.7   28.2      1.2   21%       ·       ·     ·
  Demzo         Ember Toss        +34  6        46% → 12%    31.3   21.6      0.7    7%       ·       ·     ·
  Sun           Solar Orb         +18  6         26% → 8%    26.6   10.5      0.4    4%       ·       ·     ·
  Hentopius     Ink               +17  5        27% → 10%    55.9    7.8      0.1    5%       ·       ·     ·
  Cat           Hairball          +11  6        34% → 23%    36.1   23.4      0.6    6%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +52  6        63% → 11%     5.2    8.9      1.7     ·       ·    11.3     ·
  Skelly Belly  Bone Wall              +34  7        64% → 29%     9.6   10.9      1.1   17%       ·    15.8     ·
  Boar          Iron Hide              +33  5        49% → 16%     5.6      ·        ·     ·       ·       ·  61.3
  Witch         Summon Mr. Eyeball     +32  6        79% → 48%    13.7   16.8      1.2   14%       ·     8.9     ·
  Demzo         Soul Siphon            +24  6        46% → 21%     4.2      ·        ·     ·       ·     4.2  23.7
  Cat           Yarnball               +23  6        34% → 11%    49.9   18.9      0.4    3%       ·       ·     ·
  Hentopius     Flick                  +21  5         27% → 6%     6.3   16.8      2.7     ·       ·     6.0     ·
  Fastboy       Homing Ball            +20  6        63% → 43%     5.9   15.1      2.5   23%       ·       ·     ·
  Sun           Solar Wind             +16  5        26% → 10%     5.5      ·        ·     ·       ·     8.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +68  5        79% → 11%     4.7      ·        ·     ·       ·       ·  -24.9
  Fastboy       Speed of Sound         +55  6         63% → 8%     3.7   65.7     17.9   48%       ·       ·      ·
  God's Knight  God's Hand             +37  6        63% → 26%     8.0   26.2      3.3   27%     4.3       ·      ·
  Demzo         Hellfire Firestorm     +30  5        46% → 16%     6.6   26.6      4.0   15%       ·     1.6      ·
  Cat           Cat Leap               +26  5         34% → 8%     8.5    9.1      1.1   38%     5.7     2.7    7.0
  Sun           Sunray                 +19  5         26% → 6%     5.1   48.1      9.4   60%       ·       ·      ·
  Skelly Belly  Requiem                +18  5        64% → 46%     1.1   27.6     24.6   74%       ·       ·      ·
  Hentopius     Tentacle Slap          +13  6        27% → 14%     3.4   22.3      6.5   60%       ·       ·      ·
  Boar          Rage                   +11  7        49% → 39%     5.4   51.0      9.4   29%       ·     3.9   39.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +65  5        86% → 21%    48.5   40.8      0.8   22%       ·       ·     ·
  Fastboy       Dash Ball         +39  6         41% → 2%    23.0    1.1      0.0    1%       ·       ·     ·
  Witch         Hex Bolt          +35  5         35% → 0%    68.3   57.7      0.8    7%       ·       ·     ·
  Boar          Mud Throw         +34  6        48% → 13%    23.0    0.2      0.0    0%       ·       ·     ·
  God's Knight  Sacred Sword      +34  7        54% → 19%    24.8   21.1      0.9   18%       ·       ·     ·
  Cat           Hairball          +18  6        39% → 21%    43.1    6.2      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +16  6        68% → 53%    28.4    0.8      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         -4  4        45% → 49%    37.8    3.2      0.1    1%       ·       ·     ·
  Hentopius     Ink                -4  7        34% → 39%    70.2    5.9      0.1    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +45  6         54% → 9%     6.7    5.1      0.8     ·       ·    15.1     ·
  Skelly Belly  Bone Wall              +32  5        86% → 54%    10.3   10.5      1.0   14%       ·    16.1     ·
  Demzo         Soul Siphon            +28  5        45% → 17%     4.6      ·        ·     ·       ·     4.6  19.9
  Boar          Iron Hide              +23  5        48% → 24%     4.9      ·        ·     ·       ·       ·  53.4
  Cat           Yarnball               +20  5        39% → 19%    55.7    5.4      0.1    1%       ·       ·     ·
  Witch         Summon Mr. Eyeball     +18  6        35% → 18%    24.7   10.7      0.4    7%       ·    16.9     ·
  Sun           Solar Wind             +17  7        68% → 51%     5.4      ·        ·     ·       ·     9.1     ·
  Fastboy       Homing Ball            +15  6        41% → 26%     9.4   11.5      1.2   14%       ·       ·     ·
  Hentopius     Flick                  +11  6        34% → 23%     7.7    8.0      1.0     ·       ·     7.5     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +57  6        68% → 11%     5.1   68.5     13.3   49%       ·       ·      ·
  Demzo         Hellfire Firestorm     +36  5         45% → 9%     7.3   21.8      3.0   11%       ·     1.8      ·
  Cat           Cat Leap               +32  6         39% → 7%    10.2   18.9      1.9   51%    11.0     1.5    5.1
  Fastboy       Speed of Sound         +32  6         41% → 9%     5.3   49.4      9.4   24%       ·       ·      ·
  Witch         Ritual                 +31  6         35% → 4%     7.6      ·        ·     ·       ·       ·  -45.3
  Hentopius     Tentacle Slap          +26  5         34% → 9%     4.0   26.6      6.7   60%       ·       ·      ·
  God's Knight  God's Hand             +15  7        54% → 39%     8.1   11.9      1.5   12%     2.0       ·      ·
  Skelly Belly  Requiem                +15  4        86% → 71%     1.3   30.5     23.3   68%       ·       ·      ·
  Boar          Rage                   +12  6        48% → 36%     5.7   25.3      4.4   15%       ·     3.9   29.6

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +66  5        89% → 23%    48.3   40.8      0.8   23%       ·       ·     ·
  Fastboy       Dash Ball         +32  6         34% → 3%    24.1    1.7      0.1    1%       ·       ·     ·
  Cat           Hairball          +29  5        61% → 31%    43.0    3.9      0.1    1%       ·       ·     ·
  Witch         Hex Bolt          +20  4         20% → 0%    70.9   50.1      0.7    6%       ·       ·     ·
  God's Knight  Sacred Sword      +14  4         21% → 6%    24.7   20.5      0.8   18%       ·       ·     ·
  Sun           Solar Orb         +10  6        78% → 68%    27.1    0.8      0.0    0%       ·       ·     ·
  Boar          Mud Throw          +8  5        30% → 23%    23.9    0.4      0.0    0%       ·       ·     ·
  Demzo         Ember Toss         +6  4        64% → 58%    38.8    3.2      0.1    1%       ·       ·     ·
  Hentopius     Ink                +3  5        54% → 52%    72.9    8.2      0.1    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Demzo         Soul Siphon            +36  5        64% → 28%     4.8      ·        ·     ·       ·     4.8  20.4
  Hentopius     Flick                  +34  5        54% → 21%     8.3    9.8      1.2     ·       ·     8.0     ·
  Cat           Yarnball               +29  5        61% → 32%    54.7    8.4      0.2    1%       ·       ·     ·
  Boar          Iron Hide              +28  5         30% → 3%     5.0      ·        ·     ·       ·       ·  55.8
  Skelly Belly  Bone Wall              +20  4        89% → 69%    10.2   11.9      1.2   17%       ·    15.8     ·
  Witch         Summon Mr. Eyeball     +18  5         20% → 2%    25.7    9.9      0.4    6%       ·    18.8     ·
  Sun           Solar Wind             +15  5        78% → 63%     4.9      ·        ·     ·       ·     8.3     ·
  God's Knight  Divine Aegis           +11  4        21% → 10%     6.7    3.1      0.5     ·       ·    15.2     ·
  Fastboy       Homing Ball             +6  6        34% → 29%     9.8    6.8      0.7   14%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +56  5        78% → 21%     4.9   69.8     14.2   48%       ·       ·      ·
  Cat           Cat Leap               +40  5        61% → 21%    10.1   22.1      2.2   57%    13.0     1.1    4.2
  Hentopius     Tentacle Slap          +38  6        54% → 16%     4.1   26.1      6.4   63%       ·       ·      ·
  Demzo         Hellfire Firestorm     +36  5        64% → 28%     7.6   21.2      2.8   11%       ·     1.6      ·
  Fastboy       Speed of Sound         +24  6        34% → 10%     5.4   38.4      7.1   16%       ·       ·      ·
  Witch         Ritual                 +12  5         20% → 8%     7.9      ·        ·     ·       ·       ·  -47.2
  Skelly Belly  Requiem                 +8  3        89% → 81%     1.1   29.9     26.3   70%       ·       ·      ·
  God's Knight  God's Hand              +0  5        21% → 21%     7.6    0.5      0.1    0%     0.1       ·      ·
  Boar          Rage                    -3  5        30% → 33%     5.7    6.2      1.1    5%       ·     4.0   24.8

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +53  3         54% → 0%    50.2   66.8      1.3   11%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +53  3        67% → 13%    44.6   41.4      0.9   24%       ·       ·     ·
  Fastboy       Dash Ball         +41  3         42% → 1%    17.0    4.7      0.3    2%       ·       ·     ·
  God's Knight  Sacred Sword      +37  3        49% → 12%    22.3   31.1      1.4   23%       ·       ·     ·
  Boar          Mud Throw         +34  3        44% → 10%    21.1    7.7      0.4    3%       ·       ·     ·
  Cat           Hairball          +22  3        48% → 26%    35.5   19.3      0.5    5%       ·       ·     ·
  Demzo         Ember Toss        +22  3        52% → 30%    31.5   18.8      0.6    6%       ·       ·     ·
  Sun           Solar Orb         +21  3        54% → 33%    24.2    9.9      0.4    4%       ·       ·     ·
  Hentopius     Ink               +16  3        41% → 25%    57.9   12.8      0.2    7%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +37  3        49% → 12%     5.4    5.9      1.1     ·       ·    11.8     ·
  Cat           Yarnball               +28  3        48% → 20%    47.5   17.8      0.4    3%       ·       ·     ·
  Boar          Iron Hide              +27  3        44% → 16%     5.1      ·        ·     ·       ·       ·  57.3
  Witch         Summon Mr. Eyeball     +25  3        54% → 28%    17.6   11.9      0.7    9%       ·    12.2     ·
  Skelly Belly  Bone Wall              +25  3        67% → 41%     9.4    9.9      1.1   15%       ·    15.1     ·
  Demzo         Soul Siphon            +23  3        52% → 29%     3.7      ·        ·     ·       ·     3.7  18.7
  Hentopius     Flick                  +22  3        41% → 19%     6.3   13.9      2.2     ·       ·     6.0     ·
  Sun           Solar Wind             +17  3        54% → 37%     4.8      ·        ·     ·       ·     7.7     ·
  Fastboy       Homing Ball            +12  3        42% → 30%     7.1   11.8      1.7   18%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Witch         Ritual                 +44  3        54% → 10%     5.8      ·        ·     ·       ·       ·  -32.5
  Sun           Sunray                 +43  3        54% → 11%     4.5   59.6     13.3   57%       ·       ·      ·
  Demzo         Hellfire Firestorm     +38  3        52% → 14%     6.3   25.9      4.1   14%       ·     1.6      ·
  Cat           Cat Leap               +35  3        48% → 13%     8.2   13.1      1.6   46%     7.8     1.6    4.9
  Fastboy       Speed of Sound         +30  3        42% → 12%     4.1   49.3     12.0   30%       ·       ·      ·
  Hentopius     Tentacle Slap          +22  3        41% → 20%     3.4   24.4      7.2   63%       ·       ·      ·
  God's Knight  God's Hand             +18  3        49% → 30%     7.3   15.2      2.1   17%     2.6       ·      ·
  Skelly Belly  Requiem                +12  2        67% → 55%     1.0   23.5     24.1   71%       ·       ·      ·
  Boar          Rage                    +7  3        44% → 36%     5.2   33.3      6.4   21%       ·     3.5   35.5

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Witch · Hex Bolt (Q)                +80     +78     +35      +20  +53
  Skelly Belly · Skeleton Ball (Q)    +28     +54     +65      +66  +53
  Witch · Ritual (E)                  +65     +68     +31      +12  +44
  Sun · Sunray (E)                    +38     +19     +57      +56  +43
  Fastboy · Dash Ball (Q)             +30     +63     +39      +32  +41
  Demzo · Hellfire Firestorm (E)      +49     +30     +36      +36  +38
  God's Knight · Sacred Sword (Q)     +57     +41     +34      +14  +37
  God's Knight · Divine Aegis (W)     +39     +52     +45      +11  +37
  Cat · Cat Leap (E)                  +42     +26     +32      +40  +35
  Boar · Mud Throw (Q)                +48     +46     +34       +8  +34
  Fastboy · Speed of Sound (E)         +9     +55     +32      +24  +30
  Cat · Yarnball (W)                  +40     +23     +20      +29  +28
  Boar · Iron Hide (W)                +25     +33     +23      +28  +27
  Witch · Summon Mr. Eyeball (W)      +34     +32     +18      +18  +25
  Skelly Belly · Bone Wall (W)        +15     +34     +32      +20  +25
  Demzo · Soul Siphon (W)              +4     +24     +28      +36  +23
  Cat · Hairball (Q)                  +31     +11     +18      +29  +22
  Hentopius · Flick (W)               +24     +21     +11      +34  +22
  Demzo · Ember Toss (Q)              +52     +34      -4       +6  +22
  Hentopius · Tentacle Slap (E)       +10     +13     +26      +38  +22
  Sun · Solar Orb (Q)                 +39     +18     +16      +10  +21
  God's Knight · God's Hand (E)       +21     +37     +15       +0  +18
  Sun · Solar Wind (W)                +20     +16     +17      +15  +17
  Hentopius · Ink (Q)                 +50     +17      -4       +3  +16
  Fastboy · Homing Ball (W)            +6     +20     +15       +6  +12
  Skelly Belly · Requiem (E)           +6     +18     +15       +8  +12
  Boar · Rage (E)                      +9     +11     +12       -3   +7

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Skelly Belly · Bone Wall (W)      12.5    15.8    16.1     15.8  15.1
  Witch · Summon Mr. Eyeball (W)     4.3     8.9    16.9     18.8  12.2
  God's Knight · Divine Aegis (W)    5.4    11.3    15.1     15.2  11.8
  Sun · Solar Wind (W)               4.7     8.8     9.1      8.3   7.7
  Hentopius · Flick (W)              2.7     6.0     7.5      8.0   6.0
  Demzo · Soul Siphon (W)            1.5     4.2     4.6      4.8   3.7
  Boar · Rage (E)                    2.4     3.9     3.9      4.0   3.5
  Cat · Cat Leap (E)                 1.1     2.7     1.5      1.1   1.6
  Demzo · Hellfire Firestorm (E)     1.4     1.6     1.8      1.6   1.6

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 899.4s.
```
