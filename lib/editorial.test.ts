import test from 'node:test';
import assert from 'node:assert/strict';
import {quantity,personalTracks} from './editorial';

test('Demo tracks never add plays to personal statistics',()=>{
  const local={source:'local' as const,isDemo:false,playCount:4};
  const demo={source:'demo' as const,isDemo:true,playCount:210};
  assert.deepEqual(personalTracks([demo]),[]);
  assert.deepEqual(personalTracks([demo,local,{...local,isDemo:true}]),[local]);
});
test('Labels agree with the displayed count and interface language',()=>{
  assert.equal(quantity(1,'tracks','fr'),'1 titre');
  assert.equal(quantity(2,'albums','es'),'2 álbumes');
  assert.equal(quantity(1,'plays','en'),'1 play');
  assert.equal(quantity(0,'favorites','fr'),'0 favoris');
});
