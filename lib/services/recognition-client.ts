import {libraryRepo} from '@/lib/indexeddb';
import type {Track} from '@/lib/types';
export type RecognitionResult={status:'match';title:string;artist:string;provider:string;coverUrl?:string}|{status:'no-match'|'unavailable';reason?:string};
export function pcmWav(samples:Float32Array,rate=16000){
 const bytes=new ArrayBuffer(44+samples.length*2),v=new DataView(bytes);
 const tag=(at:number,s:string)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i))};
 tag(0,'RIFF');v.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++)v.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,samples[i]||0))*32767),true);
 return new Uint8Array(bytes);
}
let busy=false;
export async function recognizeTrack(track:Track,signal:AbortSignal):Promise<RecognitionResult>{if(busy)throw Error("Une autre reconnaissance est en cours.");busy=true;try{return await recognizeOne(track,signal)}finally{busy=false}}
async function recognizeOne(track:Track,signal:AbortSignal):Promise<RecognitionResult>{
 if(track.source!=='local'||track.isDemo)throw Error('Ce titre ne possède pas de fichier local.');
 if(track.durationSec>900)throw Error('Les fichiers de plus de 15 minutes ne sont pas pris en charge.');
 const blob=await libraryRepo.getTrackAudioBlob(track.id);
 if(!blob)throw Error('Fichier local indisponible.');
 if(blob.size>80_000_000)throw Error('Fichier trop volumineux pour cette analyse.');
 signal.throwIfAborted();
 const ctx=new OfflineAudioContext(1,1,16000);
 const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());signal.throwIfAborted();
 const length=Math.min(decoded.length,12*16000);
 if(length<4*16000)throw Error('Extrait trop court.');
 const start=Math.max(0,Math.min(decoded.length-length,Math.floor(decoded.length*.22)));
 const samples=new Float32Array(length);
 for(let k=0;k<decoded.numberOfChannels;k++){const ch=decoded.getChannelData(k);for(let i=0;i<length;i++)samples[i]+=ch[start+i]/decoded.numberOfChannels;}
 let energy=0;for(const s of samples)energy+=s*s;
 if(energy/length<.0000001)return {status:'no-match'};
 const wav=pcmWav(samples);let bin='';for(let i=0;i<wav.length;i+=8192)bin+=String.fromCharCode(...wav.subarray(i,i+8192));
 signal.throwIfAborted();
 const res=await fetch('/api/music/recognize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sample:btoa(bin)}),signal:AbortSignal.any([signal,AbortSignal.timeout(70000)])});
 if(!res.ok)throw Error('Service de reconnaissance indisponible.');
 return (await res.json()).result;
}
