import {cleanVideoTitle,normalize,type Signature} from './matching';
import {jsonFetch} from './server-music';
import {parseTtml,parseTtmlClock} from '../lyrics';
type Song={id:number;musicNames:string[];artistNames:string[];albumNames:string[];lyrics?:string;format?:string;authorUsernames?:string[]};
let lastRequest=0;let queue:Promise<unknown>=Promise.resolve();
async function request<T>(path:string,params:URLSearchParams):Promise<T>{
 const job=queue.catch(()=>undefined).then(async()=>{await new Promise(r=>setTimeout(r,Math.max(0,1500-(Date.now()-lastRequest))));lastRequest=Date.now();return jsonFetch<T>('https://api.amll.dev/v1/lyrics/'+path+'?'+params);});
 queue=job;return job;
}
export async function lookupAmll(q:Signature&{recognized?:boolean}){
 if(!q.title||!q.artist||q.artist==='Artiste local'||q.durationSec<=0)return null;
 const same=(a:string,b:string)=>normalize(a)===normalize(b);
 const title=cleanVideoTitle(q.title);
 const response=await request<{data:{items:Song[]}}>('search',new URLSearchParams({musicName:title,artistName:q.artist,pageSize:'10'}));
 const candidates=(response.data?.items??[]).filter(s=>s.musicNames?.some(n=>same(cleanVideoTitle(n),title))&&(s.artistNames?.some(n=>same(n,q.artist))||same((s.artistNames??[]).join(' '),q.artist)));
 const albumMatches=(s:Song)=>Boolean(q.album&&!/^mix\s*[-–—]/i.test(q.album)&&s.albumNames?.some(n=>same(n,q.album)));
 candidates.sort((a,b)=>Number(albumMatches(b))-Number(albumMatches(a)));
 for(const s of candidates.slice(0,2)){
  if(!Number.isSafeInteger(s.id))continue;
  const result=await request<{data:Song}>('get',new URLSearchParams({id:String(s.id),format:'ttml'}));
  const raw=result.data?.lyrics;
  if(!raw||raw.length>500000||/<!DOCTYPE|<!ENTITY/i.test(raw))continue;
  const durationTag=raw.match(/<body\b[^>]*\bdur=["']([^"']+)["']/i);
  const declared=durationTag?parseTtmlClock(durationTag[1]):null;
  // Avoid attaching timings for a different version of a recording.
  if(declared===null&&(q.recognized||!albumMatches(s)))continue;
  if(declared!==null&&Math.abs(declared-q.durationSec*1000)>5000)continue;
  const parsed=parseTtml(raw);
  if(!parsed.synced||!parsed.lines.some(l=>(l.words?.length??0)>1))continue;
  if(parsed.lines.some(l=>(l.endTimeMs??l.timeMs)>q.durationSec*1000+1500))continue;
  return {raw,provider:'amll' as const,id:s.id,authors:result.data.authorUsernames??[]};
 }
 return null;
}
