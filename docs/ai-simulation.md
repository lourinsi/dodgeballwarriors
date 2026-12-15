# AI simulation

`npm run sim` plays thousands of AI vs AI matches in the terminal and prints balance stats. **Every warrior fights every other warrior 10 times on each difficulty of each game mode.** You get separate results for Auto (Standard) and Classic, for each difficulty inside each mode, a total for each mode, and a grand total, with matchup grids at every level.

It runs the same engine and the same AI as the game, with no graphics or sound, spread over your CPU cores. Use it to check a balance change before you play-test it.

[← Back to the main README](../README.md)

---

## Quick start

```bash
npm run sim
```

By default every **matchup** (a pair of warriors, such as Cat vs Sun) plays **10 games on each difficulty of each mode**. Nothing is split: Cat vs Sun plays 10 games on chill, 10 on normal and 10 on sweaty in Auto, then the same again in Classic. Every other pair does the same.

```
10 games per matchup: every warrior fights every other warrior 10x (28 matchups × 10 = 280 matches per difficulty)
Auto     280 chill + 280 normal + 280 sweaty = 840 matches
Classic  280 chill + 280 normal + 280 sweaty = 840 matches
Total 1,680 matches · 8 warriors · seed 1 · 15 threads
```

With 8 warriors there are 28 matchups, so each warrior plays 70 games per difficulty (10 against each of the other 7).

To see only one game mode:

```bash
npm run sim --standard   # only Auto (Standard) results: 840 matches
npm run sim --classic    # only Classic results: 840 matches
```

For more games per matchup, use `-n`. Put any option other than `--standard` / `--classic` after `--` so npm hands it to the simulator:

```bash
npm run sim -- -n 100    # 100 games per matchup: 16,800 matches
```

You can also call the script directly: `node scripts/ai-sim.mjs -n 100`.

### How long it takes

One CPU core plays about 100 matches a second. The simulator uses all your cores but one (`-t` changes that). Measured on a 16-core PC:

| Run | Matches | 15 threads (default there) | One core (`-t 1`) |
|---|---|---|---|
| `npm run sim` (10 per matchup) | 1,680 | about 8 s | about 17 s |
| `npm run sim --classic` | 840 | about 5 s | about 8 s |
| `npm run sim -- -n 100` | 16,800 | about 40 s | about 3 min |

A slower machine with fewer cores can take several times longer, especially with a big `-n`.

---

## Options

| Option | What it does | Default |
|---|---|---|
| `-n`, `--games <n>` | Games **each matchup** plays, on **each** difficulty of **each** mode | `10` |
| `--standard` (or `--auto`) | Only play and show Auto (Standard) mode. Same as `-m standard`. | |
| `--classic` | Only play and show Classic mode. Same as `-m classic`. | |
| `-m`, `--modes <list>` | `auto`, `classic` (`standard` also means Auto) | all |
| `-d`, `--difficulties <list>` | `chill`, `normal`, `sweaty` | all |
| `-w`, `--warriors <list>` | Warrior pool: `cat`, `sun`, `hentopius`, `fastboy`, `boar`, `demzo`, `gods_knight`, `witch` | all |
| `-s`, `--seed <n>` | Which set of matches to play. The same seed always plays the same matches. | `1` |
| `-t`, `--threads <n>` | CPU threads to use. `-t 1` runs everything on one core. | cores − 1 (max 16) |
| `--mirrors` | Also play mirror matches (Cat vs Cat...) | off |
| `--exact` | Turn off the AI noise shift, so each pairing plays exactly as in-game AI vs AI does (see [Determinism](#determinism-and-the-noise-shift)) | off |
| `--log` | Print one line per match (after the run, in order) | off |
| `--json <file>` | Also save every match to a JSON file | off |
| `-h`, `--help` | Show the help | |

Lists are comma-separated with no spaces: `-w cat,boar,witch`.

About the mode flags:

- `--standard`, `--auto` and `--classic` work with or without the `--`: `npm run sim --classic` and `npm run sim -- --classic` do the same thing. Every other option needs the `--`, so when you combine them, put everything after it: `npm run sim -- --classic -n 100`.
- Giving both `--standard` and `--classic` plays both modes, including the All modes section.

---

## Recipes

**Check a balance change.** Run the same seed before and after the change. Both runs play the same matches, so any difference comes from your change.

```bash
npm run sim > before.txt
# ...edit src/engine/warriors/constants/<warrior>_skills.ts...
npm run sim > after.txt
```

Colors are turned off automatically when the output goes to a file.

**Get steadier numbers.** Play more games per matchup. With `-n 100` each cell of a per-difficulty matchup grid is 100 games instead of 10:

```bash
npm run sim -- -n 100
```

**Save the report to read later.** The full report is about 240 lines, so a file is easier to scroll:

```bash
npm run sim > sim-report.txt
```

**Focus on one game mode:**

```bash
npm run sim --classic
npm run sim -- --standard -n 100
```

**Focus on one mode and difficulty:**

```bash
npm run sim -- --classic -d sweaty -n 100
```

**Look at a few warriors only.** Only matchups between the listed warriors are played, and Cat vs Boar plays exactly the same games as it does in a full run:

```bash
npm run sim -- -w cat,boar,witch
npm run sim -- -w cat,boar --log
```

**Make sure a result isn't luck.** Try a few seeds. A real imbalance shows up on every seed; noise moves around.

```bash
npm run sim -- -s 2
npm run sim -- -s 3
```

**Analyse the matches in another tool:**

```bash
npm run sim -- --json sim-results.json
```

---

## Reading the report

The report has one section per game mode, then a combined section:

| Section | What's in it |
|---|---|
| **AUTO (STANDARD) RESULTS** | Auto mode: each difficulty on its own, then the total across all difficulties |
| **CLASSIC RESULTS** | The same for Classic |
| **ALL MODES RESULTS (TOTAL)** | Auto and Classic side by side, then the grand total. Only shown when both modes are played. |

Every section has the same four parts:

1. **Overview**: one row per difficulty (one row per mode in the All modes section), then a bold **TOTAL** row.
2. **Warrior win rate**: one column per difficulty (or mode), then **TOTAL**.
3. **Per-game averages**: for the section's total.
4. **Matchups**: one grid per difficulty, then the section's total grid. The All modes section only shows the grand-total grid, because each mode's grids are already in that mode's section.

If you play a single difficulty, the TOTAL row and column are left out because they would repeat the same numbers. When you narrow the run, the labels say what was played, for example `TOTAL (chill + sweaty)` instead of `TOTAL (all difficulties)`.

The examples below come from a default run (seed 1).

### 1. Overview

```
AUTO (STANDARD) RESULTS  840 matches · chill, normal, sweaty

DIFFICULTY                MATCHES    KO  TIME-UP  DRAWS  AVG LENGTH  P1 SIDE WINS
chill                         280  100%       0%      0       18.5s           48%
normal                        280   86%      14%      5       34.6s           45%
sweaty                        280   63%      38%      4       43.8s           54%
TOTAL (all difficulties)      840   83%      17%      9       32.3s           49%
```

| Column | Meaning |
|---|---|
| MATCHES | Matches played (28 matchups × 10 games = 280 per difficulty) |
| KO | Matches that ended with a fighter at 0 HP |
| TIME-UP | Matches where the 60-second clock ran out (more HP wins; equal HP is a draw) |
| DRAWS | Matches with no winner |
| AVG LENGTH | Average match length in seconds (60.0s = the full clock) |
| P1 SIDE WINS | How often the bottom-side fighter (team 0) won, draws left out. Every matchup plays half its games on each side, so this should sit near 50%. Over 280 matches, about 44% to 56% is normal noise. |

### 2. Warrior win rate

Each warrior's win rate for each difficulty and for the section's total, sorted by the total, best first.

In a mode section:

```
WARRIOR       CHILL  NORMAL  SWEATY  TOTAL      W-L-D
Cat             70%     69%     61%    67%   140-67-3
Boar            73%     47%     44%    55%   115-92-3
Hentopius       17%     41%     53%    37%   78-129-3
```

In the All modes section, the columns are the modes:

```
WARRIOR       AUTO  CLASSIC  TOTAL      W-L-D
Cat            67%      53%    60%  252-159-9
Boar           55%      57%    56%  235-182-3
Hentopius      37%      43%    40%  169-246-5
```

- Win rate = wins ÷ games. A draw is not a win.
- **Green** means 55% or more, **red** means 45% or less.
- `W-L-D` = wins, losses and draws in the section's total.
- Every warrior plays the same number of games, because every matchup plays the same number of games.

### 3. Per-game averages

Averages per match for the section's total.

| Column | Meaning |
|---|---|
| GAMES | Matches this warrior played |
| DAMAGE | Damage dealt, including burns and lingering damage |
| HITS | Direct hits landed. Damage-over-time ticks don't count. |
| THROWS | Projectiles launched: balls, ink globs, swords, Mr. Eyeball shots. Hellfire doesn't count; it's a special. |
| SPECIALS | W / E casts that aren't projectiles (shields, leaps, beams...) |
| DODGES | Attacks that passed through this fighter while invulnerable (Cat Leap, Boar's Rage charge). Most warriors have no way to do this, so 0.0 is normal for them. |
| WINS BY KO | Share of this warrior's wins that were KOs; the rest were won on time |
| HP LEFT ON WIN | Average HP left when winning, as a share of max HP |

### 4. Matchups

Each grid shows the row warrior's win rate against the column warrior. The heading says how many games each cell is based on.

```
MATCHUPS · TOTAL (all modes & difficulties)  (row warrior's win rate vs column warrior, 60 games each)

VS →          Cat  Boar  Demzo  Sun   GK  Fastboy  Witch  Hentop.
Cat             ·   55%    43%  68%  43%      83%    68%      58%
Boar          45%     ·    20%  58%  80%      90%    58%      40%
Demzo         53%   80%      ·  60%  17%      35%    55%      58%
```

Read across a row: Cat beat Fastboy in 83% of their 60 games and lost to Demzo a bit more often than it won. A pair adds up to 100% unless some of their games were draws.

Games per cell with the default `-n 10`:

| Grid | Games per cell |
|---|---|
| `Auto · chill`, `Classic · sweaty`, ... (one per mode × difficulty) | 10 |
| `Auto · TOTAL (all difficulties)`, `Classic · TOTAL (...)` | 30 |
| `TOTAL (all modes & difficulties)` | 60 |

With `-n 100` those become 100, 300 and 600.

---

## How much to trust the numbers

Win rates from a limited number of games are noisy. A rough 95% margin of error is **±100 ÷ √games** percentage points:

| What you're reading | Games (`-n 10`) | Margin | Games (`-n 100`) | Margin |
|---|---|---|---|---|
| One matchup cell in one mode × difficulty | 10 | ±32% | 100 | ±10% |
| One matchup cell in one mode's total | 30 | ±18% | 300 | ±6% |
| One matchup cell in the all-modes total | 60 | ±13% | 600 | ±4% |
| One warrior in one mode × difficulty | 70 | ±12% | 700 | ±4% |
| One warrior in one mode's total | 210 | ±7% | 2,100 | ±2% |
| One warrior in the all-modes total | 420 | ±5% | 4,200 | ±1.5% |

So the default run is good for overall and per-mode win rates. For single matchups, especially per difficulty, use `-n 100`. Before acting on a result, check it on a second seed.

The simulator also measures how a warrior does **when the AI plays it**. If the AI uses a skill badly, the warrior will look weaker than it is in human hands. A warrior that is weak only on Chill (like Hentopius above) often means the AI misuses its kit at that skill level, not that the kit is weak.

---

## How it works

### The match list

For each selected mode, each selected difficulty and each matchup (every pair of selected warriors, plus each warrior against itself with `--mirrors`), the simulator plays `-n` games. The two warriors swap sides every game, so each plays half the games on the bottom side.

### One match

Each match builds a fresh `GameSimulation`, resets it with the two warriors and the mode, and steps it at 1/60 s, exactly like the game's session loop (`src/game/session.ts`):

- During the countdown and hitstop frames, both fighters get idle input.
- Otherwise, both fighters get their input from `computeAiInput` (`src/engine/ai.ts`) at the chosen difficulty. Both sides use the same difficulty, as in the in-game AI vs AI mode.
- The match ends on a KO or when the clock runs out.

At the end, the simulator reads HP and the fighters' built-in match stats (the same ones the end screen shows).

### Determinism and the noise shift

The engine and AI are fully deterministic: the AI never calls `Math.random`. Its "random" choices come from the match tick counter (`tickNoise(state.tick, ...)` and some sine-wave sway). A given pairing at a given mode and difficulty therefore **always plays out the same way**. Without help, Cat vs Sun's 10 games would be just 2 different games (one per side), each repeated 5 times.

To get distinct matches, each match shows the AI a tick counter shifted by its own seeded amount. The simulation itself still sees the real tick, so the game rules are untouched. The shift starts at tick 60 (one second in), so the AI's opening rules, such as "no ultimate in the first 40 ticks", keep their real timing.

`--exact` turns the shift off. Every match then plays exactly what the in-game AI vs AI mode would show for that pairing, and repeated games of a pairing give identical results.

### Seeds

A match's noise shift comes only from the seed and the match itself: mode, difficulty, the two warriors, and the game number. As a result:

- Same seed + same code = identical results, every time.
- A matchup plays the same games whatever else you select (other modes, difficulties or warriors) and however many threads you use.
- The seed never reaches the engine. It only picks each match's noise shift.

### Threads

The match list is handed out in chunks of 40 to worker threads, which send results back as they finish. Results are put back in list order, so the thread count never changes the numbers, only the speed. `-t 1` plays everything in the main thread.

### Files

| File | Role |
|---|---|
| [`scripts/ai-sim.ts`](../scripts/ai-sim.ts) | The simulator: options, match list, match loop, worker threads, stats, report |
| [`scripts/ai-sim.mjs`](../scripts/ai-sim.mjs) | Launcher used by `npm run sim` |

The engine imports TypeScript files without extensions (bundler style), which plain Node can't load. The launcher therefore uses Vite to bundle `ai-sim.ts` and the engine into one JavaScript file first (it takes well under a second), runs it, and deletes it afterwards. The worker threads load that same bundle. It's written to `node_modules/.cache/ai-sim/` with one folder per run, so two runs at once don't collide.

---

## JSON output

`--json <file>` writes the options, then one match per line:

```jsonc
{
  "generatedAt": "2026-12-15T05:08:59.849Z",
  "options": {
    "games": 10,
    "modes": ["standard", "classic"],
    "difficulties": ["chill", "normal", "sweaty"],
    "warriors": ["cat", "sun", "hentopius", "fastboy", "boar", "demzo", "gods_knight", "witch"],
    "seed": 1,
    "mirrors": false,
    "exact": false
  },
  "matches": [
    {"index":1,"mode":"standard","difficulty":"chill","noiseShift":865108,"winner":0,"end":"ko","durationSec":15.983,"fighters":[{"warriorId":"cat","hp":30,"maxHp":100,"damageDealt":100,"hitsLanded":7,"dodges":0,"projectilesThrown":33,"specialsUsed":1},{"warriorId":"sun","hp":0,"maxHp":100,"damageDealt":70,"hitsLanded":4,"dodges":0,"projectilesThrown":15,"specialsUsed":2}]},
    ...
  ]
}
```

| Field | Meaning |
|---|---|
| `mode` | Engine id: `"standard"` = Auto, `"classic"` = Classic |
| `noiseShift` | The match's AI noise shift (0 with `--exact`) |
| `winner` | `0` (bottom side), `1` (top side) or `"draw"` |
| `end` | `"ko"` or `"timeup"` |
| `fighters` | `[team 0 (bottom), team 1 (top)]` |

A default run's file is about 650 KB; `-n 100` makes it about 6.5 MB.

---

## Extending it

- **New warrior:** add it to `PLAYABLE_WARRIOR_IDS` in `src/engine/warriors/registry.ts`. The simulator picks it up automatically, which adds 8 new matchups (one against each existing warrior).
- **New difficulty or mode:** add it to the engine's `AiDifficulty` / `GameplayMode` types, then to `ALL_DIFFICULTIES` / `ALL_MODES` at the top of `scripts/ai-sim.ts`.
- **New stat:** add the counter to `FighterState` in `src/engine/types.ts` and increment it in the engine. Then add it to `FighterResult`, `playMatch` and the tallies in `scripts/ai-sim.ts`.

`npm run build` doesn't type-check the `scripts/` folder. After changing the simulator, check it with:

```bash
npx tsc --ignoreConfig --noEmit --strict --target es2023 --module esnext --moduleResolution bundler --lib es2023,dom --types node --skipLibCheck --verbatimModuleSyntax --allowImportingTsExtensions --erasableSyntaxOnly scripts/ai-sim.ts
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Options are ignored | Put `--` between `npm run sim` and the options: `npm run sim -- -n 100`. Only `--standard`, `--auto` and `--classic` work without it. |
| `Match #N ... never ended` | A match ran past 4× the normal match length without a KO or time-up, which points to an engine bug. The message names the warriors, mode, difficulty and noise shift, and rerunning with the same seed reproduces it. |
| The PC is busy while it runs | Use fewer threads, for example `-t 4` |
| Strange characters instead of colors | Turn colors off: `NO_COLOR=1 npm run sim` (PowerShell: `$env:NO_COLOR=1; npm run sim`) |
| `Unknown warrior "..."` | Use the ids from `--help` (`gods_knight`, not `God's Knight`) |
| Leftover folders in `node_modules/.cache/ai-sim/` | A run was stopped with Ctrl+C before it could clean up. They are safe to delete. |
