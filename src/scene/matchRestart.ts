/** An online guest's clock falls back a few ticks as each host snapshot lands; a new match starts over from 0 */
const REWIND_TICKS = 60;

/** The sim's clock started over since `lastTick`: whatever stood on the court then belongs to the last match */
export function matchRestarted(lastTick: number, tick: number): boolean {
  return tick + REWIND_TICKS < lastTick;
}
