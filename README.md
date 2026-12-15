# Dodge Ball Warriors

A 3D, one-on-one dodgeball brawler for the browser and Android. Pick a warrior, strafe along your baseline, dodge what's thrown at you, and out-throw your rival before the 60-second clock runs out.

Built with React, Three.js (React Three Fiber) and TypeScript on Vite. Online matches run over Supabase Realtime, and the Android app is packaged with Capacitor.

**Current version:** v1.7.2 — *Better Menu* (see [Versioning](#versioning))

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

Pick the mode with the **Auto / Classic** toggle on the main menu or on Warrior Select.

| Mode | Engine id | You control | Everything else |
|---|---|---|---|
| **Auto** | `standard` | Movement and E (ultimate) | Q throws itself on its cooldown; W casts itself |
| **Classic** | `classic` | Movement, Q, W and E | Nothing automatic |

### Match types

| Menu | Match type | Notes |
|---|---|---|
| Solo → **Player vs AI** | `solo` | Fight the bot on **Chill**, **Normal** or **Sweaty** |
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

| Warrior | Role | Speed | Q | W | E (ultimate) |
|---|---|---|---|---|---|
| 🐱 **Cat** | Brawler | Fast | Hairball | Yarnball *(Classic only)* | Cat Leap |
| ☀️ **Sun** | Zoner | Medium | Solar Orb | Solar Wind | Sunray |
| 🐙 **Hentopius** | Control | Fast | Ink | Flick | Tentacle Slap |
| ⚡ **Fastboy** | Skirmisher | Very fast | Dash Ball | Homing Ball | Speed of Sound |
| 🐗 **Boar** | Tank | Slow | Mud Throw | Iron Hide | Rage |
| 😈 **Demzo** | Zoner | Medium | Ember Toss | Soul Siphon | Hellfire Firestorm |
| ⚔️ **God's Knight** | Control | Medium | Sacred Sword | Divine Aegis | God's Hand |
| 🧙 **Witch** | Summoner | Medium | Hex Bolt | Summon Mr. Eyeball | Ritual |

Passives:

- **Double Paw** (Cat): throws two yarn balls per cycle.
- **Permanent Ink** (Hentopius): ink stacks never wear off, and each stack adds +1 damage to every hit on the inked fighter and slows them 10% (up to 50%).
- **Mr. Eyeball Guard** (Witch): each Mr. Eyeball absorbs the first basic attack that touches it.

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
| `npm run sim` | Play AI vs AI matches in the terminal and print balance stats: every warrior fights every other warrior 10 times on each difficulty of each mode. Add `--standard` or `--classic` for one game mode only, or `-- -n 100` for 100 games per matchup. See **[AI simulation](docs/ai-simulation.md)**. |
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
    ai.ts            The bot: reads the game state and returns an input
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
scripts/           Terminal tools (the AI simulator)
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
2. Run `npm run sim` before and after the change. The same seed plays the same matches, so differences come from your change. The report breaks results down by mode (Auto, Classic), by difficulty, and by matchup. See [AI simulation](docs/ai-simulation.md) for how to read it.
3. Play-test the change in the game.
4. Bump the version (see below).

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
| [AI simulation](docs/ai-simulation.md) | `npm run sim`: every option, how to read the report, how far to trust the numbers, how it works, JSON output |
