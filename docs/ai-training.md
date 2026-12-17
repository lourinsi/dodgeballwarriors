# AI training

`npm run train` builds the AI the game plays with: **one small neural network per warrior**. Each one learns to copy the same teacher, the scripted AI at its best. The difficulty (Chill, Normal, Sweaty) is added afterwards by a **human model** that is identical for every warrior. **Perfect** uses no human model: the networks play exactly as trained.

The goal is a fair opponent and a fair balance benchmark. Every warrior is played equally well, with the same human limits. If a warrior still wins or loses a lot in `npm run sim`, that points at its kit, not at the AI.

[← Back to the main README](../README.md) · [AI simulation](ai-simulation.md)

---

## Quick start

```bash
npm run train     # writes src/engine/ai/trainedWeights.json (about 5 minutes on 16 cores)
npm run sim       # benchmark the result
```

The game picks the new weights up on the next build or dev-server reload. When the file has no usable networks (never trained, or trained for an older observation), the game falls back to the scripted AI.

### When to retrain

| You changed... | Retrain? |
|---|---|
| A number in `src/engine/warriors/constants/<warrior>_skills.ts` (damage, cooldown, speed...) | Not needed for small tweaks. The networks read cooldowns, HP and positions live. Retrain after big ones. |
| A mechanic, a new skill or a new warrior | Yes |
| The scripted AI (`src/engine/ai.ts`), which is the teacher | Yes |
| What the networks see (`src/engine/ai/observation.ts`) | Yes. Until you do, the old file is ignored and the scripted AI plays. |

### How long it takes

| Run | 16-core PC |
|---|---|
| `npm run train` (defaults) | about 5 minutes |
| `npm run train -- -r 2 -c 0` (quick test) | about 1 minute |

It uses all cores but one. A machine with fewer cores takes proportionally longer.

---

## Options

| Option | What it does | Default |
|---|---|---|
| `-r`, `--rounds <n>` | Data rounds. Round 1 is the teacher and the scripted AI playing; later rounds are the networks playing while the teacher corrects them. | `6` |
| `-g`, `--games <n>` | Games per matchup (mirrors included), per mode, per round | `3` |
| `-e`, `--epochs <n>` | Training passes over all data after the last round | `14` |
| `--stride <n>` | Keep 1 in n ordinary frames. Frames where a button is pressed or released are always kept. | `12` |
| `-c`, `--check-games <n>` | Fidelity-check games per matchup and mode (`0` skips the check) | `10` |
| `--hidden <n>` | Hidden units per network | `64` |
| `-s`, `--seed <n>` | Same seed, same training | `1` |
| `-t`, `--threads <n>` | CPU threads | cores − 1 (max 16) |
| `--out <file>` | Where to write the weights | `src/engine/ai/trainedWeights.json` |

---

## Reading the report

```
  HOW CLOSELY EACH NETWORK COPIES THE TEACHER
  WARRIOR         FRAMES   STICK     E     Q     W   IDLE        AUTO     CLASSIC
  Sun            142,045     99%   90%   96%  100%    99%   74% → 66%   61% → 68%
  ...
```

| Column | Meaning |
|---|---|
| FRAMES | Labeled game moments this warrior's network learned from |
| STICK | Held-out frames where the network's stick is within one notch (of 5) of the teacher's |
| E / Q / W | Frames where the teacher held that button: the share where the network held it too (Q and W are Classic only) |
| IDLE | Frames where the teacher held nothing: the share where the network held nothing |
| AUTO / CLASSIC | Win rate against the teacher. Left of the arrow: this warrior played by the teacher. Right: played by its network. Same opponents, same seeds. |

**The last two columns are the ones to watch.** A network that copies its teacher well wins about as often as the teacher does. Yellow means more than 10 points off, red more than 20. With the default 10 games per matchup each cell is 70 games, and a gap of 10 to 15 points in one cell can still be noise. If one warrior keeps showing red across seeds, its network copies worse than the others, and that would make the AI unfair to it.

The teacher column on its own is also useful: it is the balance at perfect execution, with no human model at all.

---

## Difficulty: the human model

The networks themselves have no difficulty. Each difficulty applies the same human limits to whichever warrior is playing (`HUMAN_MODELS` in `src/engine/ai/policyNet.ts`). **Perfect** applies none: no reaction delay, no misreads, no hesitation, so it plays at the teacher's level (the warrior-select AI Level 💯).

| | Sweaty | Normal | Chill |
|---|---|---|---|
| Reaction time: the opponent, balls, Winions and hazards are seen this late | 133 ms | 200 ms | 333 ms |
| Misread of where the opponent, its beam, slap or fist is (re-rolled every ~⅓ s) | ±0.06 | ±0.35 | ±1.2 |
| Misread of where each ball lands (fixed per ball) | ±0.06 | ±0.35 | ±0.8 |
| Balls never noticed | 2% | 12% | 30% |
| Sneaky Mr. Eyeballs (stealth) never noticed | 5% | 30% | 75% |
| Flying Sacred Swords never noticed (a big glowing blade: half as often as a ball) | 1% | 6% | 15% |
| An enemy Speed of Sound read as a barrage to keep running from (chance per ~½ s; unread, its balls are dodged one by one) | 70% | 35% | 10% |
| Each Speed of Sound bolt is seen this long after it is thrown, on top of the reaction time (a bolt crosses the court in about 0.4 s) | 0.2 s | 0.25 s | 0.3 s |
| An enemy God's Hand tell noticed at all (once per cast; unnoticed, the fist is a surprise) | 95% | 45% | 20% |
| ...and noticed this far into its 0.45 s tell, on top of the reaction time | 0.05 s | 0.15 s | 0.2 s |
| An enemy Homing Ball read as one to keep running from (once per ball; unread, it gets a sidestep, which it bends after) | 70% | 40% | 15% |
| The enemy Mr. Eyeballs' rhythm followed: when each spits next (chance per ~½ s; unread, each eyeball is a surprise) | 70% | 35% | 10% |
| Stick noise (how often a less-than-best direction is picked) | 0.1 | 0.35 | 0.8 |
| Skill hesitation: chance per ~½ s that a ready E / W gets pressed | 100% | 75% | 35% |

The God's Hand and Speed of Sound rows decide who gets out of them. A fist is cleared by running out of it in under 0.2 s, so with these numbers Normal and Chill see it too late to get out unless they were already near its edge, and Sweaty almost always does. A bolt takes about 0.12 s to step out of, so only Sweaty still sees some in time; Normal and Chill only avoid the bolts they were already moving away from.

Chill is sloppy on purpose: it can misread where you stand by more than a body width (a fighter is about 1.1 across), so the shots and skills it lines up often miss by themselves. Kits whose damage does not depend on lining up (Boar's armor and aimed Rage boulders, Demzo's wide Hellfire and Soul Siphon) hold up best there.

Its own fighter (HP, cooldowns, position) is always seen live, the way a player knows what they are doing.

Two rules keep this model from favoring some kits over others:

- **Every difficulty moves at full speed.** The old scripted AI moved slower on Chill. That is not a human limit (a casual player holds the key down as far as anyone), and it skewed Chill: God's Knight won 16% there, and 49% without it.
- **No random button presses.** E, Q and W are only pressed when the network wants them, and difficulty only delays them. Random skill presses cost a precision kit (a wasted God's Hand, a mistimed Aegis) much more than a press-whenever-ready kit.

---

## What the network sees

`src/engine/ai/observation.ts` builds the input, the same layout for every warrior:

- **Header:** game mode, and which warrior the opponent is
- **Self (live):** position, speed, HP, every cooldown, and its own kit's state (beam, stance, armor, stacks...)
- **Clock:** the rhythms the teacher strafes and pressure-throws to
- **Opponent (from the world frame):** position, speed, HP, cooldowns, kit state, and its active hazards (Sunray, God's Hand, Tentacle Slap, Hellfire, planted sword). Also the teacher's own timing reads (`src/engine/ai/tactics.ts`): how soon its big hit can come (Sunray, Speed of Sound, God's Hand, Tentacle Slap, Rage, the Homing Ball), which a leap is saved for; whether it is pinned (rooted, or crawling at under half speed), which every warrior punishes by lining up on it; how long its ball stopper (Solar Wind, Flick) stays down, which opens a Rage window; how soon its root punish (Rage, God's Hand) can come, which a Sunray is not started into; and whether a Hellfire column has yet to pass the line a Rage would hold.
- **Aim, at aiming resolution:** the offset to the opponent now and a moment ahead, scaled so ±0.6 court units fill the range. Lining up a beam, a slap or a fist is decided within a few tenths of a unit, which the court-wide scale squeezes into a sliver. Without this block, Sun's network steered its beam badly (it won 26 points less than its teacher in Auto).
- **Balls (5 slots, soonest first):** where each will land, when (a Homing Ball still drifting counts its surge, not its drift), how wide, how hard it hits, what kind it is, whether it burns (Hellfire), what a hit costs (damage, plus a slow's or an Ink stack's lasting harm) and whether it is a big shot. Tracked as the teacher tracks them: a ball our own Winions will eat is left out (each Winion eats one), a ball of ours a raised Aegis will send back shows as it leaves the hand, and a flicked or parried ball lands where its wall bounces take it.
- **Dodge reading:** the ball to dodge, the lanes the balls will sweep (merged), the nearest free spot on each side (reachable in time, with room left behind it), and the spot the teacher itself picks: the best one whose way there never crosses a ball's lane while that ball is passing, or, when no spot is safe, the cheapest way (a quick step through one Hellfire burn tick beats eating an Ember), and what it costs (`pickDodgeSpot` in `tactics.ts`). A Hellfire column already standing beside us is a wall, not the ball to dodge. Also: drop a crawl (Speed of Sound charge, Ritual) now to make a spot only full speed reaches; don't start one in a lane it could not leave in time; Boar trading small balls on his Iron Hide while the opponent is pinned; which way to keep running from a Speed of Sound barrage; whether an enemy Homing Ball about to surge would hit us if we stopped, and which way to keep running from it (`homingRun`: it flies the ball's own steering against us running each way); and whether the God's Hand fist is coming down on us, and which way to step out (`handEscapeSpots`: the nearer side, or up to a wall when the wall is still clear of it). This is the teacher's own dodge geometry, and it made the biggest difference to how evenly the networks copy it. When the teacher's dodge became time-aware and this input still showed only the old geometry, the copies got much worse (every network lost 5 to 35 points more than its teacher).
- **Leap reads:** four more of the teacher's own triggers from `tactics.ts`, the same for every warrior: a leap used now would still be coming back when the opponent's big hit can come (so it is saved); a leap now clears the Tentacle Slap coming at us; a leap now is in the air as the God's Hand fist lands; the next throw would leave mid-leap without landing into a ball (Cat's aimed volley). Without them Cat's network won 25 to 32 points less than her teacher in Auto, because those decisions hang on thresholds a network has to guess from raw timers.
- **Winions:** ours and the opponent's, nearest first. For each: seconds until it spits its next Mr. Eyeball (a fixed beat, `WINION_EYEBALL_COOLDOWN_SEC`). For each side: the eyeball fire rate (Winions × beats), and whether the Witch's casting Ritual has doubled the beat (`WITCH_RITUAL_CD_MULT`; not in the healing Ritual). Our own beat is always known; the opponent's only when the human model follows it.

The network outputs a stick position (5 notches, blended) and hold-or-not for E, Q and W. In Auto, Q and W are cast by the game.

---

## How training works

1. **Teacher:** `computeTeacherAiInput` in `src/engine/ai.ts`, the scripted AI with every human-error setting turned off.
2. **Round 1:** the teacher and the scripted AI (all difficulties) play every matchup in both modes. Every visited moment is labeled with what the teacher would press there.
3. **Rounds 2+ (DAgger):** mostly the networks play, perfectly or with a difficulty's human model. The moments *they* get into are labeled by the teacher too, so they learn to recover from their own mistakes. After each round every network retrains on all frames so far.
4. **Weighting:** frames where a button starts being pressed count 4× (a press window is often only a few frames wide, and a network that averages around it presses late). Ordinary frames are thinned and weighted back, so the loss still matches the real game.
5. **Check:** each network plays the teacher's own games against the teacher (see [Reading the report](#reading-the-report)).

Each warrior gets the same network size (64 hidden units), the same matches and the same training, so no warrior is learned with more effort than another.

---

## Files

| File | What it is |
|---|---|
| `src/engine/ai/observation.ts` | What the networks see |
| `src/engine/ai/policyNet.ts` | The networks, the human model, the weights loader |
| `src/engine/ai/trainedWeights.json` | The trained weights (float16, base64, one entry per warrior; about 330 KB). The game loads it as its own chunk at launch, so it does not slow the first page load; until it is in, the scripted AI plays. |
| `src/engine/ai.ts` | The scripted AI: the teacher, and the fallback when there are no weights |
| `scripts/train-ai.ts` | The trainer (`scripts/train-ai.mjs` bundles and starts it) |

---

## Limits

- **The networks copy the teacher, so they share its strengths and blind spots.** Where the scripted AI plays a kit badly, the trained AI does too. To tell a weak kit from weak AI play, compare its modes and probe its skills. The Witch's Classic Ritual is an example: the teacher used to hold her Hex Bolts for slowed or pinned targets, she won 16% of Classic games against the teacher, and Auto (which fires freely) showed the kit itself was fine.
- **Copies are close, not exact.** See the AUTO / CLASSIC columns. The remaining gaps are mostly the network pressing a skill a frame or two later than the teacher.
- **Each training run is a little different.** Two runs with the same skills can move one warrior's `npm run sim` total by about 5 points (more in a single matchup), because each run's networks copy some warriors a bit better and others a bit worse. Before reading a small balance change into the sim, train with two or three seeds (`-s 2`, `-s 3`) and keep the run whose AUTO / CLASSIC columns are closest to the teacher. Pick by how faithful the copies are, not by which run looks most balanced.
- **A next step** would be self-play reinforcement learning on top (each network improving past its teacher, with the same budget per warrior). It needs far more compute than this trainer.
