import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SOUND,EQ_PRESETS,sanitizeSound,presetSound,headroomDb,dbGain} from './sound-settings';
test('sound settings default to dry and clamp unsafe or invalid values',()=>{
 assert.equal(sanitizeSound().enabled,false);
 assert.deepEqual(sanitizeSound({gains:[NaN,Infinity,-99,99,0,0,0,0,0,0],bassBoost:90}).gains,[0,0,-12,12,0,0,0,0,0,0]);
 assert.equal(sanitizeSound({bassBoost:90}).bassBoost,6);
 assert.equal(sanitizeSound({preset:'__proto__' as never}).preset,'flat');
});
test('presets are copied, manual settings persist and headroom is reserved',()=>{
 const s=presetSound(DEFAULT_SOUND,'phonk');assert.equal(s.enabled,true);assert.equal(s.preset,'phonk');assert.deepEqual([...s.gains],[...EQ_PRESETS.phonk]);
 s.gains[0]=12;assert.notEqual(s.gains[0],EQ_PRESETS.phonk[0]);
 assert.ok(headroomDb({...s,bassBoost:6})<-12);
 assert.equal(headroomDb(DEFAULT_SOUND),0);assert.equal(dbGain(0),1);
});
