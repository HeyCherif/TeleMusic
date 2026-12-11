import type { Signature } from './matching';
import { matchScore, cleanVideoTitle } from './matching';
import {selectAnime,selectGenre,type CatalogProfile} from './profile-catalog';
import {animeLyricAliases} from './anime-lyric-aliases';
import {parseOpeningRef,selectOpening,chooseOpeningPlain,type OpeningRef} from './anime-opening-resolver';

const agent = 'TeleMusic/0.2 (local personal music library)';
export async function jsonFetch<T>(url: URL | string): Promise<T> {
  const r = await fetch(url, {headers: {'User-Agent': agent, Accept:'application/json'}, signal: AbortSignal.timeout(12000), cache:'no-store'});
  if (!r.ok) throw new Error(`Service HTTP ${r.status}`);
  return r.json() as Promise<T>;
}
export function readSignature(p: URLSearchParams): Signature {
  return { title: (p.get('title') || '').trim().slice(0,240), artist:(p.get('artist')||'').trim().slice(0,240),
    album:(p.get('album')||'').trim().slice(0,240), durationSec: Math.max(0, Math.min(3600, Number(p.get('duration')) || 0))};
}
type Lrc = { id:number; trackName:string; artistName:string; albumName:string; duration:number; syncedLyrics:string|null; plainLyrics:string|null; instrumental:boolean };
async function lookupLyricsExact(q: Signature) {
  if (!q.title || !q.artist || q.artist==='Artiste local') return null;
  const params = new URLSearchParams({track_name:cleanVideoTitle(q.title),artist_name:q.artist});
  const results = await jsonFetch<Lrc[]>('https://lrclib.net/api/search?'+params);
  const ranked=results.map(r=>({r,score:matchScore(q,{title:r.trackName,artist:r.artistName,album:r.albumName||'',durationSec:r.duration})}))
    .filter(x=>x.score>=0).sort((a,b)=>Number(!!b.r.syncedLyrics)-Number(!!a.r.syncedLyrics)||b.score-a.score);
  const best=ranked[0]?.r;
  if (!best) return null;
  return {raw:best.syncedLyrics||best.plainLyrics||'',instrumental:best.instrumental,provider:'lrclib',id:best.id,synced:!!best.syncedLyrics};
}
async function lookupLyricsByTitle(q:Signature){
 let best=await lookupLyricsExact(q);
 if(best?.synced||best?.instrumental)return best;
 for(const alias of animeLyricAliases(q)){
  try{const result=await lookupLyricsExact({...alias,album:''});if(result?.synced)return result;if(!best?.raw&&result?.raw)best=result;}catch{if(!best)throw Error('Lyrics service unavailable');}
 }
 return best;
}
export async function lookupLyrics(q:Signature){
 const ref=parseOpeningRef(q.title);
 if(!ref)return lookupLyricsByTitle(q);
 const resolved=await resolveOpening(ref);
 if(!resolved)return lookupLyricsByTitle(q);
 const sig={...resolved,durationSec:q.durationSec};
 const exact=await lookupLyricsByTitle(sig);
 if(exact?.raw)return {...exact,resolvedTitle:sig.title,resolvedArtist:sig.artist};
 const rows=await jsonFetch<Lrc[]>('https://lrclib.net/api/search?'+new URLSearchParams({track_name:sig.title,artist_name:sig.artist}));
 const short=chooseOpeningPlain(sig,rows);
 if(!short)return null;
 return {raw:short.plainLyrics!,instrumental:false,provider:'lrclib',id:short.id,synced:false,resolvedTitle:sig.title,resolvedArtist:sig.artist,versionNote:'Version courte différente : paroles sans synchronisation.'};
}
type Recording = {title:string;length?:number;'artist-credit'?:{name:string}[];releases?:{id:string;title:string}[];score?:number;tags?:{name:string;count:number}[]};
let lastMb=0;
let mbQueue: Promise<unknown>=Promise.resolve();
async function searchRecordings(q:Signature){
  // Serialize MusicBrainz requests at no more than 1 per second per process.
  const work=mbQueue.catch(()=>undefined).then(async()=>{
    await new Promise(r=>setTimeout(r,Math.max(0,1100-(Date.now()-lastMb))));
    lastMb=Date.now();
    const esc=(s:string)=>s.replace(/[+\-!(){}\[\]^"~*?:\\/]/g,'\\$&');
    const query=`recording:"${esc(cleanVideoTitle(q.title))}" AND artist:"${esc(q.artist)}"`;
    return jsonFetch<{recordings:Recording[]}>('https://musicbrainz.org/ws/2/recording?'+new URLSearchParams({query,fmt:'json',limit:'12'}));
  });
  mbQueue=work;
  return work;
}
export async function lookupCover(q:Signature) {
  if (!q.title || !q.artist || q.artist==='Artiste local') return null;
  const data=await searchRecordings(q);
  const candidates=(data.recordings||[]).flatMap(r=>(r.releases||[]).map(rel=>({rel,score:matchScore(q,{title:r.title,artist:(r['artist-credit']||[]).map(a=>a.name).join(' '),album:rel.title,durationSec:(r.length||0)/1000})}))).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score);
  const seen=new Set<string>();
  for(const {rel} of candidates.slice(0,6)){
    if(seen.has(rel.id)||!/^[a-f0-9-]{36}$/i.test(rel.id))continue;
    seen.add(rel.id);
    const response=await fetch('https://coverartarchive.org/release/'+rel.id+'/front-500',{signal:AbortSignal.timeout(10000),headers:{'User-Agent':agent}});
    if(!response.ok)continue;
    const mime=response.headers.get('content-type')?.split(';')[0]||'';
    if(!['image/jpeg','image/png','image/webp'].includes(mime))continue;
    const bytes=await response.arrayBuffer();
    if(bytes.byteLength>4_000_000)continue;
    return {coverUrl:`data:${mime};base64,${Buffer.from(bytes).toString('base64')}`,releaseId:rel.id,source:'MusicBrainz / Cover Art Archive'};
  }
  return null;
}

let lastAnime=0;let animeQueue:Promise<unknown>=Promise.resolve();
async function searchAnime(q:Signature){
 const work=animeQueue.catch(()=>undefined).then(async()=>{
 await new Promise(r=>setTimeout(r,Math.max(0,1500-(Date.now()-lastAnime))));lastAnime=Date.now();
 const response=await fetch('https://anisongdb.com/api/search_request',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json','User-Agent':agent},body:JSON.stringify({song_name_search_filter:{search:cleanVideoTitle(q.title),partial_match:false},artist_search_filter:{search:q.artist,partial_match:false,group_granularity:0,max_other_artist:99},and_logic:true,opening_filter:true,ending_filter:false,insert_filter:false,ignore_duplicate:true}),signal:AbortSignal.timeout(12000),cache:'no-store'});
 if(!response.ok)throw Error('Anime catalogue unavailable');const rows=await response.json();if(!Array.isArray(rows))throw Error('Invalid catalogue response');return selectAnime(q,rows);
 });animeQueue=work;return work;
}
async function resolveOpening(ref:OpeningRef){
 const work=animeQueue.catch(()=>undefined).then(async()=>{
 await new Promise(r=>setTimeout(r,Math.max(0,1500-(Date.now()-lastAnime))));lastAnime=Date.now();
 const response=await fetch('https://anisongdb.com/api/search_request',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json','User-Agent':agent},body:JSON.stringify({anime_search_filter:{search:ref.anime,partial_match:false},and_logic:true,opening_filter:true,ending_filter:false,insert_filter:false,ignore_duplicate:false}),signal:AbortSignal.timeout(12000),cache:'no-store'});
 if(!response.ok)throw Error('Anime catalogue unavailable');const rows=await response.json();if(!Array.isArray(rows))throw Error('Invalid catalogue response');return selectOpening(ref,rows);
 });animeQueue=work;return work;
}
export async function lookupProfile(q:Signature):Promise<{result:CatalogProfile|null;complete:boolean}>{
 if(!q.title||!q.artist||q.artist==='Artiste local')return {result:null,complete:true};
 let complete=true;
 try{const anime=await searchAnime(q);if(anime)return {result:anime,complete:true};}catch{complete=false;}
 try{const data=await searchRecordings(q);if(!Array.isArray(data.recordings))throw Error('Invalid recordings');const result=selectGenre(q,data.recordings);return {result,complete:!!result||complete};}catch{return {result:null,complete:false};}
}
