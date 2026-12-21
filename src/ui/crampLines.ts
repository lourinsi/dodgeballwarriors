import type { SkellyRequiemState } from '../engine/types';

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
 * Skelly Belly's barks while his Requiem plays, by what it is doing (skellyRequiemStateOf):
 * raising skulls, commanding the skeletons already up, or aura farming for nobody
 */
export const SKELLY_REQUIEM_BARKS: Readonly<Record<SkellyRequiemState, readonly string[]>> = {
  reviving: ['RISE, MY BELLIES!', 'WITNESS MY REQUIEM!', 'ARISE, BONE SQUAD!', 'PLAY IT FOR THEM!'],
  commanding: ['GO, MY BELLIES!!', 'FASTER, LITTLE BONES!', "SICK 'EM!!"],
  empty: ['oh no... nobody is dead', 'wait, where is everybody?', 'aura farming for nobody...', 'cool pose, zero skulls'],
};

/** Seconds each Requiem bark stays up before the next one in its set */
export const SKELLY_BARK_SEC = 1.6;

/**
 * Overhead bark `sec` seconds into Skelly's `count`-th Requiem. It changes the moment the
 * Requiem's state does, rotates through that state's lines while it lasts, and each new Requiem
 * opens one line further down so the barks don't repeat back to back.
 */
export function skellyRequiemBark(state: SkellyRequiemState, sec: number, count: number): string {
  const lines = SKELLY_REQUIEM_BARKS[state];
  const k = Math.floor(Math.max(0, sec) / SKELLY_BARK_SEC) + Math.max(0, count - 1);
  return lines[k % lines.length];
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
  skelly_belly: {
    aura: '🙌 HANDS FULL OF AURA!',
    arms_down: '💪 ARMS STILL COMING DOWN...',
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
    case 'aura':
      return 'AURA';
    case 'arms_down':
      return 'ARMS';
    default:
      return 'LOCKED';
  }
}
