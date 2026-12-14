/**
 * Pure Beat-Detection, Mirrored Circular Spectrum & Particle Physics Engine
 * Engineered for the TeleMusic Funk / Phonk Obsidian-Gold Audio Visualizer.
 */

export type FunkSensitivity = 'normal' | 'high' | 'ultra';
export type FunkThemeMode = 'gold' | 'adaptive';
export type FunkCenterMode = 'emblem' | 'cover';

export interface FunkReactiveState {
  subBass: number;
  bass: number;
  mids: number;
  highs: number;
  rollingBassAvg: number;
  beatPunch: number;
  kickImpulse: number;
  medallionScale: number;
  shakeX: number;
  shakeY: number;
  tiltRad: number;
  phase: number;
}

export interface EmberParticle {
  x: number;
  y: number;
  speed: number;
  length: number;
  thickness: number;
  colorKind: 'gold' | 'red' | 'white';
  alpha: number;
  depth: number;
}

export const INITIAL_FUNK_STATE: FunkReactiveState = {
  subBass: 0,
  bass: 0,
  mids: 0,
  highs: 0,
  rollingBassAvg: 0.12,
  beatPunch: 0,
  kickImpulse: 0,
  medallionScale: 1,
  shakeX: 0,
  shakeY: 0,
  tiltRad: 0,
  phase: 0,
};

export function getSensitivityGain(sensitivity: FunkSensitivity): number {
  switch (sensitivity) {
    case 'normal':
      return 1.0;
    case 'ultra':
      return 1.72;
    case 'high':
    default:
      return 1.35;
  }
}

function bandAverage(bins: number[], startRatio: number, endRatio: number): number {
  if (bins.length === 0) return 0;
  const start = Math.max(0, Math.floor(bins.length * startRatio));
  const end = Math.min(bins.length, Math.max(start + 1, Math.ceil(bins.length * endRatio)));
  let sum = 0;
  let peak = 0;
  for (let i = start; i < end; i++) {
    const v = Math.max(0, Math.min(1, bins[i] ?? 0));
    sum += v;
    if (v > peak) peak = v;
  }
  const avg = sum / Math.max(1, end - start);
  return Math.min(1, avg * 0.55 + peak * 0.45);
}

export function analyzeFunkAudioFrame(
  bins: number[],
  prev: FunkReactiveState,
  sensitivity: FunkSensitivity,
  dtSeconds: number,
  isPlaying: boolean
): FunkReactiveState {
  const dt = Math.max(0.001, Math.min(0.06, dtSeconds));
  const gain = getSensitivityGain(sensitivity);

  if (!isPlaying || bins.length === 0) {
    const decay = Math.exp(-dt * 8.5);
    return {
      subBass: prev.subBass * decay,
      bass: prev.bass * decay,
      mids: prev.mids * decay,
      highs: prev.highs * decay,
      rollingBassAvg: Math.max(0.08, prev.rollingBassAvg * 0.96),
      beatPunch: prev.beatPunch * Math.exp(-dt * 10),
      kickImpulse: 0,
      medallionScale: 1 + (prev.medallionScale - 1) * decay,
      shakeX: prev.shakeX * decay,
      shakeY: prev.shakeY * decay,
      tiltRad: prev.tiltRad * decay,
      phase: prev.phase + dt * 0.45,
    };
  }

  const rawSub = Math.min(1, Math.pow(bandAverage(bins, 0, 0.09) * gain, 1.15));
  const rawBass = Math.min(1, Math.pow(bandAverage(bins, 0.03, 0.2) * gain, 1.1));
  const rawMids = Math.min(1, bandAverage(bins, 0.2, 0.54) * gain * 1.05);
  const rawHighs = Math.min(1, bandAverage(bins, 0.54, 0.92) * gain * 1.18);

  const smooth = (curr: number, target: number, attack: number, release: number) =>
    target > curr
      ? curr + (target - curr) * Math.min(1, dt * attack)
      : curr + (target - curr) * Math.min(1, dt * release);

  const subBass = smooth(prev.subBass, rawSub, 44, 10.5);
  const bass = smooth(prev.bass, rawBass, 38, 11);
  const mids = smooth(prev.mids, rawMids, 28, 10);
  const highs = smooth(prev.highs, rawHighs, 34, 13);

  const rollingBassAvg = prev.rollingBassAvg * 0.92 + rawSub * 0.08;
  const onsetDelta = Math.max(0, rawSub - rollingBassAvg * 1.06);
  const kickImpulse = Math.min(1, onsetDelta * 3.1 + Math.max(0, rawSub - 0.62) * 1.45);

  const decayedPunch = prev.beatPunch * Math.exp(-dt * 9.8);
  const beatPunch = Math.max(decayedPunch, kickImpulse, subBass * 0.58);

  const medallionScale = 1 + subBass * 0.11 + beatPunch * 0.12;
  const nextPhase = prev.phase + dt * (0.95 + bass * 2.4 + beatPunch * 2.8);

  const shakeMag = Math.max(0, beatPunch - 0.34) * (sensitivity === 'ultra' ? 14 : 9.5);
  const shakeX = Math.sin(nextPhase * 37.3) * shakeMag;
  const shakeY = Math.cos(nextPhase * 43.1) * shakeMag * 0.78;
  const tiltRad = Math.sin(nextPhase * 19.7) * Math.max(0, beatPunch - 0.42) * 0.045;

  return {
    subBass,
    bass,
    mids,
    highs,
    rollingBassAvg,
    beatPunch,
    kickImpulse,
    medallionScale,
    shakeX,
    shakeY,
    tiltRad,
    phase: nextPhase,
  };
}

export function buildMirroredCircularSpectrum(
  bins: number[],
  pointCount: number,
  sensitivity: FunkSensitivity,
  beatPunch: number,
  prevRing?: number[]
): number[] {
  const count = Math.max(16, pointCount % 2 === 0 ? pointCount : pointCount + 1);
  const half = count / 2;
  const gain = getSensitivityGain(sensitivity);
  const halfValues: number[] = new Array(half + 1).fill(0);

  for (let i = 0; i <= half; i++) {
    const t = i / half;
    const binIdx = Math.min(
      Math.max(0, bins.length - 1),
      Math.floor(Math.pow(t, 1.38) * Math.max(0, bins.length - 1))
    );
    const raw = Math.max(0, Math.min(1, bins[binIdx] ?? 0));

    const topValley = 1 - 0.52 * Math.exp(-Math.pow(t / 0.065, 2));
    const twinHornBoost = 1 + (0.85 + beatPunch * 0.75) * Math.exp(-Math.pow((t - 0.14) / 0.13, 2));
    const sideFlare = 1 + 0.36 * Math.exp(-Math.pow((t - 0.48) / 0.18, 2));
    const bottomSpark = 1 + 0.28 * Math.exp(-Math.pow((t - 0.92) / 0.14, 2));

    const sculpted = Math.pow(raw * gain, 1.18) * topValley * twinHornBoost * sideFlare * bottomSpark;
    halfValues[i] = Math.max(0, Math.min(1.65, sculpted));
  }

  const rawRing: number[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const mirrorIdx = i <= half ? i : count - i;
    rawRing[i] = halfValues[mirrorIdx];
  }

  const smoothRing: number[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const prevVal = rawRing[(i - 1 + count) % count];
    const currVal = rawRing[i];
    const nextVal = rawRing[(i + 1) % count];
    const spatiallySmoothed = prevVal * 0.22 + currVal * 0.56 + nextVal * 0.22;

    if (prevRing && prevRing.length === count) {
      const old = prevRing[i];
      smoothRing[i] =
        spatiallySmoothed > old
          ? old + (spatiallySmoothed - old) * 0.68
          : old + (spatiallySmoothed - old) * 0.24;
    } else {
      smoothRing[i] = spatiallySmoothed;
    }
  }

  return smoothRing;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createEmberParticles(count = 68, seed = 8082026): EmberParticle[] {
  const rand = mulberry32(seed);
  const particles: EmberParticle[] = [];
  for (let i = 0; i < count; i++) {
    const rColor = rand();
    const colorKind: EmberParticle['colorKind'] =
      rColor < 0.48 ? 'gold' : rColor < 0.78 ? 'red' : 'white';
    particles.push({
      x: rand(),
      y: rand(),
      speed: 0.055 + rand() * 0.14,
      length: 5 + rand() * 14,
      thickness: 1.1 + rand() * 1.9,
      colorKind,
      alpha: 0.42 + rand() * 0.58,
      depth: 0.45 + rand() * 0.95,
    });
  }
  return particles;
}

export function stepEmberParticles(
  particles: EmberParticle[],
  dtSeconds: number,
  bassEnergy: number,
  beatPunch: number
): EmberParticle[] {
  const dt = Math.max(0.001, Math.min(0.05, dtSeconds));
  const angleRad = -1.01;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const boost = 1 + bassEnergy * 3.8 + beatPunch * 5.2;

  return particles.map((p) => {
    const step = p.speed * p.depth * boost * dt;
    let nx = p.x + cosA * step;
    let ny = p.y + sinA * step;

    if (nx > 1.08) nx -= 1.16;
    if (nx < -0.08) nx += 1.16;
    if (ny < -0.08) ny += 1.16;
    if (ny > 1.08) ny -= 1.16;

    return {
      ...p,
      x: nx,
      y: ny,
    };
  });
}

export function formatFunkTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
