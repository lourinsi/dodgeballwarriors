import type { GameplayMode } from '../engine/types';
import { DEFAULT_TIPS_LEVEL, isTipsLevel, type TipsLevel } from './tipsLevel';

export interface GameSettings {
  readonly sfxEnabled: boolean;
  readonly voiceEnabled: boolean;
  readonly bgmEnabled: boolean;
  readonly lessAnimation: boolean;
  readonly hapticsEnabled: boolean;
  readonly gameplayMode: GameplayMode;
  readonly tipsLevel: TipsLevel;
}

export type BooleanSettingKey =
  | 'sfxEnabled'
  | 'voiceEnabled'
  | 'bgmEnabled'
  | 'lessAnimation'
  | 'hapticsEnabled';

export const SETTINGS_STORAGE_KEY = 'dodgeball-warriors:settings:v1';
export const LEGACY_GAMEPLAY_MODE_STORAGE_KEY = 'dodgeball-warriors:gameplay-mode:v1';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  sfxEnabled: true,
  voiceEnabled: true,
  bgmEnabled: true,
  lessAnimation: false,
  hapticsEnabled: true,
  gameplayMode: 'standard',
  tipsLevel: DEFAULT_TIPS_LEVEL,
};

function isGameplayMode(value: unknown): value is GameplayMode {
  return value === 'standard' || value === 'classic';
}

/**
 * Pure hydration helper (safe defaults + backward-compatible migration for older saved settings).
 * Exported for unit testing.
 */
export function hydrateGameSettings(
  rawSettingsJson: string | null,
  legacyGameplayMode: string | null = null,
): GameSettings {
  const fallbackMode: GameplayMode =
    legacyGameplayMode === 'classic' ? 'classic' : DEFAULT_GAME_SETTINGS.gameplayMode;
  if (!rawSettingsJson) {
    return fallbackMode === DEFAULT_GAME_SETTINGS.gameplayMode
      ? DEFAULT_GAME_SETTINGS
      : { ...DEFAULT_GAME_SETTINGS, gameplayMode: fallbackMode };
  }
  try {
    const parsed = JSON.parse(rawSettingsJson) as Partial<GameSettings> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_GAME_SETTINGS, gameplayMode: fallbackMode };
    }
    return {
      sfxEnabled:
        typeof parsed.sfxEnabled === 'boolean'
          ? parsed.sfxEnabled
          : DEFAULT_GAME_SETTINGS.sfxEnabled,
      voiceEnabled:
        typeof parsed.voiceEnabled === 'boolean'
          ? parsed.voiceEnabled
          : DEFAULT_GAME_SETTINGS.voiceEnabled,
      bgmEnabled:
        typeof parsed.bgmEnabled === 'boolean'
          ? parsed.bgmEnabled
          : DEFAULT_GAME_SETTINGS.bgmEnabled,
      lessAnimation:
        typeof parsed.lessAnimation === 'boolean'
          ? parsed.lessAnimation
          : DEFAULT_GAME_SETTINGS.lessAnimation,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : DEFAULT_GAME_SETTINGS.hapticsEnabled,
      gameplayMode: isGameplayMode(parsed.gameplayMode) ? parsed.gameplayMode : fallbackMode,
      tipsLevel: isTipsLevel(parsed.tipsLevel) ? parsed.tipsLevel : DEFAULT_TIPS_LEVEL,
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS, gameplayMode: fallbackMode };
  }
}

function loadInitialSettings(): GameSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_GAME_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const legacyMode = window.localStorage.getItem(LEGACY_GAMEPLAY_MODE_STORAGE_KEY);
    return hydrateGameSettings(raw, legacyMode);
  } catch {
    return DEFAULT_GAME_SETTINGS;
  }
}

function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    window.localStorage.setItem(LEGACY_GAMEPLAY_MODE_STORAGE_KEY, settings.gameplayMode);
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export class GameSettingsStore {
  private snapshot: GameSettings;
  private readonly listeners = new Set<() => void>();

  constructor(initial?: GameSettings) {
    this.snapshot = initial ?? loadInitialSettings();
  }

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): GameSettings => {
    return this.snapshot;
  };

  public setSetting = (key: BooleanSettingKey, value: boolean): void => {
    if (this.snapshot[key] === value) return;
    this.snapshot = { ...this.snapshot, [key]: value };
    saveSettings(this.snapshot);
    this.emit();
  };

  public toggleSetting = (key: BooleanSettingKey): boolean => {
    const nextValue = !this.snapshot[key];
    this.setSetting(key, nextValue);
    return nextValue;
  };

  public setGameplayMode = (gameplayMode: GameplayMode): void => {
    if (!isGameplayMode(gameplayMode) || this.snapshot.gameplayMode === gameplayMode) return;
    this.snapshot = { ...this.snapshot, gameplayMode };
    saveSettings(this.snapshot);
    this.emit();
  };

  public setTipsLevel = (tipsLevel: TipsLevel): void => {
    if (!isTipsLevel(tipsLevel) || this.snapshot.tipsLevel === tipsLevel) return;
    this.snapshot = { ...this.snapshot, tipsLevel };
    saveSettings(this.snapshot);
    this.emit();
  };

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const gameSettings = new GameSettingsStore();
