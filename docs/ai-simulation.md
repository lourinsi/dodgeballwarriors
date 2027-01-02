# AI simulation

`npm run sim` plays thousands of AI vs AI matches in the terminal and prints balance stats. **Every warrior fights every other warrior 10 times on each difficulty of each game mode.** You get separate results for Auto (Standard) and Classic, for each difficulty inside each mode, a total for each mode, and a grand total, with matchup grids at every level.

`npm run sim -- --2v2` plays 2v2 instead: every duo against every other duo, with duo and warrior win rates. See [2v2](#2v2).

It runs the same engine and the same AI as the game, with no graphics or sound, spread over your CPU cores. Use it to check a balance change before you play-test it.

Ritual-aware decisions live in the shared game AI and engine, not in simulator-specific Witch rules, so future runs measure them through the same simulation path.

The AI is the trained one: one network per warrior, each a copy of the same teacher, with a difficulty model that is identical for every warrior (see [AI training](ai-training.md)). **Perfect** has no difficulty model at all: it is the networks' own play, the level they were trained to. So a warrior that wins or loses a lot points at its kit, not at the AI. `--ai scripted` runs the older hand-written AI instead.

[← Back to the main README](../README.md) · [AI training](ai-training.md) · [2v2 AI](ai-2v2.md)

---

## Quick start

```bash
npm run sim
```

By default every **matchup** (a pair of warriors, such as Cat vs Sun) plays **10 games on each difficulty of each mode**. Nothing is split: Cat vs Sun plays 10 games on chill, 10 on normal, 10 on sweaty and 10 on perfect in Auto, then the same again in Classic. Every other pair does the same.

```
10 games per matchup: every warrior fights every other warrior 10x (36 matchups × 10 = 360 matches per difficulty)
Auto     360 chill + 360 normal + 360 sweaty + 360 perfect = 1,440 matches
Classic  360 chill + 360 normal + 360 sweaty + 360 perfect = 1,440 matches
Total 2,880 matches · 9 warriors · seed 1 · 15 threads
```

With 9 warriors there are 36 matchups, so each warrior plays 80 games per difficulty (10 against each of the other 8).

To see only one game mode:

```bash
npm run sim --standard   # only Auto (Standard) results: 1,440 matches
npm run sim --classic    # only Classic results: 1,440 matches
```

For more games per matchup, use `-n`. Put any option other than `--standard` / `--classic` after `--` so npm hands it to the simulator:

```bash
npm run sim -- -n 100    # 100 games per matchup: 28,800 matches
```

You can also call the script directly: `node scripts/ai-sim.mjs -n 100`.

### How long it takes

One CPU core plays about 12 matches a second with the trained AI (`--ai scripted` is several times faster). The simulator uses all your cores but one (`-t` changes that). On a 16-core PC (measured with the 8-warrior roster and scaled up to 9 warriors' match counts):

| Run | Matches | 15 threads (default there) | One core (`-t 1`) |
|---|---|---|---|
| `npm run sim` (10 per matchup) | 2,880 | about 35 s | about 4 min |
| `npm run sim --classic` | 1,440 | about 18 s | about 2 min |
| `npm run sim -- -n 100` | 28,800 | about 6 min | about 40 min |

A slower machine with fewer cores can take several times longer, especially with a big `-n`.

---

## Options

| Option | What it does | Default |
|---|---|---|
| `-n`, `--games <n>` | Games **each matchup** plays, on **each** difficulty of **each** mode | `10` (`5` with `--2v2`) |
| `--standard` (or `--auto`) | Only play and show Auto (Standard) mode. Same as `-m standard`. | |
| `--classic` | Only play and show Classic mode. Same as `-m classic`. | |
| `-m`, `--modes <list>` | `auto`, `classic` (`standard` also means Auto) | all |
| `-d`, `--difficulties <list>` | `chill`, `normal`, `sweaty`, `perfect` | all |
| `-w`, `--warriors <list>` | Warrior pool: `cat`, `sun`, `hentopius`, `fastboy`, `boar`, `demzo`, `gods_knight`, `witch`, `skelly_belly` | all |
| `-s`, `--seed <n>` | Which set of matches to play. The same seed always plays the same matches. | `1` |
| `-t`, `--threads <n>` | CPU threads to use. `-t 1` runs everything on one core. | cores − 1 (max 16) |
| `--mirrors` | Also play mirror matches (Cat vs Cat...). With `--2v2`: also duos that share a warrior, and each duo against itself. | off |
| `--ai <which>` | `game`: what the game runs (the trained networks if `trainedWeights.json` has them, else the scripted AI). `trained`: always the networks (an error without weights). `scripted`: the hand-written AI with its own difficulty settings. | `game` |
| `--exact` | Turn off the AI noise shift, so each pairing plays exactly as in-game AI vs AI does (see [Determinism](#determinism-and-the-noise-shift)) | off |
| `--log` | Print one line per match (after the run, in order) | off |
| `--json <file>` | Also save every match to a JSON file | off |
| `--2v2` | 2v2 round robin: every duo against every other duo with no warrior in common (see [2v2](#2v2)). Not with `--team-a` / `--team-b`. | off |
| `--team-a <w1,w2>`, `--team-b <w3,w4>` | 2v2: play only this one lineup (see [One lineup](#one-lineup)) | |
| `-h`, `--help` | Show the help | |

Lists are comma-separated with no spaces: `-w cat,boar,witch`.

About the mode flags:

- `--standard`, `--auto`, `--classic` and `--2v2` work with or without the `--`: `npm run sim --classic` and `npm run sim -- --classic` do the same thing. Every other option needs the `--`, so when you combine them, put everything after it: `npm run sim -- --classic -n 100`.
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
2. **Warrior win rate**: one column per difficulty (or mode), then **TOTAL**, then **TOTAL W/O PERFECT**.
3. **Per-game averages**: for the section's total.
4. **Matchups**: one grid per difficulty, then the section's total grid. The All modes section only shows the grand-total grid, because each mode's grids are already in that mode's section.

If you play a single difficulty, the TOTAL row and column are left out because they would repeat the same numbers. When you narrow the run, the labels say what was played, for example `TOTAL (chill + sweaty)` instead of `TOTAL (all difficulties)`.

The examples below come from default runs (seed 1) of the 8-warrior roster, before Skelly Belly joined: a 9-warrior run has 360 matches per difficulty and one more row and column.

### 1. Overview

```
AUTO (STANDARD) RESULTS  1,120 matches · chill, normal, sweaty, perfect

DIFFICULTY                MATCHES    KO  TIME-UP  DRAWS  AVG LENGTH  P1 SIDE WINS
chill                         280  100%       0%      0       19.8s           45%
normal                        280   90%      10%      1       31.4s           49%
sweaty                        280   72%      28%      0       37.7s           50%
perfect                       280   74%      26%      2       38.6s           56%
TOTAL (all difficulties)    1,120   84%      16%      3       31.9s           50%
```

| Column | Meaning |
|---|---|
| MATCHES | Matches played (36 matchups × 10 games = 360 per difficulty) |
| KO | Matches that ended with a fighter at 0 HP |
| TIME-UP | Matches where the 60-second clock ran out (more HP wins; equal HP is a draw) |
| DRAWS | Matches with no winner |
| AVG LENGTH | Average match length in seconds (60.0s = the full clock) |
| P1 SIDE WINS | How often the bottom-side fighter (team 0) won, draws left out. Every matchup plays half its games on each side, so this should sit near 50%. Over 360 matches, about 45% to 55% is normal noise. |

### 2. Warrior win rate

Each warrior's win rate for each difficulty and for the section's total, sorted by the total, best first.

In a mode section:

```
WARRIOR       CHILL  NORMAL  SWEATY  PERFECT  TOTAL  TOTAL W/O PERFECT      W-L-D
Cat             59%     49%     41%      81%    57%                50%  161-116-3
Boar            89%     74%     37%       4%    51%                67%  143-135-2
God's Knight    27%     64%     49%      33%    43%                47%  121-159-0
```

In the All modes section, the columns are the modes:

```
WARRIOR       AUTO  CLASSIC  TOTAL  TOTAL W/O PERFECT      W-L-D
Cat            57%      53%    55%                49%  309-244-7
Hentopius      51%      54%    53%                48%  294-264-2
Sun            48%      43%    46%                41%  255-301-4
```

- Win rate = wins ÷ games. A draw is not a win.
- **Green** means 55% or more, **red** means 45% or less.
- `TOTAL W/O PERFECT` = the total without Perfect: Chill, Normal and Sweaty, the levels most players meet. Above, Cat wins 57% of all its games but 50% once Perfect is left out, and Boar goes from 51% to 67%.
- The column needs Perfect plus two other difficulties in a mode section (with one, it would repeat that difficulty's column) and Perfect plus one other in the All modes section. Otherwise it is left out.
- `W-L-D` = wins, losses and draws in the section's total (with Perfect).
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
| DODGES | Attacks that passed through this fighter while invulnerable (Cat Leap; Boar's Rage charge parries what it can and counts only the rest). Most warriors have no way to do this, so 0.0 is normal for them. |
| WINS BY KO | Share of this warrior's wins that were KOs; the rest were won on time |
| HP LEFT ON WIN | Average HP left when winning, as a share of max HP |

### 4. Matchups

Each grid shows the row warrior's win rate against the column warrior. The heading says how many games each cell is based on.

```
MATCHUPS · TOTAL (all modes & difficulties)  (row warrior's win rate vs column warrior, 80 games each)

VS →          Demzo  Cat  Fastboy  Sun   GK  Hentop.  Boar  Witch
Demzo             ·  90%      59%  48%  46%      64%   85%    71%
Cat             10%    ·      73%  84%  21%      89%   84%    85%
Fastboy         41%  28%        ·  30%  75%      57%   54%    73%
```

Read across a row: Demzo beat Cat in 90% of their 80 games and lost to God's Knight a little more often than it won (46%). Cat's row shows the other side of that pair: 10% against Demzo. A pair adds up to 100% unless some of their games were draws.

Games per cell with the default `-n 10`:

| Grid | Games per cell |
|---|---|
| `Auto · chill`, `Classic · sweaty`, ... (one per mode × difficulty) | 10 |
| `Auto · TOTAL (all difficulties)`, `Classic · TOTAL (...)` | 40 |
| `TOTAL (all modes & difficulties)` | 80 |

With `-n 100` those become 100, 300 and 600.

---

## 2v2

Both 2v2 runs put four AIs on the court with the game's 2v2 AI: each warrior plays its 2v2 network when `trainedWeights2v2.json` has one (else its 1v1 network), with team play on top. See [2v2 AI](ai-2v2.md). A team never fields one warrior twice.

| Command | What it plays |
|---|---|
| `npm run sim -- --2v2` | The round robin: every duo against every other duo, on each difficulty of each mode |
| `npm run sim -- --team-a cat,boar --team-b witch,demzo` | One lineup only |

### The round robin

```bash
npm run sim -- --2v2                           # both modes, all difficulties, 5 games per matchup
npm run sim --2v2                              # the same: --2v2 also works without the --
npm run sim -- --standard --2v2                # Auto only
npm run sim -- --classic --2v2 -d sweaty       # Classic, Sweaty only
npm run sim -- --2v2 -w cat,boar,witch,demzo   # duos from these warriors only
npm run sim -- --2v2 -n 10                     # 10 games per matchup
```

**What it plays.**

- Every **duo** of two different warriors: 9 warriors make 36 duos.
- Every duo against every other duo **with no warrior in common**, so the court always has four different warriors: 9 warriors make 378 matchups (126 groups of four, each split into two duos 3 ways).
- `--mirrors` adds the matchups whose duos share a warrior (Cat + Boar against Cat + Witch) and each duo against itself: 666 matchups. A team still never has one warrior twice.
- Each matchup plays `-n` games on each difficulty of each mode. The default is **5**, not 10, because a round robin has ten times as many matchups as a 1v1 run.
- The duos swap sides every game, and the teammates of both duos swap places every other pair of games. So `-n 4` plays each duo on both sides in both of its teammate orders.
- `-w` needs at least 4 warriors (2 with `--mirrors`). `--2v2` can't be combined with `--team-a` / `--team-b`.

As in a 1v1 run, a game's noise shift comes only from the seed and the game itself: mode, difficulty, the two duos and the game number. The same seed prints the same report on any thread count, and a matchup plays the same games whatever `-w`, `-m` or `-d` select around it.

**How long it takes.** A four-AI match takes about 1.2 s on one core, over ten times as long as a 1v1 match. Estimated from small runs, on a 16-core PC (15 threads):

| Run | Matches | Time |
|---|---|---|
| `npm run sim -- --2v2` | 15,120 | about 20–25 min |
| `npm run sim -- --standard --2v2` | 7,560 | about 10–12 min |
| `npm run sim -- --standard --2v2 -d normal` | 1,890 | about 3 min |
| `npm run sim -- --2v2 -w cat,boar,witch,demzo` | 120 | under a minute |

**The report.** One section per mode, then an **ALL MODES** section when both modes are played. Each section has three tables:

1. **OVERVIEW**: one row per difficulty (per mode in the All modes section), then a bold TOTAL row, with the same columns as the 1v1 [overview](#1-overview). SIDE 0 WINS is how often the bottom team (team 0) won, draws left out. The duos swap sides every game, so it should sit near 50%.
2. **DUO WIN RATE**: every duo, best first by the section's total. There is one win rate column per difficulty (or per mode), then TOTAL. The rest of the row is for the section's total:

   | Column | Meaning |
   |---|---|
   | W-L-D | Wins, losses and draws |
   | GAMES | Games the duo played |
   | HP LEFT ON WIN | The duo's HP left on its wins, as a share of its two fighters' max HP. A knocked-out teammate counts 0. |
   | SYNERGY | The duo's win rate minus the mean of its two warriors' win rates (from the next table), in points. Green at +5 or more, red at −5 or less. |

3. **WARRIOR WIN RATE (in 2v2)**: every warrior, over every duo it played in, on either side. It has the same win rate columns, then W-L-D, DAMAGE/G, HITS/G and SPECIALS/G (per game, counted as in the [per-game averages](#3-per-game-averages)), then STILL UP%: the share of games the warrior was still standing at the end.

Win rate = wins ÷ games; a draw is not a win. Green means 55% or more, red means 45% or less. The format, from a 15-match smoke test (far too few games to read balance from):

```
DUO WIN RATE  (ranked; wins / games, a draw is not a win)
DUO            NORMAL  W-L-D  GAMES  HP LEFT ON WIN  SYNERGY
Boar + Demzo     100%  3-0-0      3             38%      +42
Cat + Witch       67%  2-1-0      3             23%      +21
...
Cat + Boar         0%  0-3-0      3               —      -42
```

**How much to trust it.** With all 9 warriors and `-n 5`, each duo meets 21 other duos, so it plays 105 games per mode × difficulty (±10 points), 420 in a mode's total (±5) and 840 over both modes (±3.5). Each warrior is in 8 duos, so it plays 840 games per mode × difficulty (±3.5). SYNERGY is the difference of two noisy numbers: treat anything within about ±5 as noise.

### One lineup

```bash
npm run sim -- --team-a cat,boar --team-b witch,demzo
```

`--team-a` and `--team-b` play that one lineup `-n` games (default 10) on each difficulty of each mode, with the teams swapping sides every game. `-w` and `--mirrors` don't apply. A warrior may be on both teams, and both teams may field the same duo, but `--team-a cat,cat` is refused. The report shows each team's win rate for each mode × difficulty, then each of the four fighters' per-game numbers.

---

## How much to trust the numbers

Win rates from a limited number of games are noisy. A rough 95% margin of error is **±100 ÷ √games** percentage points:

| What you're reading | Games (`-n 10`) | Margin | Games (`-n 100`) | Margin |
|---|---|---|---|---|
| One matchup cell in one mode × difficulty | 10 | ±32% | 100 | ±10% |
| One matchup cell in one mode's total | 40 | ±16% | 400 | ±5% |
| One matchup cell in the all-modes total | 80 | ±11% | 800 | ±3.5% |
| One warrior in one mode × difficulty | 80 | ±11% | 800 | ±3.5% |
| One warrior in one mode's total | 320 | ±6% | 3,200 | ±2% |
| One warrior in the all-modes total | 640 | ±4% | 6,400 | ±1.5% |

So the default run is good for overall and per-mode win rates. For single matchups, especially per difficulty, use `-n 100`. Before acting on a result, check it on a second seed.

The simulator also measures how a warrior does **when the AI plays it**. If the AI uses a skill badly, the warrior will look weaker than it is in human hands. A warrior that is weak only on Chill (like Hentopius above) often means the AI misuses its kit at that skill level, not that the kit is weak.

---

## How it works

### The match list

For each selected mode, each selected difficulty and each matchup (every pair of selected warriors, plus each warrior against itself with `--mirrors`), the simulator plays `-n` games. The two warriors swap sides every game, so each plays half the games on the bottom side. With `--2v2` a matchup is two duos instead (see [The round robin](#the-round-robin)), and with `--team-a` / `--team-b` it is the one lineup.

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

The match list is handed out in chunks of 40 (4 with `--2v2`, whose four-AI matches take far longer) to worker threads, which send results back as they finish. Results are put back in list order, so the thread count never changes the numbers, only the speed. `-t 1` plays everything in the main thread.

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
    "difficulties": ["chill", "normal", "sweaty", "perfect"],
    "warriors": ["cat", "sun", "hentopius", "fastboy", "boar", "demzo", "gods_knight", "witch", "skelly_belly"],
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
| `fighters` | `[team 0 (bottom), team 1 (top)]`. In a 2v2, the four fighters by slot `[A0, B0, A1, B1]`: slots 0 and 2 are team 0. |

In a 2v2 run, `options` also has `"2v2": true` (with `--2v2`) or `teamA` / `teamB` (with a lineup), and with a lineup each match has `lineupASide`: the side `--team-a` played.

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
| Options are ignored | Put `--` between `npm run sim` and the options: `npm run sim -- -n 100`. Only `--standard`, `--auto`, `--classic` and `--2v2` work without it. |
| `Match #N ... never ended` | A match ran past 4× the normal match length without a KO or time-up, which points to an engine bug. The message names the warriors, mode, difficulty and noise shift, and rerunning with the same seed reproduces it. |
| The PC is busy while it runs | Use fewer threads, for example `-t 4` |
| Strange characters instead of colors | Turn colors off: `NO_COLOR=1 npm run sim` (PowerShell: `$env:NO_COLOR=1; npm run sim`) |
| `Unknown warrior "..."` | Use the ids from `--help` (`gods_knight`, not `God's Knight`) |
| Leftover folders in `node_modules/.cache/ai-sim/` | A run was stopped with Ctrl+C before it could clean up. They are safe to delete. |
