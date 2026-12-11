import type { AdaptivePalette, RGBColor } from './types';

export const FALLBACK_PALETTE: AdaptivePalette = {
  accent: { r: 232, g: 141, b: 103 }, // Solstice warm sunset amber
  deep: { r: 122, g: 56, b: 46 },
  cool: { r: 52, g: 68, b: 92 },
};

export const NEUTRAL_FALLBACK_PALETTE: AdaptivePalette = {
  accent: { r: 184, g: 199, b: 221 }, // #B8C7DD from PDF spec
  deep: { r: 62, g: 76, b: 98 },
  cool: { r: 42, g: 54, b: 74 },
};

const paletteCache = new Map<string, AdaptivePalette>();

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGBColor {
  if (s === 0) {
    const gray = clamp(l * 255, 0, 255);
    return { r: gray, g: gray, b: gray };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: clamp(hue2rgb(p, q, h + 1 / 3) * 255, 0, 255),
    g: clamp(hue2rgb(p, q, h) * 255, 0, 255),
    b: clamp(hue2rgb(p, q, h - 1 / 3) * 255, 0, 255),
  };
}

/**
 * Ensures extracted accent colors remain readable and refined on dark Liquid Glass
 * (never neon-garish, never pitch black).
 */
export function refinePaletteFromColor(raw: RGBColor): AdaptivePalette {
  const [h, s, l] = rgbToHsl(raw.r, raw.g, raw.b);
  const refinedS = Math.min(0.68, Math.max(0.24, s));
  const refinedL = Math.min(0.68, Math.max(0.52, l));

  const accent = hslToRgb(h, refinedS, refinedL);
  const deep = hslToRgb(h, Math.min(0.58, refinedS * 0.9), 0.30);
  const cool = hslToRgb((h + 0.56) % 1, Math.min(0.32, refinedS * 0.55), 0.28);

  return { accent, deep, cool };
}

/**
 * Extracts a balanced adaptive palette from an image URL using an offscreen Canvas.
 * Falls back gracefully to predefined track palette or #B8C7DD.
 */
export async function extractPaletteFromImage(
  imageUrl: string,
  fallback?: AdaptivePalette
): Promise<AdaptivePalette> {
  if (!imageUrl || typeof window === 'undefined') {
    return fallback ?? NEUTRAL_FALLBACK_PALETTE;
  }

  const cached = paletteCache.get(imageUrl);
  if (cached) {paletteCache.delete(imageUrl);paletteCache.set(imageUrl,cached);return cached;}

  return new Promise<AdaptivePalette>((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const size = 28;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(fallback ?? NEUTRAL_FALLBACK_PALETTE);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let weightedR = 0;
        let weightedG = 0;
        let weightedB = 0;
        let totalWeight = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const [, s, l] = rgbToHsl(r, g, b);
          // Favor mid-luminance, moderately saturated regions of the cover art
          const lumScore = 1 - Math.abs(l - 0.52) * 1.6;
          const weight = Math.max(0.05, (s * 1.8 + 0.15) * Math.max(0.1, lumScore));

          weightedR += r * weight;
          weightedG += g * weight;
          weightedB += b * weight;
          totalWeight += weight;
        }

        if (totalWeight <= 0) {
          resolve(fallback ?? NEUTRAL_FALLBACK_PALETTE);
          return;
        }

        const avg: RGBColor = {
          r: clamp(weightedR / totalWeight, 0, 255),
          g: clamp(weightedG / totalWeight, 0, 255),
          b: clamp(weightedB / totalWeight, 0, 255),
        };

        const palette = refinePaletteFromColor(avg);
        paletteCache.set(imageUrl, palette);
        while(paletteCache.size>48){const key=paletteCache.keys().next().value;if(key===undefined)break;paletteCache.delete(key);}
        resolve(palette);
      } catch {
        resolve(fallback ?? NEUTRAL_FALLBACK_PALETTE);
      }
    };

    img.onerror = () => {
      resolve(fallback ?? NEUTRAL_FALLBACK_PALETTE);
    };

    img.src = imageUrl;
  });
}

export function applyPaletteToRoot(palette: AdaptivePalette): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--accent-r', String(palette.accent.r));
  root.style.setProperty('--accent-g', String(palette.accent.g));
  root.style.setProperty('--accent-b', String(palette.accent.b));
  root.style.setProperty('--accent-deep-r', String(palette.deep.r));
  root.style.setProperty('--accent-deep-g', String(palette.deep.g));
  root.style.setProperty('--accent-deep-b', String(palette.deep.b));
  root.style.setProperty('--accent-cool-r', String(palette.cool.r));
  root.style.setProperty('--accent-cool-g', String(palette.cool.g));
  root.style.setProperty('--accent-cool-b', String(palette.cool.b));
}
