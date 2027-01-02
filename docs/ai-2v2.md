# 2v2 AI

In a 2v2, each AI fighter plays the 1v1 AI on its own view of the match, with team play on top. Three scripts go with it:

- `npm run train:2v2` trains a 2v2 network for each warrior. The game uses these networks only in 2v2 matches.
- `npm run skills:2v2` measures every duo, warrior and skill in 2v2. It is the 2v2 counterpart of `npm run skills`.
- `npm run sim -- --2v2` plays a 2v2 round robin, every duo against every other duo with no warrior in common, and prints duo and warrior win rates. It is lighter than the report: no skill replays. See [AI simulation](ai-simulation.md#2v2).

None of it can change a 1v1. A 1v1 never reads the 2v2 networks or runs team play. `npm test` replays 1v1 matches with and without a 2v2 weights file and checks that they are bit-identical.

[← Back to the main README](../README.md) · [AI training](ai-training.md) · [AI simulation](ai-simulation.md)

---

## Quick start

```bash
npm run train:2v2                    # writes src/engine/ai/trainedWeights2v2.json (a few minutes on 16 cores)
npm run skills:2v2 -- --no-ablation  # every duo against every other duo (about 15 minutes)
```

Until you train, `trainedWeights2v2.json` is empty. Every warrior then plays its 1v1 network in a 2v2, with team play on top.

---

## Shared benefit = shared cost

In a 2v2, a teammate who benefits from a buff pays a share of what its source pays. The share is sized by how much of the benefit they get. That cost can knock its payer out only if the source's own 1v1 cost can.

One skill shares a buff today: the Witch's **Cursed Ritual Circle** (E).

| Who | Gets, standing in her circle | Pays |
|---|---|---|
| The Witch | Q, W and auto-attack cooldowns tick at 1 / `WITCH_RITUAL_COOLDOWN_MULT` | `WITCH_RITUAL_DRAIN_HP` at `WITCH_RITUAL_FIRST_TICK_SEC` after every step in, then every `WITCH_RITUAL_DRAIN_SEC` inside, never below 1 HP (her 1v1 rule, unchanged) |
| Her living teammate | The same speed-up | The same drain, never below 1 HP |

With today's numbers, both of them get cooldowns at double speed for 2 HP at 0.5 s and 2 more every 1.5 s after that.

The teammate's drain runs on its own clock (`witchAllyDrainTimer`). It counts only while they stand inside the circle, restarts with each new circle, and is never more than the first ritual tick away when they step in (`witchRitualEntryClock`). One circle applies at a time, so circles never stack. A Witch standing in her own circle pays only her own drain.

Players see the teammate's drain as the same "🩸 -2 HP" popup over that teammate. Each drain is an `hp_cost` event with `slot` (who paid) and `sourceSlot` (whose circle). The 2v2 report shows these events as ALLY COST.

Physical cover is not a buff. A Winion, Bone Wall or Mr. Eyeball blocks for a teammate exactly as it would for anyone standing there, and its owner pays only the cooldown.

### Adding a shared buff

The "2v2 shared buffs" suite in `npm test` checks every engine change against this rule:

1. Every `teammateOf(`, `shotStrictlyAtTeammate(` and `addModifier(` call in `src/engine` needs a `// team-aware:` tag, on the same line or up to 3 lines above it. The tag is one of:
   - `accessor`: the lookup itself.
   - `scoping`: the call only decides who a skill acts on.
   - `shared-buff:<id>`: the call hands a benefit to a teammate.
2. Register each shared buff in `SHARED_TEAM_BUFFS` (`src/engine/teamBuffs.ts`), with what the teammate gets, what the source pays and what the teammate pays.
3. Charge the teammate in the engine, the way `payRitualShare` does in `src/engine/simulation.ts`, and emit `hp_cost` with `slot` and `sourceSlot`.
4. Write a 2v2 suite that proves both sides pay, and add it to the `suites` map in `verifyTeamSharedBuffAudit` (`scripts/verify-team-play.ts`).
5. Teach `scripts/report-2v2.ts` to credit the buff. Its ALLY BUFF and ALLY COST columns know only the Ritual today: they measure its cooldown speed-up and read `hp_cost` events labeled `RITUAL`.

The suite fails in any of these cases:
- a call with no tag;
- a tag with no registry entry;
- a registry entry with no tagged call;
- a registry entry with no suite.

---

## 2v2 rules

### Ink in a 2v2

Ink works exactly as in a 1v1: every Ink stack makes every hit an enemy lands on the inked fighter deal +1, with no time limit. In a 2v2 that includes Hentopius's teammate.

- **Every enemy hit counts, each hit and each tick.** That covers Hentopius's own hits (globs, balls, Tentacle Slap, a burn he flicked back), his teammate's, and their summons' and hazards' (Winion eyeballs, Tangled Yarn, Hellfire Firestorm and its burns, Sunray, Boar Brawl and so on). On a fighter with 5 stacks, every Hellfire Firestorm tick deals +5.
- **No timer.** Stacks never wear off (max 10), as in a 1v1. One glob over both enemies inks each of them.
- **Never amplified:** a hit from the inked fighter's own side or from itself, and HP a fighter pays for its own skills (the Ritual drain, a teammate's share of it).
- **Bone Walls** take +1 per stack from every hit, as in a 1v1.
- **Not a shared buff.** Ink is a debuff on the enemy, and Hentopius pays only his cooldown for it, so there's no cost to share.

The rule lives in `inkedHitDamage` in `src/engine/simulation.ts`, one rule for both formats. Every hit passes through it: `dealDamage`, plus the Boar Brawl, which deals its damage directly. HP costs never do.

### One warrior a team

A team never fields the same warrior twice. Each layer enforces it:

- **The engine.** `GameSimulation` throws on such a lineup, when it is built and on `reset`. A refused reset leaves the match as it was.
- **The warrior select.** The slot being picked can't take its teammate's warrior: that tile is greyed out. A Random slot never rolls its teammate's warrior. Picking the warrior a Random teammate rolled makes that teammate roll again. A lineup saved before this rule is repaired when it loads.
- **The scripts.** `npm run sim -- --team-a cat,cat` is refused, and `--duo` in `skills:2v2` takes two different warriors. The report, the trainer and `npm run sim -- --2v2` only build duos of two different warriors.

Across teams:

- **One warrior on both teams is fine**, for example Cat + Boar against Cat + Witch.
- **The same duo on both sides (a mirror) plays only where it is asked for:** picked by hand in the warrior select, named with `--team-a` / `--team-b`, or with `skills:2v2 --mirrors` or `sim -- --2v2 --mirrors`.
- **Random rolls avoid mirrors** whenever another pick exists. The trainer never draws one.

`validateTeamLineup`, `isDuoMirror`, `rollTeamSlotWarrior` and `repairTeamLineup` in `src/engine/teams.ts` hold these rules.

---

## How a 2v2 AI plays

Each AI slot runs three steps every tick (`computeSlotAiInput` in `src/engine/ai/teamView.ts`):

1. **Its view** (`teamAiView`): the match as a 1v1 seen by this fighter. The view holds the fighter itself, the one enemy it plays, every enemy shot, its teammate's Winions and Bone Walls as cover, and the 2v2 court (20% wider). A God's Knight's view also names the enemy his God's Hand would lock onto (`handLock`): always the closest one, whichever enemy he is playing, and whether a teammate's Requiem would speed up its fall.
2. **The 1v1 AI on that view**: the warrior's 2v2 network if `trainedWeights2v2.json` has one, else its 1v1 network, else the scripted AI.
3. **Team play** (`src/engine/ai/teamTactics.ts`): changes only where the fighter walks, and only on calm footing (no enemy attack near it). When to cast, and what, stays the 1v1 AI's call.

**Which enemy it plays** (`pickFoe` in `teamView.ts`):

1. A Demzo gulping a Sun's beam and that Sun always play each other.
2. Otherwise, an enemy whose own attack is on this fighter right now: a Sunray beam on its body, a raging Boar's mud or a Speed of Sound barrage aimed at it, or a Yarn Patch under it. Playing that enemy lets the 1v1 AI read the attack and get out of it.
3. Otherwise, the best `teamFoeScore`: the nearest enemy, pulled toward a nearly KO'd one and a pinned one (focus fire).
4. It stays on its current enemy unless another one scores `AI_TARGET_SWITCH_MARGIN` better.

**Team play by difficulty** (`TEAM_TUNING`):

| | Chill | Normal | Sweaty, Perfect |
|---|---|---|---|
| Focus fire | None: the nearest enemy | Half pull | Full pull |
| Ritual in and out, spacing, 1v2 lanes | No | Yes | Yes |
| Skips the Ritual when a tick buys too little (`ritualStillPays`) | No | No | Yes |
| Wide shots lined up on both enemies (Sunray, Ink, Hellfire) | No | No | Yes |

On calm footing, team play walks the fighter to the first of these that applies:

1. Steer a Sunray so that one beam catches both enemies.
2. Stand inside its teammate Witch's circle while at least `RITUAL_MIN_COOLDOWN_SEC` of Q and W cooldowns are still running and its HP can pay the drain. Step out below `RITUAL_LEAVE_HP_FRAC` of max HP.
3. Line an Ink glob or the Hellfire fan up on both enemies when they bunch up.
4. Stay `TEAM_SPREAD` (one body) away from its teammate, so they never stand inside each other. If one of them stands a step ahead, as a Boar with Iron Hide on does, both stay where they are: a ball over both stops on the one in front.
5. Alone against two, stay out of the second enemy's lane.

**Reactive Ws.** These are engine rules, so they apply to players too:
- An armed Quick Step, Flick, Soul Siphon, Solar Wind or Divine Aegis is never spent on a shot flying strictly at its teammate.
- Quick Step, Flick and Soul Siphon also ignore a plain shot that their own team's Mr. Eyeball or Bone Wall stops first.
- A shot that might still get through counts as a threat.
- A shot that reaches an armed Quick Step still sets it off on contact.

---

## Training the 2v2 networks

```bash
npm run train:2v2
```

This writes `src/engine/ai/trainedWeights2v2.json`. The game loads it at launch, as its own chunk next to the 1v1 weights, and plays it only in 2v2 matches.

**How it trains.** Each warrior's 1v1 network is fine-tuned on 2v2 matches with the 1v1 trainer's DAgger. The teacher (the scripted AI at its best), the labels, the loss, the network size and the code (`scripts/train-ai.ts`) are all the same as for 1v1. Each frame a fighter gets into is labeled with what the teacher would do on that fighter's own 2v2 view. The run has two phases:

- **Rounds** (`-r`, default 4): every duo plays.
  - In each draw, the duos are shuffled and paired into lineups, each duo once. There are 4 draws per mode per round by default (`-g`). With 9 warriors that's 36 duos, so 18 matches a draw.
  - Each slot is played by one of three: the networks so far (on Perfect half the time, on the other difficulties the rest of the time), the teacher, or the scripted AI.
  - After each round, every network retrains on all its frames so far.
- **Check** (`-c`, default 2 draws per mode): each team, played by its 2v2 networks on Perfect, plays twice. Once against the teacher's team, and once against the other duo played by the 1v1 networks.

With the defaults, a run plays 576 training matches and 360 check matches.

**Reading the report.** The run ends with one row per warrior:

| Column | Meaning |
|---|---|
| FRAMES | 2v2 frames the network trained on |
| STICK, E, Q, W, IDLE | Share of frames where the network moves within one notch of the teacher, presses the same button, or presses nothing when the teacher presses nothing. Only counts the 1 in 20 matches it never trained on |
| AUTO, CLASSIC | Its teams' win rate against the teacher's team over the same games, written as played by the teacher → played by the 2v2 networks. Close numbers mean a good copy. Yellow means more than 10 points off, red more than 20. |
| VS 1V1 AUTO, VS 1V1 CLASSIC | Its teams, played by the 2v2 networks, against the other duo played by the 1v1 networks, all on Perfect. Above 50% means the 2v2 networks play a 2v2 better. |

**Picking a seed.** As with `npm run train`, two seeds can differ by a few points per warrior. Train a few seeds into separate files, then keep the one whose AUTO and CLASSIC columns are closest. Don't pick the one that looks most balanced.

```bash
npm run train:2v2 -- -s 1 --out w2v2-s1.json
npm run train:2v2 -- -s 2 --out w2v2-s2.json
cp w2v2-s2.json src/engine/ai/trainedWeights2v2.json   # the seed that copied the teacher best
npm run skills:2v2 -- --no-ablation
```

**When to retrain:**
- after `npm run train` (the 2v2 networks start from the 1v1 ones);
- after a mechanic change;
- after changing what a fighter sees (`src/engine/ai/observation.ts`, `src/engine/ai/teamView.ts`).

If the file was trained for an older observation, the game ignores it, prints a console note, and every warrior plays its 1v1 network until you retrain. A warrior with no entry in the file also plays its 1v1 network in a 2v2.

| Command | What it does |
|---|---|
| `npm run train:2v2` | Full run (a few minutes on 16 cores) |
| `npm run train:2v2 -- -r 1 -g 1 -c 0` | Quick test run (skips the check) |
| `npm run train:2v2 -- -w cat,boar,witch` | Train on duos of these warriors only (at least 3). Only their networks change: the file keeps the others. |
| `npm run train:2v2 -- --init 2v2` | Carry on from the networks already in the file |
| `npm run train:2v2 -- --out <file>` | Write the weights somewhere else |
| `npm run train:2v2 -- --help` | Every option |

---

## The 2v2 report

```bash
npm run skills:2v2
```

The report plays every duo against every other duo with the game's 2v2 AI. It then replays each match once per fighter and skill, with that one skill switched off. This gives the POINTS column, the same way `npm run skills` does for 1v1.

**What it plays.**
- Every pair of two different duos, once: 9 warriors make 36 duos and 630 lineups.
- Duos may share a warrior (Cat + Boar against Cat + Witch), so the same warrior can be on both sides. `--disjoint` keeps only the 378 lineups whose duos share no warrior. `--mirrors` adds each duo against itself (36 more).
- Each lineup plays `-n` games (default 2) on each difficulty of each mode.
- Sides swap every game, and teammates on both teams swap places every other pair of games. So `-n 4` plays each duo on both sides in both of its teammate orders.

**Same seed, same report.** Every match is seeded from `--seed` and its lineup alone, through the engine's own RNG (`state.rngState`). The same command prints the same report on any thread count.

**How long it takes.** About 11 matches a second on a 16-core PC: all 9 warriors on Auto and Perfect played 630 matches in 58 seconds. The ablation plays 13 matches for every match in the tables: the match itself, plus one replay for each of its 4 fighters' 3 skills.

| Command | Matches | Time on 16 cores |
|---|---|---|
| `npm run skills:2v2` (defaults) | 10,080 + 120,960 replays | about 3 hours |
| `npm run skills:2v2 -- --no-ablation` | 10,080 | about 15 minutes |
| `npm run skills:2v2 -- --mode auto --diff perfect` | 1,260 + 15,120 replays | about 25 minutes |
| `npm run skills:2v2 -- --mode auto --diff perfect --no-ablation` | 1,260 | about 2 minutes |
| `npm run skills:2v2 -- --duo witch,boar --diff perfect` | 140 + 1,680 replays | about 3 minutes |

All times but the 58-second one are scaled from it. Chill and Classic matches can run longer.

**Reading it.** For each mode and difficulty the report prints three tables. With more than one difficulty it then prints them for all difficulties together, followed by DUO WIN%, POINTS and BLKS/G by difficulty.

The DUOS table:

| Column | Meaning |
|---|---|
| WIN%, ± | Win rate (a draw counts as half a win) and one standard error |
| GAMES | Games the duo played |
| HP LEFT | The duo's HP at the end, as a share of its max HP |
| TIME | Average match length |
| SYNERGY | The duo's WIN% minus the average of its two warriors' WIN%. Above 0 means the pair does better together than its warriors do on average. |

The WARRIORS table counts every duo a warrior played in. Its columns are:
- WIN%;
- damage per game;
- enemy KOs per game, credited to the last enemy that hit the fighter;
- SURVIVE%, the share of games the warrior was still standing at the end.

The SKILLS tables have the same columns as `npm run skills`: POINTS, USES/G, DMG/G, DMG/USE, HIT%, CC S/G, BLKS/G and HP/G (see [Measuring each skill](../README.md#measuring-each-skill)). They add three more:

| Column | Meaning |
|---|---|
| DBL/G | Shots or casts per game that damaged both enemies |
| ALLY BUFF/G | Cooldown seconds per game a shared buff gave the teammate (today only the Witch's Ritual Circle) |
| ALLY COST/G | HP per game the teammate paid for it |

The report wraps the engine's own methods while each match plays; it never copies engine logic. Damage is credited to the fighter and skill that dealt it, and the credited total matches the engine's own `damageDealt`. Skills are switched off per fighter, so when the same warrior is on both sides, only one of them loses the skill.

Here is an excerpt from Auto, Perfect, 630 matches with `--no-ablation`. It ran before any 2v2 training, so the 1v1 networks played. Your numbers will differ.

```
  DUO                          WIN%  ±  GAMES  HP LEFT  TIME  SYNERGY
  Hentopius + Witch             80%  7     35      26%   40s      +20
  Demzo + Witch                 77%  7     35      37%   46s      +19
  ...
  Boar + God's Knight           24%  7     35      18%   52s      -15

  ULTIMATES (E)
  WARRIOR       SKILL               USES/G  ...  DBL/G  ALLY BUFF/G  ALLY COST/G
  Sun           Sunray                 3.8  ...   0.72            ·            ·
  Witch         Ritual                 5.9  ...      ·          9.2          8.1
```

In this run, the Witch's teammate got 9.2 seconds of cooldown back per game from her circles and paid 8.1 HP for it. Sunray damaged both enemies 0.72 times per game, out of 3.8 casts.

| Command | What it does |
|---|---|
| `npm run skills:2v2 -- -n 4` | 4 games per lineup (each duo on both sides, in both teammate orders) |
| `npm run skills:2v2 -- --mode classic` | Classic only (`auto`, `classic` or `both`) |
| `npm run skills:2v2 -- --diff sweaty,perfect` | Only these difficulties |
| `npm run skills:2v2 -- -w cat,boar,witch,demzo` | Duos from these warriors only (at least 3) |
| `npm run skills:2v2 -- --duo witch,boar` | That duo against every other duo |
| `npm run skills:2v2 -- --top 10` | Only the best 10 duos of each leaderboard |
| `npm run skills:2v2 -- --ai scripted` | The scripted AI instead of the networks |
| `npm run skills:2v2 -- --json 2v2.json` | Also write every number to a file |
| `npm run skills:2v2 -- --help` | Every option and column |

---

## Files

| File | What it is |
|---|---|
| `src/engine/teamBuffs.ts` | The shared-buff registry and the Ritual's cost share |
| `src/engine/teams.ts` | Slots and teams, and the lineup rules (`validateTeamLineup`, `rollTeamSlotWarrior`, `repairTeamLineup`) |
| `src/engine/ai/teamView.ts` | Each slot's view, the foe pick, and the 2v2 AI entry point (`computeSlotAiInput`) |
| `src/engine/ai/teamTactics.ts` | Team play and its tuning per difficulty |
| `src/engine/ai/trainedWeights2v2.json` | The 2v2 networks (`npm run train:2v2`) |
| `src/engine/ai/policyNet.ts` | Loads both weights files. `netForState` picks the 2v2 network in a 2v2. |
| `scripts/train-ai-2v2.ts` | The 2v2 trainer (reuses `scripts/train-ai.ts`) |
| `scripts/report-2v2.ts` | The 2v2 report |
| `scripts/ai-sim.ts` | `npm run sim`: the 2v2 round robin (`--2v2`) and a single lineup (`--team-a` / `--team-b`) |
| `scripts/worker-pool.ts` | The worker-thread pool the trainer and the report share |
| `scripts/verify-team-play.ts` | The 2v2 test suites (`npm test` runs them) |

---

## Limits

- **Teammates don't coordinate casts.** A reactive W skips shots its team's cover already stops. But two teammates can still put up cover on the same tick, such as a Mr. Eyeball and a Bone Wall for one shot. When to cast, and what, is each fighter's own 1v1 AI's call. Team play only moves the fighter.
- **Only the Ritual is a shared buff today.** ALLY BUFF and ALLY COST in the report know only the Ritual. A new shared buff needs its own crediting there (see [Adding a shared buff](#adding-a-shared-buff)).
- **The report is slow at full size.** The defaults take about 3 hours (see the timing table in [The 2v2 report](#the-2v2-report)). Use `--no-ablation` for win rates, and ablation on one slice for POINTS.
