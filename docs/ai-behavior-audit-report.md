# AI behavior and decision-quality audit

2026-12-27 · 1v1 Auto, mainly Sweaty and Perfect (Classic for Witch only) · diagnostic only: no constant, engine file or network was changed

## 1. Executive summary

**Witch's problem is her kit, not her Ritual timing.** Ritual's self-burn costs her about 44 HP per Sweaty game, as much as all enemy damage combined. With the burn refunded and nothing else changed, she goes from 33% to 79% on Auto Sweaty. Every "smarter Ritual" rule tested, such as an HP gate or waiting out a raised guard, scored the same or lower.

| Question | Answer |
|---|---|
| Is Witch really at 24% on Auto Sweaty? | Closer to **33%**. The 24% came from one 80-game sample (±11). With 160 games per cell she is at 33% on Sweaty and 44% on Perfect. |
| Why is she worse on Sweaty than on Perfect? | Her **opponents'** reaction delay, not her own. Delayed opponents hold a sidestep longer, so they step back into fewer Hex Bolts. |
| Does she cast Ritual badly? | She casts it on cooldown, at any HP. For this kit that was the best policy tested. |
| Is Sweaty an easier opponent than Perfect? | **Barely, if at all.** Head to head, Perfect wins 52% (±4, 720 games). Sweaty does beat Normal 75%, and Perfect beats Chill 97%. |
| Biggest AI flaw found | Sweaty opponents see Sun's steered beam late. That is worth up to 21 points to Sun on Sweaty. |
| Biggest kit costs found | Witch's Ritual burn, and Boar's 3 s swell after Rage (52 HP lost per game, against 58 dealt by Rage). |
| Suspicions the data did not support | Witch needs an HP gate. God's Knight wastes his Hand on free throws. Opponents should run from Requiem's skeletons. |

**What to do first:** lower Ritual's drain from 2 to 1.5 HP per second. It is the one change that helped its warrior by about the same amount on all four difficulties. The other balance changes help Sweaty at the expense of Chill and Normal (measured for Boar's swell, expected for Sun), because most kits here swing with difficulty more than with any single number (section 5).

### How to read the numbers

- **Three tunings appear here.** The constants were edited while the audit ran, so each number says which tuning it belongs to:

| Name | What it is | Used for |
|---|---|---|
| Quoted table | God's Hand tell 0.70 s (`docs/gods-hand-cast-lock-report.md`, section 4.9) | The numbers in the audit request |
| **HEAD** | Commit `8ca4398`, tell 0.60 s | All behavior telemetry |
| **Current** | Working tree at 08:18: Hand radius 1.2, ink slow 0.18, one skeleton per Bone Wall, Requiem cooldown 1.0, Quick Step shockwave | Up-to-date win rates and the package test |

- **Noise (95%).** 160 games: ±8 points. 80 games: ±11. One matchup cell (20 games): about ±20. A difference between two 160-game results needs about 11 points to be solid.
- **The test tool matches yours.** It gives the same win rates as `npm run skills` in all 18 warrior and difficulty cells at HEAD, and replays the quoted Witch numbers exactly at 0.70 s.
- **Networks were not retrained** for any test, so candidate numbers show the first effect, before the AI adapts.

### Win rates, Auto (160 games per warrior)

| Warrior | Quoted Sweaty (80 games) | HEAD Sweaty | Current Sweaty | Quoted Perfect (80 games) | HEAD Perfect | Current Perfect |
|---|---:|---:|---:|---:|---:|---:|
| Cat | 56% | 58% | **61%** | 45% | 44% | **47%** |
| Sun | 57% | 59% | **59%** | 82% | 78% | **80%** |
| Hentopius | 55% | 44% | **53%** | 53% | 54% | **58%** |
| Fastboy | 36% | 31% | **31%** | 38% | 24% | **30%** |
| Boar | 50% | 45% | **46%** | 31% | 31% | **32%** |
| Demzo | 59% | 55% | **55%** | 57% | 58% | **59%** |
| God's Knight | 40% | 53% | **49%** | 30% | 43% | **31%** |
| Witch | 24% | 33% | **33%** | 44% | 44% | **44%** |
| Skelly Belly | 73% | 72% | **63%** | 71% | 73% | **69%** |

## 2. Witch deep dive

### 2.1 Root cause

Each row changes one thing and replays her 160 Auto Sweaty games (HEAD).

| Change | Witch win rate | Difference |
|---|---:|---:|
| Nothing | 33% | |
| **Ritual's burn refunded** | **79%** | **+46** |
| Opponents play at Perfect, she stays Sweaty | 46% | +14 |
| She plays at Perfect, opponents stay Sweaty | 27% | −6 (noise) |
| Ritual never cast | 1% | −31 |

- **Self-damage** is the main cause. On Perfect, refunding the burn takes her from 44% to 85%.
- **Difficulty scaling** explains the Sweaty-to-Perfect gap, but through her opponents. Her own delay costs her nothing measurable.
- **Her AI's decisions** are not a measurable cause. Without Ritual she wins 1% and Hex Bolt damage falls from 59 to 8 per game, so Ritual is the whole kit.

The Chill 69 → Normal 34 → Sweaty 24 → Perfect 44 curve has a simple reading. Weak opponents walk into Hex Bolts, so she kills them before the burn matters. Better opponents dodge about 90% of them, games last longer, and the burn grows with them: 17 HP per game on Chill, 35 on Normal, 46 on Sweaty (quoted table).

### 2.2 Why delayed opponents beat her

Only one part of the Sweaty model matters here. Both sides were given one handicap at a time:

| Handicap on both sides | Witch win rate |
|---|---:|
| None (Perfect) | 44% |
| **133 ms reaction delay only** | **24%** |
| Misread positions only | 45% |
| Stick noise only | 42% |
| Missed reads only | 43% |
| Everything except the delay | 40% |
| All of it (Sweaty) | 33% |

Inside Ritual every Hex Bolt is aimed at the opponent when it leaves her hand, so a hit is always a failed dodge. Most of those failures look the same: the opponent sidesteps the bolt, then **steps back into it**.

| Per 100 Ritual bolts | Perfect opponents | Sweaty opponents |
|---|---:|---:|
| Dodged, then stepped back in | 8.5 | 5.2 |
| Never moved (almost all Boar and Sun) | 2.3 | 2.5 |
| Moved too late (almost all Boar) | 1.9 | 1.8 |

A Perfect opponent returns to its lane as soon as the bolt seems past. A delayed one waits longer and is safer. So part of her 44% on Perfect comes from an opponent dodging flaw, and fixing that flaw alone would push her **down** toward her Sweaty level.

### 2.3 Ritual (E)

**HP when she casts** (HEAD, 1,288 Sweaty casts and 1,165 Perfect casts):

| HP at cast | 0–10 | 10–20 | 20–30 | 30–40 | 40–50 | 50–60 | 60–70 | 70–80 | 80–90 | 90–100 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sweaty | 5% | 9% | 9% | 10% | 9% | 9% | 10% | 12% | 9% | 18% |
| Perfect | 4% | 8% | 8% | 9% | 10% | 10% | 10% | 11% | 10% | 21% |

| Telemetry | Sweaty | Perfect |
|---|---:|---:|
| Casts per game | 8.1 | 7.3 |
| Median HP at cast | 58 | 60 |
| Delay after it comes off cooldown | 0.28 s | 0.28 s |
| Cast while the opponent has more HP | 63% | 55% |
| Cast while the opponent's guard is ready or up | 27% | 30% |
| HP burned per cast | 5.5 | 5.6 |
| Damage dealt in the 4 s after a cast | 7.4 | 9.9 |
| Casts that deal no damage in those 4 s | 54% | 43% |
| Mr. Eyeballs out at cast | 1.1 | 1.1 |

**Burn in wins and losses:**

| Per game | Burned | Hex damage | Enemy damage taken | Her HP at the end | Opponent's HP at the end |
|---|---:|---:|---:|---:|---:|
| Sweaty wins (52) | 42.7 | 86.2 | 32.3 | 25 | 1 |
| Sweaty losses (108) | 45.2 | 45.6 | 50.9 | 4 | 49 |
| Perfect wins (70) | 39.7 | 90.6 | 27.6 | 33 | 1 |
| Perfect losses (90) | 41.2 | 53.5 | 52.5 | 6 | 40 |

The burn is nearly the same in wins and losses: it is a fixed fee of about 40 to 45 HP. What separates wins from losses is whether Hex Bolt lands.

- **Yes, she casts blindly on cooldown.** The teacher's rule ([ai.ts, `case 'ritual'`](../src/engine/ai.ts#L1749)) checks for incoming danger only. It has no HP check, no guard check and no payoff check.
- **But every gate tested was no better, and most were far worse.** Fewer casts mean less damage (59 → 41 Hex damage with the 50 HP gate on Sweaty), and she loses the HP race anyway.

| Rule added (160 games each) | Auto Sweaty | Auto Perfect |
|---|---:|---:|
| Current behavior | 33% | 44% |
| No cast at 20 HP or less | 24% | 34% |
| No cast at 35 HP or less | 13% | not run |
| No cast at 50 HP or less | 8% | 16% |
| No cast at 70 HP or less | 4% | 9% |
| No cast into a ready or raised guard | 28% | 35% |

  These rules were added on top of a network trained to cast freely. A network trained with a gate could do better, but it would have a large gap to close.
- **She does not die *because* she just cast.** On Sweaty, 9, 16 and 30 of her 75 KOs came within 1, 2 and 3 s of a cast (12%, 21%, 40%). On Perfect it was 5, 10 and 16 of 47. She casts about every 6 s, so any random moment is within 3 s of a cast about half the time.
- **The burn does decide games.** Adding it back would have flipped 19 of her 33 Sweaty time-up losses and 36 of 43 on Perfect. In 38 of 75 Sweaty KO losses she burned more HP than the winner had left.
- **She uses the window she pays for.** She is inside the circle for about 80% of its life. By design she leaves it at 20 HP, or to run from Speed of Sound.

**What her network can see:**

| Signal | Seen? |
|---|---|
| Her own HP | Yes, several ways |
| Ritual active, and whether she is inside | Yes |
| Ritual time left | Not directly. It can be worked out from the cooldown, which starts on the cast |
| Next drain tick, or the cost of a cast | No |
| Own Mr. Eyeball count, and the nearest three positions and spit timers | Yes |
| Whether the teacher would leave the circle now | Yes |

The missing cost signal is real but is not what holds her back. She copies a teacher that ignores the cost, and gating by cost made her worse.

### 2.4 Hex Bolt (Q)

| | Sweaty | Perfect |
|---|---:|---:|
| Shots per game | 72.9 | 65.8 |
| Hit rate inside Ritual (aimed) | 9.6% | 12.6% |
| Hit rate outside Ritual (straight) | 2.9% | 2.0% |
| Inside Ritual: dodged | 83% | 80% |
| Inside Ritual: stopped or sent back by a guard | 5.5% | 6.2% |

- **Shields and walls are a small part of it.** About 6% of Ritual bolts meet a guard. The rest are dodged.
- **Her aim and Sweaty's stick noise are not the cause.** Ritual aims for her, and 100% of those bolts start on target.
- **More shots at Sweaty** only means longer games (48 s against 43 s).

### 2.5 Mr. Eyeball (W) and what kills her

Mr. Eyeball blocks 18.9 shots per Sweaty game and the eyeballs add 13 damage. That covers basic shots, but 56 of her 75 Sweaty KOs come from an E skill, and no single one dominates: Skelly Belly 17, Hentopius 12, God's Knight 12 (Sacred Sword), Fastboy 11, Demzo 8, Boar 7, Sun 5, Cat 3. On Perfect, Sunray leads with 17 of 47, then Skelly Belly with 12. The usual story is burn plus chip damage, then any E skill to finish.

### 2.6 Matchups (HEAD, 20 games per cell)

| Opponent | Auto Sweaty | Auto Perfect | Classic Sweaty | Classic Perfect | Main thing that kills her (Auto Sweaty) |
|---|---:|---:|---:|---:|---|
| Fastboy | 0% | 25% | 0% | 10% | Speed of Sound: 11 KOs, 9 time-up losses in 20 games |
| Skelly Belly | 15% | 40% | 15% | 20% | Requiem: 17 KOs, 0 time-up losses in 20 games |
| Cat | 20% | 25% | 15% | 18% | Time (she is out-stalled), Cat Leap: 3 KOs, 13 time-up losses in 20 games |
| Demzo | 30% | 65% | 20% | 45% | Hellfire: 8 KOs, 6 time-up losses in 20 games |
| God's Knight | 30% | 65% | 0% | 10% | Sacred Sword: 12 KOs, 2 time-up losses in 20 games |
| Hentopius | 40% | 80% | 5% | 70% | Tentacle Slap: 12 KOs, 0 time-up losses in 20 games |
| Boar | 50% | 35% | 28% | 50% | Raging Boar: 7 KOs, 3 time-up losses in 20 games |
| Sun | 75% | 15% | 80% | 45% | Sunray: 5 KOs, 0 time-up losses in 20 games |
| **ALL** | **33%** | **44%** | **20%** | **33%** | |

She loses to most of the roster rather than to two or three opponents: on Auto Sweaty only Sun is clearly good for her and Boar is even. Fastboy (0%), Skelly Belly (15%) and Cat (20%) are the worst. Against Fastboy only 2.6% of her aimed bolts hit. Classic is lower on both difficulties. God's Knight is the main reason (30% → 0% on Sweaty, 65% → 10% on Perfect), with Hentopius on Sweaty (40% → 5%).

## 3. Per-warrior audit

All telemetry is from HEAD, shown as Sweaty / Perfect.

| Warrior | Game length (s) | Time-ups | HP left in wins | Q / W / E damage, Sweaty | Q / W / E damage, Perfect | Times KO'd in 160 games |
|---|---:|---:|---:|---:|---:|---:|
| Cat | 58 / 53 | 79% / 59% | 68 / 74 | 16 / 20 / 22 | 13 / 13 / 21 | 17 / 51 |
| Sun | 37 / 30 | 20% / 17% | 44 / 65 | 3 / 0 / 76 | 2 / 0 / 82 | 35 / 13 |
| Hentopius | 47 / 45 | 38% / 31% | 42 / 47 | 16 / 6 / 45 | 22 / 9 / 44 | 42 / 41 |
| Fastboy | 51 / 50 | 45% / 51% | 63 / 67 | 7 / 3 / 51 | 1 / 3 / 37 | 69 / 69 |
| Boar | 46 / 47 | 33% / 34% | 53 / 54 | 3 / 0 / 58 | 1 / 0 / 43 | 56 / 77 |
| Demzo | 55 / 55 | 69% / 64% | 72 / 79 | 8 / 0 / 41 | 2 / 0 / 50 | 36 / 44 |
| God's Knight | 51 / 52 | 51% / 59% | 54 / 66 | 39 / 7 / 15 | 35 / 8 / 8 | 40 / 48 |
| Witch | 48 / 43 | 24% / 30% | 25 / 33 | 59 / 13 / 0 | 70 / 12 / 0 | 75 / 47 |
| Skelly Belly | 47 / 43 | 30% / 16% | 57 / 62 | 9 / 12 / 60 | 8 / 13 / 62 | 39 / 42 |
| **All** | 49 / 46 | 43% / 40% | | | | 409 / 432 |

"Time-ups" is the share of games that ran the full 60 s, where the higher HP wins.

### 3.1 Skelly Belly: strong because nobody has an answer to his army

- **How he wins.** 7.7 / 7.4 Requiems per game, over 90% of them behind a Bone Wall, each about 2 s long. They raise 32.6 / 30.5 skeletons per game, and 37% / 40% of those land a hit. That is 60 / 62 of his damage.
- **Do opponents fail to dodge?** They take steady hits, but running is not the answer. When opponents were made to run from raised skeletons, he won 79% / 80% (80 games each, against 72% / 73%).
- **Matchups are all or nothing.** Sun beats him 100–0 on both difficulties, while he beats Fastboy, Demzo and God's Knight 100–0 on both.
- **Why Chill is 15%.** His army needs time. On Chill he dies in 23 s, mostly to basic shots (47 damage taken, against 15 on Sweaty), after 3.8 Requiems. This is a ramp-up kit in a mode where nobody dodges, not an AI fault.
- **Current tuning** has already moved him to 63% / 69%. He is still at 11% on Chill and 17% on Normal, so further cuts would hurt him most where he is weakest.

### 3.2 Sun: one skill, and late eyes on Sweaty

- **Sunray hits because it starts on target.** First contact comes 0.11 / 0.22 s after the cast. Opponents then spend about half of the beam in it and move during only 44% / 41% of it.
- **Damage ramps per tick** (3, 4, 5 and so on), so staying in costs more each moment. Boar is in the beam 89% / 96% of the time and takes 42 / 50 per cast.
- **Only Demzo handles it.** He swallows the beam and is in it 9% / 5% of the time.
- **Late sight is the Sweaty problem.** Opponents were sent to a wall the beam cannot reach, using undelayed sight of it. Sun fell from 59% to **38%** on Sweaty (240 games) and did not move on Perfect (78%). The dodge plan is fine; seeing the beam late is what fails.
- **The likely cause is in the code.** The gap to the beam and the "I am in the beam" flag are worked out when a frame is captured ([observation.ts:369](../src/engine/ai/observation.ts#L369)). At Sweaty that frame is 133 ms old, so the player reads whether it *was* in the beam, from where it *used to* stand. Its own position is meant to be live.
- **Solar Orb adds little on Perfect** because it lands 1% of the time and games end in 30 s. Sunray is 98% of his damage.

### 3.3 God's Knight: the Hand is too slow to land alone

| God's Hand | Sweaty | Perfect |
|---|---:|---:|
| Casts per game | 9.8 | 9.8 |
| Hit rate | 12.5% | 7.1% |
| Free throws (target could walk out) | 71% of casts, 5% hit | 71% of casts, 1% hit |
| Real openings (target held up) | 29% of casts, 32% hit | 29% of casts, 21% hit |
| Punches at the wall | 11% of casts, 7% hit | 10% of casts, 1% hit |
| Opponent starts moving (median) | 0.18 s | 0.02 s |
| Opponent is clear (median) | 0.42 s | 0.25 s |

- **Yes, he throws it almost on cooldown**, and by design: `godsHandPlan` allows a free throw whenever the target is not already leaving.
- **Holding it for openings changed nothing:** 53% / 43% with a third fewer casts and the same number of hits. The free throws are harmless, so this is not worth training for.
- **The tell explains the hit rate.** Walking out takes 0.42 s of a 0.60 s tell, so it only lands on someone already slowed, stunned or boxed in by a Sacred Sword.
- **Sacred Sword carries him** (39 / 35 damage per game). He was 53% / 43% at HEAD and is 49% / 31% on the current tuning, where the Hand's radius is 1.2 instead of 1.30.

### 3.4 Fastboy: Speed of Sound pays little and Perfect dodges it

- **It takes over half the game.** Per game he charges for 11 s, runs for 10 s and cramps for 10 s. Each run deals 7.1 / 5.2 damage, and 20% / 27% of runs deal none.
- **The falling hit rate** (42% → 26% → 21% in the quoted table) is opponents dodging better as difficulty rises. The bolts themselves land 25% / 22%.
- **Quick Step works:** it goes off 7 times per game.
- **Does Sweaty hurt his spacing more?** Not shown. His own delay cost 13 points in one comparison and gained 3 in the other, both within noise.
- **Cramp is a real cost** (21 / 18 HP per game at 40% speed), but he loses HP just as fast in normal play.

### 3.5 Boar: Rage pays for itself and no more

| Phase (per game) | Time | HP lost | HP lost per second |
|---|---:|---:|---:|
| Normal | 19.0 / 19.2 s | 15.6 / 17.5 | 0.8 / 0.9 |
| Rage, holding the line | 12.4 / 12.6 s | 1.9 / 2.5 | 0.2 / 0.2 |
| **Swollen after Rage** | 12.5 / 12.7 s | **52.3 / 58.0** | **4.2 / 4.6** |

- **Rage itself is safe.** Its shield soaks 14 and he loses almost nothing while holding the line.
- **The 3 s swell gives it all back.** At 2.5 times the size, half speed and no shield, he takes five times the normal damage. Each Rage deals 10.9 / 7.9 and costs 11.5 / 12.7.
- **On Perfect he does as well without Rage** (33% against 31%), which matches the +2 in the quoted table.
- **AI part:** `rageWindowOpen` waits only for Sun's Solar Wind and Hentopius's Flick. Against the other six he presses it on cooldown. Holding Rage for pinned targets gave 40% on Perfect (240 games, against 31%: suggestive, not proven) and nothing on Sweaty.

### 3.6 Cat, Hentopius and Demzo

- **Cat (58 / 44).** Wins on the clock: 79% / 59% of games time out. Cat Leap gives 14.1 / 13.2 s of crowd control but only 1.8 damage per cast. On Perfect, Sun, Hentopius, Fastboy, Boar and Skelly Belly are all 0 or 100.
- **Hentopius (44 / 54).** Tentacle Slap connects on 55% / 58% of casts for about 6 damage. No odd behavior found. Current tuning puts him at 53% / 58%.
- **Demzo (55 / 58).** Soul Siphon blocks 7.5 / 7.4 shots and saves 39 / 36 HP per game, and he averages 5.3 stacks. Ember Toss's quoted +18 against +6 between modes is within what two 80-game samples can do. Hellfire is the better number to watch: 40% of casts deal nothing on Sweaty, 29% on Perfect.

## 4. Difficulty scaling and observation pipeline

### 4.1 How it works

- **The AI is imitation learning.** Each warrior has one small network copying a scripted teacher. There is **no reward shaping** anywhere, so a network can only be as clever as the teacher. In Auto, Q and W fire by themselves and the AI only moves and presses E.
- **Difficulty is applied at play time** by [`HUMAN_MODELS`](../src/engine/ai/policyNet.ts#L409): the same network with a late, slightly wrong picture of the world. Perfect has no handicap at all.

| | Reaction delay | Position error | Missed balls | Skill hesitation |
|---|---:|---:|---:|---|
| Perfect | 0 | 0 | 0 | none |
| Sweaty | 133 ms | 0.06 | 2% | none |
| Normal | 200 ms | 0.35 | 12% | 75% press chance per half second |
| Chill | 333 ms | 1.2 / 0.8 | 30% | 35% press chance per half second |

### 4.2 Findings

1. **Sweaty and Perfect are the same strength.** Perfect wins 51.9% ±3.6 head to head. Sweaty changes *how* the AI plays, and only the delay has a visible effect.
2. **The delay is not neutral between kits.** A plus sign means the delay hurts the player who has it, in win-rate points. Each estimate carries about ±13, so only the bold rows are solid.

| Warrior | Own delay costs (two estimates) | Opponent's delay gives (two estimates) |
|---|---:|---:|
| **Sun** | **+23 / +32** | +13 / +4 |
| **Witch** | −3 / −8 | **−19 / −14** |
| Boar | 0 / −5 | +9 / +14 |
| Fastboy | +13 / −3 | +4 / +19 |
| Hentopius | +3 / +12 | +2 / −7 |
| Cat | −5 / −12 | +2 / +8 |
| Demzo | −6 / −5 | −8 / −9 |
| God's Knight | −8 / −1 | +10 / +2 |
| Skelly Belly | +1 / +7 | +6 / −1 |

   Sun steers a beam live, so delay hurts him most. Witch relies on opponents hurrying back into her lane, so their delay hurts her.

3. **Tuning God's Hand reshuffles every matchup.** Every network reads "where the opponent will be one God's Hand tell from now" ([observation.ts:1042](../src/engine/ai/observation.ts#L1042)). Moving the tell from 0.70 to 0.60 s changed Witch's games against all eight opponents, seven of which have nothing to do with the Hand. That alone moved her 80-game Sweaty result from 24% to 31%. This is a reshuffle, not a loss of skill, and no retrain is needed for it. It does mean that small before-and-after comparisons across a Hand change show movement that is not real.
4. **Networks never train on what they see at Sweaty.** Games with delayed players are played during training, but every example is recorded with a perfect picture ([train-ai.ts:321](../scripts/train-ai.ts#L321)). The head-to-head result says this costs little overall.
5. **The danger signals the request asked about are there:** enemy beam, Hand position and age, Slap lane and cooldowns are all observed. Apart from the stale beam reading in 3.2, nothing in this audit traced a loss to a bad or missing input.
6. **Auto and Classic share one network** with a mode flag. Classic also has to press Q and W. Witch's Classic drop (20% / 33%) was located by matchup (2.6) but not traced further.
7. **Two stale statements.** A comment in `ai.ts` and the unused `_foeHp` parameter of `witchShouldHoldCircle` describe an HP comparison that is not there. `docs/ai-training.md` says a lopsided win rate "points at its kit, not at the AI", which Sun on Sweaty contradicts.

## 5. Root-cause split and recommendations

Ranked by how far each moved its warrior on Auto Sweaty. None of these are applied.

### A. AI, observation and training fixes

| # | Fix | Expected effect on Auto Sweaty | Evidence |
|---|---|---|---|
| A1 | Work out the **beam gap from the player's live position**, and carry the beam forward 133 ms along its steering. No retrain needed | Sun down by up to 21 points | Effect is solid but an upper limit: the test gave opponents fully undelayed sight. Sun is already weak on Chill and Normal (38% / 30%), so apply it to Sweaty only or make up for it there |
| A2 | Replace the Hand tell in `observation.ts:1042` with a **fixed 0.7 s look-ahead**, the value the networks were trained on. No retrain needed | No change to any one warrior. Stops Hand tuning from moving other matchups | Confirmed in code and by replay |
| A3 | Teach opponents to **hold a sidestep** a moment longer against aimed bolts | Little on Sweaty. On Perfect, Witch drops toward her Sweaty level | Mechanism measured, fix not tested. Do it together with B1 |
| A4 | Decide what Sweaty is for. If it should be easier than Perfect, raise the delay to about 10 ticks | Spreads the top of the difficulty ladder | Problem is solid, the number is a guess |
| A5 | Have Boar's teacher hold Rage for a pinned target | None on Sweaty, perhaps +9 on Perfect | Not proven |

**Not worth doing:** a Ritual HP gate, holding God's Hand for openings, or running from Requiem's skeletons. All three were tested and did not help.

### B. Gameplay and balance tweaks

One change at a time, 160 games per cell. B1 to B4 were tested on an earlier working tree (07:40), which differs from Current only in Hand stun, ink slow and the Quick Step shockwave. One cell carries about ±11 on the difference, so B1 to B3 are solid only with both difficulties taken together.

| # | Change | Auto Sweaty | Auto Perfect | Verdict |
|---|---|---:|---:|---|
| B1 | Ritual drain 2 → **1.5** HP per second | 34 → 41 | 42 → 54 | **Recommended** |
| | Ritual drain 2 → 1 | 34 → 57 | 42 → 73 | Too much |
| B2 | Sunray first tick 3 → **2** damage | 58 → 44 | 78 → 71 | Not on its own. Sun is at 38% / 30% on Chill / Normal, and this would lower him there too |
| B3 | Boar swell 3.0 → **2.0 s** | 46 → 59 | 33 → 41 | Only with a Boar cut elsewhere: he overshoots on Chill and Normal (below) |
| | Boar swell 3.0 → 1.0 s | 46 → 68 | 33 → 47 | Too much on Sweaty |
| B4 | Fastboy cramp 2 → **1 s** | 37 → 45 | 30 → 33 | Worth a full test. Probably helps, within noise |
| B5 | God's Hand radius 1.2 → **1.30**, stun stays 2.0 | 49 → 53 | 31 → 43 | Not needed. He is at 79% / 83% on Chill / Normal. This row compares Current with HEAD, where a few other numbers also differ |

**B1 and B3 on every difficulty (current tuning).** Chill and Normal are 96 games per warrior (±10), Sweaty and Perfect 160 (±8).

| Warrior (now → with B1 and B3) | Chill | Normal | Sweaty | Perfect | Average |
|---|---:|---:|---:|---:|---:|
| Cat | 41 → 39 | 59 → 58 | 61 → 56 | 47 → 45 | 52 → **49** |
| Sun | 38 → 34 | 30 → 26 | 59 → 58 | 80 → 79 | 52 → **49** |
| Hentopius | 22 → 22 | 48 → 45 | 53 → 48 | 58 → 56 | 45 → **43** |
| Fastboy | 55 → 55 | 63 → 61 | 31 → 30 | 30 → 27 | 45 → **43** |
| Boar | 76 → 83 | 58 → 74 | 46 → 56 | 32 → 42 | 53 → **64** |
| Demzo | 57 → 55 | 46 → 43 | 55 → 55 | 59 → 53 | 54 → **51** |
| God's Knight | 79 → 77 | 83 → 83 | 49 → 51 | 31 → 34 | 61 → **61** |
| Witch | 71 → 74 | 46 → 45 | 33 → 36 | 44 → 48 | 48 → **51** |
| Skelly Belly | 11 → 10 | 17 → 15 | 63 → 60 | 69 → 67 | 40 → **38** |

- **The drain cut is even.** Against everyone but Boar, whose kit also changed here, Witch gains 5, 5, 6 and 6 points from Chill to Perfect.
- **The swell cut is not.** It lifts Boar everywhere, so it repairs Sweaty and Perfect and takes Chill and Normal to 83% and 74%.
- **The two together make the roster slightly less even overall.** The average distance from 50% drops on Sweaty (9.2 → 8.0) and Perfect (14.8 → 12.0), but rises on Chill (19.7 → 21.1) and Normal (14.1 → 17.1).
- **2v2 (Auto, 1,120 games per warrior, ±3):** Witch 52% → 56%, Boar 55% → 60%, nobody else moves by more than 2. Both were already above 50% there, so even the drain cut has a price in 2v2.

**B1 to B4 together, Sweaty and Perfect only (current tuning, 160 games per warrior):**

| Warrior | Sweaty now | Sweaty with package | Perfect now | Perfect with package |
|---|---:|---:|---:|---:|
| Cat | 61% | **58%** | 47% | **45%** |
| Sun | 59% | **43%** | 80% | **72%** |
| Hentopius | 53% | **48%** | 58% | **59%** |
| Fastboy | 31% | **41%** | 30% | **32%** |
| Boar | 46% | **57%** | 32% | **40%** |
| Demzo | 55% | **56%** | 59% | **53%** |
| God's Knight | 49% | **49%** | 31% | **34%** |
| Witch | 33% | **37%** | 44% | **48%** |
| Skelly Belly | 63% | **60%** | 69% | **67%** |

The average distance from 50% falls from 9.2 to 6.9 points on Sweaty and from 14.8 to 11.3 on Perfect. Sun and Skelly Belly stay high on Perfect. Chill and Normal were not played with this package, and B2 and B3 are expected to make them worse.

### Suggested order

1. **Apply B1.** It fixes a kit cost that no AI change will remove. Check 2v2 afterwards.
2. **Do A2, then A1 on Sweaty.** Neither needs a retrain, and A1 is the largest AI lever on Auto Sweaty.
3. **Choose which difficulty Boar is balanced for.** He runs 76 / 58 / 46 / 32 from Chill to Perfect. The swell is what punishes him against good players, so shortening it needs a cut that hurts him against weak ones.
4. **Measure again** before touching Sun, Fastboy, Skelly Belly or God's Knight, on all four difficulties.
5. **Use at least 20 games per matchup** for decisions. The default 10 gives ±11 per difficulty, which is how 33% came to look like 24%.

## Appendix

### A.1 Full matrices, current tuning (08:18)

**Auto Sweaty**

| Row beats column | Cat | Sun | Hentopius | Fastboy | Boar | Demzo | God's Knight | Witch | Skelly Belly | **ALL** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Cat** | · | 55 | 90 | 90 | 32 | 35 | 65 | 80 | 40 | **61** |
| **Sun** | 45 | · | 55 | 90 | 90 | 10 | 60 | 25 | 100 | **59** |
| **Hentopius** | 10 | 45 | · | 75 | 80 | 45 | 40 | 70 | 60 | **53** |
| **Fastboy** | 10 | 10 | 25 | · | 58 | 25 | 20 | 100 | 0 | **31** |
| **Boar** | 68 | 10 | 20 | 42 | · | 95 | 10 | 50 | 70 | **46** |
| **Demzo** | 65 | 90 | 55 | 75 | 5 | · | 75 | 70 | 5 | **55** |
| **God's Knight** | 35 | 40 | 60 | 80 | 90 | 25 | · | 60 | 0 | **49** |
| **Witch** | 20 | 75 | 30 | 0 | 50 | 30 | 40 | · | 20 | **33** |
| **Skelly Belly** | 60 | 0 | 40 | 100 | 30 | 95 | 100 | 80 | · | **63** |

**Auto Perfect**

| Row beats column | Cat | Sun | Hentopius | Fastboy | Boar | Demzo | God's Knight | Witch | Skelly Belly | **ALL** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Cat** | · | 0 | 95 | 100 | 0 | 12 | 80 | 75 | 10 | **47** |
| **Sun** | 100 | · | 80 | 95 | 95 | 18 | 70 | 85 | 100 | **80** |
| **Hentopius** | 5 | 20 | · | 95 | 100 | 65 | 65 | 10 | 100 | **58** |
| **Fastboy** | 0 | 5 | 5 | · | 90 | 0 | 65 | 75 | 0 | **30** |
| **Boar** | 100 | 5 | 0 | 10 | · | 70 | 0 | 65 | 5 | **32** |
| **Demzo** | 88 | 82 | 35 | 100 | 30 | · | 100 | 35 | 5 | **59** |
| **God's Knight** | 20 | 30 | 35 | 35 | 100 | 0 | · | 30 | 0 | **31** |
| **Witch** | 25 | 15 | 90 | 25 | 35 | 65 | 70 | · | 25 | **44** |
| **Skelly Belly** | 90 | 0 | 0 | 100 | 95 | 95 | 100 | 75 | · | **69** |

### A.2 Full matrices, HEAD (the telemetry above)

**Auto Sweaty**

| Row beats column | Cat | Sun | Hentopius | Fastboy | Boar | Demzo | God's Knight | Witch | Skelly Belly | **ALL** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Cat** | · | 55 | 95 | 90 | 32 | 35 | 52 | 80 | 20 | **58** |
| **Sun** | 45 | · | 40 | 90 | 90 | 10 | 75 | 25 | 100 | **59** |
| **Hentopius** | 5 | 60 | · | 60 | 85 | 50 | 10 | 60 | 25 | **44** |
| **Fastboy** | 10 | 10 | 40 | · | 58 | 25 | 5 | 100 | 0 | **31** |
| **Boar** | 68 | 10 | 15 | 42 | · | 95 | 15 | 50 | 65 | **45** |
| **Demzo** | 65 | 90 | 50 | 75 | 5 | · | 85 | 70 | 0 | **55** |
| **God's Knight** | 48 | 25 | 90 | 95 | 85 | 15 | · | 70 | 0 | **53** |
| **Witch** | 20 | 75 | 40 | 0 | 50 | 30 | 30 | · | 15 | **33** |
| **Skelly Belly** | 80 | 0 | 75 | 100 | 35 | 100 | 100 | 85 | · | **72** |

**Auto Perfect**

| Row beats column | Cat | Sun | Hentopius | Fastboy | Boar | Demzo | God's Knight | Witch | Skelly Belly | **ALL** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Cat** | · | 0 | 100 | 100 | 0 | 12 | 65 | 75 | 0 | **44** |
| **Sun** | 100 | · | 60 | 95 | 95 | 18 | 70 | 85 | 100 | **78** |
| **Hentopius** | 0 | 40 | · | 95 | 100 | 65 | 40 | 20 | 75 | **54** |
| **Fastboy** | 0 | 5 | 5 | · | 90 | 0 | 20 | 75 | 0 | **24** |
| **Boar** | 100 | 5 | 0 | 10 | · | 70 | 0 | 65 | 0 | **31** |
| **Demzo** | 88 | 82 | 35 | 100 | 30 | · | 95 | 35 | 0 | **58** |
| **God's Knight** | 35 | 30 | 60 | 80 | 100 | 5 | · | 35 | 0 | **43** |
| **Witch** | 25 | 15 | 80 | 25 | 35 | 65 | 65 | · | 40 | **44** |
| **Skelly Belly** | 100 | 0 | 25 | 100 | 100 | 100 | 100 | 60 | · | **73** |

Cells are win rates in percent over 20 games, with sides swapped every other game. Many Perfect matchups are 0 or 100 because only the sides and the starting clock vary between Perfect games.

### A.3 Reproducing this

```
npm run skills -- --auto -d sweaty,perfect --no-worth -n 20 -s 1
```

This replays the same games on whatever tuning is in the working tree. The cast telemetry and the rule tests came from a temporary script built on `skill-sim.ts` in a separate copy of the project. It hooks engine internals and was not added to `scripts/`.

### A.4 Not covered

- Behavior telemetry in 2v2, and Classic for anyone but Witch.
- Behavior telemetry on Chill and Normal, except Skelly Belly. Win rates there come from 96 games per warrior.
- Whether the AI would adapt to any of these numbers after retraining.
- The Quick Step shockwave beyond its win rates. It was still being written when the snapshot was taken.
