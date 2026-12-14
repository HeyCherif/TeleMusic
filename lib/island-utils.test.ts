import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIslandActivity, nextIslandStyle, type IslandTrackLike } from './island-utils';

const mockTrack: IslandTrackLike = {
  title: 'Solstice',
  artist: 'Varen',
  durationSec: 200,
  lyrics: [
    { time: 2, text: 'Les années défilent sans bruit' },
    { time: 15, text: 'Et tout s’éclaire cette nuit' },
  ],
};

test('buildIslandActivity prioritizes transient toast notifications', () => {
  const res = buildIslandActivity({
    track: mockTrack,
    isPlaying: true,
    currentTime: 20,
    duration: 200,
    latestToast: { message: 'Ajouté à la file d’attente', tone: 'success' },
  });
  assert.equal(res.mode, 'toast');
  assert.equal(res.primaryText, 'Ajouté à la file d’attente');
  assert.equal(res.progressRatio, 0.1);
  assert.equal(res.remainingSeconds, 180);
});

test('buildIslandActivity surfaces live synced lyric line during playback', () => {
  const res = buildIslandActivity({
    track: mockTrack,
    isPlaying: true,
    currentTime: 18,
    duration: 200,
  });
  assert.equal(res.mode, 'lyric');
  assert.equal(res.primaryText, 'Et tout s’éclaire cette nuit');
  assert.equal(res.secondaryText, 'Solstice · Varen');
});

test('buildIslandActivity falls back to track title and artist when paused', () => {
  const res = buildIslandActivity({
    track: mockTrack,
    isPlaying: false,
    currentTime: 50,
    duration: 200,
  });
  assert.equal(res.mode, 'track');
  assert.equal(res.primaryText, 'Solstice');
  assert.equal(res.secondaryText, 'Varen');
  assert.equal(res.progressRatio, 0.25);
});

test('nextIslandStyle toggles smoothly between island and notch', () => {
  assert.equal(nextIslandStyle('island'), 'notch');
  assert.equal(nextIslandStyle('notch'), 'island');
  assert.equal(nextIslandStyle('off'), 'island');
});
