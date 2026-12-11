import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseAnimeLyrics} from './services/anime-lyrics-match';
const q={title:'ReawakeR (feat. Felix of Stray Kids)',artist:'LiSA',album:'',durationSec:100};
const tv={id:1,trackName:'ReawakeR -TV Ver.-',artistName:'LiSA feat.Felix of Stray Kids',duration:92,syncedLyrics:'[00:01]fixture',plainLyrics:'fixture',instrumental:false};
test('TV edit with short appended outro retains timestamps and recording endpoint',()=>{
 const result=chooseAnimeLyrics(q,[tv]);assert.equal(result?.synced,true);assert.equal(result?.recordingDurationSec,92);
 assert.equal(chooseAnimeLyrics({...q,durationSec:92},[tv])?.recordingDurationSec,undefined);
 assert.equal(chooseAnimeLyrics({...q,durationSec:188},[tv]),null);
});
test('anime lyrics reject translated alternate, remix and wrong performers',()=>{
 assert.equal(chooseAnimeLyrics(q,[{...tv,trackName:'ReawakeR -English TV Ver.-'}]),null);
 assert.equal(chooseAnimeLyrics(q,[{...tv,artistName:'Other singer'}]),null);
 assert.equal(chooseAnimeLyrics({...q,title:'ReawakeR remix'},[tv]),null);
});