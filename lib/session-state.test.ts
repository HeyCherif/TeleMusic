import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreSession} from './session-state';
import type {Track} from './types';
const tracks=[{id:'a',source:'local',durationSec:100,isDemo:false},{id:'b',source:'local',durationSec:30,isDemo:false},{id:'demo',source:'demo',isDemo:true}] as Track[];
test('restore filters missing tracks, clamps position and validates playback modes',()=>{
 const s=restoreSession(JSON.stringify({version:1,id:'a',position:300,queue:['b','b','gone','demo'],shuffle:true,repeat:'bad'}),tracks);
 assert.deepEqual(s,{version:1,id:'a',position:99,queue:['a','b'],shuffle:true,repeat:'off'});
 assert.equal(restoreSession('{bad',tracks),null);
 assert.equal(restoreSession(JSON.stringify({version:1,id:'gone'}),tracks),null);
});
