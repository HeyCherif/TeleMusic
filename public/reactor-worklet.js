/* Audio-thread analysis. Output stays silent; the original playback graph is untouched. */
class LiquidRhythm extends AudioWorkletProcessor {
 constructor(){
  super();this.n=2048;this.hop=512;this.buf=new Float32Array(this.n);this.re=new Float32Array(this.n);this.im=new Float32Array(this.n);
  this.win=Float32Array.from({length:this.n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(this.n-1)));
  this.rev=new Uint16Array(this.n);for(let i=0;i<this.n;i++){let v=i,r=0;for(let j=0;j<11;j++){r=(r<<1)|(v&1);v>>=1;}this.rev[i]=r;}
  this.cos=Float32Array.from({length:this.n/2},(_,i)=>Math.cos(-2*Math.PI*i/this.n));
  this.sin=Float32Array.from({length:this.n/2},(_,i)=>Math.sin(-2*Math.PI*i/this.n));
  this.prev=new Float32Array(this.n/2);this.mag=new Float32Array(this.n/2);
  this.at=0;this.total=0;this.count=0;this.peak=.40;this.floor=0;this.fluxAvg=.008;this.fast=0;this.lastLow=0;this.impact=0;this.kick=0;this.sub=0;this.mid=0;this.hat=0;this.drive=0;this.lastBeat=-10;this.beats=0;
 }
 clamp(x){return Math.max(0,Math.min(1,x));}
 ease(v,t,dt,a,r){return v+(t-v)*(1-Math.exp(-dt*(t>v?a:r)));}
 fft(){
  const n=this.n;for(let i=0;i<n;i++){this.re[this.rev[i]]=this.buf[(this.at+i)%n]*this.win[i];this.im[this.rev[i]]=0;}
  for(let len=2;len<=n;len*=2){const half=len/2,step=n/len;for(let i=0;i<n;i+=len)for(let j=0;j<half;j++){const a=i+j,b=a+half,k=j*step,rr=this.re[b]*this.cos[k]-this.im[b]*this.sin[k],ii=this.re[b]*this.sin[k]+this.im[b]*this.cos[k];this.re[b]=this.re[a]-rr;this.im[b]=this.im[a]-ii;this.re[a]+=rr;this.im[a]+=ii;}}
  for(let i=0;i<n/2;i++)this.mag[i]=Math.hypot(this.re[i],this.im[i])*4/n;
 }
 analyze(){
  this.fft();const dt=this.hop/sampleRate,hz=sampleRate/this.n,t=this.total/sampleRate;
  let low2=0,mid2=0,hat2=0,flux=0,lowN=0;
  for(let i=1;i<this.mag.length;i++){
   const f=i*hz,m=this.mag[i],p=m*m;
   if(f>=23&&f<=190){const weight=f<=105?1:.58;low2+=p*weight;lowN++;const prev=Math.max(this.prev[i-1],this.prev[i],this.prev[i+1]||0);flux+=Math.max(0,m-prev)*weight;}
   else if(f>190&&f<=1900)mid2+=p;
   else if(f>=2500&&f<=10000)hat2+=p;
  }
  const low=Math.sqrt(low2),mid=Math.sqrt(mid2),hat=Math.sqrt(hat2);
  // Rolling peak decays slowly; fixed floor avoids amplifying digital silence.
  this.peak=Math.max(low,.12,this.peak*Math.exp(-dt/14));
  this.floor=this.ease(this.floor,low,dt,1.8,8);
  const level=this.clamp(low/this.peak);
  const positive=Math.max(0,low-this.lastLow)/this.peak;
  const rise=Math.max(0,low-this.floor)/this.peak;
  const spectral=flux/(this.peak*Math.sqrt(Math.max(1,lowN)));
  const onset=Math.max(positive*.85,spectral*.85);
  const threshold=Math.max(.012,Math.min(.10,this.fluxAvg*1.8));
  this.fluxAvg=this.ease(this.fluxAvg,onset,dt,3,3);
  // Continuous, proportional drive; only meaningful onsets steer the axis.
  const transient=1-Math.exp(-Math.max(0,onset-threshold*.65)*4.4-rise*.18);
  const attack=Math.pow(level,1.25)*transient;
  this.impact=Math.max(this.impact*Math.exp(-dt*10.5),attack);
  this.kick=this.ease(this.kick,this.impact,dt,70,12);
  if(onset>threshold*1.55&&attack>.13&&t-this.lastBeat>.105){this.beats++;this.lastBeat=t;}
  const gate=this.clamp((low-.0008)/.009);
  this.sub=this.ease(this.sub,Math.pow(level,1.6)*gate,dt,24,8);
  this.mid=this.ease(this.mid,this.clamp(mid/(this.peak+.015))*.65,dt,16,10);
  this.hat=this.ease(this.hat,this.clamp(hat/(this.peak+.025))*.6,dt,22,12);
  this.drive=this.ease(this.drive,this.clamp(.40*this.sub+.16*this.mid+.09*this.hat+.55*this.kick),dt,24,9);
  this.lastLow=low;this.prev.set(this.mag);
  this.port.postMessage([this.kick,this.sub,this.mid,this.hat,this.drive,this.beats,t,low,onset]);
 }
 process(inputs,outputs){
  for(const channel of outputs[0]||[])channel.fill(0);
  const channels=inputs[0];if(!channels||!channels.length)return true;
  const a=channels[0],b=channels[1];
  for(let i=0;i<a.length;i++){this.buf[this.at]=b?(a[i]+b[i])*.5:a[i];this.at=(this.at+1)%this.n;this.total++;this.count++;if(this.count>=this.hop){this.count=0;if(this.total>=this.n)this.analyze();}}
  return true;
 }
}
registerProcessor('tm-liquid-rhythm',LiquidRhythm);
