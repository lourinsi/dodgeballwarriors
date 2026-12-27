import assert from 'node:assert/strict';
import { SIMULATION_STEP_SEC } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import { createEmptyPlayerInput, type SimEvent } from '../src/engine/types';
import { SKULL_MAX_PER_TEAM } from '../src/engine/warriors/constants/skelly_belly_skills';
import { GameSession } from '../src/game/session';
import {
  DEFAULT_GAME_SETTINGS,
  GameSettingsStore,
  LEGACY_GAMEPLAY_MODE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  gameSettings,
  hydrateGameSettings,
} from '../src/game/settings';
import {
  DEFAULT_TIPS_LEVEL,
  shouldShowCombatEvent,
  shouldShowOverheadTip,
} from '../src/game/tipsLevel';

/**
 * Verifies Tips Level defaults, backward-compatible hydration, and Level 1 / 2 / 3 filtering rules.
 */
export function verifyTipsLevelFiltering(): string {
  // 1. Default tips level is 2 (empty, corrupt, or older settings JSON without tipsLevel)
  assert.equal(DEFAULT_TIPS_LEVEL, 2, 'DEFAULT_TIPS_LEVEL must be 2');
  assert.equal(DEFAULT_GAME_SETTINGS.tipsLevel, 2, 'DEFAULT_GAME_SETTINGS.tipsLevel must be 2');
  assert.equal(hydrateGameSettings(null).tipsLevel, 2, 'empty storage defaults to Level 2');
  assert.equal(hydrateGameSettings('{invalid json').tipsLevel, 2, 'corrupt JSON defaults to Level 2');
  assert.equal(
    hydrateGameSettings(JSON.stringify({ sfxEnabled: false, bgmEnabled: true })).tipsLevel,
    2,
    'older saved settings without tipsLevel default to Level 2',
  );
  assert.equal(
    hydrateGameSettings(JSON.stringify({ tipsLevel: 99 })).tipsLevel,
    2,
    'out-of-range tipsLevel falls back to Level 2',
  );
  assert.equal(hydrateGameSettings(JSON.stringify({ tipsLevel: 1 })).tipsLevel, 1);
  assert.equal(hydrateGameSettings(JSON.stringify({ tipsLevel: 3 })).tipsLevel, 3);

  // Representative SimEvents across all categories
  const damageHit: SimEvent = {
    type: 'hit',
    attacker: 0,
    target: 1,
    targetWarriorId: 'boar',
    damage: 15,
    damageType: 'standard',
    remainingHp: 85,
    x: 0,
    z: 0,
  };
  const wallSlam: SimEvent = { type: 'wall_slam', team: 1, damage: 5, x: 5, z: -5 };
  const brokenArmor: SimEvent = { type: 'hide_armor', team: 1, absorbed: 5, remaining: 0, x: 0, z: -5 };
  const armorChipTick: SimEvent = { type: 'hide_armor', team: 1, absorbed: 5, remaining: 8, x: 0, z: -5 };
  const brokenShield: SimEvent = { type: 'rage_shield', team: 1, absorbed: 10, remaining: 0, x: 0, z: -2 };
  const shieldChipTick: SimEvent = { type: 'rage_shield', team: 1, absorbed: 5, remaining: 10, x: 0, z: -2 };
  const heavenAscension: SimEvent = { type: 'heaven_ascension', team: 0, x: 1, z: -3 };
  const slowed: SimEvent = { type: 'stun', team: 1, duration: 1.5, stunned: false, x: 0, z: -5 };
  const stunned: SimEvent = { type: 'stun', team: 1, duration: 2.0, stunned: true, x: 0, z: -5 };
  const blocked: SimEvent = { type: 'block', team: 1, warriorId: 'boar', x: 0, z: -5 };
  const sunrayBlocked: SimEvent = { type: 'shield_deflect', team: 1, kind: 'sunray', x: 0, z: -5 };
  const burned: SimEvent = { type: 'wind_burn', team: 0, x: 0, z: 0, size: 0.2, kind: 'projectile' };
  const cramp: SimEvent = { type: 'sos_cramp', team: 0, x: 0, z: 5, duration: 2.0, count: 1 };
  const boarBrawl: SimEvent = { type: 'boar_brawl', x: 0, z: 0 };
  const skullCremated: SimEvent = { type: 'skull_cremated', team: 0, x: 0, z: 0 };
  const requiemRise: SimEvent = { type: 'requiem_revive', team: 0, x: 0, z: 0 };

  // Every HP gain and loss shows at every level
  const hpChanges: SimEvent[] = [
    damageHit,
    wallSlam,
    { type: 'bone_wall_hit', team: 1, x: 0, z: -4, hpLeft: 5, damage: 5 },
    { type: 'hp_cost', team: 0, x: 0, z: 5, amount: 2, label: 'RITUAL' },
    { type: 'soul_eat', team: 0, x: 0, z: 5, grabX: 0, grabZ: 3, hpGained: 5, stacks: 1, grew: true },
    { type: 'sunray_gulp_tick', team: 0, x: 0, z: 5, hpGained: 2, stacks: 2, grew: true },
    { type: 'cat_leap_heal', team: 0, x: 0, z: 5, amount: 5 },
    { type: 'witch_heal', team: 0, x: 0, z: 5, amount: 1, label: 'WINION' },
    { type: 'regen', team: 0, x: 0, z: 5, amount: 1, label: 'REGEN' },
  ];
  for (const level of [1, 2, 3] as const) {
    for (const ev of hpChanges) {
      assert.equal(shouldShowCombatEvent(ev, level), true, `Level ${level} must show the HP change of ${ev.type}`);
    }
  }
  // At full HP a gulp tick heals nothing: its Soul stack count is a Level 3 tip
  const fullHpGulp: SimEvent = { type: 'sunray_gulp_tick', team: 0, x: 0, z: 5, hpGained: 0, stacks: 3, grew: true };
  assert.equal(shouldShowCombatEvent(fullHpGulp, 1), false, 'L1 hides a gulp tick that heals nothing');
  assert.equal(shouldShowCombatEvent(fullHpGulp, 2), false, 'L2 hides a gulp tick that heals nothing');
  assert.equal(shouldShowCombatEvent(fullHpGulp, 3), true, 'L3 allows a gulp tick that heals nothing');

  // 2. Level 3 — All Tips
  for (const ev of [
    damageHit,
    wallSlam,
    brokenArmor,
    armorChipTick,
    brokenShield,
    shieldChipTick,
    heavenAscension,
    slowed,
    stunned,
    blocked,
    sunrayBlocked,
    burned,
    cramp,
    boarBrawl,
    skullCremated,
    requiemRise,
  ]) {
    assert.equal(shouldShowCombatEvent(ev, 3), true, `Level 3 must allow ${ev.type}`);
  }
  assert.equal(shouldShowOverheadTip('hold_prompt', 3), true);
  assert.equal(shouldShowOverheadTip('cramp_gag', 3), true);

  // 3. Level 2 — Important & Fun (Default)
  assert.equal(shouldShowCombatEvent(damageHit, 2), true, 'L2 allows damage hit');
  assert.equal(shouldShowCombatEvent(wallSlam, 2), true, 'L2 allows wall slam damage');
  assert.equal(shouldShowCombatEvent(brokenArmor, 2), true, 'L2 allows broken armor');
  assert.equal(shouldShowCombatEvent(brokenShield, 2), true, 'L2 allows broken shield');
  assert.equal(shouldShowCombatEvent(stunned, 2), true, 'L2 allows true stun');
  assert.equal(shouldShowCombatEvent(cramp, 2), true, 'L2 allows funny cramp');
  assert.equal(shouldShowCombatEvent(boarBrawl, 2), true, 'L2 allows funny boar brawl');
  assert.equal(shouldShowOverheadTip('hold_prompt', 2), true, 'L2 allows hold-for-1-second prompt');
  assert.equal(shouldShowOverheadTip('skill_denied', 2), true, 'L2 allows skill-denied prompt');
  assert.equal(shouldShowOverheadTip('cramp_gag', 2), true, 'L2 allows funny overhead captions');
  assert.equal(shouldShowOverheadTip('taunt_bubble', 2), true, 'L2 allows taunt bubbles');

  // Level 2 filters out repetitive/noisy micro-callouts
  assert.equal(shouldShowCombatEvent(heavenAscension, 2), false, 'L2 hides skulls going to heaven');
  assert.equal(shouldShowCombatEvent(armorChipTick, 2), false, 'L2 hides routine armor chip tick');
  assert.equal(shouldShowCombatEvent(shieldChipTick, 2), false, 'L2 hides routine shield chip tick');
  assert.equal(shouldShowCombatEvent(slowed, 2), false, 'L2 hides routine slow');
  assert.equal(shouldShowCombatEvent(blocked, 2), false, 'L2 hides routine block');
  assert.equal(shouldShowCombatEvent(sunrayBlocked, 2), false, 'L2 hides routine sunray block');
  assert.equal(shouldShowCombatEvent(burned, 2), false, 'L2 hides routine wind burn');
  assert.equal(shouldShowCombatEvent(skullCremated, 2), false, 'L2 hides routine skull cremated');
  assert.equal(shouldShowCombatEvent(requiemRise, 2), false, 'L2 hides routine requiem rise');

  // 4. Level 1 — Minimal (HP Only)
  assert.equal(shouldShowCombatEvent(damageHit, 1), true, 'L1 allows damage hit');
  assert.equal(shouldShowCombatEvent(wallSlam, 1), true, 'L1 allows wall slam damage');
  assert.equal(shouldShowCombatEvent(brokenArmor, 1), false, 'L1 hides broken armor');
  assert.equal(shouldShowCombatEvent(armorChipTick, 1), false, 'L1 hides armor chip');
  assert.equal(shouldShowCombatEvent(heavenAscension, 1), false, 'L1 hides heaven ascension');
  assert.equal(shouldShowCombatEvent(stunned, 1), false, 'L1 hides stun');
  assert.equal(shouldShowCombatEvent(cramp, 1), false, 'L1 hides funny cramp');
  assert.equal(shouldShowOverheadTip('hold_prompt', 1), false, 'L1 hides hold prompts');
  assert.equal(shouldShowOverheadTip('cramp_gag', 1), false, 'L1 hides funny captions');
  assert.equal(shouldShowOverheadTip('taunt_bubble', 1), false, 'L1 hides taunt bubbles');

  return 'default=2, L1 HP changes only, L2 important+fun, L3 all';
}

/**
 * Verifies Game Mode setting persistence, legacy migration, GameSession sync, and mid-match safety.
 */
export function verifyGameModeSettingPersistenceAndSync(): string {
  // Legacy migration: older user had 'classic' in LEGACY_GAMEPLAY_MODE_STORAGE_KEY
  assert.equal(hydrateGameSettings(null, 'classic').gameplayMode, 'classic', 'migrates legacy classic mode');
  assert.equal(hydrateGameSettings(null, null).gameplayMode, 'standard', 'defaults to standard (Auto)');

  // Persistence round-trip with mocked localStorage
  const store = new Map<string, string>();
  const prevWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  try {
    const settingsA = new GameSettingsStore(hydrateGameSettings(null, null));
    assert.equal(settingsA.getSnapshot().gameplayMode, 'standard');
    assert.equal(settingsA.getSnapshot().tipsLevel, 2);

    settingsA.setGameplayMode('classic');
    settingsA.setTipsLevel(1);
    assert.equal(store.get(LEGACY_GAMEPLAY_MODE_STORAGE_KEY), 'classic');

    // Simulated reload: hydrate from persisted storage
    const reloaded = hydrateGameSettings(
      store.get(SETTINGS_STORAGE_KEY) ?? null,
      store.get(LEGACY_GAMEPLAY_MODE_STORAGE_KEY) ?? null,
    );
    assert.equal(reloaded.gameplayMode, 'classic', 'Classic mode persists across reload');
    assert.equal(reloaded.tipsLevel, 1, 'Tips Level persists across reload');

    // Sync with GameSession & mid-match safety
    gameSettings.setGameplayMode('standard');
    const session = new GameSession();
    assert.equal(session.input.getConfig().gameplayMode, 'standard');

    // Start match in standard mode
    session.startMatch();
    assert.equal(session.simulation.getState().gameplayMode, 'standard');

    // Toggle to classic mid-match via Settings: active match & live input stay standard until restart
    gameSettings.setGameplayMode('classic');
    assert.equal(gameSettings.getSnapshot().gameplayMode, 'classic', 'Settings updated to Classic');
    assert.equal(
      session.input.getConfig().gameplayMode,
      'standard',
      'live match input config stays standard until restart',
    );
    assert.equal(
      session.simulation.getState().gameplayMode,
      'standard',
      'active live match mode is not corrupted mid-match',
    );

    // Next match / restart picks up Classic for both input and simulation
    session.rematch();
    assert.equal(session.input.getConfig().gameplayMode, 'classic', 'next match syncs input to Classic');
    assert.equal(session.simulation.getState().gameplayMode, 'classic', 'next match applies Classic');

    // Outside a live match (menu), changing Settings syncs input immediately
    session.goToMenu();
    gameSettings.setGameplayMode('standard');
    assert.equal(session.input.getConfig().gameplayMode, 'standard');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }

  return 'persists across reload, syncs session/input, safe mid-match';
}

/**
 * Stress-checks end-of-game mass cleanup with Skelly Belly at max active skulls + Bone Wall,
 * confirming clean state teardown and zero leaked active summons, plus deterministic rngState.
 */
export function verifySkellyEndOfGameMassCleanup(): string {
  const runScenario = () => {
    const sim = new GameSimulation(['skelly_belly', 'boar']);
    sim.reset(['skelly_belly', 'boar'], 'playing', 'classic');
    const state = sim.getState();

    // Populate field to full Skelly Belly skull capacity + Bone Wall
    for (let i = 0; i < SKULL_MAX_PER_TEAM; i++) {
      const sk = state.skulls[i];
      sk.active = true;
      sk.ownerTeam = 0;
      sk.ownerSlot = 0;
      sk.x = -4 + i * 0.85;
      sk.z = -1.5;
      sk.state = 'skull';
      sk.age = 1.0;
    }
    const wall = state.boneWalls[0];
    wall.active = true;
    wall.ownerTeam = 0;
    wall.ownerSlot = 0;
    wall.hp = wall.maxHp;
    wall.x = 0;
    wall.z = 1;
    wall.age = 0.5;

    // Drain any setup events
    sim.drainEvents();

    // End the match by knocking out Skelly Belly (triggers clearFallenSummons for all 10 skulls + wall)
    const skelly = state.fighters[0];
    const boar = state.fighters[1];
    skelly.hp = 1;
    const shot = sim.spawnStandardAttack(boar);
    shot.x = skelly.x;
    shot.z = skelly.z - 0.1;
    shot.vx = 0;

    const idle = [createEmptyPlayerInput(), createEmptyPlayerInput()];
    const events: SimEvent[] = [];
    for (let tick = 0; tick < 10 && state.status === 'playing'; tick++) {
      sim.stepWithInputs(idle, SIMULATION_STEP_SEC);
      events.push(...sim.drainEvents());
    }

    assert.equal(state.status, 'ko', 'match ended in KO');
    assert.equal(
      state.skulls.filter((s) => s.active).length,
      0,
      'all skulls deactivated on KO cleanup',
    );
    const heavenEvents = events.filter((e) => e.type === 'heaven_ascension');
    assert.equal(
      heavenEvents.length,
      SKULL_MAX_PER_TEAM,
      `all ${SKULL_MAX_PER_TEAM} skulls emitted heaven_ascension`,
    );

    // At default Tips Level 2, zero heaven_ascension popups pass the pre-allocation gate
    const shownAtL2 = heavenEvents.filter((e) => shouldShowCombatEvent(e, 2));
    assert.equal(shownAtL2.length, 0, 'Tips Level 2 filters out all mass heaven_ascension popups');

    // Capture deterministic rngState before reset, then verify clean reset teardown
    const result = { rngState: state.rngState, tick: state.tick, eventCount: events.length };
    sim.reset(['skelly_belly', 'boar'], 'playing', 'classic');
    assert.equal(sim.getState().skulls.filter((s) => s.active).length, 0, 'no leaked skulls after reset');
    assert.equal(sim.getState().boneWalls.filter((w) => w.active).length, 0, 'no leaked bone walls after reset');
    return result;
  };

  const a = runScenario();
  const b = runScenario();
  assert.equal(a.rngState, b.rngState, 'mass cleanup preserves exact rngState determinism');
  assert.equal(a.tick, b.tick);
  assert.equal(a.eventCount, b.eventCount);

  return `${SKULL_MAX_PER_TEAM} skulls + wall cleaned on KO, 0 L2 popups, rngState=${a.rngState}`;
}
