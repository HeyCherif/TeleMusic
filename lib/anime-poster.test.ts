import test from 'node:test';
import assert from 'node:assert/strict';
import {animeTitleForCover,selectAnimePoster} from './services/anime-poster';
const sig={title:'Gurenge',artist:'LiSA',album:'',durationSec:90};
const row={mal_id:38000,title:'Kimetsu no Yaiba',title_english:'Demon Slayer',images:{jpg:{large_image_url:'https://cdn.myanimelist.net/images/anime/1/123.jpg'}}};
test('poster uses verified song and artist or explicit opening reference',()=>{
 assert.equal(animeTitleForCover(sig),'Kimetsu no Yaiba');
 assert.equal(animeTitleForCover({...sig,artist:'Unknown'}),null);
 assert.equal(animeTitleForCover({...sig,title:'Noragami Opening 2'}),'Noragami Aragoto');
});
test('poster requires exact unambiguous anime title and approved image host',()=>{
 assert.equal(selectAnimePoster('Demon Slayer',[row])?.id,38000);
 assert.equal(selectAnimePoster('Demon',[row]),null);
 assert.equal(selectAnimePoster('Demon Slayer',[row,{...row,mal_id:2}]),null);
 assert.equal(selectAnimePoster('Demon Slayer',[{...row,images:{jpg:{large_image_url:'https://example.org/abc.jpg'}}}]),null);
});
