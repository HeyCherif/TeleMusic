import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

export type RecognitionResult={status:'match';title:string;artist:string;provider:string;coverUrl?:string}|{status:'no-match'|'unavailable';reason?:string};
async function coverFromMatch(value:unknown):Promise<string|undefined>{
 try{
 if(typeof value!=='string'||value.length>2000)return;
 const u=new URL(value);
 if(u.protocol!=='https:'||!/^is[1-5]-ssl\.mzstatic\.com$/.test(u.hostname)||u.username||u.password||u.port)return;
 const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(6000)});
 const mime=r.headers.get('content-type')?.split(';')[0]??'';
 if(!r.ok||!r.body||!['image/jpeg','image/png','image/webp'].includes(mime))return;
 const reader=r.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1200000){await reader.cancel();return;}chunks.push(value);}}finally{reader.releaseLock()}
 if(size)return 'data:'+mime+';base64,'+Buffer.concat(chunks).toString('base64');
 }catch{}
}
export async function recognizeAudio(body:unknown):Promise<RecognitionResult>{
 const encoded=(body as {sample?:unknown})?.sample;
 if(typeof encoded!=='string'||encoded.length>512060||! /^[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw Error('Invalid sample');
 const audio=Buffer.from(encoded,'base64');
 if(audio.length<44||audio.length>384044||audio.toString('ascii',0,4)!=='RIFF'||audio.toString('ascii',8,12)!=='WAVE'||audio.toString('ascii',12,16)!=='fmt '||audio.toString('ascii',36,40)!=='data'||audio.readUInt32LE(16)!==16||audio.readUInt16LE(20)!==1||audio.readUInt16LE(22)!==1||audio.readUInt32LE(24)!==16000||audio.readUInt16LE(34)!==16||audio.readUInt32LE(40)!==audio.length-44||audio.length%2!==0)throw Error('Invalid PCM sample');
 const standalone=join(process.cwd(),'runtime','recognition','python.exe');
 const python=existsSync(standalone)?standalone:join(process.cwd(),'runtime','recognition','Scripts','python.exe'),script=join(process.cwd(),'core','recognize.py');
 if(!existsSync(python)||!existsSync(script))return {status:'unavailable',reason:'RuntimeMissing'};
 return new Promise(resolve=>{
  const child=spawn(python,['-I',script],{windowsHide:true,stdio:['pipe','pipe','ignore']});let output='',finished=false;
  const finish=(r:RecognitionResult)=>{if(finished)return;finished=true;clearTimeout(timer);resolve(r)};
  const timer=setTimeout(()=>{child.kill();finish({status:'unavailable',reason:'Timeout'})},35000);
  child.on('error',()=>finish({status:'unavailable',reason:'RuntimeError'}));
  child.stdout.on('data',b=>{output+=String(b);if(output.length>8192){child.kill();finish({status:'unavailable',reason:'InvalidResponse'})}});
  child.stdin.on('error',()=>{});
  child.on('close',async code=>{try{if(code!==0)throw Error();const r=JSON.parse(output);if(r.status==='match'&&typeof r.title==='string'&&typeof r.artist==='string'&&r.title.trim()&&r.artist.trim())finish({status:'match',title:r.title.slice(0,240),artist:r.artist.slice(0,240),provider:'Shazam via ShazamIO',coverUrl:await coverFromMatch(r.cover)});else if(r.status==='no-match')finish({status:'no-match'});else finish({status:'unavailable',reason:'ServiceUnavailable'});}catch{finish({status:'unavailable',reason:'InvalidResponse'})}});
  child.stdin.end(audio);
 });
}
