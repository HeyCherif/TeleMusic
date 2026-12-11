import test from 'node:test';
import assert from 'node:assert/strict';
import {createReactorState,updateReactor} from './reactor-audio';
test('reactor has strong low-frequency attack and fast decay',()=>{
 const s=createReactorState(),b=new Uint8Array(1024);
 updateReactor(s,b,23.4,1/60);b[2]=255;b[3]=255;b[4]=240;
 updateReactor(s,b,23.4,1/60);assert.ok(s.kick>.75);assert.ok(s.sub>.7);
 b.fill(0);for(let i=0;i<30;i++)updateReactor(s,b,23.4,1/60);
 assert.ok(s.kick<.03);assert.ok(s.sub<.03);
});
test('treble transients do not pretend to be bass',()=>{
 const s=createReactorState(),b=new Uint8Array(1024);b.fill(230,120,300);
 updateReactor(s,b,23.4,1/60);assert.equal(s.kick,0);assert.ok(s.hat>.5);
});
