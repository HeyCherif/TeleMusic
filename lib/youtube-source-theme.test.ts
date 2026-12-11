import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSourceTheme,themeFromTrack} from './services/anime-theme-identity';
import {detectVisualizerProfile} from './visualizer-profile';
test('publisher video title resolves season and theme before metadata enrichment',()=>{
 const title='Solo Leveling Season 2 | OPENING - ReawakeR';
 assert.deepEqual(parseSourceTheme(title),{anime:'Solo Leveling Season 2: Arise from the Shadow',kind:'Opening',number:null,version:'unknown'});
 const t={title:'Unknown audio',artist:'Crunchyroll',album:'Importation locale',durationSec:100,youtubeSourceTitle:title};
 assert.equal(themeFromTrack(t)?.anime,'Solo Leveling Season 2: Arise from the Shadow');
 assert.equal(detectVisualizerProfile(t),'anime');
 assert.equal(detectVisualizerProfile({...t,visualizerProfile:'standard'}),'standard');
 assert.equal(parseSourceTheme(title+' remix'),null);
});