import test from 'node:test';
import assert from 'node:assert/strict';
import {createReactorState,updateReactor} from './reactor-audio';
function pulse(level:number){
 const s=createReactorState(),b=new Uint8Array(1024);let max=0;
 for(let i=0;i<12;i++){b[2]=level;b[3]=level;b[4]=Math.round(level*.94);updateReactor(s,b,23.4,1/60);max=Math.max(max,s.kick);}
 return {s,b,max};
}
test('kick amplitude increases continuously rather than snapping to maximum',()=>{
 const soft=pulse(105),medium=pulse(175),hard=pulse(255);
 assert.ok(soft.max>.025&&soft.max<.25,JSON.stringify(soft.max));
 assert.ok(medium.max>soft.max&&medium.max<.65);
 assert.ok(hard.max>medium.max&&hard.max>.55);
});
test('steady bass moves gently without repeating kick attacks',()=>{
 const {s,b}=pulse(200);
 for(let i=0;i<240;i++)updateReactor(s,b,23.4,1/60);
 assert.equal(s.beatCount,1);assert.equal(s.kick,0);assert.ok(s.sub>.3&&s.drive>.15);
});
test('mid and treble contribute subtle motion without strong impacts',()=>{
 const s=createReactorState(),b=new Uint8Array(1024);
 b.fill(230,12,300);for(let i=0;i<60;i++)updateReactor(s,b,23.4,1/60);
 assert.equal(s.kick,0);assert.ok(s.hat>.4&&s.drive>0&&s.drive<.3);assert.equal(s.beatCount,0);
});
test('separated transients retain timing and release smoothly',()=>{
 const s=createReactorState(),b=new Uint8Array(1024);
 for(let i=0;i<120;i++){b.fill(0);if(i%30<4){b[2]=255;b[3]=255;b[4]=240;}updateReactor(s,b,23.4,1/60);}
 assert.equal(s.beatCount,4);assert.ok(s.kick<.06);
});
test('pause resets all animation envelopes',()=>{
 const {s,b}=pulse(255);updateReactor(s,b,0,1/60);
 assert.equal(s.kick+s.sub+s.mid+s.hat+s.drive,0);
});
