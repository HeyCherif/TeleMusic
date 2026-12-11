import test from 'node:test';
import assert from 'node:assert/strict';
import {parseThemeRef,chooseTheme,themeFromTrack,versionCompatible} from './services/anime-theme-identity';
test('noisy YouTube titles and season aliases',()=>{
 assert.deepEqual(parseThemeRef('Demon Slayer Season 1 Opening Full 4K'),{anime:'Kimetsu no Yaiba',number:null,kind:'Opening',version:'full'});
 assert.deepEqual(parseThemeRef('Naruto Shippuden OP 16 (TV Size) [1080p]'),{anime:'Naruto Shippuuden',number:16,kind:'Opening',version:'tv'});
 assert.equal(parseThemeRef('Chainsaw Man ED 1')?.kind,'Ending');
 for(const s of ['Naruto OP 2 remix','Naruto OP 2 slowed + reverb','Naruto OP 2 cover','All openings','Anime OP 1','Naruto OP 0'])assert.equal(parseThemeRef(s),null,s);
});
test('exact season and theme only, no guessing ambiguity',()=>{
 const r={animeENName:'Chainsaw Man',songType:'Opening 1',songName:'KICK BACK',songArtist:'Kenshi Yonezu'};
 const ref=parseThemeRef('Chainsaw Man opening 4K')!;
 assert.equal(chooseTheme(ref,[r,r])?.title,'KICK BACK');
 assert.equal(chooseTheme(ref,[r,{...r,songType:'Opening 2',songName:'Other'}]),null);
 assert.equal(chooseTheme(ref,[{...r,isDub:true}]),null);
 assert.equal(chooseTheme(ref,[{...r,animeENName:'Chainsaw Man Season 2'}]),null);
});
test('split imported name and version guard',()=>{
 assert.equal(themeFromTrack({title:'Opening 16',artist:'Naruto Shippuden',album:'',durationSec:95})?.number,16);
 const r=parseThemeRef('Naruto OP 1 TV Size')!;
 assert.equal(versionCompatible(r,240),false);assert.equal(versionCompatible(r,94),true);
 assert.equal(themeFromTrack({title:'Silhouette',artist:'KANA-BOON',album:'',durationSec:90,fileName:'Naruto OP 16 cover.mp3'}),null);
});
