import { WITCH_RITUAL_LOW_HP } from '../engine/constants';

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

/** Witch in her Ritual under WITCH_RITUAL_LOW_HP ("not enough blood": no casting, faster regen) */
export const WITCH_LOW_BLOOD_LINES: readonly string[] = ['🩸 NOT ENOUGH BLOOD!', `🩸 ${WITCH_RITUAL_LOW_HP} HP IS MY LIMIT!`];

/** Seconds each low-blood line stays up */
export const WITCH_LOW_BLOOD_LINE_SEC = 1.2;

/** The low-blood line `elapsed` seconds into the Ritual */
export function witchLowBloodCaption(elapsed: number): string {
  const step = Math.max(0, Math.floor(elapsed / WITCH_LOW_BLOOD_LINE_SEC));
  return WITCH_LOW_BLOOD_LINES[step % WITCH_LOW_BLOOD_LINES.length];
}

/** Witch under WITCH_RITUAL_LOW_HP with no Ritual running: bled dry, her magic fading */
export const WITCH_BLED_DRY_LINES: readonly string[] = [
  '🩸 I LOST TOO MUCH BLOOD...',
  '🔮 MY MAGIC IS FADING...',
  '🥀 SO... WEAK...',
  '💔 THE BLOOD RUNS THIN',
];

/** Seconds each bled-dry line stays up */
export const WITCH_BLED_DRY_LINE_SEC = 1.6;

/** The bled-dry line at clock time `seconds` */
export function witchBledDryCaption(seconds: number): string {
  const step = Math.max(0, Math.floor(seconds / WITCH_BLED_DRY_LINE_SEC));
  return WITCH_BLED_DRY_LINES[step % WITCH_BLED_DRY_LINES.length];
}
