import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { MAP_LIST, getMapOption, type MapId, type MapOption } from '../engine/maps';
import type { GameSession } from '../game/session';
import { blurOnClick } from './controls';

/** What an online guest sees: only the host's pick counts, and it shows once the match starts */
const HOST_PICK: MapOption = {
  ...getMapOption('random'),
  name: "Host's Arena",
  subtitle: 'The host picks the arena',
  tag: 'Host',
  preview: { ...getMapOption('random').preview, icon: '🌐', accent: '#34d399' },
};

/** The pick `step` places further on in the list, round and round */
function neighborOf(id: MapId, step: number): MapId {
  const at = MAP_LIST.findIndex((option) => option.id === id);
  return MAP_LIST[(at + step + MAP_LIST.length) % MAP_LIST.length].id;
}

/** A pick's picture, filling whatever it is put in. Random has no arena of its own: a dice covers a slice of each */
function MapPicture({ option, iconClass }: { option: MapOption; iconClass: string }) {
  return (
    <>
      <img src={option.preview.image} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      {option.theme === null && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 flex items-center justify-center bg-slate-950/30 leading-none drop-shadow-[0_2px_5px_rgba(2,6,23,0.95)] ${iconClass}`}
        >
          {option.preview.icon}
        </span>
      )}
    </>
  );
}

function TagPill({ option, className = '' }: { option: MapOption; className?: string }) {
  return (
    <span
      className={`flex shrink-0 items-center gap-1 rounded-full border bg-slate-950/80 px-1.5 py-0.5 text-[8.5px] font-black uppercase leading-none tracking-wider text-white ${className}`}
      style={{ borderColor: `${option.preview.accent}99` }}
    >
      <span aria-hidden="true" className="text-[10px]">
        {option.preview.icon}
      </span>
      {option.tag}
    </span>
  );
}

/** One arena in the gallery */
function MapCard({ option, selected, onPick }: { option: MapOption; selected: boolean; onPick: () => void }) {
  const { accent } = option.preview;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={`${option.name}: ${option.subtitle}`}
      tabIndex={-1}
      onClick={blurOnClick(onPick)}
      className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border-2 text-left transition hover:brightness-110 active:scale-[0.97] ${
        selected ? 'bg-slate-800' : 'border-white/12 bg-slate-900'
      }`}
      style={selected ? { borderColor: accent, boxShadow: `0 0 16px ${accent}80` } : undefined}
    >
      <span className="relative block aspect-video w-full overflow-hidden bg-slate-800">
        <MapPicture option={option} iconClass="text-[44px]" />
        <TagPill option={option} className="absolute left-1.5 top-1.5" />
        {selected && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full text-[11px] font-black leading-none text-slate-950 shadow"
            style={{ background: accent }}
          >
            ✓
          </span>
        )}
      </span>
      <span className="block px-2 py-1">
        <span className="block truncate text-[10.5px] font-black uppercase leading-tight text-white sm:text-[12px]">{option.name}</span>
        <span className="mt-px block text-[9px] font-semibold leading-[1.2] text-slate-300/85 sm:text-[9.5px] [@media(max-height:640px)]:hidden">
          {option.subtitle}
        </span>
      </span>
    </button>
  );
}

/** Every arena side by side, over the whole menu: pick one, or tap beside it to leave things as they are */
function MapGallery({ selected, onPick, onClose }: { selected: MapId; onPick: (id: MapId) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center p-2">
      <button type="button" tabIndex={-1} aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default bg-slate-950/70 backdrop-blur-[3px]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose arena"
        className="modal-pop relative w-full max-w-[460px] rounded-3xl border border-white/15 bg-slate-950/95 p-2.5 shadow-2xl"
      >
        <div className="mb-2 flex items-center justify-between pl-1">
          <h2 className="select-title text-[17px] font-black uppercase leading-none text-white">Choose Arena</h2>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close arena list"
            onClick={blurOnClick(onClose)}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-sm font-black text-slate-200 transition hover:bg-white/10 active:scale-90"
          >
            ✕
          </button>
        </div>
        <div role="radiogroup" aria-label="Arena" className="grid grid-cols-2 gap-2">
          {MAP_LIST.map((option) => (
            <MapCard key={option.id} option={option} selected={option.id === selected} onPick={() => onPick(option.id)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      onClick={blurOnClick(onClick)}
      className="flex w-8 shrink-0 items-center justify-center self-stretch rounded-xl bg-white/5 text-[11px] font-black text-slate-200 transition hover:bg-white/12 hover:text-white active:scale-90"
    >
      {children}
    </button>
  );
}

/**
 * The arena pick in the match setup, Random unless the player chooses one. The 3D stage behind the
 * menu shows the pick at once. It sits under the pedestals:
 * - tall screens: a bar with the picture, name and tag, and arrows to flip through the arenas
 * - shorter ones, which have no row to spare: a small card between the two pedestals
 * Both open the gallery of all arenas. An online guest only reads that the host picks (`hostPicks`).
 */
export function MapSelector({ session, hostPicks = false }: { session: GameSession; hostPicks?: boolean }) {
  const selected = useSyncExternalStore(session.mapSelection.subscribe, session.mapSelection.getSelected);
  const [open, setOpen] = useState(false);
  const option = hostPicks ? HOST_PICK : getMapOption(selected);
  const { accent } = option.preview;

  // The gallery's pictures load with the menu, so it opens with all of them in
  useEffect(() => {
    for (const { preview } of MAP_LIST) new Image().src = preview.image;
  }, []);

  const opener = {
    type: 'button',
    tabIndex: -1,
    disabled: hostPicks,
    'aria-haspopup': 'dialog',
    'aria-expanded': open,
    'aria-label': hostPicks ? option.subtitle : `Arena: ${option.name}`,
    onClick: blurOnClick(() => setOpen(true)),
  } as const;

  return (
    <>
      <div className="pointer-events-auto mt-1 hidden gap-1 rounded-2xl border border-white/15 bg-slate-950/88 p-1 shadow-xl backdrop-blur-md [@media(min-height:840px)]:flex">
        {!hostPicks && (
          <StepButton label="Previous arena" onClick={() => session.setSelectedMap(neighborOf(selected, -1))}>
            ◀
          </StepButton>
        )}
        <button {...opener} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl text-left transition enabled:hover:bg-white/8 enabled:active:scale-[0.98]">
          <span className="relative h-[38px] w-[68px] shrink-0 overflow-hidden rounded-lg border bg-slate-800" style={{ borderColor: accent }}>
            <MapPicture option={option} iconClass="text-[22px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12px] font-black uppercase leading-tight tracking-wide text-white">{option.name}</span>
            <span className="block truncate text-[9.5px] font-semibold leading-tight text-slate-300/85">{option.subtitle}</span>
          </span>
          <TagPill option={option} className="mr-1" />
        </button>
        {!hostPicks && (
          <StepButton label="Next arena" onClick={() => session.setSelectedMap(neighborOf(selected, 1))}>
            ▶
          </StepButton>
        )}
      </div>

      <div className="relative z-10 h-0 [@media(min-height:840px)]:hidden">
        <button
          {...opener}
          className="pointer-events-auto absolute bottom-0.5 left-1/2 h-[42px] w-[clamp(64px,22cqw,92px)] -translate-x-1/2 overflow-hidden rounded-xl border-2 bg-slate-800 shadow-[0_3px_12px_rgba(2,6,23,0.8)] transition enabled:active:scale-95 [@media(max-height:600px)]:h-[34px]"
          style={{ borderColor: accent }}
        >
          <MapPicture option={option} iconClass="pb-3 text-[17px]" />
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent px-1 pb-[3px] pt-2.5 text-[8px] font-black uppercase leading-none text-white"
          >
            {option.name}
          </span>
          {!hostPicks && (
            <span aria-hidden="true" className="absolute right-1 top-1 rounded-full bg-slate-950/75 px-1 py-[3px] text-[6px] leading-none text-white">
              ▼
            </span>
          )}
        </button>
      </div>

      {open && !hostPicks && (
        <MapGallery
          selected={selected}
          onPick={(id) => {
            session.setSelectedMap(id);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
