import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSmartMixes,listenedDelta,contentHashMatch} from './smart-library';
import type {Track} from './types';
const base={source:'local',isDemo:false,artist:'Artist',album:'Album',addedAt:1,playCount:0,favorite:false,durationSec:100} as Track;
test('mixes exclude demos, group local genres, include named openings and actual favorites',()=>{
 const tracks=[{...base,id:'f',title:'MONTAGEM SUPERSONIC'},{...base,id:'a',title:'Noragami / Opening 2'},{...base,id:'p',title:'Ordinary Pop',favorite:true,playCount:4},{...base,id:'d',title:'Phonk',isDemo:true}];
 const mixes=buildSmartMixes(tracks,[],{p:{seconds:30,lastPlayedAt:10}});
 assert.deepEqual(mixes.find(x=>x.id==='funk')?.tracks.map(t=>t.id),['f']);
 assert.deepEqual(mixes.find(x=>x.id==='anime')?.tracks.map(t=>t.id),['a']);
 assert.deepEqual(mixes.find(x=>x.id==='favorites')?.tracks.map(t=>t.id),['p']);
 assert.deepEqual(mixes.find(x=>x.id==='recent')?.tracks.map(t=>t.id),['p']);
 assert.ok(!mixes.some(x=>x.tracks.some(t=>t.id==='d')));
});
test('elapsed listening excludes seek, track changes and stale samples',()=>{
 const prev={id:'a',position:20,wall:1000};
 assert.equal(listenedDelta(prev,{id:'a',position:22,wall:3000}),2);
 assert.equal(listenedDelta(prev,{id:'a',position:80,wall:3000}),0);
 assert.equal(listenedDelta(prev,{id:'b',position:22,wall:3000}),0);
 assert.equal(listenedDelta(prev,{id:'a',position:20,wall:3000}),0);
 assert.ok(!contentHashMatch(undefined,undefined));assert.ok(contentHashMatch('a','a'));assert.ok(!contentHashMatch('a','b'));
});
