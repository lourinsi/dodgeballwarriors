import { DEFAULT_MAP_ID, isMapId, normalizeMapId, type MapId } from '../engine/maps';
import type { GameSimulation } from '../engine/simulation';

const MAP_STORAGE_KEY = 'dodgeball-warriors:map:v1';

function loadSelectedMap(): MapId {
  try {
    return normalizeMapId(window.localStorage.getItem(MAP_STORAGE_KEY));
  } catch {
    // Blocked storage, or no browser at all (tests)
    return DEFAULT_MAP_ID;
  }
}

function newMapSeed(): number {
  return Math.floor(Math.random() * 0x1_0000_0000);
}

/**
 * The arena picked in the match setup (Map Selector), saved on this device. Random unless the player
 * picks one. Random rolls from a seed kept here: every live match starts from the same RNG state, so
 * that state alone would always give the same arena (maps.ts resolveMapId).
 */
export class MapSelection {
  private selectedMapId: MapId = loadSelectedMap();
  private mapSeed = newMapSeed();
  private readonly listeners = new Set<() => void>();

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSelected = (): MapId => {
    return this.selectedMapId;
  };

  /** Picks an arena, or Random (which rolls one to look at right away). False if that was the pick already */
  public select(mapId: MapId): boolean {
    if (!isMapId(mapId) || mapId === this.selectedMapId) return false;
    this.selectedMapId = mapId;
    this.roll();
    try {
      window.localStorage.setItem(MAP_STORAGE_KEY, mapId);
    } catch {
      // Ignore storage quota or private-browsing errors
    }
    for (const listener of this.listeners) {
      listener();
    }
    return true;
  }

  /** A new match: Random rolls again */
  public roll(): void {
    this.mapSeed = newMapSeed();
  }

  /** Puts the pick on a simulation, now and for its next matches */
  public applyTo(simulation: GameSimulation): void {
    simulation.setMap(this.selectedMapId, this.mapSeed);
  }
}
