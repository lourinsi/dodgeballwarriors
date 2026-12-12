import type { RefObject } from 'react';
import { getTeamPalette } from '../engine/constants';
import type { Team } from '../engine/types';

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
}

/** What was last written to a plate, so a frame only touches the DOM when something changed */
interface PlateCache {
  text: string;
  pct: number;
  ult: boolean;
  shown: boolean;
}

const plateCache = new WeakMap<HTMLDivElement, PlateCache>();

/**
 * Imperatively updates one overhead plate: position every frame (translate3d),
 * HP text / width / ULT READY badge only when they change. Never re-renders React.
 */
export function paintOverheadPlate(el: HTMLDivElement, frame: OverheadPlateFrame): void {
  let cache = plateCache.get(el);
  if (!cache) {
    cache = { text: '', pct: -1, ult: false, shown: false };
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
  const ult = frame.ultReady && el.dataset.ultEnabled === '1';
  if (ult !== cache.ult) {
    cache.ult = ult;
    const badge = el.querySelector<HTMLElement>('[data-plate-ult]');
    if (badge) badge.style.visibility = ult ? 'visible' : 'hidden';
  }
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
            <span
              data-plate-ult=""
              className="overhead-ult-badge whitespace-nowrap rounded-full px-2 text-[9px] font-black leading-[15px] tracking-wider text-amber-50"
              style={{ visibility: 'hidden' }}
            >
              ★ ULT READY ★
            </span>
          </div>
        );
      })}
    </>
  );
}
