import test from 'node:test';
import assert from 'node:assert/strict';
import {canAutoRecognize,canAutoAccept} from './acoustic-enrichment';
import type {Track} from './types';
const t={id:'a',source:'local',isDemo:false,title:'Unknown 001',artist:'Artiste local',coverUrl:'/covers/unknown.svg',durationSec:180} as Track;
const match={title:'Song',artist:'Artist',provider:'ShazamIO'};
test('automatic enrichment waits for normal providers and only handles incomplete local tracks',()=>{
 assert.equal(canAutoRecognize(t,'missing'),true);
 assert.equal(canAutoRecognize(t,'searching'),false);
 assert.equal(canAutoRecognize({...t,coverUrl:'data:image/png;base64,A'},'synced'),false);
 assert.equal(canAutoRecognize({...t,metadataStatus:'manual'},'missing'),false);
 assert.equal(canAutoRecognize({...t,acousticAutoCheckedAt:Date.now()},'missing'),false);
 assert.equal(canAutoRecognize({...t,title:'Song remix'},'missing'),false);
});
test('automatic recognition cannot replace trusted or conflicting identities',()=>{
 assert.equal(canAutoAccept(t,match),true);
 assert.equal(canAutoAccept({...t,metadataStatus:'verified'},match),false);
 assert.equal(canAutoAccept({...t,metadataStatus:'manual'},match),false);
 assert.equal(canAutoAccept({...t,artist:'Different artist'},match),false);
 assert.equal(canAutoAccept({...t,title:'Song',artist:'Artist',metadataStatus:'verified'},match),true);
 assert.equal(canAutoAccept({...t,title:'Song cover'},match),false);
});