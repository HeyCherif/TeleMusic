import test from 'node:test';
import assert from 'node:assert/strict';
import {animeLyricAliases} from './services/anime-lyric-aliases';
import {parseTtml} from './lyrics';
import {toAmllLines} from './amll-adapter';
const q={title:'Blue Bird',artist:'Ikimono-gakari',album:'Unknown',durationSec:218};
test('Japanese aliases preserve duration and reject wrong performer or version',()=>{
 const a=animeLyricAliases(q);
 assert.ok(a.some(x=>x.title==='ブルーバード'&&x.artist==='いきものがかり'&&x.durationSec===218));
 assert.deepEqual(animeLyricAliases({...q,artist:'Other'}),[]);
 assert.deepEqual(animeLyricAliases({...q,title:'Blue Bird (cover)'}),[]);
 assert.deepEqual(animeLyricAliases({...q,durationSec:0}),[]);
});
test('Japanese TTML keeps authentic romanization separate and preserves syllables',()=>{
 const result=parseTtml('<tt><body><p begin="1s" end="3s"><span begin="1s" end="2s">今</span><span begin="2s" end="3s">日</span><span ttm:role="x-roman">kyō</span><span ttm:role="x-translation">today</span></p></body></tt>');
 assert.equal(result.lines[0].text,'今日');
 assert.equal(result.lines[0].romanization,'kyō');
 assert.equal(result.lines[0].translation,'today');
 const lines=toAmllLines({trackId:'test',source:'amll',synced:true,offsetMs:0,language:'ja',lines:result.lines},3,true);
 assert.equal(lines[0].words.map(w=>w.word).join(''),'今日');
 assert.equal(lines[0].romanLyric,'kyō');
});
