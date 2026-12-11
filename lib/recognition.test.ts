import test from 'node:test';
import assert from 'node:assert/strict';
import {pcmWav} from './services/recognition-client';
import {recognizeAudio} from './services/recognition-server';
test('recognition sample is bounded mono PCM, preserving clamped samples',()=>{
 const bytes=pcmWav(new Float32Array([0,-2,.5,2]));
 const v=new DataView(bytes.buffer);
 assert.equal(bytes.length,52);assert.equal(v.getUint32(24,true),16000);assert.equal(v.getUint16(22,true),1);
 assert.equal(v.getUint32(40,true),8);assert.equal(v.getInt16(46,true),-32767);assert.equal(v.getInt16(50,true),32767);
});
test('recognition rejects malformed or oversized data before spawning a provider',async()=>{
 await assert.rejects(()=>recognizeAudio({sample:'YQ=='}),/Invalid PCM sample/);
 await assert.rejects(()=>recognizeAudio({sample:'A'.repeat(512064)}),/Invalid sample/);
});