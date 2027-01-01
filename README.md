# Dodge Ball Warriors

A 3D, one-on-one dodgeball brawler for the browser and Android. Pick a warrior, strafe along your baseline, dodge what's thrown at you, and out-throw your rival before the 60-second clock runs out.

Built with React, Three.js (React Three Fiber) and TypeScript on Vite. Online matches run over Supabase Realtime, and the Android app is packaged with Capacitor.

**Current version:** v1.8.0 — *Skelly Belly* (see [Versioning](#versioning))

---

## Contents

- [Quick start](#quick-start)
- [How to play](#how-to-play)
- [Warriors](#warriors)
- [Scripts](#scripts)
- [Online multiplayer](#online-multiplayer)
- [Android app](#android-app)
- [Project structure](#project-structure)
- [How the code fits together](#how-the-code-fits-together)
- [Balancing workflow](#balancing-workflow)
- [Training the AI yourself](#training-the-ai-yourself)
- [Measuring each skill](#measuring-each-skill)
- [Versioning](#versioning)
- [Docs](#docs)

---

## Quick start

You need **Node.js 22** or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The game runs without any setup. Online play works between two tabs of the same browser until you add Supabase keys (see [Online multiplayer](#online-multiplayer)).

---

## How to play

- **1v1 on a court.** Each fighter stays on their own baseline and moves only left and right.
- **60-second matches** after a 3-2-1 countdown. Every warrior has 100 HP.
- **Winning:** knock the other fighter out, or have more HP when time runs out. Equal HP is a draw.
- **Skills:** every warrior has a **Q** (basic throw), a **W** (skill) and an **E** (ultimate), and some have a passive on top. Cat has no W skill, so in Classic mode Cat's W is a second throw.

### Gameplay modes

Pick the mode with the **Auto / Classic** toggle on the main menu. Online, the host's choice applies to both players.

| Mode | Engine id | You control | Everything else |
|---|---|---|---|
| **Auto** | `standard` | Movement and E (ultimate) | Q throws itself on its cooldown; W casts itself |
| **Classic** | `classic` | Movement, Q, W and E | Nothing automatic |

### Match types

| Menu | Match type | Notes |
|---|---|---|
| Solo → **Player vs AI** | `solo` | Fight the bot on **Chill**, **Normal**, **Sweaty** or **Perfect** (no human limits) |
| Solo → **AI vs AI** | `aivai` | Watch two bots fight |
| PvP → **Local** | `local2p` | Two players on one keyboard, or face to face on one touch screen ("Tabletop 2P") |
| PvP → **Online** | `online` | Quick Match or a private room code |

### Controls

The game picks the controls by itself. Touch screens and windows narrower than 640 px get on-screen touch buttons, and everything else uses the keyboard (`detectDefaultControlMode` in `src/game/input.ts`).

| Action | Solo & Online | Local P1 | Local P2 |
|---|---|---|---|
| Move | `A` / `D` or `←` / `→` | `A` / `D` | `←` / `→` |
| Q (Classic only) | `Q` | `Q` | `I` |
| W (Classic only) | `W` | `W` | `O` |
| Ultimate (E) | Auto: `Space`, `E`, `W` or `↑` · Classic: `E` or `Space` | `E` | `P` |
| Taunt | `R` or `T` | `R` | `U` |

---

## Warriors

Every warrior runs at the same base speed (8.0). **Speed** says how mobile the kit plays: leaps and speed bursts make a warrior faster, while self-slows, roots and growing bigger make one slower.

| Warrior | Role | Speed | Q | W | E (ultimate) |
|---|---|---|---|---|---|
| 🐱 **Cat** | Brawler | Fast | Hairball | Yarnball | Cat Leap |
| ☀️ **Sun** | Zoner | Slow | Solar Orb | Solar Wind | Sunray |
| 🐙 **Hentopius** | Control | Medium | Ink | Flick | Tentacle Slap |
| ⚡ **Fastboy** | Skirmisher | Very fast | Dash Ball | Quick Step | Speed of Sound |
| 🐗 **Boar** | Tank | Slow | Mud Throw | Iron Hide | Rage |
| 😈 **Demzo** | Zoner | Slow | Ember Toss | Soul Siphon | Hellfire Firestorm |
| ⚔️ **God's Knight** | Control | Medium | Sacred Sword | Divine Aegis | God's Hand |
| 🧙 **Witch** | Summoner | Medium | Hex Bolt | Summon Mr. Eyeball | Cursed Ritual Circle |
| 💀 **Skelly Belly** | Summoner, Defender | Medium | Skeleton Ball | Bone Wall | Requiem *(toggle)* |

Passives:

- **Double Paw** (Cat): throws two yarn balls per cycle.
- **Permanent Ink** (Hentopius): ink stacks never wear off, and each stack adds +1 damage to every hit on the inked fighter and slows them 10% (up to 50%).
- **Mr. Eyeball Guard** (Witch): each Mr. Eyeball absorbs the first basic attack that touches it.
- **Skull Markers & Heaven Ascension** (Skelly Belly): a skeleton swings twice at most, then crumbles. Its first death (a hit, or that last swing) leaves a skull marker that Requiem can raise once: the raised skeleton hunts its target down and never walks off, and when it dies it flies to heaven. A skeleton that walks off the enemy baseline, or loses its target (a Cat Leap, an escape), flies to heaven too and leaves no skull. At most 10 skulls lie on the field: one more and the skull nearest his own baseline flies to heaven.

Where things live:

- Each warrior's kit: `src/engine/warriors/<warrior>.ts`
- The roster and which warriors are playable: `src/engine/warriors/registry.ts`
- Each warrior's tuning numbers (cooldowns, damage, speeds, durations): [`src/engine/warriors/constants/<warrior>_skills.ts`](src/engine/warriors/constants/), one file per warrior
- Rules every warrior shares (match length, countdown, taunts, slows, Winion absorption): [`src/engine/constants.ts`](src/engine/constants.ts)
- Menu text (taglines, roles, skill blurbs): `src/game/warriorMeta.ts`

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload at http://localhost:5173 |
| `npm run build` | Type-check (`tsc -b`) and build the site into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run lint` | Lint with oxlint |
| `npm run sim` | Play AI vs AI matches in the terminal and print balance stats: every warrior fights every other warrior 10 times on each difficulty of each mode. Add `--standard` or `--classic` for one game mode only, or `-- -n 100` for 100 games per matchup. `--2v2` plays a 2v2 round robin instead: every duo against every other duo, 5 games each. See **[AI simulation](docs/ai-simulation.md)**. |
| `npm run train` | Retrain the AI: one network per warrior, each copying the scripted AI at its best (about 5 minutes). Run it after changing a mechanic or the scripted AI. See **[AI training](docs/ai-training.md)**. |
| `npm run train:best` | Retrain and keep each warrior's new network only when paired matches verify an improvement. Add `--dry-run` to preview without replacing weights. See **[AI training](docs/ai-training.md)**. |
| `npm run skills` | Score every skill: what it does per game (damage, hit rate, shots stopped, HP soaked or healed, stun) and how many points of win rate it is worth. See **[Measuring each skill](#measuring-each-skill)**. |
| `npm run train:2v2` | Train the 2v2 AI: each warrior's network fine-tuned on 2v2 matches, written to its own file that only 2v2 matches read (a few minutes). See **[2v2 AI](docs/ai-2v2.md)**. |
| `npm run skills:2v2` | The 2v2 balance and skill report: every duo against every other duo, with duo, warrior and skill tables per mode and difficulty. The full default run takes about 3 hours; `npm run skills:2v2 -- --no-ablation` (no POINTS) takes about 15 minutes. See **[2v2 AI](docs/ai-2v2.md)**. |
| `npm run cap:sync` | Build, then copy the site into the Android project |
| `npm run cap:open` | Open the Android project in Android Studio |

---

## Online multiplayer

Online play uses **Supabase Realtime** (Broadcast + Presence). There are no database tables and no game server to run.

1. Copy `.env.example` to `.env.local`. `.env.local` is git-ignored.
2. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or `VITE_SUPABASE_PUBLISHABLE_KEY`) from Supabase Dashboard → Project Settings → API.
3. Restart `npm run dev`.

Without those keys, Online falls back to a **same-browser mode**: two tabs of the same browser can play each other, which is handy for testing.

| URL parameter | Effect |
|---|---|
| `?net=local` | Force the same-browser mode even when Supabase is set up |
| `?netlag=80` | Add 80 ms of one-way delay in same-browser mode (about a 160 ms ping) to test the netcode under latency |

**How a match syncs:** the host (team 0) runs the real simulation and streams snapshots 25 times a second. The guest (team 1) sends its inputs and predicts locally between snapshots. The code is in `src/net/`.

---

## Android app

The Android app is a [Capacitor](https://capacitorjs.com/) wrapper around the built site (app id `com.dodgeballwarriors.game`). You need Android Studio with an Android SDK.

```bash
npm run cap:sync   # build the site and copy it into android/
npm run cap:open   # open android/ in Android Studio, then run or build from there
```

Run `cap:sync` again after every change you want on the phone.

---

## Project structure

```
src/
  engine/          Game rules in plain TypeScript: no React, Three.js or browser APIs
    simulation.ts    GameSimulation: one fixed 1/60 s step from two players' inputs
    ai.ts            The bot's entry point, and the scripted AI (the teacher, and the fallback)
    ai/              The trained AI: what it sees, the networks + difficulty model, the weights
    constants.ts     Shared rules only: match timing, taunts, slows, Winion absorption
    types.ts         Shared state, input and event types
    warriors/        One file per warrior kit, plus the registry
      constants/       One tuning file per warrior (cooldowns, damage, speeds...)
  game/            Session loop, keyboard/touch input, settings, version, menu metadata
  scene/           3D rendering (React Three Fiber): court, fighters, projectiles, effects
    warriors/        One 3D rig per warrior
  ui/              React menus and HUD: main menu, warrior select, HUD, end screen, lobby
  net/             Online play: Supabase and same-browser transports, protocol, prediction
  audio/           Sound effect list and sound manager
scripts/           Terminal tools: the AI simulator, the skill report and the AI trainer
docs/              Detailed guides for parts of the project
public/            Images and sound files
android/           Capacitor Android project
project.json       A Scratch 3 project file, kept for reference (the build doesn't use it)
```

---

## How the code fits together

The **engine** is the single source of truth. `GameSimulation.stepWithInputs(inputs)` advances the match by one 1/60-second tick from two `PlayerInput`s, and it gives the same result every time for the same inputs.

Everything else either feeds it inputs or reads its state:

- **Inputs come from** the keyboard and touch (`src/game/input.ts`), the AI (`computeAiInput` in `src/engine/ai.ts`), or the network (`src/net/`).
- **State is read by** the 3D scene (`src/scene/`) and the HUD (`src/ui/`). Audio and effects react to the events the simulation emits each tick (hits, throws, KOs...).
- `src/game/session.ts` runs the fixed-step loop that ties these together.

Because the engine doesn't depend on the browser, the same code runs the game, the online host, and the terminal simulator.

---

## Balancing workflow

1. Change numbers in the warrior's tuning file, `src/engine/warriors/constants/<warrior>_skills.ts` (for example [`cat_skills.ts`](src/engine/warriors/constants/cat_skills.ts)). Each skill lists its cooldown first, then the rest. Rules every warrior shares are in [`src/engine/constants.ts`](src/engine/constants.ts).
2. Run `npm run sim` before and after the change (and `npm run skills` to see which skill moved). The same seed plays the same matches, so differences come from your change. The report breaks results down by mode (Auto, Classic), by difficulty, and by matchup. See [AI simulation](docs/ai-simulation.md) for how to read it. After a new mechanic (not just new numbers), run `npm run train` first so the AI learns to play it.
3. Play-test the change in the game.
4. Bump the version (see below).

---

## Training the AI yourself

The game's AI is one small neural network per warrior, trained to copy the scripted AI (`src/engine/ai.ts`) at its best. Retrain after you change a mechanic, add a skill or warrior, or change the scripted AI. Small number tweaks usually don't need it.

**1. Train** (about 5 minutes on a 16-core PC; it uses every core but one):

```bash
npm run train
```

This writes `src/engine/ai/trainedWeights.json`, which the game loads on the next dev-server reload or build.

To keep the current weights unless a new run proves stronger in paired matches, use `npm run train:best` instead. It makes a separate decision for each warrior; add `--dry-run` to preview the selections without installing them. This selects by match performance, while the table below measures how closely each network copies the teacher.

**2. Check how well the networks copied the teacher.** The run ends with a table. Watch the last two columns, `AUTO` and `CLASSIC`: each shows the teacher's win rate, then the network's (`64% → 60%`). Close numbers mean a good copy. Yellow means more than 10 points off, red more than 20.

**3. Benchmark it** against every warrior on every difficulty:

```bash
npm run sim
```

**Optional: try a few seeds and keep the most faithful one.** Each run copies some warriors a little better than others, so two runs can differ by about 5 points per warrior in `npm run sim`. Train into separate files, compare their tables, then copy the best one into place:

```bash
npm run train -- -s 1 --out weights-s1.json
npm run train -- -s 2 --out weights-s2.json
npm run train -- -s 3 --out weights-s3.json
cp weights-s2.json src/engine/ai/trainedWeights.json   # the seed whose AUTO / CLASSIC columns were closest
npm run sim
```

Pick by how closely the networks copy the teacher, not by which run looks most balanced.

| Command | What it does |
|---|---|
| `npm run train` | Full training run (about 5 minutes) |
| `npm run train -- -r 2 -c 0` | Quick test run (about 1 minute; skips the fidelity table) |
| `npm run train -- -s 2` | Same training with another seed |
| `npm run train -- --out <file>` | Write the weights somewhere else instead of the game's file |
| `npm run train -- -t 8` | Use 8 CPU threads |
| `npm run train -- --help` | Every option |

Everything else (how it works, the difficulty model, every option) is in **[AI training](docs/ai-training.md)**.

---

## Measuring each skill

`npm run skills` scores every Q, W and E. It plays the same AI vs AI matches as `npm run sim`, then plays each one again with one skill of one fighter switched off.

```bash
npm run skills
```

For each game mode it prints three tables (basic attacks, defenses and utility, ultimates) for every difficulty on its own (Chill, Normal, Sweaty, Perfect: every column, POINTS included), then the same three tables for all difficulties together, every skill's points by difficulty, and every blocking skill's BLKS/G by difficulty. Under them, the DIAGNOSTICS tables break the multi-part skills down by difficulty: Sun's orbs, Skelly Belly's balls, Skeletons and skulls, Demzo's stacks and Firestorm, God's Knight's sword with and without God's Hand, Witch's damage in and out of Ritual, Boar's armor and Rage, and what Flick and Cat Leap lead to. `--help` explains each column. The full run (both modes, every difficulty) takes about 4 minutes with the trained AI; one slice is much quicker:

| Command | What it does |
|---|---|
| `npm run skills` | Every mode and difficulty, 10 games per matchup |
| `npm run skills -- --standard -d perfect` | Auto on Perfect only (under a minute) |
| `npm run skills -- --no-worth` | Per-game numbers only, no replays (about 6 times faster) |
| `npm run skills -- --subskills` | Also the SUB-MECHANIC POINTS: what each part of a multi-part skill is worth, with that part alone switched off (Sun's four kinds of Sunray and orb damage, a Skeleton Ball's hit, Skeletons and skulls...). Takes almost twice as long; every other table stays the same |
| `npm run skills -- --subskills=sun,demzo` | The same for the listed warriors only |
| `npm run skills -- -w cat,boar -n 30` | Fewer warriors, more games |
| `npm run skills -- --json skills.json` | Also write every number to a file |
| `npm run skills -- --help` | Every option and column |

An excerpt (Auto, all four difficulties together; your numbers will differ):

```
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto × chill, normal, sweaty, perfect = 1,120 matches + 6,440 replays with one skill switched off

  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 280 games per warrior

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G     BLKS/G  HP/G
  Witch         Summon Mr. Eyeball     +40  4        53% → 13%    13.6   11.9      0.9   11%       ·       11.3     ·
  Fastboy       Quick Step             +28  3        58% → 30%     4.2    3.6      0.8    8%       ·        4.2     ·
  Demzo         Soul Siphon            +18  3        47% → 29%     6.3      ·        ·     ·       ·        6.3  31.6
```

Mr. Eyeball is worth 40 points here: Witch wins 53% of her games with every skill and 13% of the same games with Mr. Eyeball switched off.

How to read a row:

- **POINTS:** the warrior's win rate with every skill minus its win rate with this one switched off, over the same matches. `+40` means the warrior wins 40 points less often without it. Around `0` means the skill adds nothing as the AI plays it; below `0` means the warrior wins more without it.
- **±:** one standard error. Treat two skills as different only when their gap is bigger than about twice this. More games (`-n`) shrink it.
- **USES/G, DMG/G, DMG/USE, HIT%:** shots or casts per game, damage per game and per use, and the share of shots (or casts) that hit.
- **CC S/G, BLKS/G, HP/G:** seconds of stun or slow on the opponent, blocks (enemy shots or beams it stopped: parried, flicked, burned up, eaten, absorbed by a Winion or a Bone Wall, leapt over), and HP it kept its own warrior (armor and shield soak plus healing, minus HP paid to cast).

A switched-off Q also stops what rides on it in Auto: Speed of Sound bolts and raging boulders are Q throws. The AI still plays as if the skill were there, so POINTS measures how much the warrior leans on the skill as it plays today.

---

## Versioning

The version lives in [`src/game/version.ts`](src/game/version.ts) and shows in the menu corner as `vX.Y.Z`.

| Part | Bump it for | Resets |
|---|---|---|
| **X** (major) | New game modes or core system overhauls | Y and Z |
| **Y** (rework) | New warriors, kit reworks, major UI overhauls | Z |
| **Z** (patch) | Balance tweaks, small AI changes, bug fixes | |

Update `PATCH_TITLE` on X and Y releases.

---

## Docs

Detailed guides for parts of the project live in [`docs/`](docs/):

| Guide | What it covers |
|---|---|
| [AI simulation](docs/ai-simulation.md) | `npm run sim`: every option, how to read the report, how far to trust the numbers, the 2v2 round robin (`--2v2`), how it works, JSON output |
| [AI training](docs/ai-training.md) | `npm run train`: how the trained AI works, why it plays every warrior equally well, the difficulty model, how to read the training report |
| [2v2 AI](docs/ai-2v2.md) | `npm run train:2v2` and `npm run skills:2v2`: how a 2v2 AI plays, the shared-buff rule (shared benefit = shared cost), training the 2v2 networks, reading the 2v2 report |
