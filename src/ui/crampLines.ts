import { WITCH_RITUAL_RECOVER_HP } from '../engine/warriors/constants/witch_skills';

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

/** Witch in her Ritual out of blood (no casting, fast regen until WITCH_RITUAL_RECOVER_HP) */
export const WITCH_LOW_BLOOD_LINES: readonly string[] = [
  '🩸 NOT ENOUGH BLOOD!',
  `🩸 REFILLING TO ${WITCH_RITUAL_RECOVER_HP} HP...`,
];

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

/** Sun's overhead sunset lines when Sunray ends or is cancelled */
export const SUNRAY_END_LINES: readonly string[] = [
  '🌅 THE SUN SETS',
  '🌇 DUSK FALLS...',
  '☀️ LIGHTS OUT!',
  '🌆 DAYLIGHT SAVED',
  '🌙 GOODNIGHT!',
  '🌅 SUNSET TIME',
];

/** Overhead sunset label for Sun's `count`-th Sunray end/cancel */
export function sunrayEndCaption(count: number): string {
  return SUNRAY_END_LINES[Math.max(0, count - 1) % SUNRAY_END_LINES.length];
}

/** Boar's overhead lines while he is still swollen after Rage (one per Rage, in turn) */
export const BOAR_SWELL_LINES: readonly string[] = [
  '🎈 DEFLATING...',
  '😤 *HUFF* *PUFF*',
  '🐗 STILL HUGE!',
  '🥵 RAGE HANGOVER',
  '💨 LETTING OFF STEAM',
  '🐷 TOO BIG TO DODGE',
];

/** Overhead label for Boar's `count`-th post-Rage swell */
export function boarSwellCaption(count: number): string {
  return BOAR_SWELL_LINES[Math.max(0, count - 1) % BOAR_SWELL_LINES.length];
}

/**
 * Classic: what a warrior says when a gated skill is pressed before it can be used (by
 * warrior, then the gate's reason key). Unlisted warriors / reasons fall back to the
 * generic lines below.
 */
const SKILL_DENIED_LINES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  demzo: {
    too_far: '👅 TOO FAR FOR MY TONGUE!',
    full: '😋 TOO FULL TO EAT!',
    digesting: '🤢 STILL DIGESTING...',
    gulping: '😋 MOUTHFUL OF SUNSHINE!',
  },
};

const GENERIC_DENIED_LINES: Readonly<Record<string, string>> = {
  too_far: '❌ OUT OF REACH!',
  full: '❌ ALREADY FULL!',
  digesting: '❌ NOT YET!',
};

/** Overhead line for a denied skill press */
export function skillDeniedCaption(warriorId: string, reason: string): string {
  return SKILL_DENIED_LINES[warriorId]?.[reason] ?? GENERIC_DENIED_LINES[reason] ?? '❌ CAN\'T DO THAT YET!';
}

/** Short tag on the disabled W button in the Classic HUD */
export function skillGateTag(reason: string): string {
  switch (reason) {
    case 'too_far':
      return 'TOO FAR';
    case 'full':
      return 'FULL HP';
    case 'digesting':
      return 'DIGEST';
    case 'gulping':
      return 'GULPING';
    default:
      return 'LOCKED';
  }
}
