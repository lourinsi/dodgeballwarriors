export interface GameSettings {
  readonly sfxEnabled: boolean;
  readonly voiceEnabled: boolean;
  readonly bgmEnabled: boolean;
  readonly lessAnimation: boolean;
  readonly hapticsEnabled: boolean;
}

export type BooleanSettingKey = keyof GameSettings;

const STORAGE_KEY = 'dodgeball-warriors:settings:v1';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  sfxEnabled: true,
  voiceEnabled: true,
  bgmEnabled: true,
  lessAnimation: false,
  hapticsEnabled: true,
};

function loadInitialSettings(): GameSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_GAME_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_GAME_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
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
    };
  } catch {
    return DEFAULT_GAME_SETTINGS;
  }
}

function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export class GameSettingsStore {
  private snapshot: GameSettings = loadInitialSettings();
  private readonly listeners = new Set<() => void>();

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

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const gameSettings = new GameSettingsStore();
