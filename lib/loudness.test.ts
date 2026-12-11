import test from 'node:test';
import assert from 'node:assert/strict';
import {measureTrackLevel,normalizationDb} from './loudness';
test('gated level estimates sine RMS and ignores silence',()=>{
 const x=new Float32Array(48000);for(let i=0;i<24000;i++)x[i]=.5*Math.sin(2*Math.PI*1000*i/48000);
 const s=measureTrackLevel([x],48000)!;
 assert.ok(Math.abs(s.peakDb+6.02)<.1);
 assert.ok(Math.abs(s.rmsDb+9.03)<1.2);
 assert.ok(normalizationDb(s)<-7);
 assert.equal(measureTrackLevel([new Float32Array(100)],48000),null);
});
test('normalization caps gain and preserves peak margin',()=>{
 assert.equal(normalizationDb({version:1,rmsDb:-35,peakDb:-20}),4);
 assert.equal(normalizationDb({version:1,rmsDb:-25,peakDb:0}),-1);
 assert.equal(normalizationDb({version:1,rmsDb:NaN,peakDb:0}),0);
});
