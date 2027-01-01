# AI training

`npm run train` builds the AI the game plays with: **one small neural network per warrior**. Each one learns to copy the same teacher, the scripted AI at its best. The difficulty (Chill, Normal, Sweaty) is added afterwards by a **human model** that is identical for every warrior. **Perfect** uses no human model: the networks play exactly as trained.

The teacher gives every warrior the same human limits. Imitation quality can vary by warrior, so both the network and the kit can affect win rates.

[← Back to the main README](../README.md) · [AI simulation](ai-simulation.md) · [2v2 AI](ai-2v2.md)

---

## Quick start

```bash
npm run train     # writes src/engine/ai/trainedWeights.json (about 5 minutes on 16 cores)
npm run sim       # benchmark the result
```

The game picks the new weights up on the next build or dev-server reload. When the file has no usable networks (never trained, or trained for an older observation), the game falls back to the scripted AI.

### Keep the best network for each warrior

Run these commands when you already have a complete weights file for the format.

```sh
npm run train:best
npm run train:best:2v2
```

Both commands train normally and compare the final candidate with the file that was active at the start. Each warrior gets a separate decision. For example, Sun can keep his previous weights while Witch adopts hers. The original `train` and `train:2v2` commands still replace weights directly. Use those to initialize a missing file or change the network architecture.

The comparison uses Perfect AI with both networks playing the same seeds, sides and matchups on the current engine. Only the warrior under evaluation changes. Opponents and 2v2 partners keep their previous networks throughout. The default is eight paired trials per opposing warrior per mode, or 128 pairs per warrior with the current roster. A full evaluation adds 2,304 matches. In 2v2, partners and second opponents rotate.

Wins score one point, draws half, and losses zero. Promotion requires all three conditions.

- The combined score improves by at least two percentage points.
- Neither Standard nor Classic drops by more than five percentage points.
- A one-sided paired sign test gives p ≤ 0.05. This counts how often a changed outcome favors the candidate. Tied results carry no evidence.

These thresholds apply separately to each warrior. They cannot guarantee a better combined roster or better play on lower difficulties. Check the selected roster with `npm run sim` or `npm run skills:2v2`. Use fresh seeds periodically to avoid selecting for the same games repeatedly.

```sh
# Train and inspect decisions without changing active weights
npm run train:best -- --dry-run --seed 17

# Re-evaluate an archived candidate without training again
npm run train:best -- --candidate .ai-checkpoints/1v1/RUN/candidate.json --eval-games 16 --seed 29

# Train only these 2v2 networks and leave everyone else unchanged
npm run train:best:2v2 -- --warriors sun,witch,cat --dry-run
```

Replace `RUN` with the directory printed by the trainer. Each run saves `previous.json`, `candidate.json`, `selected.json` and `report.json` under the Git-ignored `.ai-checkpoints/1v1/` or `.ai-checkpoints/2v2/`. The report contains each lineup, seed, score and decision. To roll back, copy that run's `previous.json` over the corresponding active weights file. The `--out` option sets both the incumbent file and the destination. Use a copy to experiment. The `--check-games` option controls the separate teacher comparison.

### Repair networks that trail the teacher

Use the repair command to target warriors whose AUTO or CLASSIC win rate falls more than 10 points below the teacher:

```sh
npm run train:repair -- --warriors sun,cat,gods_knight
```

It checks the active weights against the teacher, tests recent committed weight versions, and fine-tunes any remaining deficits. A candidate must reduce the largest teacher gap without a significant trade-off between modes, then pass a fresh-seed comparison before it is installed. Use `--dry-run` to inspect without installing, `--candidate <file>` to include an archived candidate, or `--history 0` to skip Git history. Each run saves its report and selections under `.ai-checkpoints/repair/`; `--check-games` controls both comparisons. Omit `--warriors` to check the full roster.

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
| STICK | Frames where the network's stick is within one notch (of 5) of the teacher's |
| E / Q / W | Frames where the teacher held that button: the share where the network held it too (Q and W are Classic only) |
| IDLE | Frames where the teacher held nothing: the share where the network held nothing |
| AUTO / CLASSIC | Win rate against the teacher. Left of the arrow: this warrior played by the teacher. Right: played by its network. Same opponents, same seeds. |

STICK, E, Q, W and IDLE only count matches the network never trained on: about 1 in 20, held out whole and the same ones in every round (`HOLDOUT_EVERY` in `train-ai.ts`). Neighboring frames of a match are nearly the same, so holding out single frames would flatter these columns.

**The last two columns are the ones to watch.** A network that copies its teacher well wins about as often as the teacher does. Yellow means more than 10 points off, red more than 20. With the default 10 games per matchup each cell is 70 games, and a gap of 10 to 15 points in one cell can still be noise. If one warrior keeps showing red across seeds, its network copies worse than the others, and that would make the AI unfair to it.

The teacher column on its own is also useful: it is the balance at perfect execution, with no human model at all.

---

## Difficulty: the human model

The networks themselves have no difficulty. Each difficulty applies the same human limits to whichever warrior is playing (`HUMAN_MODELS` in `src/engine/ai/policyNet.ts`). **Perfect** applies none: no reaction delay, no misreads, no hesitation, so it plays at the teacher's level (the warrior-select AI Level 💯). It even follows every hidden Mr. Eyeball shot exactly, however many are in the air, which no human can.

| | Sweaty | Normal | Chill |
|---|---|---|---|
| Reaction time: the opponent, balls, Winions and hazards are seen this late | 133 ms | 200 ms | 333 ms |
| Misread of where the opponent, its beam, slap or fist is (re-rolled every ~⅓ s) | ±0.06 | ±0.35 | ±1.2 |
| Misread of where each ball lands (fixed per ball) | ±0.06 | ±0.35 | ±0.8 |
| Balls never noticed | 2% | 12% | 30% |
| A Mr. Eyeball shot followed through its invisible stretch (settled once, as it vanishes: each other attack flying at you then cuts the odds, shown here with 2 others in the air) | 95% (86%) | 30% (18%) | never |
| ...one that was lost is a surprise when it pops back: seen this much later, on top of the reaction time (it reaches you 0.45 to 0.7 s after it pops back) | 0.04 s | 0.35 s | 0.45 s |
| ...and never noticed at all, even after it pops back | 5% | 30% | 75% |
| ...a followed one's landing spot, while it is hidden, misread this many times more than a ball's | 1.5x | 2x | |
| Flying Sacred Swords never noticed (a big glowing blade: half as often as a ball) | 1% | 6% | 15% |
| An enemy Speed of Sound read as a barrage to keep running from (chance per ~½ s; unread, its balls are dodged one by one) | 70% | 35% | 10% |
| Each Speed of Sound bolt is seen this long after it is thrown, on top of the reaction time (a bolt crosses the court in about 0.4 s) | 0.2 s | 0.25 s | 0.3 s |
| An enemy God's Hand tell noticed at all (once per cast; unnoticed, the fist is a surprise) | 95% | 45% | 20% |
| ...and noticed this far into its 0.7 s tell, on top of the reaction time | 0.05 s | 0.15 s | 0.2 s |
| An enemy Homing Ball read as one to keep running from (once per ball; unread, it gets a sidestep, which it bends after) | 70% | 40% | 15% |
| The enemy Mr. Eyeballs' rhythm followed: when each spits next (chance per ~½ s; unread, each eyeball is a surprise) | 70% | 35% | 10% |
| Plays the clock (chance per ~4 s): ahead, God's Knight sits on a ready fist that keeps a Sun out of his Sunray (otherwise he just throws it) | 30% | never | never |
| Minds the Witch's own Ritual drain (chance per ~4 s): dodges inside the circle where she can, and skips a step back in that burns more than it buys (otherwise she wanders out and in, burned each time) | 85% | 35% | never |
| Stick noise (how often a less-than-best direction is picked) | 0.1 | 0.35 | 0.8 |
| Skill hesitation: chance per ~½ s that a ready E / W gets pressed | 100% | 75% | 35% |

The Mr. Eyeball rows (`STEALTH_SENSE` in `src/engine/ai/tactics.ts`, shared with the scripted AI) decide who gets hit by the stealth shots. A step out of an eyeball's lane takes well under 0.1 s, so only a surprise that eats up the whole time after it pops back makes it land: Chill and Normal mostly get hit by the ones they lost (Normal follows one now and then), Sweaty follows nearly all of them and still reacts in time to the rest. About half of the shots still on course when they pop back miss anyway, because the fighter was already walking out of the lane.

The God's Hand and Speed of Sound rows decide who gets out of them. A fist lands 0.7 s after the cast, right where they stood, and walking out from under it takes up to 0.23 s, so whoever sets off within 0.47 s gets away. Sweaty is on its way after 0.18 s and almost always makes it. Normal needs 0.35 s, so it gets out of the fists it notices. Chill needs 0.53 s, too late unless it was already walking the right way. In the skill report the hand hits 79% of its casts on Chill, 48% on Normal, 10% on Sweaty and 3% on Perfect. A bolt takes about 0.12 s to step out of, so only Sweaty still sees some in time; Normal and Chill only avoid the bolts they were already moving away from.

Chill is sloppy on purpose: it can misread where you stand by more than a body width (a fighter is about 1.1 across), so the shots and skills it lines up often miss by themselves. Kits whose damage does not depend on lining up (Boar's armor and aimed Rage boulders, Demzo's wide Hellfire and Soul Siphon) hold up best there.

Its own fighter (HP, cooldowns, position) is always seen live, the way a player knows what they are doing.

**Fastboy's Speed of Sound is timed at Sweaty and Perfect (1v1).** The networks copy the hold loosely (they let go about halfway, whatever is coming), so there his E follows the scripted plan in `src/engine/ai.ts` (`timesSpeedOfSound`) while the network plays everything else: hold the charge to the cap, let go early just before a hit lands or as an enemy Sunray fires (he outruns the beam and the rooted caster eats the Dash Balls), and against a Sunray only start charging when the next one is close. Sweaty sees the beam 0.15 s late. Chill, Normal and 2v2 use the network's own press.

**Two old flaws in the teacher every warrior shares are fixed** (`src/engine/ai/tactics.ts`, used by the teacher and the network's inputs alike):

- **No more jitter inside a Sunray.** The step out of a beam (`hazardStepSide`) was decided afresh every tick, so it flipped each time the tracking beam slid past the fighter's center or his x crossed the "too near the wall, cross the beam instead" line: about 19 turns a second in the beam. A fighter already on his way now keeps going until the wall ahead is near, and a run across the beam carries on until it is past it (about 2 turns a second, mostly at the walls; a slow fighter such as a Boar in Iron Hide still turns back when the faster beam overtakes him).
- **No more standing still with a skeleton on him while a ball lands beside him.** The ball dodge held still once clear of the ball, whatever was hacking at him. Now it runs from a latched Q / W skeleton (`skeletonEscapeX`) by a way the ball is not coming down, out past the ball's lane when that lane covers the escape spot, and only stays when both ways cross a ball. Standing still with one latched and a ball on its way fell from 70% to 8% of that time. A Requiem hunter is still not run from, by design: it chases again and latches straight back.

**Two AIs no longer freeze in front of each other** (the same files, and `src/engine/ai/teamTactics.ts` for 2v2; checked by `scripts/ai-standoffs.test.ts`):

- **A ball landing beside us is not the ball to dodge.** Read as one it only said "hold", so two Cats whose shots kept landing just beside each other stood still for most of a match, in a Yarn Patch or not.
- **Somebody always moves first.** Two Suns rooted themselves in each other's beam, or both waited. `hasInitiative` hands out turns by the match clock: on its own turn a fighter stops waiting. Sun and God's Knight each saved their ultimate for the other's: there God's Knight opens (below).
- **Sun keeps his beam from a ready Soul Siphon** (`siphonReadyIn`), which drinks it to the end with both of them rooted, and drops it in a race of beams he is losing (`winsSunrayRace`).
- **In Classic nobody parks.** The spot to reload at strolls (`classicReloadX`), and a fighter kept from lining up by a patch, a puddle or a Hellfire column strolls beside it (`besidePatchX`) and throws anyway (`pennedIn`).
- **2v2 teammates making room for each other** no longer stop a hair too close and stay there, and Demzo only lines his Hellfire up on two enemies where he would also cast it.

**A standoff is only worth it to whoever wins it** (`clockRead` in `tactics.ts`, read by the teacher and the networks' inputs alike). When the time runs out HP decides, so both AIs always know who is ahead (in 2v2 by the HP of both teammates) and how long is left (a Deathmatch's overtime included):

- **Ahead: no hurry.** God's Knight keeps his fist ready, which keeps a Sun out of his Sunray (Perfect always does, Sweaty now and then, Normal and Chill never), and in Classic Demzo keeps his Soul Siphon for it.
- **Not ahead, time running out: the last push.** It starts 12 s before the end, and 0.4 s sooner for every HP behind (half that in 2v2). Nothing is saved any more: no leap kept for a big hit, no Siphon kept for a Sunray, no turns between two Suns, a Rage or a Hellfire goes off without waiting for its moment, and Fastboy lets go of his charge while there is time for the whole run.
- **Sun never beams into a ready fist, not even then.** Rooted for at least 1 s, he takes it for certain. If God's Knight won't throw it because he is ahead, Sun saves the beam for the last 0.6 s, when no fist can land any more. With 10 s left, 3 HP behind and both ultimates ready that wins him 28% of the matches at Perfect; beaming right away wins none, never beaming 16%.

**God's Knight throws the sword first, then the fist** (`godsHandPlan`, `swordHerdX`). An enemy who sees the fist coming steps out from under it, so with the fist about ready he throws his sword where they will step out, on the side with more room, and brings the fist down while it is on its way or planted there. With no sword in place he still throws the fist within 4 s: he is the one who opens.

**Dodging got more exact** (checked against the simulation itself in `scripts/ai-standoffs.test.ts`). It mostly cost God's Knight, and Demzo at Perfect, who had been living off these mistakes:

- **A shot sent back at an angle sweeps a wider lane** (`sweptLane`). Read as a straight one, it hit whoever had stopped just beside it, usually by a ball of their own off a Divine Aegis.
- **A Hellfire column is only past once its back edge has left the whole body** (`passedAt`). Nearly everyone left the gap a quarter second too early and burned on the way out, about 20 HP a match at Perfect. Nobody walks across a column they stand right beside any more either.
- **A planted Sacred Sword is in the way** (`plantedSwordLanes`) when picking where to dodge a ball or a fist.

Two rules keep this model from favoring some kits over others:

- **Every difficulty moves at full speed.** The old scripted AI moved slower on Chill. That is not a human limit (a casual player holds the key down as far as anyone), and it skewed Chill: God's Knight won 16% there, and 49% without it.
- **No random button presses.** E, Q and W are only pressed when the network wants them, and difficulty only delays them. Random skill presses cost a precision kit (a wasted God's Hand, a mistimed Aegis) much more than a press-whenever-ready kit.

One exception, by design: **Skelly Belly's Bone Wall and Requiem are a plan, not a reaction**, so no difficulty hesitates on them (`skellyPlannedPress` in `policyNet.ts`). Every level plays them the way Sweaty does: the wall goes up whenever it is ready (what Auto does by itself), the army is called the moment the fresh wall it waited for rises (with at least `REQUIEM_WALL_MIN_SKULLS` skull ready to raise: a wall goes down on its first hit, so a wall alone never starts it), and the crawl ends once every skull is up and no wall of his still stands (his skeletons alone never keep it on). A wall guards a Requiem only in its first second, so with hesitation Chill missed that window, sat on a full army for about 7 s a game and crawled on with nothing left to raise. Dropping the crawl early to step out of a ball is a reaction and keeps the hesitation, and so does the rest of his play (seeing late, misreads, stick noise): Chill Skelly still dodges like Chill.

---

## What the network sees

`src/engine/ai/observation.ts` builds the input, the same layout for every warrior:

- **Header:** game mode, and which warrior the opponent is
- **Self (live):** position, speed, HP, every cooldown, and its own kit's state (beam, stance, armor, stacks...)
- **Clock:** the rhythms the teacher strafes and pressure-throws to. Every fighter strafes to its own, so in 2v2 two teammates read different ones.
- **Opponent (from the world frame):** position, speed, HP, cooldowns, kit state, and its active hazards (Sunray, God's Hand, Tentacle Slap, Hellfire, planted sword). Also the teacher's own timing reads (`src/engine/ai/tactics.ts`): how soon its big hit can come (Sunray, Speed of Sound, God's Hand, Tentacle Slap, Rage, the Homing Ball), which a leap is saved for; whether it is pinned (rooted, or crawling at under half speed), which every warrior punishes by lining up on it; how long its ball stopper (Solar Wind, Flick) stays down, which opens a Rage window; how soon its root punish (Rage, God's Hand) can come, which a Sunray is not started into (a God's Hand only counts while the beam could not be dropped yet, and neither counts when it can't land before the time is up: `rootPunishIn`); how soon its Soul Siphon can drink a Sunray; and whether a Hellfire column has yet to pass the line a Rage would hold.
- **Aim, at aiming resolution:** the offset to the opponent now and a moment ahead, scaled so ±0.6 court units fill the range. Lining up a beam, a slap or a fist is decided within a few tenths of a unit, which the court-wide scale squeezes into a sliver. Without this block, Sun's network steered its beam badly (it won 26 points less than its teacher in Auto).
- **Balls (5 slots, soonest first):** where each will land, when (a Homing Ball still drifting counts its surge, not its drift), how wide, how hard it hits, what kind it is, whether it burns (Hellfire), what a hit costs (damage, plus a slow's or an Ink stack's lasting harm) and whether it is a big shot. Tracked as the teacher tracks them: a ball our own Winions or Bone Wall will stop is left out (each Winion eats one; a wall guards like one Winion per hit it has left, so a big shot only halves on its first guard), a Skeleton Ball counts like any straight shot, a hidden Mr. Eyeball shot shows only while it is followed (the teacher follows them all), a ball of ours a raised Aegis will send back shows as it leaves the hand, and a flicked or parried ball lands where its wall bounces take it.
- **Dodge reading:** the ball to dodge, the lanes the balls will sweep (merged), the nearest free spot on each side (reachable in time, with room left behind it), and the spot the teacher itself picks: the best one whose way there never crosses a ball's lane while that ball is passing, or, when no spot is safe, the cheapest way (a quick step through one Hellfire burn tick beats eating an Ember), and what it costs (`pickDodgeSpot` in `tactics.ts`). A Hellfire column already standing beside us is a wall, not the ball to dodge, and so is any ball whose lane we already stand clear of. Also: drop a crawl (Speed of Sound charge, Requiem) now to make a spot only full speed reaches; don't start one in a lane it could not leave in time; Boar trading small balls on his Iron Hide while the opponent is pinned; which way to keep running from a Speed of Sound barrage; which way to step out of a planted sword, a Sunray or a Tentacle Slap (`hazardStepSide`, `slapEscapeSpot`; 0 while a ball or a fist has to be dodged first); whether our raised Aegis still parries or soaks the ball to dodge when it lands (`blockerHoldsFor`: a parry window can run out just before); and whether the God's Hand fist is coming down on us, and which way to step out (`handDodgeX`: the side whose way there takes no ball either, up to a wall when the wall is still clear of it; the fist also counts as one more lane when picking where to dodge a ball). This is the teacher's own dodge geometry, and it made the biggest difference to how evenly the networks copy it. When the teacher's dodge became time-aware and this input still showed only the old geometry, the copies got much worse (every network lost 5 to 35 points more than its teacher).
- **Leap reads:** three more of the teacher's own triggers from `tactics.ts`, the same for every warrior: a leap used now would still be coming back when the opponent's big hit can come (so it is saved); a leap now clears the Tentacle Slap coming at us; the next throw would leave mid-leap without landing into a ball (Cat's aimed volley). Without them Cat's network won 25 to 32 points less than her teacher in Auto, because those decisions hang on thresholds a network has to guess from raw timers.
- **God's Hand reads:** it locks onto the closest enemy where he stands on the cast, so there is nothing to line up. What the network gets is the teacher's own read (`godsHandPlan` in `tactics.ts`): how much time the enemy would have to spare walking out from under a hand cast right now (his speed, a stun or beam holding him, the walls, one of our swords coming down his way out), and whether that makes it worth casting: he can't get out, or one of our swords is where he would step out (or we have waited long enough for one). It is not thrown into a raging Boar's full armor, and against a Sun whose Sunray is nearly back it is kept ready while we are ahead. Before the fist, the input for where to walk points to where the next sword should leave from (`swordHerdX`), in Auto too. In 2v2 it is read for the enemy it would really lock onto, who may not be the one this AI is on.
- **Winions:** ours and the opponent's, nearest first. For each: seconds until it spits its next Mr. Eyeball (a fixed base cooldown, `WINION_EYEBALL_COOLDOWN_SEC`). For each side: the eyeball fire rate (Winions × beats), accelerated while Witch stands inside her active Cursed Ritual Circle. Our own beat is always known; the opponent's only when the human model follows it.
- **Skelly Belly:** our own Requiem as the teacher plays it (on; whether the teacher wants it on now; whether it would press E right now to switch it on or off; whether the army of skulls is ready; whether to raise the Bone Wall first; whether a fresh wall stands to call the army behind; how long Q / W stay locked after it), skulls left to raise (out of the 10 the field holds), skeletons on the court (one latched on them, hunters raised by Requiem, how many are still on their way for its 2x speed to rush), our Bone Wall (standing in front of us, hits and time left), whether an area attack is on, and whether any ball is coming. Theirs: a Requiem (their skeletons run twice as fast), and the Bone Wall in front of them (a beam into it is knocked off). Enemy skeletons coming at us (3 slots, soonest first): where each crosses our line, when, whether it is latched, in our lane, or a hunter (it walks straight at us and never gives up, so it has no lane). Then the teacher's skeleton escape (run from a latched one until it gives up, or step out of the lane of one about to latch) and whether a hunter is on us, which only a ball stopper (Flick, Aegis, Soul Siphon) or a ball gets rid of. Every warrior gets these inputs, Skelly Belly or not.
- **Yarn Patch:** an enemy Cat's Tangled Yarn Patch on our line: whether there is one (its lob shows where it lands), its edges, how long the lob and the patch have left, whether we stand in it, and the way out (its nearer edge on the court, or the other one when a ball is coming down the near way only). In Classic, a fighter waiting beside one sees its edge move past him whenever he should step away from it, which keeps him strolling there. The teacher keeps out of it and never walks across it when no ball needs dodging, and counts each burn tick in it when picking where to dodge a ball (never a reason to take one). A Boar ignores it on his Rage dashes; a Witch holding her Ritual Circle stays in it. Every warrior gets these inputs.

The network outputs a stick position (5 notches, blended) and hold-or-not for E, Q and W. The stick it learns is where the teacher *wants* to go; the game then glides the stick there the way it does for the teacher (`easeStick` in `tactics.ts`). A weights file from before this has no `"steer": "want"` and is played as it was trained; `npm run train:2v2` asks for a new `npm run train` first. In Auto, Q and W are cast by the game.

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

- **The networks copy the teacher, so they share its strengths and blind spots.** Where the scripted AI plays a kit badly, the trained AI does too. To tell a weak kit from weak AI play, compare its modes and probe its skills. The Witch prefers safe positions inside her Cursed Ritual Circle, steps outside only when no safe in-circle dodge is available, then returns while the circle remains active. During the circle, her Hex Bolts target the opponent's current position; in Classic, the AI throws when Q is ready and the opponent can be hit, rather than waiting to line up.
- **Copies are close, not exact.** See the AUTO / CLASSIC columns. The remaining gaps are mostly the network pressing a skill a frame or two later than the teacher.
- **Each training run is a little different.** Two runs with the same skills can move one warrior's `npm run sim` total by about 5 points (more in a single matchup), because each run's networks copy some warriors a bit better and others a bit worse. Before reading a small balance change into the sim, train with two or three seeds (`-s 2`, `-s 3`) and keep the run whose AUTO / CLASSIC columns are closest to the teacher. Pick by how faithful the copies are, not by which run looks most balanced.
- **A next step** would be self-play reinforcement learning on top (each network improving past its teacher, with the same budget per warrior). It needs far more compute than this trainer.
