import {EQ_FREQUENCIES,DEFAULT_SOUND,sanitizeSound,headroomDb,dbGain,type SoundSettings} from './sound-settings';

/** Local Web Audio DSP, no worklets, external models or GPU dependency. */
export class SoundGraph {
 private dry:GainNode;
 private wet:GainNode;
 private preamp:GainNode;
 private bass:BiquadFilterNode;
 private filters:BiquadFilterNode[];
 private compressor:DynamicsCompressorNode;
 private nodes:AudioNode[];
 private disposed=false;
 constructor(private ctx:BaseAudioContext,private input:AudioNode,output:AudioNode){
  const dry=this.dry=ctx.createGain(),wet=this.wet=ctx.createGain(),pre=this.preamp=ctx.createGain();
  const bass=this.bass=ctx.createBiquadFilter();bass.type='lowshelf';bass.frequency.value=90;bass.gain.value=0;
  this.filters=EQ_FREQUENCIES.map(f=>{const n=ctx.createBiquadFilter();n.type='peaking';n.frequency.value=Math.min(f,ctx.sampleRate*.45);n.Q.value=1.4;n.gain.value=0;return n;});
  const comp=this.compressor=ctx.createDynamicsCompressor();comp.threshold.value=-2;comp.knee.value=0;comp.ratio.value=16;comp.attack.value=.003;comp.release.value=.12;
  this.nodes=[dry,wet,pre,bass,...this.filters,comp];
  dry.gain.value=1;wet.gain.value=0;
  try{
   input.connect(dry);dry.connect(output);
   input.connect(pre);pre.connect(bass);let tail:AudioNode=bass;
   for(const n of this.filters){tail.connect(n);tail=n;}
   tail.connect(comp);comp.connect(wet);wet.connect(output);
  }catch(e){this.dispose();throw e;}
 }
 apply(value:SoundSettings=DEFAULT_SOUND,immediate=false){
  if(this.disposed)return;
  const s=sanitizeSound(value),t=this.ctx.currentTime;
  const set=(p:AudioParam,v:number)=>{
   p.cancelScheduledValues(t);
   if(immediate)p.setValueAtTime(v,t);
   else p.setTargetAtTime(v,t,.018);
  };
  // Preserve headroom on boosts even when peak compression is switched off.
  set(this.preamp.gain,dbGain(headroomDb(s)));
  this.filters.forEach((n,i)=>set(n.gain,s.gains[i]));
  set(this.bass.gain,s.bassBoost);
  set(this.compressor.ratio,s.protectPeaks?16:1);
  set(this.dry.gain,s.enabled?0:1);
  set(this.wet.gain,s.enabled?1:0);
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  try{this.input.disconnect(this.dry);}catch{}
  try{this.input.disconnect(this.preamp);}catch{}
  for(const n of this.nodes)try{n.disconnect();}catch{}
 }
}
