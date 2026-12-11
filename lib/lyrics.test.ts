import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLyricsDocument, getActiveLyricIndex, parseLrc, parseTtml } from './lyrics';

test('parseLrc parses timestamps, bilingual translations, and offset', () => {
  const raw = `
[ti:Solstice]
[offset:250]
[00:00.00]Les ombres s'allongent
[00:00.00]Shadows stretch
[00:12.50]Et tout s'éclaire cette nuit
[00:12.50]And everything lights up tonight
[00:25.100]Dans la chaleur dorée
`;

  const result = parseLrc(raw);
  assert.equal(result.synced, true);
  assert.equal(result.offsetMs, 250);
  assert.equal(result.lines.length, 3);
  assert.equal(result.lines[0].text, "Les ombres s'allongent");
  assert.equal(result.lines[0].translation, 'Shadows stretch');
  assert.equal(result.lines[1].timeMs, 12500);
  assert.equal(result.lines[1].translation, 'And everything lights up tonight');
  assert.equal(result.lines[2].timeMs, 25100);
});

test('parseLrc handles unsynchronized plain text gracefully', () => {
  const result = parseLrc('Première ligne\nSeconde ligne\nTroisième ligne');
  assert.equal(result.synced, false);
  assert.equal(result.lines.length, 3);
  assert.equal(result.lines[1].text, 'Seconde ligne');
});

test('parseTtml parses AMLL / Apple Music XML cues', () => {
  const xml = `
<tt><body><div>
  <p begin="00:00:04.200" end="00:00:08.000">Première phrase</p>
  <p begin="00:00:10.500" end="00:00:15.000">Seconde phrase</p>
</div></body></tt>
`;
  const result = parseTtml(xml);
  assert.equal(result.synced, true);
  assert.equal(result.lines.length, 2);
  assert.equal(result.lines[0].timeMs, 4200);
  assert.equal(result.lines[1].timeMs, 10500);
  assert.equal(result.lines[1].text, 'Seconde phrase');
});

test('getActiveLyricIndex tracks active line accurately with offset', () => {
  const doc = buildLyricsDocument(
    't1',
    `
[00:05.00]Ligne 1
[00:15.00]Ligne 2
[00:25.00]Ligne 3
`
  );

  assert.equal(getActiveLyricIndex(doc.lines, 0), 0);
  assert.equal(getActiveLyricIndex(doc.lines, 6000), 0);
  assert.equal(getActiveLyricIndex(doc.lines, 15000), 1);
  assert.equal(getActiveLyricIndex(doc.lines, 24500), 1);
  // +1000ms offset advances to Ligne 3 at 24.5s
  assert.equal(getActiveLyricIndex(doc.lines, 24500, 1000), 2);
  assert.equal(getActiveLyricIndex([], 5000), -1);
});
