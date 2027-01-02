import { CanvasTexture, SRGBColorSpace } from 'three';

/**
 * Requiem's spectral textures, drawn once each on a canvas, white so every material tints them (Requiem's
 * teal, a pale cyan, a mint, a green-gold): the chunky cartoon ghost skull, the soft misty wisp and the
 * glowing ring. Shared by every Requiem look (God's Hand, the Sunray, the spawner marker). Each returns
 * null with no document (tests, SSR).
 */

/** The ring texture's bright band sits this far out (a share of the plane's half-size) */
export const REQUIEM_RING_TEX_PEAK = 0.8;

let skullTexture: CanvasTexture | null = null;
let wispTexture: CanvasTexture | null = null;
let ringTexture: CanvasTexture | null = null;

function canvas2d(width: number, height: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

function finish(g: CanvasRenderingContext2D): CanvasTexture {
  const texture = new CanvasTexture(g.canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** A chunky cartoon ghost skull in a soft glow: pale cranium and jaw, dark eye sockets with a glint, nose and teeth */
export function spectralSkullTexture(): CanvasTexture | null {
  if (skullTexture) return skullTexture;
  const g = canvas2d(128, 128);
  if (!g) return null;
  const glow = g.createRadialGradient(64, 60, 16, 64, 60, 63);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  glow.addColorStop(0.55, 'rgba(255, 255, 255, 0.16)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  // Cranium, then the jaw under it
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(64, 52, 33, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(47, 66);
  g.lineTo(81, 66);
  g.quadraticCurveTo(84, 66, 84, 72);
  g.lineTo(83, 90);
  g.quadraticCurveTo(82, 97, 74, 97);
  g.lineTo(54, 97);
  g.quadraticCurveTo(46, 97, 45, 90);
  g.lineTo(44, 72);
  g.quadraticCurveTo(44, 66, 47, 66);
  g.fill();
  // Big dark eye sockets, each with a glint of eye fire
  const socket = '#0f3a36';
  g.fillStyle = socket;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.ellipse(64 + side * 14, 56, 10, 12, side * 0.22, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(255, 255, 255, 0.95)';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.arc(64 + side * 12, 59, 2.8, 0, Math.PI * 2);
    g.fill();
  }
  // Nose
  g.fillStyle = socket;
  g.beginPath();
  g.moveTo(64, 68);
  g.lineTo(59.5, 77);
  g.lineTo(68.5, 77);
  g.closePath();
  g.fill();
  // Teeth
  g.strokeStyle = 'rgba(15, 58, 54, 0.7)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(50, 84);
  g.lineTo(78, 84);
  for (const x of [56, 64, 72]) {
    g.moveTo(x, 84);
    g.lineTo(x, 94);
  }
  g.stroke();
  skullTexture = finish(g);
  return skullTexture;
}

/** A soft, long misty streak (brightest down its middle) */
export function spectralWispTexture(): CanvasTexture | null {
  if (wispTexture) return wispTexture;
  const g = canvas2d(64, 128);
  if (!g) return null;
  g.scale(1, 2);
  const mist = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  mist.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  mist.addColorStop(0.45, 'rgba(255, 255, 255, 0.35)');
  mist.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = mist;
  g.fillRect(0, 0, 64, 64);
  wispTexture = finish(g);
  return wispTexture;
}

/** A soft glowing ring (its band at REQUIEM_RING_TEX_PEAK of the half-size) with a few faint misty arcs across it */
export function spectralRingTexture(): CanvasTexture | null {
  if (ringTexture) return ringTexture;
  const g = canvas2d(256, 256);
  if (!g) return null;
  const c = 128;
  const band = g.createRadialGradient(c, c, 0, c, c, c);
  band.addColorStop(0, 'rgba(255, 255, 255, 0)');
  band.addColorStop(REQUIEM_RING_TEX_PEAK - 0.2, 'rgba(255, 255, 255, 0)');
  band.addColorStop(REQUIEM_RING_TEX_PEAK, 'rgba(255, 255, 255, 0.9)');
  band.addColorStop(REQUIEM_RING_TEX_PEAK + 0.12, 'rgba(255, 255, 255, 0.22)');
  band.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = band;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  g.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const r = c * (REQUIEM_RING_TEX_PEAK - 0.12 + 0.05 * (k % 4));
    const from = k * 0.9 + 0.3;
    g.lineWidth = 3 + (k % 3);
    g.beginPath();
    g.arc(c, c, r, from, from + 0.7 + 0.15 * (k % 2));
    g.stroke();
  }
  ringTexture = finish(g);
  return ringTexture;
}
