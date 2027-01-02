import type { ConcreteMapId } from '../../engine/maps';
import type { FloorPainter } from './arenaFloor';
import type { ArenaKit } from './arenaKit';
import { classicArena } from './arenas/classic';
import { goldenArena } from './arenas/golden';
import { infernalArena } from './arenas/infernal';
import { nightArena } from './arenas/night';
import { ruinsArena } from './arenas/ruins';

/** One arena: what is built round the court, and what its floor looks like */
export interface ArenaDesign {
  readonly build: (kit: ArenaKit) => void;
  readonly paintFloor: FloorPainter;
  /** Strength of the glow round its fires */
  readonly halo: number;
}

export const ARENA_DESIGNS: Readonly<Record<ConcreteMapId, ArenaDesign>> = {
  colosseum_classic: classicArena,
  colosseum_night: nightArena,
  colosseum_ruins: ruinsArena,
  colosseum_golden: goldenArena,
  colosseum_infernal: infernalArena,
};
