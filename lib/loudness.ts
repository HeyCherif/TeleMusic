export type TrackLevel={version:1;rmsDb:number;peakDb:number};
const db=(v:number)=>20*Math.log10(Math.max(1e-8,v));
// Gated RMS estimate, not an EBU R128 or ReplayGain measurement.
export function measureTrackLevel(channels:Float32Array[],sampleRate:number):TrackLevel|null{
 if(!channels.length||!sampleRate||!channels[0].length)return null;
 const size=Math.max(1,Math.round(sampleRate*.1)),len=channels[0].length;
 const blocks:number[]=[];let peak=0;
 for(let start=0;start<len;start+=size){
  let power=0,count=0;
  const end=Math.min(len,start+size);
  for(const ch of channels){for(let i=start;i<end;i++){const x=ch[i];peak=Math.max(peak,Math.abs(x));power+=x*x;count++;}}
  if(count&&power/count>1e-5)blocks.push(power/count);
 }
 if(!blocks.length||peak<=0)return null;
 const avg=blocks.reduce((a,b)=>a+b,0)/blocks.length;
 const gated=blocks.filter(x=>x>=avg*.1);
 return {version:1,rmsDb:db(Math.sqrt(gated.reduce((a,b)=>a+b,0)/gated.length)),peakDb:db(peak)};
}
export function normalizationDb(level?:TrackLevel|null):number{
 if(level?.version!==1||!Number.isFinite(level.rmsDb)||!Number.isFinite(level.peakDb)||level.rmsDb>3||level.peakDb>6||level.rmsDb< -80||level.peakDb<level.rmsDb)return 0;
 // Limit boosts, preserve at least 1 dB of sample-peak margin.
 return Math.min(4,Math.max(-18,-18-level.rmsDb),-1-level.peakDb);
}
export async function analyzeTrackLevel(blob:Blob,duration:number):Promise<TrackLevel|null>{
 if(blob.size>25*1024*1024||duration<=0||duration>360)return null;
 const ctx=new AudioContext();
 try{const b=await ctx.decodeAudioData(await blob.arrayBuffer());
 if(b.duration>360)return null;
 return measureTrackLevel(Array.from({length:b.numberOfChannels},(_,i)=>b.getChannelData(i)),b.sampleRate);
 }finally{await ctx.close().catch(()=>undefined);}
}
