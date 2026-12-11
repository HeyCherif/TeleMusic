import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_TRACKS } from './demo-data';
import {
  filterAndSortTracks,
  formatDuration,
  isDuplicateTrack,
  normalizeWaveformPeaks,
  parseAudioFileName,
  parseYouTubePlaylistUrl,
} from './library-utils';

test('formatDuration formats mm:ss with zero padding', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(236), '3:56');
  assert.equal(formatDuration(-5), '0:00');
});

test('filterAndSortTracks searches across title, artist, album and sorts reliably', () => {
  const byLuma = filterAndSortTracks(DEMO_TRACKS, 'luma', 'all', 'title', 'asc');
  assert.equal(byLuma.length, 2);
  assert.equal(byLuma[0].title, 'Horizon');
  assert.equal(byLuma[1].title, 'Reflets');

  const favorites = filterAndSortTracks(DEMO_TRACKS, '', 'favorites', 'durationSec', 'desc');
  assert.ok(favorites.every((t) => t.favorite));
  assert.ok(favorites[0].durationSec >= favorites[favorites.length - 1].durationSec);
});

test('isDuplicateTrack detects duplicate local audio imports accurately', () => {
  const localTrack = {
    ...DEMO_TRACKS[0],
    id: 'local-1',
    title: 'Crépuscule',
    artist: 'Varen',
    source: 'local' as const,
    fileSizeBytes: 4200000,
    isDemo: false,
  };

  assert.equal(
    isDuplicateTrack([localTrack], { title: 'Crepuscule', artist: 'varen', fileSizeBytes: 4200000 }),
    true
  );
  assert.equal(
    isDuplicateTrack([localTrack], { title: 'Autre Piste', artist: 'Varen', fileSizeBytes: 1200000 }),
    false
  );
});

test('parseAudioFileName extracts artist and title cleanly', () => {
  assert.deepEqual(parseAudioFileName('03 - Luma - Horizon (Mix).flac'), {
    artist: 'Luma',
    title: 'Horizon (Mix)',
    album: 'Importation locale',
  });
  assert.deepEqual(parseAudioFileName('Ambient_Sketch.wav'), {
    artist: 'Artiste local',
    title: 'Ambient_Sketch',
    album: 'Importation locale',
  });
});

test('parseYouTubePlaylistUrl validates playlists, videos, and rejects non-YouTube domains', () => {
  const pl = parseYouTubePlaylistUrl('https://www.youtube.com/playlist?list=PL1234567890abcd');
  assert.equal(pl.valid, true);
  assert.equal(pl.kind, 'playlist');
  assert.equal(pl.playlistId, 'PL1234567890abcd');

  const ym = parseYouTubePlaylistUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RDAMVM123456');
  assert.equal(ym.valid, true);
  assert.equal(ym.kind, 'playlist');

  const bad = parseYouTubePlaylistUrl('https://example.com/playlist?list=PL1234567890');
  assert.equal(bad.valid, false);
  assert.equal(bad.kind, 'invalid');
});

test('normalizeWaveformPeaks produces bounded 0.12..1.0 bar heights', () => {
  const bars = normalizeWaveformPeaks([0, 0.1, 0.5, 1.0, -0.8, 0.25, 0.01, 0.9], 4);
  assert.equal(bars.length, 4);
  for (const val of bars) {
    assert.ok(val >= 0.12 && val <= 1.0);
  }
});
