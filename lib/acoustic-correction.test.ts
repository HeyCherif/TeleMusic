import test from 'node:test';
import assert from 'node:assert/strict';
import {acousticCorrection,sameAcousticIdentity} from './acoustic-correction';
import type {Track} from './types';
const t={title:'Unknown audio',artist:'Artiste local',album:'Album local',metadataStatus:'verified',catalogId:123,recognitionRevision:2,favorite:true,playCount:8} as Track;
test('confirmed acoustic match preserves originals and invalidates old catalogue identity',()=>{
 const p=acousticCorrection(t,{title:'  New song ',artist:' New artist ',provider:'ShazamIO'});
 assert.equal(p.title,'New song');assert.equal(p.artist,'New artist');assert.equal(p.metadataStatus,'manual');assert.equal(p.recognitionRevision,3);
 assert.equal(p.catalogId,undefined);assert.equal(p.originalTags?.title,t.title);assert.equal('album' in p,false);assert.equal('favorite' in p,false);assert.equal('playCount' in p,false);
});
test('same normalized acoustic identity does not invalidate catalogue and invalid matches are rejected',()=>{
 assert.equal(sameAcousticIdentity({title:'Été',artist:'LiSA'},{title:'Ete',artist:'lisa'}),true);
 const p=acousticCorrection(t,{title:t.title,artist:t.artist,provider:'ShazamIO'});assert.equal('catalogId' in p,false);
 assert.throws(()=>acousticCorrection(t,{title:' ',artist:'Artist',provider:'ShazamIO'}));
});