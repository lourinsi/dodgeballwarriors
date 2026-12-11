import type { ComponentType } from 'react';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { BroarRig } from './BroarRig';
import { CatRig } from './CatRig';
import { DemonRig } from './DemonRig';
import { FastBoyRig } from './FastBoyRig';
import { HentopiusRig } from './HentopiusRig';
import { KnightRig } from './KnightRig';
import { SunRig } from './SunRig';
import { WitchRig } from './WitchRig';

export interface WarriorRigProps {
  simulation: GameSimulation;
  team: Team;
}

/** warriorId -> 3D figurine rig. Unknown ids fall back to Cat. */
const RIGS: Readonly<Record<string, ComponentType<WarriorRigProps>>> = {
  cat: CatRig,
  demon: DemonRig,
  hentopius: HentopiusRig,
  broar: BroarRig,
  sun: SunRig,
  fastboy: FastBoyRig,
  godsknight: KnightRig,
  witch: WitchRig,
};

export function WarriorRig({ warriorId, ...props }: WarriorRigProps & { warriorId: string }) {
  const Rig = RIGS[warriorId] ?? CatRig;
  return <Rig {...props} />;
}
