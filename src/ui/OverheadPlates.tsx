import { memo, type RefObject } from 'react';
import { getTeamPalette } from '../engine/constants';
import { teamOfSlot } from '../engine/teams';
import type { FighterId } from '../engine/types';
import type { OverheadCaptionTone, OverheadHoldKind } from '../scene/BattleEntities';

/** One overhead plate per fighter slot (2 in a 1v1, 4 in a 2v2) */
export type OverheadPlateDomRefs = (HTMLDivElement | null)[];

/** Per-frame data the 3D projector hands over for one fighter */
export interface OverheadPlateFrame {
  px: number;
  py: number;
  hp: number;
  maxHp: number;
  ultReady: boolean;
  /** Fighter is in front of the camera */
  visible: boolean;
  /** Gag caption floating above the plate (e.g. Fastboy's cramp lines), or null */
  caption: string | null;
  /** How the caption is dressed (Skelly Belly's Requiem barks), or null for the usual gag pill */
  captionTone: OverheadCaptionTone | null;
  /** Iron Hide armor left while it is on (0 hides the bar), out of a full one's */
  armor: number;
  armorMax: number;
  /** Boar Rage damage shield left (0 hides the bar), out of a full one's */
  shield: number;
  shieldMax: number;
  /** Fastboy's Speed of Sound hold helper, or null */
  hold: string | null;
  holdKind: OverheadHoldKind | null;
}

/** What was last written to a plate + cached child element refs (zero repeated querySelector) */
interface PlateCache {
  px: number;
  py: number;
  text: string;
  pct: number;
  ult: boolean;
  shown: boolean;
  caption: string | null;
  captionTone: OverheadCaptionTone | null;
  armor: number;
  armorMax: number;
  shield: number;
  shieldMax: number;
  hold: string | null;
  holdKind: OverheadHoldKind | null;
  labelEl: HTMLElement | null;
  fillEl: HTMLElement | null;
  ultEl: HTMLElement | null;
  holdEl: HTMLElement | null;
  capEl: HTMLElement | null;
  armorRow: HTMLElement | null;
  armorFill: HTMLElement | null;
  armorText: HTMLElement | null;
  shieldRow: HTMLElement | null;
  shieldFill: HTMLElement | null;
  shieldText: HTMLElement | null;
}

const plateCache = new WeakMap<HTMLDivElement, PlateCache>();

/**
 * Imperatively updates one overhead plate: position every frame (translate3d) when moved,
 * HP text / width / ULT READY badge only when they change. Never re-renders React.
 */
export function paintOverheadPlate(el: HTMLDivElement, frame: OverheadPlateFrame): void {
  let cache = plateCache.get(el);
  if (!cache) {
    const armorRow = el.querySelector<HTMLElement>('[data-plate-armor]');
    const shieldRow = el.querySelector<HTMLElement>('[data-plate-shield]');
    cache = {
      px: Number.NaN,
      py: Number.NaN,
      text: '',
      pct: -1,
      ult: false,
      shown: false,
      caption: null,
      captionTone: null,
      armor: -1,
      armorMax: -1,
      shield: -1,
      shieldMax: -1,
      hold: null,
      holdKind: null,
      labelEl: el.querySelector<HTMLElement>('[data-plate-text]'),
      fillEl: el.querySelector<HTMLElement>('[data-plate-fill]'),
      ultEl: el.querySelector<HTMLElement>('[data-plate-ult]'),
      holdEl: el.querySelector<HTMLElement>('[data-plate-hold]'),
      capEl: el.querySelector<HTMLElement>('[data-plate-caption]'),
      armorRow,
      armorFill: armorRow?.querySelector<HTMLElement>('[data-sub-fill]') ?? null,
      armorText: armorRow?.querySelector<HTMLElement>('[data-sub-text]') ?? null,
      shieldRow,
      shieldFill: shieldRow?.querySelector<HTMLElement>('[data-sub-fill]') ?? null,
      shieldText: shieldRow?.querySelector<HTMLElement>('[data-sub-text]') ?? null,
    };
    plateCache.set(el, cache);
  }
  if (cache.shown !== frame.visible) {
    cache.shown = frame.visible;
    el.style.opacity = frame.visible ? '1' : '0';
  }
  if (!frame.visible) return;

  const rx = Math.round(frame.px * 10) / 10;
  const ry = Math.round(frame.py * 10) / 10;
  if (rx !== cache.px || ry !== cache.py) {
    cache.px = rx;
    cache.py = ry;
    el.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }

  const hp = Math.max(0, Math.ceil(frame.hp));
  // 2v2: a downed warrior stays on court, out of the match, until their team falls
  const text = hp <= 0 && el.dataset.koLabel === '1' ? 'K.O.' : `${hp}/${frame.maxHp}`;
  if (text !== cache.text) {
    cache.text = text;
    if (cache.labelEl) cache.labelEl.textContent = text;
  }
  const pct = Math.round(Math.max(0, Math.min(1, frame.hp / Math.max(1, frame.maxHp))) * 1000) / 10;
  if (pct !== cache.pct) {
    cache.pct = pct;
    if (cache.fillEl) cache.fillEl.style.width = `${pct}%`;
  }
  const armor = Math.max(0, Math.ceil(frame.armor));
  if (armor !== cache.armor || frame.armorMax !== cache.armorMax) {
    cache.armor = armor;
    cache.armorMax = frame.armorMax;
    paintSubBar(cache.armorRow, cache.armorFill, cache.armorText, armor, frame.armorMax);
  }
  const shield = Math.max(0, Math.ceil(frame.shield));
  if (shield !== cache.shield || frame.shieldMax !== cache.shieldMax) {
    cache.shield = shield;
    cache.shieldMax = frame.shieldMax;
    paintSubBar(cache.shieldRow, cache.shieldFill, cache.shieldText, shield, frame.shieldMax);
  }
  const ult = frame.ultReady && el.dataset.ultEnabled === '1';
  if (ult !== cache.ult) {
    cache.ult = ult;
    if (cache.ultEl) cache.ultEl.style.visibility = ult ? 'visible' : 'hidden';
  }
  if (frame.hold !== cache.hold || frame.holdKind !== cache.holdKind) {
    const hold = cache.holdEl;
    if (hold) {
      hold.textContent = frame.hold ?? '';
      hold.style.display = frame.hold ? '' : 'none';
      // Pop once when it appears or changes kind (not on every 0.1s tick of the counter)
      if (frame.holdKind && frame.holdKind !== cache.holdKind) {
        hold.dataset.kind = frame.holdKind;
        hold.classList.remove('is-new');
        void hold.offsetWidth;
        hold.classList.add('is-new');
      } else if (!frame.holdKind) {
        delete hold.dataset.kind;
      }
    }
    cache.hold = frame.hold;
    cache.holdKind = frame.holdKind;
  }
  if (frame.caption !== cache.caption || frame.captionTone !== cache.captionTone) {
    const lineChanged = frame.caption !== cache.caption;
    cache.caption = frame.caption;
    cache.captionTone = frame.captionTone;
    const cap = cache.capEl;
    if (cap) {
      if (frame.captionTone) cap.dataset.tone = frame.captionTone;
      else delete cap.dataset.tone;
      cap.textContent = frame.caption ?? '';
      cap.style.display = frame.caption ? '' : 'none';
      // Re-trigger the pop-in wobble each time the line changes
      if (lineChanged) {
        cap.classList.remove('is-new');
        if (frame.caption) {
          void cap.offsetWidth;
          cap.classList.add('is-new');
        }
      }
    }
  }
}

/** Shows / hides one of the thin bars under the HP plate (Iron Hide armor, Rage shield) and sets its fill + number */
function paintSubBar(
  row: HTMLElement | null,
  fill: HTMLElement | null,
  num: HTMLElement | null,
  value: number,
  max: number,
): void {
  if (!row) return;
  row.style.display = value > 0 ? 'flex' : 'none';
  if (value <= 0) return;
  if (fill) fill.style.width = `${Math.round(Math.min(1, value / Math.max(1, max)) * 100)}%`;
  if (num) num.textContent = String(value);
}

/** One thin bar under the HP plate (hidden until paintSubBar shows it) */
function SubBar({ kind, icon, fill, ring, text }: { kind: 'armor' | 'shield'; icon: string; fill: string; ring: string; text: string }) {
  return (
    <div {...{ [`data-plate-${kind}`]: '' }} className="w-[78px] items-center gap-[3px]" style={{ display: 'none' }}>
      <span className="text-[8px] leading-none">{icon}</span>
      <div className={`relative h-[5px] flex-1 overflow-hidden rounded-full bg-slate-950/85 ring-1 ${ring}`}>
        <div data-sub-fill="" className={`h-full rounded-full transition-[width] duration-150 ease-out ${fill}`} style={{ width: '100%' }} />
      </div>
      <span data-sub-text="" className={`min-w-[12px] text-right font-mono text-[8.5px] font-black leading-none tabular-nums ${text} [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]`} />
    </div>
  );
}

/**
 * One compact HP plate per fighter (two in a 1v1, four in a 2v2) floating above them. Rendered
 * once; the scene projector moves them every frame through the refs (see App).
 */
export const OverheadPlates = memo(function OverheadPlates({
  refs,
  ultSlots,
  fighterCount = 2,
  tags,
  showKo = false,
}: {
  refs?: RefObject<OverheadPlateDomRefs>;
  /** Fighter slots whose plate shows the ★ ULT READY ★ badge (the players' own) */
  ultSlots: readonly FighterId[];
  /** Fighters in the match (2 for a 1v1, 4 for a 2v2) */
  fighterCount?: number;
  /** 2v2: who drives each slot (P1 / P2 / AI), shown as a chip on the plate so every warrior on court reads */
  tags?: readonly (string | null)[];
  /** 2v2: a plate at 0 HP reads K.O. (the match goes on around a downed warrior) */
  showKo?: boolean;
}) {
  return (
    <>
      {Array.from({ length: fighterCount }, (_, slot) => {
        const palette = getTeamPalette(teamOfSlot(slot));
        const tag = tags?.[slot] ?? null;
        return (
          <div
            key={`overhead-${slot}`}
            ref={(el) => {
              if (refs?.current) refs.current[slot] = el;
            }}
            data-ult-enabled={ultSlots.includes(slot) ? '1' : '0'}
            data-ko-label={showKo ? '1' : undefined}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-[15] flex flex-col items-center gap-[3px]"
            style={{ opacity: 0, willChange: 'transform' }}
          >
            <span data-plate-hold="" className="overhead-hold" style={{ display: 'none' }} />
            <span data-plate-caption="" className="overhead-caption" style={{ display: 'none' }} />
            <div
              className="relative h-[14px] w-[78px] overflow-hidden rounded-[5px] bg-slate-950/85 shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
              style={{ boxShadow: `0 0 0 1.5px ${palette.dark}, 0 2px 6px rgba(0,0,0,0.55)` }}
            >
              <div
                data-plate-fill=""
                className="h-full transition-[width] duration-150 ease-out"
                style={{ width: '100%', background: `linear-gradient(180deg, ${palette.light} 0%, ${palette.primary} 60%, ${palette.dark} 100%)` }}
              />
              <span
                data-plate-text=""
                className="absolute inset-0 flex items-center justify-center font-mono text-[9.5px] font-black tabular-nums leading-none text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]"
              />
              {tag && (
                <span
                  className="absolute -left-px top-0 flex h-full items-center rounded-l-[5px] px-[3px] text-[7.5px] font-black leading-none text-white"
                  style={{ background: palette.dark }}
                >
                  {tag}
                </span>
              )}
            </div>
            <SubBar kind="armor" icon="🛡️" fill="bg-gradient-to-r from-slate-500 via-slate-300 to-stone-100" ring="ring-slate-300/60" text="text-slate-100" />
            <SubBar kind="shield" icon="🛡️" fill="bg-gradient-to-r from-orange-500 via-amber-300 to-yellow-100" ring="ring-amber-300/60" text="text-amber-100" />
            <span
              data-plate-ult=""
              className="overhead-ult-badge whitespace-nowrap rounded-full px-2 text-[9px] font-black leading-[15px] tracking-wider text-amber-50"
              style={{ visibility: 'hidden' }}
            >
              ⚡ ULT!
            </span>
          </div>
        );
      })}
    </>
  );
});
