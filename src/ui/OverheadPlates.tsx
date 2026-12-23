import type { RefObject } from 'react';
import { getTeamPalette } from '../engine/constants';
import { BOAR_RAGE_SHIELD, IRON_HIDE_ARMOR } from '../engine/warriors/constants/boar_skills';
import type { Team } from '../engine/types';
import type { OverheadCaptionTone, OverheadHoldKind } from '../scene/BattleEntities';

export type OverheadPlateDomRefs = [HTMLDivElement | null, HTMLDivElement | null];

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
  /** Iron Hide armor left while it is on (0 hides the bar) */
  armor: number;
  /** Boar Rage damage shield left (0 hides the bar) */
  shield: number;
  /** Fastboy's Speed of Sound hold helper, or null */
  hold: string | null;
  holdKind: OverheadHoldKind | null;
}

/** What was last written to a plate, so a frame only touches the DOM when something changed */
interface PlateCache {
  text: string;
  pct: number;
  ult: boolean;
  shown: boolean;
  caption: string | null;
  captionTone: OverheadCaptionTone | null;
  armor: number;
  shield: number;
  hold: string | null;
  holdKind: OverheadHoldKind | null;
}

const plateCache = new WeakMap<HTMLDivElement, PlateCache>();

/**
 * Imperatively updates one overhead plate: position every frame (translate3d),
 * HP text / width / ULT READY badge only when they change. Never re-renders React.
 */
export function paintOverheadPlate(el: HTMLDivElement, frame: OverheadPlateFrame): void {
  let cache = plateCache.get(el);
  if (!cache) {
    cache = {
      text: '',
      pct: -1,
      ult: false,
      shown: false,
      caption: null,
      captionTone: null,
      armor: -1,
      shield: -1,
      hold: null,
      holdKind: null,
    };
    plateCache.set(el, cache);
  }
  if (cache.shown !== frame.visible) {
    cache.shown = frame.visible;
    el.style.opacity = frame.visible ? '1' : '0';
  }
  if (!frame.visible) return;

  el.style.transform = `translate3d(${frame.px.toFixed(1)}px, ${frame.py.toFixed(1)}px, 0) translate(-50%, -100%)`;

  const hp = Math.max(0, Math.ceil(frame.hp));
  const text = `${hp}/${frame.maxHp}`;
  if (text !== cache.text) {
    cache.text = text;
    const label = el.querySelector<HTMLElement>('[data-plate-text]');
    if (label) label.textContent = text;
  }
  const pct = Math.round(Math.max(0, Math.min(1, frame.hp / Math.max(1, frame.maxHp))) * 1000) / 10;
  if (pct !== cache.pct) {
    cache.pct = pct;
    const fill = el.querySelector<HTMLElement>('[data-plate-fill]');
    if (fill) fill.style.width = `${pct}%`;
  }
  const armor = Math.max(0, Math.ceil(frame.armor));
  if (armor !== cache.armor) {
    cache.armor = armor;
    paintSubBar(el, 'armor', armor, IRON_HIDE_ARMOR);
  }
  const shield = Math.max(0, Math.ceil(frame.shield));
  if (shield !== cache.shield) {
    cache.shield = shield;
    paintSubBar(el, 'shield', shield, BOAR_RAGE_SHIELD);
  }
  const ult = frame.ultReady && el.dataset.ultEnabled === '1';
  if (ult !== cache.ult) {
    cache.ult = ult;
    const badge = el.querySelector<HTMLElement>('[data-plate-ult]');
    if (badge) badge.style.visibility = ult ? 'visible' : 'hidden';
  }
  if (frame.hold !== cache.hold || frame.holdKind !== cache.holdKind) {
    const hold = el.querySelector<HTMLElement>('[data-plate-hold]');
    if (hold) {
      hold.textContent = frame.hold ?? '';
      hold.style.display = frame.hold ? '' : 'none';
      // Pop once when it appears or changes kind (not on every 0.1s tick of the counter)
      if (frame.holdKind && frame.holdKind !== cache.holdKind) {
        hold.dataset.kind = frame.holdKind;
        hold.classList.remove('is-new');
        void hold.offsetWidth;
        hold.classList.add('is-new');
      }
    }
    cache.hold = frame.hold;
    cache.holdKind = frame.holdKind;
  }
  if (frame.caption !== cache.caption || frame.captionTone !== cache.captionTone) {
    const lineChanged = frame.caption !== cache.caption;
    cache.caption = frame.caption;
    cache.captionTone = frame.captionTone;
    const cap = el.querySelector<HTMLElement>('[data-plate-caption]');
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
function paintSubBar(el: HTMLDivElement, kind: 'armor' | 'shield', value: number, max: number): void {
  const row = el.querySelector<HTMLElement>(`[data-plate-${kind}]`);
  if (!row) return;
  row.style.display = value > 0 ? 'flex' : 'none';
  if (value <= 0) return;
  const fill = row.querySelector<HTMLElement>('[data-sub-fill]');
  if (fill) fill.style.width = `${Math.round(Math.min(1, value / Math.max(1, max)) * 100)}%`;
  const num = row.querySelector<HTMLElement>('[data-sub-text]');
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
 * Two compact HP plates that float above the fighters. Rendered once; the
 * scene projector moves them every frame through the refs (see App).
 */
export function OverheadPlates({
  refs,
  ultTeams,
}: {
  refs?: RefObject<OverheadPlateDomRefs>;
  /** Teams whose plate shows the ★ ULT READY ★ badge (the player's own) */
  ultTeams: readonly Team[];
}) {
  return (
    <>
      {([0, 1] as const).map((team) => {
        const palette = getTeamPalette(team);
        return (
          <div
            key={`overhead-${team}`}
            ref={(el) => {
              if (refs?.current) refs.current[team] = el;
            }}
            data-ult-enabled={ultTeams.includes(team) ? '1' : '0'}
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
}
