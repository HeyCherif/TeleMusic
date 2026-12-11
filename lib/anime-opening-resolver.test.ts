import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOpeningRef,selectOpening,chooseOpeningPlain} from './services/anime-opening-resolver';
test('franchise alias and exact local opening resolve without guessing other seasons',()=>{
 const ref=parseOpeningRef('Noragami / Opening 2')!;
 assert.deepEqual(ref,{anime:'Noragami Aragoto',number:1});
 const row={animeENName:'Noragami Aragoto',songType:'Opening 1',songName:'Kyouran Hey Kids!!',songArtist:'THE ORAL CIGARETTES'};
 assert.equal(selectOpening(ref,[row,row])?.title,'Kyouran Hey Kids!!');
 assert.equal(selectOpening(ref,[row,{...row,songName:'Other'}]),null);
 assert.equal(selectOpening(ref,[{...row,animeENName:'Noragami'}]),null);
 assert.equal(parseOpeningRef('Noragami OP 2 remix'),null);
});
test('short opening text fallback never selects full song or wrong artist',()=>{
 const q={title:'Kyouran Hey Kids!!',artist:'THE ORAL CIGARETTES',album:'',durationSec:102};
 const r={id:1,trackName:q.title,artistName:q.artist,duration:92,plainLyrics:'test',syncedLyrics:'[00:01]test',instrumental:false};
 assert.equal(chooseOpeningPlain(q,[r])?.id,1);
 assert.equal(chooseOpeningPlain(q,[{...r,duration:254}]),null);
 assert.equal(chooseOpeningPlain(q,[{...r,artistName:'Someone'}]),null);
});
