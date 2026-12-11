import test from 'node:test';
import assert from 'node:assert/strict';
import {nextLocalTrack,fadeDuration} from './seamless-policy';
import type {Track} from './types';
const a={id:'a',source:'local',isDemo:false} as Track,b={...a,id:'b'};
test('preload respects end of queue, repeat and shuffle',()=>{
 assert.equal(nextLocalTrack([a,b],'a','off',false)?.id,'b');
 assert.equal(nextLocalTrack([a,b],'b','off',false),null);
 assert.equal(nextLocalTrack([a,b],'b','all',false)?.id,'a');
 assert.equal(nextLocalTrack([a,b],'a','one',false),null);
 assert.equal(nextLocalTrack([a,b],'a','all',true),null);
});
test('fade is shortened for late or short tracks',()=>{
 assert.equal(fadeDuration(5,6,100),5);
 assert.equal(fadeDuration(5,2,100),1.88);
 assert.equal(fadeDuration(5,9,3),1);
 assert.equal(fadeDuration(5,.1,30),0);
});
