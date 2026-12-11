import test from 'node:test';
import assert from 'node:assert/strict';
import {preferCachedLyrics,romajiCacheMatches} from './lyrics-cache';
import type {LyricsDocument} from './types';
const basic:LyricsDocument={trackId:'x',source:'lrclib',synced:true,offsetMs:0,language:'und',lines:[{timeMs:1000,text:'Test'}]};
const rich:LyricsDocument={...basic,source:'amll',lines:[{timeMs:1000,text:'Test',words:[{text:'Te',startMs:1000,endMs:1500},{text:'st',startMs:1500,endMs:2000}]}]};
test('late plain or line synced lyrics cannot downgrade word timings',()=>{
 assert.equal(preferCachedLyrics(rich,basic),rich);
 assert.equal(preferCachedLyrics(basic,{...basic,synced:false}),basic);
 assert.equal(preferCachedLyrics(basic,rich),rich);
});
test('romanization only matches same document and line count',()=>{
 const r={key:'a',lines:['x','y']};
 assert.ok(romajiCacheMatches(r,'a',2));
 assert.ok(!romajiCacheMatches(r,'b',2));
 assert.ok(!romajiCacheMatches(r,'a',3));
});
