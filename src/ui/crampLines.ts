/**
 * Fastboy's post-Speed-of-Sound cramp gags. The overhead caption rotates through these
 * while the cramp lasts, and each new cramp starts further down the list so the jokes
 * don't repeat back to back.
 */
export const CRAMP_LINES: readonly string[] = [
  '🦵 LEG CRAMP!',
  '🥵 OUT OF BREATH!',
  '😖 SIDE STITCH!',
  '💢 MY HAMSTRING!',
  '😮‍💨 *WHEEZE*',
  '💧 NEED WATER...',
  '🦴 SHIN SPLINTS!',
  '🌀 SPEED HANGOVER',
  '😵 SUPERSONIC REGRETS',
  '🛑 CALF SAYS NO',
  '🐢 LOW BATTERY',
  '🤕 PULLED A MUSCLE',
  '🧘 SHOULD HAVE STRETCHED',
  '👟 WHO TIED MY LACES?',
];

/** Seconds each line stays up before the caption swaps to the next one */
export const CRAMP_LINE_SEC = 0.5;

/** The gag line for cramp number `count`, `elapsed` seconds in */
export function crampCaption(count: number, elapsed: number): string {
  const start = (count * 5) % CRAMP_LINES.length;
  const step = Math.max(0, Math.floor(elapsed / CRAMP_LINE_SEC));
  return CRAMP_LINES[(start + step) % CRAMP_LINES.length];
}
