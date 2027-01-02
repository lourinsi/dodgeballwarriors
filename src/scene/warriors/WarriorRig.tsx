import type { ComponentType } from 'react';
import { BoarRig } from './BoarRig';
import { CatRig } from './CatRig';
import { DemzoRig } from './DemzoRig';
import { FastBoyRig } from './FastBoyRig';
import { HentopiusRig } from './HentopiusRig';
import { GodsKnightRig } from './GodsKnightRig';
import { SunRig } from './SunRig';
import { WitchRig } from './WitchRig';
import { SkellyBellyRig } from './SkellyBellyRig';
import type { RigProps } from './rigKit';

/** The match, the fighter's team (colors, facing) and its fighter slot (defaults to the team, as in a 1v1) */
export type WarriorRigProps = RigProps;

/** warriorId -> 3D figurine rig. Unknown ids fall back to Cat. */
const RIGS: Readonly<Record<string, ComponentType<WarriorRigProps>>> = {
  cat: CatRig,
  demzo: DemzoRig,
  hentopius: HentopiusRig,
  boar: BoarRig,
  sun: SunRig,
  fastboy: FastBoyRig,
  gods_knight: GodsKnightRig,
  witch: WitchRig,
  skelly_belly: SkellyBellyRig,
};

export function WarriorRig({ warriorId, ...props }: WarriorRigProps & { warriorId: string }) {
  const Rig = RIGS[warriorId] ?? CatRig;
  return <Rig {...props} />;
}
