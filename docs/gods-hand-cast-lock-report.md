# God's Hand: Lock on Cast (rework report)

God's Hand now locks onto the closest living enemy the moment it is cast. The fist lands on that spot 0.70s
later, even if he has walked away by then. Its 5.0s cooldown runs from the cast, and `GODS_HAND_CAST_SEC` is
gone.

- **It works as planned.** Tests, type checks, build and lint pass. The AI was retrained for 1v1 and 2v2 and
  walks out from under the hand: from Normal up it gets hit no more often than by the old one.
- **Requiem needed no fix.** It only speeds up what is already moving. For the hand that is the fall alone
  ([section 2](#2-requiem-audit)).
- **God's Knight is now too strong.** He went from 48% to 58% in 1v1 and from 54% to 63% in 2v2. The goal for
  him is 53% or a little more.
- **Suggested next step, not applied:** shorten the hand's stun from 2.0s to 1.5s. Played together with two
  small buffs for Witch and Fastboy, that puts him at 53% in 1v1 and 58% in 2v2. The cooldown and the timing
  stay as they are ([section 4.8](#48-recommended-next-steps)).

## 1. Summary of changes and modified files

### 1.1 God's Hand, before and after

"Working copy" is the game as it stood when this work began: the last commit plus three edits to God's
Knight's constants that were not committed yet. Every "before" number in this report was played on it.

| | Last commit (`7e50fdb`) | Working copy before | Now |
| :--- | :--- | :--- | :--- |
| Where the fist strikes | God's Knight's own x | God's Knight's own x | **where the closest living enemy stood on the cast** |
| Raise + launch = time to land | 0.25 + 0.20 = 0.45s | 0.25 + 0.25 = 0.50s | **0.35 + 0.35 = 0.70s** |
| ...while an allied Requiem is in effect | 0.38s | 0.42s | **0.58s** (the launch alone is faster) |
| Cooldown starts | 0.70s after the cast | 0.50s after the cast | **on the cast** |
| `GODS_HAND_COOLDOWN_SEC` | 5.0s | 5.0s | 5.0s |
| From one cast to the next | 5.70s | 5.50s | **5.00s** |
| The landed fist stays | 0.60s | 0.60s | 0.60s |
| Damage, stun, edge punch | 12, 2.0s, +5 on the wall | the same | the same |
| Divine Aegis cooldown (one of those edits, kept) | 4.0s | 4.5s | 4.5s |

- **The lock.** On the cast the hand takes the closest living enemy's position, once, in 1v1 and 2v2. Nothing
  moves it afterwards, so that enemy has the whole 0.70s to walk out. If he is knocked out in the meantime, or
  God's Knight is, the fist still lands where it was aimed and hits any enemy standing there. As before, only
  an enemy God's Hand that hits God's Knight first cuts it short.
- **The edge punch** is decided from the locked spot, no longer from where God's Knight stands. An enemy at
  2.75 or further from the middle gets the punch at that edge (at ±3.4). On the 2v2's wider court those are
  3.30 and ±4.08.
- **God's Knight stays free.** He moves at full speed and casts Q and W the whole time. The next hand can be
  cast once the last one has landed and its cooldown is over.

### 1.2 Where this differs from the original brief

- **Timing.** The brief said 0.25 + 0.25 and allowed for a longer cooldown. A later instruction replaced both:
  no cooldown increase, and 0.35s each for the raise and the launch.
- **Files.** The constants live in `src/engine/warriors/constants/gods_knight_skills.ts`;
  `src/engine/constants.ts` holds nothing about God's Hand. The temporary `+ 5.25` was already gone when the
  work began.
- **Draft.** There is no Draft mode in the repo, so there was nothing to run for it. The closest stand-in is
  how each skill compares with the other skills in its slot
  ([section 4.5](#45-skill-against-skill-in-the-same-slot-the-closest-thing-to-draft)).

### 1.3 `GODS_HAND_CAST_SEC` is gone

It once ended the cast lock on God's Knight. Since he can act freely during the hand, all it still did was
delay the cooldown. Everything that read it now reads the hand itself:

| Was read by | For | Now uses |
| :--- | :--- | :--- |
| `pass1Skills.ts` (the hand's skill entity) | starting the cooldown late, with a `cooldownStarted` flag | the cooldown starts with the cast; the hand no longer has that flag |
| `godsKnight.ts` | blocking the next cast until the cooldown had started | "no hand of his is still on its way down" |
| `ultReady.ts`, the HUD's E button | showing E as active | active until the fist lands, then the rest of the cooldown (4.3s), which has been running since the cast |
| `GodsKnightRig.tsx` | lowering his arms | the hand's own progress, then 0.25s to lower them (looks only) |
| `Showcase.tsx` | the preview pose | the real tell and linger |
| `ai.ts`, `tactics.ts`, `observation.ts` | when the next hand can come | the cooldown itself |

### 1.4 The AI

**Getting out from under it.** The hand now lands right on whoever it locks onto, so left and right are about
equally far. The AI takes the side where no ball is coming down, and it no longer dodges a ball by stepping
back under the fist.

**Casting it.** There is nothing to line up anymore, so all the code that walked God's Knight into position is
gone. Before a cast the AI works out how much time the enemy would have to spare if he left at once: his
speed, a stun or a beam holding him, the walls, and any sword coming down his way out. It casts when

- he can't get out in time, or has under 0.2s to spare; or
- he would still be standing under the fist if he never noticed it. The cast roots nobody and costs only its
  cooldown, so it is worth the try.

It does not cast into a raging Boar whose armor would soak it. Against a Sun whose Sunray is nearly back it
waits for the beam, which roots him, unless God's Knight is more than 15 HP behind.

**Sun's side of that.** He used to beam into a ready hand once he was behind on HP or God's Knight was far
away. The hand now reaches him from anywhere, so that rule is gone. In return he only stays out of his beam
while the hand could land before he can cancel it (1.0s).

**In 2v2** the AI judges the enemy the hand would really lock onto, who may not be the one it is fighting. It
also counts a teammate's Requiem in the fall.

The difficulty settings for noticing a hand ([AI training](ai-training.md#difficulty-the-human-model)) are
unchanged.

### 1.5 Modified files

| File | Change |
| :--- | :--- |
| **Rules** | |
| `src/engine/warriors/constants/gods_knight_skills.ts` | raise and launch at 0.35s, `GODS_HAND_CAST_SEC` removed, comments |
| `src/engine/skills/godsHandTiming.ts` | new `godsHandStrike`: slam or edge punch for a locked spot, shared by the game and the AI |
| `src/engine/skills/pass1Skills.ts` | locks on the cast; no cooldown state on the hand anymore |
| `src/engine/warriors/godsKnight.ts` | when it can be cast, tooltip, notes |
| `src/engine/simulation.ts`, `src/engine/ultReady.ts`, `src/engine/types.ts` | notes, the E button's busy state, the 2v2 lock read |
| `src/net/protocol.ts` | version 21 → 22, so an old build can't be paired with a new one |
| **AI** | |
| `src/engine/ai/tactics.ts` | the new cast plan, the dodge that minds the balls, Sun's wait |
| `src/engine/ai.ts` | the scripted AI uses them; aiming code removed |
| `src/engine/ai/observation.ts` | what the networks see: worth casting, the enemy's time to spare, which side to run to |
| `src/engine/ai/teamView.ts` | 2v2: who the hand would lock onto |
| `src/engine/ai/trainedWeights.json`, `trainedWeights2v2.json` | retrained |
| **Looks and texts** | |
| `src/scene/warriors/GodsKnightRig.tsx`, `src/scene/Showcase.tsx` | arms and preview follow the hand's own clock |
| `src/game/warriorMeta.ts`, `src/engine/warriors/skellyBelly.ts`, `src/engine/warriors/constants/skelly_belly_skills.ts`, `src/ui/GameHud.tsx` | descriptions of the hand and of Requiem |
| **Tests and docs** | |
| `scripts/verify-skill-entity.ts`, `scripts/verify-team-play.ts` | four new test suites, two updated |
| `docs/ai-training.md`, `docs/ai-2v2.md`, this report | |

## 2. Requiem audit

**Result: no rule needed fixing.** Requiem speeds up five things, all of them already moving. It speeds up no
cast, raise, linger or cooldown. One text overstated it and is corrected: the tooltip on a teammate's Requiem
badge said "shots and abilities boosted 1.5x".

All five use the same constant, `REQUIEM_SKELETON_SPEED_MULT` (1.5), while a living Skelly Belly on that side
has Requiem on, or in the 1.0s it lingers.

### 2.1 What Requiem speeds up

| Effect | Mode | What is 1.5x as fast | What keeps its normal time |
| :--- | :--- | :--- | :--- |
| Allied skeletons (from a Skeleton Ball, a Bone Wall, a skull or a spawner) | 1v1, 2v2 | walking | their swings (every 1.0s), latching on, hops |
| Skeleton Ball | 1v1, 2v2 | its flight | its cooldown, the hop back after a hit |
| A teammate's shots: every basic ball, Sacred Sword, Hellfire columns, Speed of Sound's Dash Balls, and the rest | 2v2 | their flight | attack rate, wind-ups, cooldowns, burn ticks, a planted sword |
| A Sun teammate's Sunray | 2v2 | steering the beam | its length, damage ticks, cancel delay, cooldown |
| A God's Knight teammate's God's Hand | 2v2 | the launch: 0.35s → 0.23s | the raise (0.35s), the linger (0.60s), the cooldown (5.0s) |

- A shot already flying when Requiem starts or ends changes speed there and then.
- A shot sent back by a Divine Aegis, a Flick or a raging Boar loses the boost at once. It only gets one again
  if it now flies for a side with its own Requiem.
- If Requiem ends during the hand's launch, the rest of the launch runs at normal speed.

### 2.2 Checked and on normal time

| Belongs to | Not sped up |
| :--- | :--- |
| Skelly Belly | Skeleton Ball and Bone Wall cooldowns, how long a Bone Wall stands (3.0s), a skull's flight, burying (0.5s) and lifespan (12s), a latched skeleton's swings, Requiem's own cooldown |
| Requiem's own beats | one skull raised every 0.5s, one skeleton from the spawner every 1.0s |
| Teammates | every cooldown and attack cycle, Hellfire's wind-up, the Speed of Sound charge, Sunray's length, Rage, Cat Leap and its yarn patch, the Cursed Ritual, a Winion's age and spit rate, the age and length of every skill entity |
| Enemies | everything |
| Looks | the overlay on a Hentopius teammate's Tentacle Slap is drawn only; the slap is not faster |

A new test plays all of this instead of only reading the code. It runs 16 matches (each of the other eight
warriors as Skelly Belly's teammate, Auto and Classic) with Requiem on and again with it off, on the same
inputs. All 26 clocks that ran match tick for tick.

## 3. Verification and training

### 3.1 Checks

All run on the final code with the new networks.

| Check | Result |
| :--- | :--- |
| `npm test` | all 83 suites pass, and 8 more in builds with other constants (about 5 minutes) |
| `npx tsc -b` | no errors |
| `npx tsc -p scripts` | no errors |
| `npm run build` | passes |
| `npm run lint` | passes; the same 29 warnings as the last commit, none new |
| In the browser (headless Chrome, stepped tick by tick) | 1v1, 2v2, and 2v2 with Requiem: the rune, the raise, the fall, the landing and the linger match the rules on every tick checked; no console errors |

In the browser the E button reads ACTIVE until the fist lands, then counts down what is left of the cooldown
(4.3s).

### 3.2 Tests for this change

| Asked for | Covered by |
| :--- | :--- |
| Locks onto the closest living enemy on the cast and does not move | 1v1: "God's Hand cast lock". 2v2: `verifyGodsHandTeamLock`, for both sides and both slots, with the enemies at different distances, a knocked-out one skipped, and the locked enemy or God's Knight knocked out mid-fall |
| Impact, linger, cooldown | Lands 42 ticks after the cast (0.70s), stays 36 ticks (0.60s), cooldown full on the cast tick and never restarted, also when the hand is cut short |
| Requiem speeds up the launch alone | Lands on tick 35 with Requiem on throughout; raise, linger and cooldown as ever; Requiem starting or ending mid-launch; the on/off comparison above |
| Replays | Fresh, on a reused simulation and from a snapshot in the middle of a hand: identical every time, 1v1 and 2v2 |
| The AI (added) | All nine warriors walk out from under it, from 11 spots each (99 casts): the scripted AI every time, the networks on Perfect 98 times. With a ball coming down one side, the scripted AI takes the other; God's Knight casts at a held enemy from anywhere and never into a raging Boar's full armor |

### 3.3 Training, 1v1

`npm run train` with its defaults (6 rounds × 3 games per matchup and mode, 14 epochs, seed 1), 15 threads, on
a Ryzen 7 6800U laptop.

- 2,916 matches, 1.72 million frames, 22m 55s.
- The stick matched the teacher on 82% of frames after the first round and 93% after the last. The "teacher"
  is the scripted AI that the networks copy ([AI training](ai-training.md) explains the terms).

| Warrior | Stick | E | Q | W | Idle | Auto: teacher → network | Classic: teacher → network |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Cat | 96% | 91% | 96% | 97% | 99% | 44% → 40% | 51% → 48% |
| Sun | 93% | 91% | 99% | 100% | 98% | 84% → 74% | 89% → 76% |
| Hentopius | 90% | 92% | 94% | 99% | 99% | 52% → 50% | 64% → 64% |
| Fastboy | 94% | 95% | 99% | 100% | 98% | 35% → 24% | 30% → 27% |
| Boar | 96% | 100% | 94% | 100% | 100% | 26% → 29% | 43% → 43% |
| Demzo | 93% | 92% | 94% | 99% | 99% | 68% → 64% | 61% → 57% |
| **God's Knight** | **90%** | **100%** | **94%** | **99%** | **100%** | **34% → 34%** | **30% → 31%** |
| Witch | 91% | 91% | 99% | 99% | 98% | 20% → 24% | 11% → 18% |
| Skelly Belly | 93% | 100% | 89% | 100% | 100% | 75% → 76% | 71% → 68% |

The last two columns matter most: how often a warrior beats the scripted teacher when the teacher plays him,
and when his network does. Close numbers mean a good copy. God's Knight's is as good as exact. No warrior is
more than 20 points off. Sun (10 and 13 points under his teacher) and Fastboy in Auto (11 under) are the
weakest copies, so a small drop for those two in section 4 can come from the training rather than from the new
hand. Each cell is 80 games.

### 3.4 Training, 2v2

`npm run train:2v2` with its defaults (4 rounds × 4 draws per mode, 12 epochs, seed 1), starting from the new
1v1 networks ([2v2 AI](ai-2v2.md)): 576 matches, 479,069 frames, 7m 17s. The stick matched the teacher on
89.9% of frames.

| Warrior | Stick | Auto: teacher → network | Classic: teacher → network | Against the 1v1 networks, Auto / Classic |
| :--- | ---: | ---: | ---: | ---: |
| Cat | 92% | 31% → 56% | 31% → 38% | 50% / 44% |
| Sun | 90% | 69% → 63% | 56% → 44% | 44% / 44% |
| Hentopius | 87% | 50% → 50% | 44% → 44% | 44% / 50% |
| Fastboy | 92% | 44% → 31% | 44% → 19% | 56% / 56% |
| Boar | 94% | 56% → 38% | 44% → 31% | 44% / 56% |
| Demzo | 90% | 59% → 44% | 75% → 56% | 63% / 63% |
| **God's Knight** | **85%** | **44% → 56%** | **50% → 50%** | **50% / 56%** |
| Witch | 91% | 44% → 50% | 44% → 50% | 63% / 56% |
| Skelly Belly | 89% | 53% → 63% | 63% → 44% | 63% / 50% |

Each of these cells is only 16 games, so read them as "nothing is broken", not as rankings.

### 3.5 Did it learn the new hand?

**Getting out from under it: yes.** The hand is now aimed dead on every time. Even so, from Normal up it hits
no more often than the old one did.

| Casts that hit | Chill | Normal | Sweaty | Perfect |
| :--- | ---: | ---: | ---: | ---: |
| 1v1, before → now | 76% → 79% | 56% → 48% | 12% → 10% | 4% → 3% |
| 2v2, before → now | 71% → 78% | 58% → 58% | 21% → 16% | 14% → 8% |

Walking out takes at most 0.23s, so a defender has 0.47s to react (0.35s while an allied Requiem is in
effect). Sweaty is moving after 0.18s and Normal after 0.35s, so both get out whenever they notice the hand
(95% and 45% of the time). Chill needs 0.53s, which is too late unless it was already walking the right way.
These reaction times are the ones the game already had.

**Casting it: yes.** God's Knight's network presses E on every frame where its teacher does. He casts 8.3
hands a game in 1v1 (6.0 before) and 6.6 in 2v2 (4.2 before): the cycle is half a second shorter, and he no
longer has to walk into line first.

## 4. `npm run skills` and balance

### 4.1 In short

- **God's Knight is up 10 points in 1v1 (48% → 58%) and 9 in 2v2 (54% → 63%).** No other warrior moved by more
  than 4.
- **The hand does not hit more often per cast.** He casts about 40% more of them, and since he no longer has
  to stand in line for it, he also aims his swords better.
- **He wins 81% on Chill, 74% on Normal, 46% on Sweaty and 32% on Perfect** (1v1).
- **That is more than the goal for him,** which is 53% or a little more. Section 4.8 suggests a shorter stun,
  2.0s → 1.5s. It is not applied.

"Before" is the working copy from the table in 1.1 with the old networks. "Now" is the new game with the
retrained ones. Both played the same matchups with the same seeds. A warrior's ALL figure is good to about ±4
points in 1v1 and ±1.5 in 2v2; a single difficulty to about ±8 and ±3.

### 4.2 Win rates in 1v1

Auto and Classic together:

| Warrior | Chill | Normal | Sweaty | Perfect | ALL | Shift (ALL) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **God's Knight** | **54% → 81%** | **71% → 74%** | **38% → 46%** | **29% → 32%** | **48% → 58%** | **+10** |
| Boar | 78% → 72% | 63% → 65% | 46% → 48% | 34% → 34% | 55% → 55% | ±0 |
| Demzo | 56% → 50% | 49% → 47% | 59% → 58% | 68% → 60% | 58% → 54% | −4 |
| Hentopius | 43% → 41% | 62% → 49% | 57% → 56% | 49% → 59% | 53% → 51% | −2 |
| Skelly Belly | 17% → 16% | 36% → 43% | 72% → 72% | 74% → 68% | 50% → 49% | −1 |
| Cat | 42% → 44% | 50% → 48% | 60% → 54% | 49% → 46% | 50% → 48% | −2 |
| Sun | 31% → 28% | 28% → 29% | 44% → 53% | 79% → 79% | 46% → 47% | +1 |
| Fastboy | 58% → 51% | 59% → 60% | 47% → 43% | 34% → 33% | 50% → 47% | −3 |
| Witch | 71% → 67% | 33% → 36% | 26% → 21% | 33% → 39% | 41% → 41% | ±0 |

Auto alone (ALL ±5.5, a single difficulty ±11):

| Warrior | Chill | Normal | Sweaty | Perfect | ALL |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **God's Knight** | **55% → 83%** | **70% → 68%** | **30% → 40%** | **30% → 30%** | **46% → 55%** |
| Boar | 76% → 69% | 54% → 63% | 49% → 50% | 30% → 31% | 52% → 53% |
| Demzo | 55% → 49% | 46% → 45% | 56% → 59% | 68% → 57% | 56% → 53% |
| Cat | 46% → 53% | 58% → 56% | 61% → 56% | 46% → 45% | 53% → 52% |
| Skelly Belly | 14% → 15% | 34% → 48% | 74% → 73% | 75% → 71% | 49% → 52% |
| Sun | 33% → 30% | 24% → 31% | 43% → 57% | 76% → 82% | 44% → 50% |
| Fastboy | 63% → 53% | 68% → 65% | 46% → 36% | 38% → 38% | 54% → 48% |
| Hentopius | 31% → 31% | 54% → 41% | 51% → 55% | 46% → 53% | 46% → 45% |
| Witch | 78% → 69% | 43% → 34% | 40% → 24% | 41% → 44% | 50% → 43% |

Classic alone:

| Warrior | Chill | Normal | Sweaty | Perfect | ALL |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **God's Knight** | **54% → 80%** | **71% → 80%** | **45% → 52%** | **28% → 34%** | **50% → 61%** |
| Hentopius | 54% → 51% | 69% → 56% | 64% → 57% | 53% → 66% | 60% → 58% |
| Boar | 80% → 75% | 73% → 68% | 44% → 45% | 38% → 38% | 59% → 56% |
| Demzo | 57% → 51% | 53% → 49% | 61% → 57% | 68% → 63% | 60% → 55% |
| Skelly Belly | 20% → 16% | 38% → 39% | 70% → 71% | 73% → 64% | 50% → 47% |
| Fastboy | 54% → 50% | 50% → 55% | 48% → 49% | 30% → 28% | 45% → 45% |
| Sun | 30% → 26% | 31% → 26% | 46% → 49% | 83% → 77% | 48% → 45% |
| Cat | 38% → 35% | 43% → 40% | 59% → 52% | 51% → 47% | 48% → 43% |
| Witch | 64% → 65% | 24% → 38% | 13% → 18% | 26% → 34% | 32% → 39% |

God's Knight against each opponent, Auto and Classic together. This is a separate run of 1,024 matches per
version (128 per opponent, ±9):

| Opponent | Before | Now | Shift |
| :--- | ---: | ---: | ---: |
| Witch | 69% | 81% | +12 |
| Hentopius | 67% | 72% | +5 |
| Fastboy | 53% | 71% | +18 |
| Cat | 38% | 61% | +23 |
| Demzo | 40% | 56% | +16 |
| Boar | 34% | 54% | +20 |
| Sun | 33% | 53% | +20 |
| Skelly Belly | 36% | 36% | ±0 |

- In this run his total went from 46% to 61%, more than the report's 48% → 58%. Put together, he gained about
  13 points.
- Skelly Belly is the one who did not notice. On Sweaty and Perfect he still beats God's Knight almost every
  time.
- Boar depends on the difficulty: God's Knight wins 9% on Chill and 27% on Normal, but 88% on Sweaty and 92%
  on Perfect.

### 4.3 God's Hand

| Mode | Per God's Knight game | Chill | Normal | Sweaty | Perfect | ALL |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| Auto | Points | +51 → +75 | +61 → +54 | +19 → +24 | +13 → +16 | +36 → +42 |
| Auto | Hit rate | 75% → 79% | 58% → 50% | 13% → 10% | 4% → 2% | 31% → 27% |
| Auto | Damage / game | 31.1 → 45.0 | 41.6 → 48.4 | 11.6 → 12.2 | 3.7 → 2.9 | 22.0 → 27.1 |
| Auto | Stun s / game | 5.1 → 7.7 | 7.0 → 8.5 | 2.2 → 2.7 | 0.9 → 0.8 | 3.8 → 4.9 |
| Auto | Casts / game | 3.4 → 4.7 | 5.8 → 7.9 | 7.2 → 10.1 | 7.0 → 9.9 | 5.9 → 8.2 |
| Classic | Points | +45 → +66 | +54 → +56 | +20 → +29 | −1 → +12 | +29 → +41 |
| Classic | Hit rate | 76% → 79% | 54% → 46% | 11% → 9% | 4% → 3% | 29% → 26% |
| Classic | Damage / game | 33.6 → 48.0 | 37.1 → 43.2 | 10.0 → 11.5 | 3.3 → 3.8 | 21.0 → 26.6 |
| Classic | Stun s / game | 5.4 → 7.9 | 6.4 → 7.7 | 2.0 → 2.6 | 0.8 → 1.1 | 3.6 → 4.8 |
| Classic | Casts / game | 3.6 → 5.0 | 5.9 → 7.8 | 7.5 → 10.4 | 7.3 → 10.5 | 6.1 → 8.4 |

"Points" is how much of his win rate he loses with that one skill switched off (±3 for ALL).

- **He hits a little less often per cast, and casts about 40% more.** That makes 2.2 hits a game instead of
  1.8. The extra casts come from the shorter cycle (5.0s instead of 5.5s) and from no longer having to line it
  up.
- **Weak players feel it most.** On Chill the lock does the aiming he used to get wrong, and the enemy sees
  the fist too late.
- **On Perfect it is still mostly a threat:** it hits 3% of the time.

### 4.4 Sacred Sword and Divine Aegis

Sacred Sword:

| Mode | Per God's Knight game | Chill | Normal | Sweaty | Perfect | ALL |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| Auto | Points | +49 → +64 | +50 → +39 | +14 → +25 | +25 → +14 | +35 → +35 |
| Auto | Hit rate | 31% → 34% | 24% → 28% | 17% → 26% | 16% → 26% | 20% → 28% |
| Auto | Damage / game | 39.1 → 37.5 | 36.1 → 36.8 | 23.8 → 38.0 | 21.9 → 34.2 | 30.2 → 36.6 |
| Auto | Uses / game | 18.1 → 16.3 | 25.0 → 23.6 | 30.0 → 29.8 | 30.5 → 29.6 | 25.9 → 24.8 |
| Classic | Points | +50 → +70 | +46 → +46 | +30 → +28 | +15 → +22 | +35 → +41 |
| Classic | Hit rate | 32% → 35% | 24% → 29% | 15% → 27% | 15% → 25% | 20% → 28% |
| Classic | Damage / game | 38.4 → 38.4 | 35.5 → 35.5 | 22.1 → 38.5 | 17.5 → 31.4 | 28.4 → 36.0 |
| Classic | Uses / game | 17.1 → 15.3 | 22.6 → 21.0 | 28.3 → 28.0 | 27.9 → 28.3 | 24.0 → 23.2 |

Divine Aegis:

| Mode | Per God's Knight game | Chill | Normal | Sweaty | Perfect | ALL |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| Auto | Points | +49 → +59 | +44 → +21 | +27 → +23 | +29 → +21 | +37 → +31 |
| Auto | Shots stopped / game | 9.4 → 7.7 | 13.8 → 12.5 | 17.9 → 17.4 | 18.7 → 17.9 | 15.0 → 13.9 |
| Auto | Damage / game | 10.5 → 9.5 | 7.8 → 6.6 | 6.1 → 7.2 | 8.1 → 7.5 | 8.1 → 7.7 |
| Auto | Uses / game | 4.7 → 4.1 | 6.5 → 6.0 | 7.8 → 7.7 | 7.9 → 7.7 | 6.7 → 6.4 |
| Classic | Points | +36 → +29 | +51 → +33 | +39 → +34 | +26 → +18 | +38 → +28 |
| Classic | Shots stopped / game | 6.6 → 5.3 | 12.2 → 10.5 | 17.5 → 16.9 | 17.8 → 17.9 | 13.5 → 12.7 |
| Classic | Damage / game | 8.8 → 5.7 | 8.4 → 10.4 | 7.0 → 8.9 | 5.4 → 7.8 | 7.4 → 8.2 |
| Classic | Uses / game | 3.3 → 2.9 | 5.8 → 5.1 | 7.8 → 7.5 | 7.8 → 7.8 | 6.2 → 5.8 |

- **Sacred Sword got better without being touched.** He no longer walks where the hand needs him, so he aims
  his swords: 28% hit instead of 20%. On Sweaty and Perfect they do about two thirds more damage.
- **Divine Aegis is worth less (+38 → +30), not because it does less.** It stops about one shot fewer per
  game. But without it he now still wins 29% of his games, where he used to win 10%: the hand and the swords
  carry him.

### 4.5 Skill against skill in the same slot (the closest thing to Draft)

| Warrior | Skill | Points before | Points after |
| :--- | :--- | ---: | ---: |
| Cat | Cat Leap | +44 | +43 |
| Demzo | Hellfire Firestorm | +45 | +42 |
| God's Knight | God's Hand | +33 | +41 |
| Skelly Belly | Requiem | +37 | +39 |
| Hentopius | Tentacle Slap | +39 | +39 |
| Sun | Sunray | +36 | +38 |
| Fastboy | Speed of Sound | +32 | +34 |
| Witch | Ritual | +31 | +29 |
| Boar | Rage | +13 | +17 |

God's Hand moved from sixth to third among the nine E skills. It is level with Cat Leap and Hellfire
Firestorm, not above them, so as a single pick it is strong but not out of line. In the other slots, Sacred
Sword is sixth of nine Qs (+38), and Divine Aegis is level with four other Ws at about +30.

### 4.6 2v2

`npm run skills:2v2 -- --no-ablation`: 10,080 matches, Auto and Classic together.

| Warrior | Chill | Normal | Sweaty | Perfect | ALL | Shift (ALL) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **God's Knight** | **51% → 72%** | **69% → 78%** | **52% → 56%** | **44% → 47%** | **54% → 63%** | **+9** |
| Demzo | 55% → 51% | 54% → 50% | 62% → 59% | 63% → 61% | 58% → 55% | −3 |
| Boar | 66% → 63% | 61% → 57% | 51% → 50% | 52% → 51% | 58% → 55% | −3 |
| Witch | 64% → 59% | 51% → 48% | 46% → 46% | 56% → 54% | 54% → 52% | −2 |
| Hentopius | 47% → 42% | 47% → 47% | 54% → 55% | 49% → 53% | 49% → 49% | ±0 |
| Skelly Belly | 36% → 37% | 41% → 43% | 54% → 55% | 50% → 51% | 45% → 47% | +2 |
| Cat | 48% → 44% | 46% → 44% | 47% → 47% | 49% → 48% | 48% → 46% | −2 |
| Sun | 43% → 42% | 39% → 41% | 45% → 45% | 51% → 50% | 44% → 45% | +1 |
| Fastboy | 40% → 40% | 43% → 42% | 39% → 37% | 36% → 34% | 39% → 38% | −1 |

| God's Knight with | Before | After | Shift |
| :--- | ---: | ---: | ---: |
| Demzo | 66% | 73% | +7 |
| Skelly Belly | 56% | 67% | +11 |
| Witch | 62% | 66% | +4 |
| Boar | 57% | 63% | +6 |
| Sun | 49% | 63% | +14 |
| Hentopius | 52% | 61% | +9 |
| Cat | 49% | 59% | +10 |
| Fastboy | 41% | 53% | +12 |

| Skill | Per game | Chill | Normal | Sweaty | Perfect | ALL |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| God's Hand | Casts | 2.4 → 3.7 | 4.0 → 5.8 | 5.4 → 8.3 | 5.2 → 8.6 | 4.2 → 6.6 |
| God's Hand | Hit rate | 71% → 78% | 58% → 58% | 21% → 16% | 14% → 8% | 35% → 31% |
| God's Hand | Damage | 25.7 → 43.6 | 34.3 → 48.5 | 14.6 → 16.5 | 9.4 → 9.1 | 21.0 → 29.4 |
| God's Hand | Stun, s | 4.4 → 7.7 | 6.0 → 8.7 | 2.9 → 3.5 | 2.0 → 2.0 | 3.8 → 5.5 |
| Sacred Sword | Damage | 36.5 → 34.4 | 35.0 → 33.6 | 37.9 → 41.7 | 36.0 → 42.4 | 36.4 → 38.0 |
| Divine Aegis | Shots stopped | 6.6 → 5.3 | 10.0 → 8.6 | 14.8 → 13.7 | 15.3 → 14.6 | 11.7 → 10.6 |

- **He gains as much as in 1v1, but from a higher start.** At 63% he is eight points ahead of the next
  warriors.
- **Against the others he is even further ahead.** The report also counts matches with a God's Knight on both
  sides, a fifth of his games and always 50%. Without them he went from 55% to 66%.
- **Every partner gains with him.** Skelly Belly's Requiem makes his fist fall faster, and that duo rose 11
  points to 67%.
- In 2v2 "closest" counts depth too. A Boar with Iron Hide on stands a step forward, so he often draws the
  hand meant for his teammate.

### 4.7 What it means

1. **The rework does its job.** The hand is easy to use and fair to face: whoever sees it in time walks out,
   and from Normal up it hits no more often than the old one did.
2. **God's Knight is now too strong, in 2v2 more than in 1v1.** The balance goal for him is 53% or a little
   more. He is at 58% and 63%.
3. **Most of the extra wins come from Chill** (54% → 81% in 1v1, 51% → 72% in 2v2). In 1v1 he is still under
   50% on Sweaty (46%) and well under it on Perfect (32%), so a trim should cost him as little as possible
   there.
4. **The hand is not out of line as a single skill.** It is third of nine Es, level with two others. What is
   too much is the whole package: a hand every 5.0s on top of better-aimed swords.
5. **A more attentive AI is no way out.** With Chill noticing 35% of the hands instead of 20%, and Normal 60%
   instead of 45%, he loses only one point in 1v1 and two in 2v2. Chill reacts too late even when it notices.

### 4.8 Recommended next steps

Everything here was played in a separate copy of the game with the retrained networks. **None of it is
applied.**

Single changes, each on top of the game as it is now:

| Change | 1v1 | 2v2 |
| :--- | ---: | ---: |
| (as it is now) | 60.6% | 68.8% |
| **Stun 2.0s → 1.5s** | **56.3% (−4.3)** | **63.3% (−5.5)** |
| Stun 2.0s → 1.0s | 52.8% (−7.8) | 59.4% (−9.4) |
| Damage 12 → 10 | 57.9% (−2.7) | 68.1% (−0.7) |
| Stun 1.5s and damage 10 | 53.5% (−7.1) | not played |
| His HP 100 → 90 | 54.2% (−6.4) | 64.2% (−4.6) |
| His HP 100 → 95 | 59.0% (−1.6) | not played |
| Divine Aegis cooldown 4.5s → 5.0s | 62.5% (+1.9, noise) | not played |
| For comparison only: hand cooldown 5.0s → 6.0s | 55.3% (−5.3) | not played |

1,024 matches per cell in 1v1 and 896 in 2v2, all ±3. These are his win rates against the other eight warriors
only. That is why the 2v2 column starts at 69%, where the report, with its matches between two God's Knights,
says 63%.

1. **Shorten the stun: `GODS_HAND_STUN_SEC` 2.0 → 1.5.** It works in both formats, leaves the cooldown and the
   timing alone, and takes most where he wins too much: about 7 points on Chill and Normal, 3 on Sweaty and
   Perfect. As a single skill the hand would drop from +41 to about +37, the middle of the nine Es. If he is
   still too strong in 2v2 after some play, 1.0 is the next stop, but in 1v1 that takes him right down to his
   goal or just under it.
2. **Or lower his HP to 90** if the hand should stay exactly as it is. That changes no skill, which matters
   once skills can be drafted one by one. But it costs him more on Sweaty and Perfect (7 points) than on Chill
   and Normal (4).
3. **Leave the hand's damage and the Aegis cooldown alone.** The first hardly matters in 2v2, and the second
   made no measurable difference.
4. **Lift Witch and Fastboy.** Witch is at 41% in 1v1 and Fastboy at 38% in 2v2. Both were weak before this
   change. Two small buffs from an earlier study still fit: Fastboy's Dash Balls during Speed of Sound from 5
   to 6 damage (`SOS_Q_DAMAGE`), and a Cursed Ritual cooldown of 5.0s instead of 6.0s
   (`WITCH_RITUAL_COOLDOWN_SEC`).
5. **No retraining for this.** The networks read cooldowns, HP and positions live, so a small number change
   does not need it ([when to retrain](ai-training.md#when-to-retrain)).
6. **Version.** By the project's rules a kit rework is a new Y version, so this would be v2.1.0 in
   `src/game/version.ts`. The README still says v1.8.0.

**All three number changes together** (the shorter stun and the two buffs), next to the game as it is now:

| Warrior | Changed | 1v1 | 2v2 |
| :--- | :--- | ---: | ---: |
| Boar |  | 55% → 54% (−1) | 55% → 55% (±0) |
| God's Knight | stun 1.5s | 58% → 53% (−5) | 63% → 58% (−5) |
| Fastboy | Speed of Sound Dash Balls 6 | 47% → 52% (+5) | 38% → 43% (+5) |
| Hentopius |  | 51% → 51% (±0) | 49% → 49% (±0) |
| Demzo |  | 54% → 51% (−3) | 55% → 56% (+1) |
| Skelly Belly |  | 49% → 49% (±0) | 47% → 45% (−2) |
| Sun |  | 47% → 47% (±0) | 45% → 43% (−2) |
| Witch | Ritual cooldown 5s | 41% → 46% (+5) | 52% → 55% (+3) |
| Cat |  | 48% → 45% (−3) | 46% → 46% (±0) |

The 1v1 column played the same matches as the report (±4), the 2v2 column half as many (5,040, ±2).

- **1v1:** everyone lands between 45% and 54%, and God's Knight is right at his goal.
- **2v2:** he is still first, but his lead over the next warrior shrinks from eight points to two.
- **Fastboy's buff** helps him equally in both formats. **Witch's** helps her where she is weak (1v1) but also
  lifts her to 55% in 2v2, where she needed nothing. The ritual speeds up her teammate too.

### 4.9 Full `npm run skills` output

Run on the final game with the retrained networks.

```text
  DODGEBALL WARRIORS · SKILL REPORT
  10 games per matchup on Auto + Classic × chill, normal, sweaty, perfect = 2,880 matches + 17,280 replays with one skill switched off
  9 warriors · trained network AI · seed 1 · 15 threads

  ✓ 20,160 matches in 1377.6s on 15 threads

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Hex Bolt          +69  5         69% → 0%    28.4   79.9      2.8   23%       ·       ·     ·
  Boar          Mud Throw         +68  5         69% → 1%    16.7   25.3      1.5   11%       ·       ·     ·
  God's Knight  Sacred Sword      +64  5        83% → 19%    16.3   37.5      2.3   34%       ·       ·     ·
  Fastboy       Dash Ball         +53  6         53% → 0%    16.8   30.8      1.8   16%       ·       ·     ·
  Demzo         Ember Toss        +45  6         49% → 4%    24.0   35.1      1.5   13%       ·       ·     ·
  Cat           Hairball          +41  6        53% → 11%    22.9   35.0      1.5   12%       ·       ·     ·
  Hentopius     Ink               +31  5         31% → 0%    25.3   23.5      0.9   16%       ·       ·     ·
  Sun           Solar Orb         +30  5         30% → 0%    19.8   31.1      1.6   13%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +15  4         15% → 0%    13.2   31.5      2.4   18%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  God's Knight  Divine Aegis           +59  6        83% → 24%     4.1    9.5      2.3     ·       ·     7.7     ·
  Witch         Summon Mr. Eyeball     +46  6        69% → 23%     9.3   10.9      1.2   17%       ·     7.5     ·
  Cat           Yarnball               +44  6         53% → 9%    22.4   38.8      1.7   14%       ·       ·     ·
  Boar          Iron Hide              +43  6        69% → 26%     3.6      ·        ·     ·       ·       ·  58.5
  Fastboy       Quick Step             +40  7        53% → 13%     4.2    8.1      1.9   46%       ·     4.2     ·
  Hentopius     Flick                  +21  6        31% → 10%     4.6   13.8      3.0     ·       ·     4.3     ·
  Sun           Solar Wind             +19  5        30% → 11%     4.2      ·        ·     ·       ·     5.8     ·
  Demzo         Soul Siphon            +16  7        49% → 33%     3.7      ·        ·     ·       ·     3.7  21.4
  Skelly Belly  Bone Wall              +11  5         15% → 4%     3.9    4.6      1.2   16%       ·     6.1     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +75  5         83% → 8%     4.7   45.0      9.6   79%     7.7       ·      ·
  Demzo         Hellfire Firestorm     +34  6        49% → 15%     3.3   42.2     12.8   19%       ·    <0.1      ·
  Cat           Cat Leap               +29  6        53% → 24%     3.8    7.5      2.0   66%     4.6     1.6    1.9
  Witch         Ritual                 +29  6        69% → 40%     3.1      ·        ·     ·       ·       ·  -16.7
  Fastboy       Speed of Sound         +28  7        53% → 25%     2.5   44.5     17.9   48%       ·     0.3      ·
  Hentopius     Tentacle Slap          +25  5         31% → 6%     3.5   27.7      7.9   59%    <0.1       ·      ·
  Boar          Rage                   +24  6        69% → 45%     2.5   66.0     27.0   55%     2.8     2.0   24.2
  Sun           Sunray                 +16  5        30% → 14%     2.6   43.0     16.3   82%       ·       ·      ·
  Skelly Belly  Requiem                 +6  5         15% → 9%     3.8   22.2      5.9   56%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Fastboy       Dash Ball         +65  5         65% → 0%    24.6   16.5      0.7    6%       ·       ·     ·
  Boar          Mud Throw         +51  6        63% → 12%    25.3   10.9      0.4    3%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +48  6         48% → 0%    23.4   20.2      0.9    7%       ·       ·     ·
  God's Knight  Sacred Sword      +39  6        68% → 29%    23.6   36.8      1.6   28%       ·       ·     ·
  Hentopius     Ink               +38  6         41% → 4%    39.4   16.3      0.4    8%       ·       ·     ·
  Witch         Hex Bolt          +34  5         34% → 0%    57.8   59.5      1.0   10%       ·       ·     ·
  Demzo         Ember Toss        +32  6        45% → 13%    44.0   23.3      0.5    5%       ·       ·     ·
  Cat           Hairball          +29  7        56% → 28%    47.2   28.0      0.6    5%       ·       ·     ·
  Sun           Solar Orb         +19  6        31% → 13%    25.9   14.6      0.6    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +46  6         48% → 1%     6.7    8.5      1.3   19%       ·    10.5     ·
  Boar          Iron Hide              +44  6        63% → 19%     5.0      ·        ·     ·       ·       ·  74.2
  Cat           Yarnball               +43  6        56% → 14%    46.9   31.4      0.7    6%       ·       ·     ·
  Hentopius     Flick                  +34  6         41% → 8%     7.2    8.1      1.1     ·       ·     6.9     ·
  Fastboy       Quick Step             +31  7        65% → 34%     5.3    4.6      0.9   24%       ·     5.3     ·
  Demzo         Soul Siphon            +30  7        45% → 15%     6.7      ·        ·     ·       ·     6.7  38.8
  Witch         Summon Mr. Eyeball     +28  5         34% → 6%    19.0   13.1      0.7    9%       ·    15.5     ·
  God's Knight  Divine Aegis           +21  6        68% → 47%     6.0    6.6      1.1     ·       ·    12.5     ·
  Sun           Solar Wind             +16  5        31% → 15%     5.5      ·        ·     ·       ·     7.6     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +54  6        68% → 13%     7.9   48.4      6.1   50%     8.5       ·      ·
  Fastboy       Speed of Sound         +54  6        65% → 11%     4.1   67.4     16.3   42%       ·     0.6      ·
  Cat           Cat Leap               +53  6         56% → 4%     9.8   16.4      1.7   59%    10.5     2.8    3.7
  Skelly Belly  Requiem                +38  6        48% → 10%     6.6   50.4      7.7   66%       ·       ·      ·
  Hentopius     Tentacle Slap          +30  6        41% → 11%     6.2   45.9      7.5   60%    <0.1       ·      ·
  Sun           Sunray                 +28  5         31% → 4%     4.1   56.0     13.5   72%       ·       ·      ·
  Demzo         Hellfire Firestorm     +28  6        45% → 18%     6.3   42.6      6.8   14%       ·     0.1      ·
  Witch         Ritual                 +26  6         34% → 8%     6.4      ·        ·     ·       ·       ·  -35.2
  Boar          Rage                   +20  9        63% → 43%     4.0   70.2     17.8   30%     3.4     3.1   35.9

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +61  5        73% → 11%    28.4    7.5      0.3    3%       ·       ·     ·
  Cat           Hairball          +37  6        56% → 19%    57.0   16.7      0.3    3%       ·       ·     ·
  Demzo         Ember Toss        +35  6        59% → 24%    54.8    6.5      0.1    1%       ·       ·     ·
  Hentopius     Ink               +34  7        55% → 21%    48.8   18.2      0.4    7%       ·       ·     ·
  Boar          Mud Throw         +34  6        50% → 16%    31.2    3.2      0.1    1%       ·       ·     ·
  Sun           Solar Orb         +33  6        57% → 25%    28.1    3.0      0.1    2%       ·       ·     ·
  Fastboy       Dash Ball         +31  5         36% → 5%    35.3    5.1      0.1    2%       ·       ·     ·
  God's Knight  Sacred Sword      +25  7        40% → 15%    29.8   38.0      1.3   26%       ·       ·     ·
  Witch         Hex Bolt          +24  5         24% → 0%    76.1   59.3      0.8    8%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +72  5         73% → 1%     8.0   11.5      1.4   20%       ·    12.7     ·
  Demzo         Soul Siphon            +48  6        59% → 11%     7.7      ·        ·     ·       ·     7.7  39.4
  Hentopius     Flick                  +43  6        55% → 12%     8.9    5.4      0.6     ·       ·     8.5     ·
  Cat           Yarnball               +36  6        56% → 19%    56.8   15.8      0.3    3%       ·       ·     ·
  Boar          Iron Hide              +34  6        50% → 16%     5.5      ·        ·     ·       ·       ·  81.2
  Fastboy       Quick Step             +24  6        36% → 13%     7.1    3.8      0.5   20%       ·     7.1     ·
  Sun           Solar Wind             +23  6        57% → 35%     5.9      ·        ·     ·       ·     8.4     ·
  God's Knight  Divine Aegis           +23  7        40% → 18%     7.7    7.2      0.9     ·       ·    17.4     ·
  Witch         Summon Mr. Eyeball     +20  5         24% → 4%    25.0   12.7      0.5    7%       ·    19.8     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Skelly Belly  Requiem                +64  6         73% → 8%     7.8   60.3      7.8   65%       ·       ·      ·
  Cat           Cat Leap               +51  6         56% → 5%    12.4   23.0      1.9   58%    14.8     2.4    3.6
  Sun           Sunray                 +45  7        57% → 13%     4.6   75.4     16.4   74%       ·       ·      ·
  Demzo         Hellfire Firestorm     +43  6        59% → 17%     7.5   41.5      5.6   12%       ·     0.6      ·
  Hentopius     Tentacle Slap          +41  6        55% → 14%     7.5   47.6      6.4   56%       ·       ·      ·
  Fastboy       Speed of Sound         +28  5         36% → 9%     5.5   55.6     10.1   26%       ·     0.6      ·
  God's Knight  God's Hand             +24  7        40% → 16%    10.1   12.2      1.2   10%     2.7       ·      ·
  Witch         Ritual                 +22  5         24% → 2%     8.4      ·        ·     ·       ·       ·  -45.7
  Boar          Rage                   +14  7        50% → 36%     4.7   60.8     12.9   19%     3.5     3.8   40.0

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +62  5         71% → 9%    26.1    8.4      0.3    3%       ·       ·     ·
  Witch         Hex Bolt          +44  6         44% → 0%    65.1   67.8      1.0   10%       ·       ·     ·
  Hentopius     Ink               +41  6        53% → 11%    45.4   22.1      0.5    9%       ·       ·     ·
  Fastboy       Dash Ball         +34  5         38% → 3%    35.0    1.7      0.0    1%       ·       ·     ·
  Boar          Mud Throw         +30  5         31% → 1%    30.7    0.7      0.0    0%       ·       ·     ·
  Cat           Hairball          +24  5        45% → 21%    51.9   14.6      0.3    3%       ·       ·     ·
  Demzo         Ember Toss        +18  6        57% → 39%    52.8    2.1      0.0    1%       ·       ·     ·
  God's Knight  Sacred Sword      +14  6        30% → 16%    29.6   34.2      1.2   26%       ·       ·     ·
  Sun           Solar Orb          +9  4        82% → 73%    22.9    0.9      0.0    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +65  5         71% → 6%     7.3   12.6      1.7   23%       ·    10.8     ·
  Demzo         Soul Siphon            +31  6        57% → 26%     7.3      ·        ·     ·       ·     7.3  35.0
  Witch         Summon Mr. Eyeball     +31  6        44% → 13%    21.3   14.3      0.7    7%       ·    15.9     ·
  Fastboy       Quick Step             +30  6         38% → 8%     7.0    3.0      0.4   16%       ·     7.0     ·
  Hentopius     Flick                  +29  5        53% → 24%     8.3    9.6      1.2     ·       ·     8.3     ·
  Cat           Yarnball               +25  6        45% → 20%    51.5   11.4      0.2    2%       ·       ·     ·
  God's Knight  Divine Aegis           +21  6         30% → 9%     7.7    7.5      1.0     ·       ·    17.9     ·
  Sun           Solar Wind             +20  6        82% → 62%     4.9      ·        ·     ·       ·     6.4     ·
  Boar          Iron Hide              +19  5        31% → 12%     5.4      ·        ·     ·       ·       ·  81.7

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +73  5         82% → 9%     3.9   85.3     21.9   64%       ·       ·      ·
  Skelly Belly  Requiem                +67  5         71% → 4%     7.4   63.0      8.5   69%       ·       ·      ·
  Demzo         Hellfire Firestorm     +50  6         57% → 7%     7.3   48.1      6.6   17%       ·     0.1      ·
  Witch         Ritual                 +44  6         44% → 0%     7.3      ·        ·     ·       ·       ·  -39.2
  Cat           Cat Leap               +42  6         45% → 3%    11.5   20.9      1.8   55%    13.0     2.6    3.2
  Hentopius     Tentacle Slap          +35  6        53% → 18%     6.8   43.8      6.5   57%    <0.1       ·      ·
  Fastboy       Speed of Sound         +29  5         38% → 8%     5.5   38.4      7.1   21%       ·     0.8      ·
  God's Knight  God's Hand             +16  6        30% → 14%     9.9    2.9      0.3    2%     0.8       ·      ·
  Boar          Rage                    +2  6        31% → 29%     4.7   46.4     10.0   15%     2.2     3.3   37.6

  ════════════════════════════════════════════════════════════════════════════
  AUTO (STANDARD) · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +46  3         52% → 5%    22.8   16.9      0.7    6%       ·       ·     ·
  Fastboy       Dash Ball         +46  3         48% → 2%    28.0   13.5      0.5    5%       ·       ·     ·
  Boar          Mud Throw         +45  3         53% → 8%    26.0   10.0      0.4    3%       ·       ·     ·
  Witch         Hex Bolt          +43  3         43% → 0%    56.8   66.6      1.2   11%       ·       ·     ·
  Hentopius     Ink               +36  3         45% → 9%    39.7   20.0      0.5    9%       ·       ·     ·
  God's Knight  Sacred Sword      +35  3        55% → 20%    24.8   36.6      1.5   28%       ·       ·     ·
  Cat           Hairball          +33  3        52% → 20%    44.7   23.6      0.5    5%       ·       ·     ·
  Demzo         Ember Toss        +33  3        53% → 20%    43.9   16.7      0.4    4%       ·       ·     ·
  Sun           Solar Orb         +23  3        50% → 28%    24.2   12.4      0.5    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +49  3         52% → 3%     6.5    9.3      1.4   20%       ·    10.0     ·
  Cat           Yarnball               +37  3        52% → 15%    44.4   24.3      0.5    5%       ·       ·     ·
  Boar          Iron Hide              +35  3        53% → 18%     4.9      ·        ·     ·       ·       ·  73.9
  Hentopius     Flick                  +32  3        45% → 13%     7.2    9.2      1.3     ·       ·     7.0     ·
  Demzo         Soul Siphon            +31  3        53% → 21%     6.4      ·        ·     ·       ·     6.4  33.6
  Fastboy       Quick Step             +31  3        48% → 17%     5.9    4.9      0.8   24%       ·     5.9     ·
  Witch         Summon Mr. Eyeball     +31  3        43% → 11%    18.6   12.8      0.7    9%       ·    14.7     ·
  God's Knight  Divine Aegis           +31  3        55% → 24%     6.4    7.7      1.2     ·       ·    13.9     ·
  Sun           Solar Wind             +19  3        50% → 31%     5.1      ·        ·     ·       ·     7.1     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Skelly Belly  Requiem                +44  3         52% → 8%     6.4   49.0      7.7   65%       ·       ·      ·
  Cat           Cat Leap               +43  3         52% → 9%     9.3   16.9      1.8   58%    10.7     2.3    3.1
  God's Knight  God's Hand             +42  3        55% → 13%     8.2   27.1      3.3   27%     4.9       ·      ·
  Sun           Sunray                 +40  3        50% → 10%     3.8   64.9     17.0   72%       ·       ·      ·
  Demzo         Hellfire Firestorm     +38  3        53% → 14%     6.1   43.6      7.2   15%       ·     0.2      ·
  Fastboy       Speed of Sound         +35  3        48% → 13%     4.4   51.5     11.7   31%       ·     0.6      ·
  Hentopius     Tentacle Slap          +33  3        45% → 12%     6.0   41.2      6.9   58%    <0.1       ·      ·
  Witch         Ritual                 +30  3        43% → 12%     6.3      ·        ·     ·       ·       ·  -34.2
  Boar          Rage                   +15  4        53% → 38%     3.9   60.9     15.5   25%     3.0     3.0   34.4

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Skelly Belly · Bone Wall (W)        +11     +46     +72      +65  +49
  Skelly Belly · Skeleton Ball (Q)    +15     +48     +61      +62  +46
  Fastboy · Dash Ball (Q)             +53     +65     +31      +34  +46
  Boar · Mud Throw (Q)                +68     +51     +34      +30  +45
  Skelly Belly · Requiem (E)           +6     +38     +64      +67  +44
  Cat · Cat Leap (E)                  +29     +53     +51      +42  +43
  Witch · Hex Bolt (Q)                +69     +34     +24      +44  +43
  God's Knight · God's Hand (E)       +75     +54     +24      +16  +42
  Sun · Sunray (E)                    +16     +28     +45      +73  +40
  Demzo · Hellfire Firestorm (E)      +34     +28     +43      +50  +38
  Cat · Yarnball (W)                  +44     +43     +36      +25  +37
  Hentopius · Ink (Q)                 +31     +38     +34      +41  +36
  God's Knight · Sacred Sword (Q)     +64     +39     +25      +14  +35
  Boar · Iron Hide (W)                +43     +44     +34      +19  +35
  Fastboy · Speed of Sound (E)        +28     +54     +28      +29  +35
  Cat · Hairball (Q)                  +41     +29     +37      +24  +33
  Hentopius · Tentacle Slap (E)       +25     +30     +41      +35  +33
  Demzo · Ember Toss (Q)              +45     +32     +35      +18  +33
  Hentopius · Flick (W)               +21     +34     +43      +29  +32
  Demzo · Soul Siphon (W)             +16     +30     +48      +31  +31
  Fastboy · Quick Step (W)            +40     +31     +24      +30  +31
  Witch · Summon Mr. Eyeball (W)      +46     +28     +20      +31  +31
  God's Knight · Divine Aegis (W)     +59     +21     +23      +21  +31
  Witch · Ritual (E)                  +29     +26     +22      +44  +30
  Sun · Solar Orb (Q)                 +30     +19     +33       +9  +23
  Sun · Solar Wind (W)                +19     +16     +23      +20  +19
  Boar · Rage (E)                     +24     +20     +14       +2  +15

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Witch · Summon Mr. Eyeball (W)     7.5    15.5    19.8     15.9  14.7
  God's Knight · Divine Aegis (W)    7.7    12.5    17.4     17.9  13.9
  Skelly Belly · Bone Wall (W)       6.1    10.5    12.7     10.8  10.0
  Sun · Solar Wind (W)               5.8     7.6     8.4      6.4   7.1
  Hentopius · Flick (W)              4.3     6.9     8.5      8.3   7.0
  Demzo · Soul Siphon (W)            3.7     6.7     7.7      7.3   6.4
  Fastboy · Quick Step (W)           4.2     5.3     7.1      7.0   5.9
  Boar · Rage (E)                    2.0     3.1     3.8      3.3   3.0
  Cat · Cat Leap (E)                 1.6     2.8     2.4      2.6   2.3
  Fastboy · Speed of Sound (E)       0.3     0.6     0.6      0.8   0.6
  Demzo · Hellfire Firestorm (E)    <0.1     0.1     0.6      0.1   0.2

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · CHILL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +75  5         75% → 0%    13.3   30.8      2.3   16%       ·       ·     ·
  God's Knight  Sacred Sword      +70  5        80% → 10%    15.3   38.4      2.5   35%       ·       ·     ·
  Witch         Hex Bolt          +65  5         65% → 0%    24.3   79.5      3.3   26%       ·       ·     ·
  Hentopius     Ink               +50  6         51% → 1%    23.0   28.2      1.2   20%       ·       ·     ·
  Fastboy       Dash Ball         +50  6         50% → 0%    12.8   30.2      2.4   20%       ·       ·     ·
  Demzo         Ember Toss        +48  6         51% → 4%    17.8   32.8      1.8   15%       ·       ·     ·
  Cat           Hairball          +35  5         35% → 0%    19.9   40.0      2.0   17%       ·       ·     ·
  Sun           Solar Orb         +23  5         26% → 4%    16.0   30.6      1.9   15%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +16  4         16% → 0%    11.5   29.4      2.6   18%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Witch         Summon Mr. Eyeball     +39  6        65% → 26%     6.1    8.8      1.4   21%       ·     5.2     ·
  Boar          Iron Hide              +36  6        75% → 39%     3.1      ·        ·     ·       ·       ·  49.1
  Fastboy       Quick Step             +34  7        50% → 16%     3.5    8.1      2.3   56%       ·     3.5     ·
  Cat           Yarnball               +29  6         35% → 6%    10.7   22.1      2.1   16%       ·       ·     ·
  Hentopius     Flick                  +29  6        51% → 23%     3.8   14.4      3.8     ·       ·     3.6     ·
  God's Knight  Divine Aegis           +29  6        80% → 51%     2.9    5.7      1.9     ·       ·     5.3     ·
  Demzo         Soul Siphon            +18  5        51% → 34%     1.0      ·        ·     ·       ·     1.0   8.5
  Sun           Solar Wind             +14  6        26% → 13%     3.4      ·        ·     ·       ·     4.0     ·
  Skelly Belly  Bone Wall              +11  5         16% → 5%     4.0    5.3      1.3   19%       ·     6.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +66  5        80% → 14%     5.0   48.0      9.5   79%     7.9       ·      ·
  Hentopius     Tentacle Slap          +46  6         51% → 5%     3.5   36.6     10.4   71%       ·       ·      ·
  Demzo         Hellfire Firestorm     +45  6         51% → 6%     3.1   43.0     13.8   22%       ·     0.1      ·
  Witch         Ritual                 +41  7        65% → 24%     2.9      ·        ·     ·       ·       ·  -15.6
  Cat           Cat Leap               +34  5         35% → 1%     4.2    8.3      2.0   70%     5.1     1.5    1.9
  Fastboy       Speed of Sound         +28  6        50% → 23%     2.5   41.5     16.3   50%       ·     0.2      ·
  Boar          Rage                   +28  6        75% → 48%     2.5   55.4     22.2   49%     2.6     1.6   24.7
  Sun           Sunray                 +15  5        26% → 11%     2.6   48.3     18.6   96%       ·       ·      ·
  Skelly Belly  Requiem                 -1  5        16% → 18%     3.7   25.1      6.9   57%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · NORMAL · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +56  6        68% → 11%    19.3   11.8      0.6    4%       ·       ·     ·
  Fastboy       Dash Ball         +53  6         55% → 2%    20.1   14.4      0.7    8%       ·       ·     ·
  Hentopius     Ink               +47  7         56% → 9%    34.9   21.3      0.6   11%       ·       ·     ·
  God's Knight  Sacred Sword      +46  6        80% → 34%    21.0   35.5      1.7   29%       ·       ·     ·
  Witch         Hex Bolt          +38  5         38% → 0%    52.3   53.1      1.0   10%       ·       ·     ·
  Demzo         Ember Toss        +33  6        49% → 16%    32.3   22.9      0.7    6%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +33  6         39% → 6%    19.9   14.0      0.7    6%       ·       ·     ·
  Cat           Hairball          +26  6        40% → 14%    39.3   20.2      0.5    5%       ·       ·     ·
  Sun           Solar Orb         +16  5        26% → 10%    24.0   10.7      0.4    4%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Iron Hide              +48  6        68% → 20%     4.8      ·        ·     ·       ·       ·  72.2
  Fastboy       Quick Step             +41  6        55% → 14%     5.8    5.2      0.9   27%       ·     5.8     ·
  Skelly Belly  Bone Wall              +34  6         39% → 5%     6.8   10.2      1.5   23%       ·    10.2     ·
  God's Knight  Divine Aegis           +33  6        80% → 48%     5.1   10.4      2.0     ·       ·    10.5     ·
  Witch         Summon Mr. Eyeball     +29  5         38% → 9%    17.7   12.9      0.7   10%       ·    14.1     ·
  Cat           Yarnball               +25  6        40% → 15%    35.1   19.0      0.5    5%       ·       ·     ·
  Hentopius     Flick                  +24  7        56% → 33%     6.5    8.8      1.4     ·       ·     6.4     ·
  Demzo         Soul Siphon            +19  7        49% → 30%     3.4      ·        ·     ·       ·     3.4  21.0
  Sun           Solar Wind             +15  5        26% → 11%     5.6      ·        ·     ·       ·     7.4     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  God's Knight  God's Hand             +56  6        80% → 24%     7.8   43.2      5.5   46%     7.7       ·      ·
  Fastboy       Speed of Sound         +44  6        55% → 11%     4.4   58.4     13.1   41%       ·     0.7      ·
  Cat           Cat Leap               +40  6         40% → 0%    10.2   14.1      1.4   57%     9.5     2.4    3.6
  Hentopius     Tentacle Slap          +39  7        56% → 18%     5.9   48.7      8.2   64%    <0.1       ·      ·
  Demzo         Hellfire Firestorm     +34  5        49% → 14%     6.1   43.6      7.1   14%       ·     0.2      ·
  Boar          Rage                   +26  8        68% → 42%     3.9   68.9     17.5   31%     3.5     2.3   37.3
  Skelly Belly  Requiem                +25  7        39% → 14%     6.4   48.7      7.6   62%       ·       ·      ·
  Witch         Ritual                 +24  6        38% → 13%     6.6      ·        ·     ·       ·       ·  -34.9
  Sun           Sunray                 +18  6         26% → 8%     4.4   54.5     12.4   74%       ·       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · SWEATY · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +49  6        71% → 22%    22.7    7.0      0.3    3%       ·       ·     ·
  Fastboy       Dash Ball         +39  5        49% → 10%    26.1    5.1      0.2    2%       ·       ·     ·
  Hentopius     Ink               +30  7        57% → 28%    43.2   14.4      0.3    7%       ·       ·     ·
  Demzo         Ember Toss        +29  6        57% → 29%    39.5    6.4      0.2    2%       ·       ·     ·
  Boar          Mud Throw         +28  6        45% → 17%    24.0    3.5      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +28  7        52% → 24%    28.0   38.5      1.4   27%       ·       ·     ·
  Sun           Solar Orb         +26  7        49% → 23%    26.2    5.5      0.2    2%       ·       ·     ·
  Cat           Hairball          +19  6        52% → 33%    45.6   10.5      0.2    3%       ·       ·     ·
  Witch         Hex Bolt          +18  4         18% → 0%    68.6   40.7      0.6    7%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +70  5         71% → 1%     8.0   12.0      1.5   23%       ·    12.1     ·
  Fastboy       Quick Step             +38  5        49% → 11%     6.9    3.9      0.6   17%       ·     6.9     ·
  Demzo         Soul Siphon            +35  6        57% → 23%     4.6      ·        ·     ·       ·     4.6  23.5
  God's Knight  Divine Aegis           +34  7        52% → 18%     7.5    8.9      1.2     ·       ·    16.9     ·
  Boar          Iron Hide              +32  6        45% → 13%     5.2      ·        ·     ·       ·       ·  77.3
  Hentopius     Flick                  +24  7        57% → 33%     8.1    7.5      0.9     ·       ·     8.4     ·
  Cat           Yarnball               +24  6        52% → 28%    44.5   13.5      0.3    3%       ·       ·     ·
  Sun           Solar Wind             +16  7        49% → 33%     6.1      ·        ·     ·       ·    10.1     ·
  Witch         Summon Mr. Eyeball     +16  4         18% → 1%    24.3   12.8      0.5    6%       ·    18.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Skelly Belly  Requiem                +57  6        71% → 14%     7.8   53.6      6.8   60%       ·       ·      ·
  Cat           Cat Leap               +52  6         52% → 0%    12.4   16.0      1.3   51%    11.1     2.4    3.3
  Demzo         Hellfire Firestorm     +43  6        57% → 14%     7.5   42.6      5.7   12%       ·     0.1      ·
  Hentopius     Tentacle Slap          +43  7        57% → 15%     7.3   50.1      6.9   61%     0.1       ·      ·
  Fastboy       Speed of Sound         +40  5         49% → 9%     5.7   50.4      8.9   30%       ·     0.7      ·
  Sun           Sunray                 +39  6         49% → 9%     5.0   65.0     13.0   65%       ·       ·      ·
  God's Knight  God's Hand             +29  6        52% → 23%    10.4   11.5      1.1    9%     2.6       ·      ·
  Witch         Ritual                 +16  5         18% → 1%     8.4      ·        ·     ·       ·       ·  -45.9
  Boar          Rage                    +9  7        45% → 36%     4.8   46.8      9.7   15%     3.1     2.6   43.3

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · PERFECT · SKILL REPORT  80 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Skeleton Ball     +46  6        64% → 18%    24.0    3.8      0.2    2%       ·       ·     ·
  Hentopius     Ink               +44  6        66% → 23%    45.2   20.9      0.5    9%       ·       ·     ·
  Witch         Hex Bolt          +34  5         34% → 0%    68.7   58.1      0.8    9%       ·       ·     ·
  Boar          Mud Throw         +29  6         38% → 9%    24.7    0.9      0.0    0%       ·       ·     ·
  Fastboy       Dash Ball         +23  5         28% → 5%    28.3    2.3      0.1    1%       ·       ·     ·
  God's Knight  Sacred Sword      +22  6        34% → 12%    28.3   31.4      1.1   25%       ·       ·     ·
  Sun           Solar Orb         +14  5        77% → 63%    22.9    0.8      0.0    1%       ·       ·     ·
  Cat           Hairball          +13  6        47% → 34%    44.8    9.3      0.2    2%       ·       ·     ·
  Demzo         Ember Toss         +6  5        63% → 57%    40.5    2.4      0.1    1%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +63  5         64% → 1%     8.1   13.2      1.6   24%       ·    12.3     ·
  Demzo         Soul Siphon            +37  6        63% → 26%     5.7      ·        ·     ·       ·     5.7  26.8
  Hentopius     Flick                  +36  6        66% → 30%     8.6    7.8      0.9     ·       ·     9.1     ·
  Witch         Summon Mr. Eyeball     +31  5         34% → 4%    24.2   14.0      0.6    7%       ·    18.2     ·
  Fastboy       Quick Step             +26  5         28% → 2%     7.0    3.4      0.5   18%       ·     7.0     ·
  Boar          Iron Hide              +25  5        38% → 13%     5.5      ·        ·     ·       ·       ·  81.3
  Sun           Solar Wind             +23  6        77% → 54%     5.1      ·        ·     ·       ·     7.6     ·
  God's Knight  Divine Aegis           +18  6        34% → 16%     7.8    7.8      1.0     ·       ·    17.9     ·
  Cat           Yarnball               +16  5        47% → 31%    43.1   16.1      0.4    4%       ·       ·     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Sun           Sunray                 +69  5         77% → 8%     4.2   80.2     19.0   67%       ·       ·      ·
  Skelly Belly  Requiem                +58  5         64% → 6%     7.9   56.0      7.1   62%       ·       ·      ·
  Demzo         Hellfire Firestorm     +56  5         63% → 7%     7.6   45.4      6.0   14%       ·     0.1      ·
  Hentopius     Tentacle Slap          +51  6        66% → 16%     7.1   44.8      6.3   56%    <0.1       ·      ·
  Cat           Cat Leap               +44  6         47% → 3%    12.1   20.5      1.7   51%    13.3     2.0    2.8
  Witch         Ritual                 +34  5         34% → 1%     8.3      ·        ·     ·       ·       ·  -46.6
  Fastboy       Speed of Sound         +21  5         28% → 6%     5.5   33.3      6.0   21%       ·     0.7      ·
  Boar          Rage                   +14  6        38% → 24%     4.9   44.4      9.1   12%     2.2     3.3   37.9
  God's Knight  God's Hand             +12  5        34% → 22%    10.5    3.8      0.4    3%     1.1       ·      ·

  ════════════════════════════════════════════════════════════════════════════
  CLASSIC · ALL DIFFICULTIES · SKILL REPORT  chill, normal, sweaty, perfect · 320 games per warrior
  ════════════════════════════════════════════════════════════════════════════

  BASIC ATTACKS (Q)
  WARRIOR       SKILL          POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ─────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Boar          Mud Throw         +47  3         56% → 9%    20.3   11.8      0.6    4%       ·       ·     ·
  Hentopius     Ink               +43  3        58% → 15%    36.6   21.2      0.6   10%       ·       ·     ·
  God's Knight  Sacred Sword      +41  3        61% → 20%    23.2   36.0      1.6   28%       ·       ·     ·
  Fastboy       Dash Ball         +41  3         45% → 4%    21.8   13.0      0.6    6%       ·       ·     ·
  Witch         Hex Bolt          +39  3         39% → 0%    53.5   57.8      1.1   10%       ·       ·     ·
  Skelly Belly  Skeleton Ball     +36  3        47% → 11%    19.5   13.5      0.7    6%       ·       ·     ·
  Demzo         Ember Toss        +29  3        55% → 26%    32.5   16.1      0.5    5%       ·       ·     ·
  Cat           Hairball          +23  3        43% → 20%    37.4   20.0      0.5    5%       ·       ·     ·
  Sun           Solar Orb         +20  3        45% → 25%    22.3   11.9      0.5    5%       ·       ·     ·

  DEFENSES & UTILITY (W)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G  HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ────
  Skelly Belly  Bone Wall              +44  3         47% → 3%     6.7   10.2      1.5   22%       ·    10.3     ·
  Boar          Iron Hide              +35  3        56% → 21%     4.6      ·        ·     ·       ·       ·  70.0
  Fastboy       Quick Step             +35  3        45% → 11%     5.8    5.1      0.9   26%       ·     5.8     ·
  Witch         Summon Mr. Eyeball     +29  3        39% → 10%    18.1   12.1      0.7    8%       ·    13.9     ·
  Hentopius     Flick                  +28  3        58% → 30%     6.8    9.6      1.4     ·       ·     6.9     ·
  God's Knight  Divine Aegis           +28  3        61% → 33%     5.8    8.2      1.4     ·       ·    12.7     ·
  Demzo         Soul Siphon            +27  3        55% → 28%     3.7      ·        ·     ·       ·     3.7  19.9
  Cat           Yarnball               +23  3        43% → 20%    33.4   17.7      0.5    5%       ·       ·     ·
  Sun           Solar Wind             +17  3        45% → 28%     5.0      ·        ·     ·       ·     7.3     ·

  ULTIMATES (E)
  WARRIOR       SKILL               POINTS  ±  WIN%  ALL → OFF  USES/G  DMG/G  DMG/USE  HIT%  CC S/G  BLKS/G   HP/G
  ────────────  ──────────────────  ──────  ─  ───────────────  ──────  ─────  ───────  ────  ──────  ──────  ─────
  Demzo         Hellfire Firestorm     +45  3        55% → 10%     6.1   43.6      7.2   15%       ·     0.1      ·
  Hentopius     Tentacle Slap          +45  3        58% → 13%     6.0   45.0      7.6   62%    <0.1       ·      ·
  Cat           Cat Leap               +43  3         43% → 1%     9.7   14.7      1.5   55%     9.8     2.1    2.9
  God's Knight  God's Hand             +41  3        61% → 21%     8.4   26.6      3.2   26%     4.8       ·      ·
  Sun           Sunray                 +35  3         45% → 9%     4.1   62.0     15.3   73%       ·       ·      ·
  Skelly Belly  Requiem                +35  3        47% → 13%     6.5   45.9      7.1   60%       ·       ·      ·
  Fastboy       Speed of Sound         +33  3        45% → 12%     4.5   45.9     10.1   33%       ·     0.6      ·
  Witch         Ritual                 +29  3        39% → 10%     6.5      ·        ·     ·       ·       ·  -35.7
  Boar          Rage                   +19  3        56% → 37%     4.0   53.9     13.4   22%     2.9     2.5   35.8

  POINTS BY DIFFICULTY  (every skill, most valuable first)
  SKILL                             CHILL  NORMAL  SWEATY  PERFECT  ALL
  ────────────────────────────────  ─────  ──────  ──────  ───────  ───
  Boar · Mud Throw (Q)                +75     +56     +28      +29  +47
  Demzo · Hellfire Firestorm (E)      +45     +34     +43      +56  +45
  Hentopius · Tentacle Slap (E)       +46     +39     +43      +51  +45
  Skelly Belly · Bone Wall (W)        +11     +34     +70      +63  +44
  Hentopius · Ink (Q)                 +50     +47     +30      +44  +43
  Cat · Cat Leap (E)                  +34     +40     +52      +44  +43
  God's Knight · Sacred Sword (Q)     +70     +46     +28      +22  +41
  Fastboy · Dash Ball (Q)             +50     +53     +39      +23  +41
  God's Knight · God's Hand (E)       +66     +56     +29      +12  +41
  Witch · Hex Bolt (Q)                +65     +38     +18      +34  +39
  Skelly Belly · Skeleton Ball (Q)    +16     +33     +49      +46  +36
  Sun · Sunray (E)                    +15     +18     +39      +69  +35
  Boar · Iron Hide (W)                +36     +48     +32      +25  +35
  Fastboy · Quick Step (W)            +34     +41     +38      +26  +35
  Skelly Belly · Requiem (E)           -1     +25     +57      +58  +35
  Fastboy · Speed of Sound (E)        +28     +44     +40      +21  +33
  Demzo · Ember Toss (Q)              +48     +33     +29       +6  +29
  Witch · Ritual (E)                  +41     +24     +16      +34  +29
  Witch · Summon Mr. Eyeball (W)      +39     +29     +16      +31  +29
  Hentopius · Flick (W)               +29     +24     +24      +36  +28
  God's Knight · Divine Aegis (W)     +29     +33     +34      +18  +28
  Demzo · Soul Siphon (W)             +18     +19     +35      +37  +27
  Cat · Yarnball (W)                  +29     +25     +24      +16  +23
  Cat · Hairball (Q)                  +35     +26     +19      +13  +23
  Sun · Solar Orb (Q)                 +23     +16     +26      +14  +20
  Boar · Rage (E)                     +28     +26      +9      +14  +19
  Sun · Solar Wind (W)                +14     +15     +16      +23  +17

  BLKS/G BY DIFFICULTY  (enemy shots or beams stopped per game, most first)
  SKILL                            CHILL  NORMAL  SWEATY  PERFECT   ALL
  ───────────────────────────────  ─────  ──────  ──────  ───────  ────
  Witch · Summon Mr. Eyeball (W)     5.2    14.1    18.3     18.2  13.9
  God's Knight · Divine Aegis (W)    5.3    10.5    16.9     17.9  12.7
  Skelly Belly · Bone Wall (W)       6.4    10.2    12.1     12.3  10.3
  Sun · Solar Wind (W)               4.0     7.4    10.1      7.6   7.3
  Hentopius · Flick (W)              3.6     6.4     8.4      9.1   6.9
  Fastboy · Quick Step (W)           3.5     5.8     6.9      7.0   5.8
  Demzo · Soul Siphon (W)            1.0     3.4     4.6      5.7   3.7
  Boar · Rage (E)                    1.6     2.3     2.6      3.3   2.5
  Cat · Cat Leap (E)                 1.5     2.4     2.4      2.0   2.1
  Fastboy · Speed of Sound (E)       0.2     0.7     0.7      0.7   0.6
  Demzo · Hellfire Firestorm (E)     0.1     0.2     0.1      0.1   0.1

  POINTS = win rate with every skill minus with this one switched off (same matches replayed).
  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).
  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.
  Simulated 20,160 matches in 1377.6s.
```
