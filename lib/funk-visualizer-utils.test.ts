import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_FUNK_STATE,
  analyzeFunkAudioFrame,
  buildMirroredCircularSpectrum,
  createEmberParticles,
  formatFunkTimer,
  stepEmberParticles,
} from './funk-visualizer-utils';

test('analyzeFunkAudioFrame detects heavy 808 kick transients and punches medallion scale', () => {
  const quietBins = new Array(128).fill(0.04);
  const calm = analyzeFunkAudioFrame(quietBins, INITIAL_FUNK_STATE, 'high', 0.016, true);

  const kickBins = new Array(128).fill(0.15);
  for (let i = 0; i < 12; i++) kickBins[i] = 0.96;

  const hit = analyzeFunkAudioFrame(kickBins, calm, 'high', 0.016, true);
  assert.ok(hit.kickImpulse > 0.5, `expected strong kickImpulse, got ${hit.kickImpulse}`);
  assert.ok(hit.beatPunch > calm.beatPunch + 0.4);
  assert.ok(hit.medallionScale > 1.08, `expected medallion punch > 1.08, got ${hit.medallionScale}`);
});

test('analyzeFunkAudioFrame smoothly decays back to rest when paused', () => {
  const hotState = {
    ...INITIAL_FUNK_STATE,
    subBass: 0.9,
    bass: 0.85,
    beatPunch: 0.95,
    medallionScale: 1.2,
  };
  const next = analyzeFunkAudioFrame([], hotState, 'high', 0.05, false);
  assert.ok(next.beatPunch < hotState.beatPunch);
  assert.ok(next.medallionScale < hotState.medallionScale);
  assert.equal(next.kickImpulse, 0);
});

test('buildMirroredCircularSpectrum guarantees exact left-right symmetry and twin-horn bass peak', () => {
  const bins = new Array(128).fill(0.1);
  for (let i = 0; i < 14; i++) bins[i] = 0.92;

  const ring = buildMirroredCircularSpectrum(bins, 72, 'high', 0.85);
  assert.equal(ring.length, 72);

  for (let k = 1; k < 36; k++) {
    assert.ok(
      Math.abs(ring[k] - ring[72 - k]) < 1e-9,
      `symmetry mismatch at index ${k}: ${ring[k]} vs ${ring[72 - k]}`
    );
  }

  const topValley = ring[0];
  const hornPeak = Math.max(ring[4], ring[5], ring[6]);
  assert.ok(hornPeak > topValley, `expected horn peak (${hornPeak}) > top valley (${topValley})`);
});

test('stepEmberParticles accelerates diagonal streaks on bass hits and wraps cleanly', () => {
  const base = createEmberParticles(24, 1337);
  const calmMoved = stepEmberParticles(base, 0.03, 0.02, 0.0);
  const dropMoved = stepEmberParticles(base, 0.03, 0.95, 0.92);

  const calmDelta = Math.hypot(calmMoved[0].x - base[0].x, calmMoved[0].y - base[0].y);
  const dropDelta = Math.hypot(dropMoved[0].x - base[0].x, dropMoved[0].y - base[0].y);
  assert.ok(dropDelta > calmDelta * 3, `expected bass drop to greatly accelerate embers`);

  for (const p of dropMoved) {
    assert.ok(p.x >= -0.09 && p.x <= 1.09);
    assert.ok(p.y >= -0.09 && p.y <= 1.09);
  }
});

test('formatFunkTimer renders M:SS without leading zero on minutes', () => {
  assert.equal(formatFunkTimer(7), '0:07');
  assert.equal(formatFunkTimer(23.8), '0:23');
  assert.equal(formatFunkTimer(125), '2:05');
  assert.equal(formatFunkTimer(-5), '0:00');
});
