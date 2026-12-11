import test from 'node:test';
import assert from 'node:assert/strict';
import {libraryEditPatch,duplicateGroups} from './library-studio';
import type {Track} from './types';
const track={id:'a',source:'local',isDemo:false,title:'Song',artist:'Artist',album:'Album',coverUrl:'/covers/unknown.svg',recognitionRevision:2,contentHash:'hash',catalogId:12} as Track;
test('studio validates fields, preserves originals and invalidates changed catalogue identity',()=>{
 const patch=libraryEditPatch(track,{title:'New title',artist:'Artist',album:'Album'});
 assert.equal(patch.recognitionRevision,3);assert.equal(patch.originalTags?.title,'Song');assert.equal(patch.catalogId,undefined);assert.equal(patch.metadataStatus,'manual');
 assert.throws(()=>libraryEditPatch(track,{title:' ',artist:'Artist',album:'Album'}));
 assert.throws(()=>libraryEditPatch(track,{title:'Song',artist:'Artist',album:'Album',coverUrl:'https://example.com/photo'}));
});
test('duplicate report uses content hash and excludes missing hashes and demos',()=>{
 const rows=[track,{...track,id:'b'},{...track,id:'c',contentHash:'other'},{...track,id:'d',contentHash:undefined},{...track,id:'e',isDemo:true}];
 assert.deepEqual(duplicateGroups(rows).map(g=>g.map(t=>t.id)),[['a','b']]);
});