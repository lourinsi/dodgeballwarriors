/**
 * Visual-only ownership feedback for projectiles and lingering hazards reflected by
 * God's Knight (`Divine Aegis` -> `'aegis'`) or Hentopius (`Flick` -> `'flick'`).
 *
 * Purely presentation-side: snapshots baseline Three.js materials per pooled variant group once
 * so palette swaps (`null <-> 'aegis' <-> 'flick'`) are O(1) when unchanged, never compound on
 * re-reflects, and always restore exact original materials when pooled slots recycle.
 */
import {
  CanvasTexture,
  Color,
  SRGBColorSpace,
  type Material,
  type Mesh,
  type MeshBasicMaterial,
  type MeshPhysicalMaterial,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import type { Projectile, ReflectSource } from '../engine/types';

export interface ReflectPalette {
  /** Deep shadow / crust / smoke tone */
  readonly dark: Color;
  /** Primary shifted body / outer flame tone */
  readonly mid: Color;
  /** Bright inner core / hot highlight tone */
  readonly hot: Color;
  /** Primary emissive glow */
  readonly emissiveMid: Color;
  /** High-energy inner emissive glow */
  readonly emissiveHot: Color;
  /** Trail ghost primary color */
  readonly trailPrimary: Color;
  /** Trail ghost bright accent color */
  readonly trailHot: Color;
  /** Impact / reflect flash color */
  readonly flare: Color;
  /** Court ground ring / lane indicator color */
  readonly ring: Color;
  /** Translucent ground pad wash for large/lingering reflected hazards */
  readonly floorWash: Color;
  /** Translucent shell tint (e.g. Skeleton Ball outer bubble) */
  readonly shell: Color;
  /** Badge emoji drawn on reflected ultimates and lingering hazards */
  readonly badgeEmoji: string;
}

export const REFLECT_PALETTES: Readonly<Record<ReflectSource, ReflectPalette>> = {
  aegis: {
    dark: new Color('#8a5204'),
    mid: new Color('#f5b82e'),
    hot: new Color('#fffbeb'),
    emissiveMid: new Color('#f59e0b'),
    emissiveHot: new Color('#fef08a'),
    trailPrimary: new Color('#fbbf24'),
    trailHot: new Color('#fffbeb'),
    flare: new Color('#ffd54a'),
    ring: new Color('#ffd54a'),
    floorWash: new Color('#f59e0b'),
    shell: new Color('#fde68a'),
    badgeEmoji: '🛡️',
  },
  flick: {
    dark: new Color('#1e0533'),
    mid: new Color('#7e22ce'),
    hot: new Color('#f5d0fe'),
    emissiveMid: new Color('#9333ea'),
    emissiveHot: new Color('#e879f9'),
    trailPrimary: new Color('#9333ea'),
    trailHot: new Color('#f0abfc'),
    flare: new Color('#d946ef'),
    ring: new Color('#e879f9'),
    floorWash: new Color('#7e22ce'),
    shell: new Color('#d946ef'),
    badgeEmoji: '🐙',
  },
};

/**
 * Only reflected ultimates and slower/lingering hazards (e.g. Hellfire columns, planted Sacred
 * Swords) display the floating parrier badge; fast basic Q balls rely on palette shift, trail,
 * and ground ring to avoid visual clutter.
 */
export function shouldShowParrierBadge(
  proj: Readonly<Pick<Projectile, 'reflectedBy' | 'isUltimate' | 'isStuckSword' | 'isSpecial'>>,
): boolean {
  if (!proj.reflectedBy) return false;
  return proj.isUltimate === true || proj.isStuckSword === true || proj.isSpecial === true;
}

/** True when a reflected projectile warrants the bold large-hazard floor wash + thick ring */
export function isLargeReflectedHazard(
  proj: Readonly<Pick<Projectile, 'visualType' | 'isUltimate' | 'isSpecial'>>,
): boolean {
  return proj.visualType === 'demzo_hellfire' || proj.isUltimate === true || proj.isSpecial === true;
}

type TintableMaterial = MeshStandardMaterial | MeshPhysicalMaterial | MeshBasicMaterial;

interface MaterialSnapshot {
  readonly mat: TintableMaterial;
  readonly isLit: boolean;
  readonly baseColor: Color;
  readonly baseEmissive: Color | null;
  readonly baseEmissiveIntensity: number;
  readonly baseLuminance: number;
  currentEmissiveIntensity: number;
}

interface GroupTintRecord {
  readonly entries: MaterialSnapshot[];
  applied: ReflectSource | null;
}

const groupTintCache = new WeakMap<Object3D, GroupTintRecord>();
const scratchColor = new Color();

function isLitMaterial(mat: Material): mat is MeshStandardMaterial | MeshPhysicalMaterial {
  return (mat as MeshStandardMaterial).isMeshStandardMaterial === true;
}

function isBasicMaterial(mat: Material): mat is MeshBasicMaterial {
  return (mat as MeshBasicMaterial).isMeshBasicMaterial === true;
}

function colorLuminance(c: Color): number {
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

function getOrCaptureTintRecord(group: Object3D): GroupTintRecord {
  let record = groupTintCache.get(group);
  if (record) return record;

  const entries: MaterialSnapshot[] = [];
  const seen = new Set<Material>();

  const pushMat = (mat: Material | undefined) => {
    if (!mat || seen.has(mat)) return;
    if (isLitMaterial(mat)) {
      seen.add(mat);
      entries.push({
        mat,
        isLit: true,
        baseColor: mat.color.clone(),
        baseEmissive: mat.emissive.clone(),
        baseEmissiveIntensity: mat.emissiveIntensity,
        baseLuminance: colorLuminance(mat.color),
        currentEmissiveIntensity: mat.emissiveIntensity,
      });
    } else if (isBasicMaterial(mat)) {
      seen.add(mat);
      entries.push({
        mat,
        isLit: false,
        baseColor: mat.color.clone(),
        baseEmissive: null,
        baseEmissiveIntensity: 0,
        baseLuminance: colorLuminance(mat.color),
        currentEmissiveIntensity: 0,
      });
    }
  };

  group.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) {
      for (let i = 0; i < mesh.material.length; i++) pushMat(mesh.material[i]);
    } else {
      pushMat(mesh.material);
    }
  });

  record = { entries, applied: null };
  groupTintCache.set(group, record);
  return record;
}

/**
 * Applies a parrier palette tint (`'aegis'` holy gold / warm-white, `'flick'` dark purple / inky
 * magenta) to every material inside a pooled projectile variant group, or cleanly restores the
 * original baseline colors/emissives when `source === null`.
 *
 * Preserves dark-vs-hot luminance tiers so silhouettes and multi-layer flames (such as Hellfire
 * outer cones vs. hot inner core) stay recognizable.
 */
export function applyReflectTint(group: Object3D, source: ReflectSource | null): void {
  const record = getOrCaptureTintRecord(group);
  if (record.applied === source) return;

  const { entries } = record;
  if (source === null) {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      e.mat.color.copy(e.baseColor);
      if (e.isLit && e.baseEmissive) {
        const lit = e.mat as MeshStandardMaterial;
        lit.emissive.copy(e.baseEmissive);
        lit.emissiveIntensity = e.baseEmissiveIntensity;
        e.currentEmissiveIntensity = e.baseEmissiveIntensity;
      }
    }
    record.applied = null;
    return;
  }

  const pal = REFLECT_PALETTES[source];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.isLit) {
      const lit = e.mat as MeshStandardMaterial;
      const lum = e.baseLuminance;
      const em = e.baseEmissiveIntensity;

      if (em >= 1.5 || lum >= 0.72) {
        // Hot core / bright highlight tier (e.g. Hellfire inner flames, Sun core, bright blades)
        scratchColor.copy(pal.mid).lerp(pal.hot, 0.75);
        lit.color.copy(scratchColor);
        lit.emissive.copy(pal.emissiveHot);
        const nextEm = Math.max(em * 1.08, 1.75);
        lit.emissiveIntensity = nextEm;
        e.currentEmissiveIntensity = nextEm;
      } else if (em >= 0.7 || lum >= 0.25) {
        // Mid / active flame / primary body tier (e.g. Hellfire outer cones, ember bed, Q ball bodies)
        scratchColor.copy(pal.dark).lerp(pal.mid, 0.45 + Math.min(0.55, lum));
        lit.color.copy(scratchColor);
        lit.emissive.copy(pal.emissiveMid);
        const nextEm = Math.max(em * 1.2, 0.95);
        lit.emissiveIntensity = nextEm;
        e.currentEmissiveIntensity = nextEm;
      } else {
        // Dark crust / deep shadow / ink accent tier (preserves dark-vs-light contrast)
        scratchColor.copy(pal.dark).lerp(pal.mid, lum * 0.65);
        lit.color.copy(scratchColor);
        lit.emissive.copy(pal.emissiveMid);
        const nextEm = Math.max(em, 0.35);
        lit.emissiveIntensity = nextEm;
        e.currentEmissiveIntensity = nextEm;
      }
    } else {
      // Unlit MeshBasicMaterial (GlowShell, SpeedLines, Volt arcs, Hellfire smoke puffs)
      const lum = e.baseLuminance;
      if (lum >= 0.75) {
        e.mat.color.copy(pal.hot);
      } else if (lum >= 0.22) {
        e.mat.color.copy(pal.mid);
      } else {
        e.mat.color.copy(pal.dark);
      }
    }
  }

  record.applied = source;
}

/**
 * Applies the Sacred Sword expiration fade-out over the group's current (base or reflect-tinted)
 * emissive intensity without clobbering an active reflect tint.
 */
export function paintReflectedSwordFade(group: Object3D, fadeFrac: number): void {
  const record = getOrCaptureTintRecord(group);
  const fading = fadeFrac < 0.999;
  const eased = fadeFrac * fadeFrac * (3 - 2 * fadeFrac);
  for (let i = 0; i < record.entries.length; i++) {
    const e = record.entries[i];
    if (!e.isLit) continue;
    const mat = e.mat as MeshStandardMaterial;
    if (!mat.transparent) {
      mat.transparent = true;
      mat.needsUpdate = true;
    }
    if (fading) {
      mat.opacity = eased;
      mat.emissiveIntensity = (e.currentEmissiveIntensity + (1 - fadeFrac) * 1.6) * eased;
    } else {
      mat.opacity = 1;
      mat.emissiveIntensity = e.currentEmissiveIntensity;
    }
  }
}

/**
 * Builds a crisp circular floating parrier badge texture (`🛡️` on radiant gold for Divine Aegis,
 * `🐙` on dark purple / inky magenta for Flick). Returns `null` in headless/SSR environments.
 */
export function createParrierBadgeTexture(source: ReflectSource): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.44;
  const isAegis = source === 'aegis';

  // Soft outer halo so the badge pops over bright flames or court markings
  const halo = ctx.createRadialGradient(cx, cy, outerR * 0.65, cx, cy, size * 0.5);
  if (isAegis) {
    halo.addColorStop(0, 'rgba(255, 213, 74, 0.72)');
    halo.addColorStop(1, 'rgba(255, 213, 74, 0)');
  } else {
    halo.addColorStop(0, 'rgba(217, 70, 239, 0.72)');
    halo.addColorStop(1, 'rgba(126, 34, 206, 0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Medallion core fill
  const fill = ctx.createRadialGradient(cx, cy - outerR * 0.22, outerR * 0.12, cx, cy, outerR);
  if (isAegis) {
    fill.addColorStop(0, '#fffbeb');
    fill.addColorStop(0.42, '#f59e0b');
    fill.addColorStop(1, '#78350f');
  } else {
    fill.addColorStop(0, '#701a75');
    fill.addColorStop(0.55, '#3b0764');
    fill.addColorStop(1, '#12031f');
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  // Crisp high-contrast rim
  ctx.lineWidth = 7;
  ctx.strokeStyle = isAegis ? '#fffbeb' : '#f0abfc';
  ctx.stroke();

  // Centered parrier emoji
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '78px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.fillText(REFLECT_PALETTES[source].badgeEmoji, cx, cy + 5);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
