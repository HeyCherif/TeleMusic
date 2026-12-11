import type { Signature } from './matching';
import { matchScore, cleanVideoTitle } from './matching';
import {selectAnime,selectGenre,type CatalogProfile} from './profile-catalog';
import {animeTitleForCover,lookupAnimePoster} from './anime-poster';
import {animeLyricAliases} from './anime-lyric-aliases';
import {chooseOpeningPlain} from './anime-opening-resolver';
import {animeSongKey,primaryArtist,sameAnimeSong,chooseAnimeLyrics} from './anime-lyrics-match';
import {themeFromTrack,parseThemeRef,chooseTheme,versionCompatible,type ThemeRef} from './anime-theme-identity';

const agent = 'TeleMusic/0.2 (local personal music library)';
export async function jsonFetch<T>(url: URL | string): Promise<T> {
  const r = await fetch(url, {headers: {'User-Agent': agent, Accept:'application/json'}, signal: AbortSignal.timeout(12000), cache:'no-store'});
  if (!r.ok) throw new Error(`Service HTTP ${r.status}`);
  return r.json() as Promise<T>;
}
export function readSignature(p: URLSearchParams): Signature & {anime?:string;animeHint?:boolean;fileName?:string;originalTitle?:string;youtubeSourceTitle?:string;youtubeVideoId?:string;recognized?:boolean} {
  return {youtubeVideoId:(p.get('sourceId')||'').trim().slice(0,11),youtubeSourceTitle:(p.get('sourceTitle')||'').trim().slice(0,240),recognized:p.get('recognized')==='1',fileName:(p.get('fileName')||'').trim().slice(0,240),originalTitle:(p.get('originalTitle')||'').trim().slice(0,240), anime:(p.get('anime')||'').trim().slice(0,180),animeHint:p.get('animeHint')==='1',title: (p.get('title') || '').trim().slice(0,240), artist:(p.get('artist')||'').trim().slice(0,240),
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
async function animeFallback(q:Signature){
 if(!q.title||!q.artist||q.durationSec<=0)return null;
 const base=animeSongKey(q.title);
 if(!base)return null;
 const rows=await jsonFetch<Lrc[]>('https://lrclib.net/api/search?'+new URLSearchParams({q:base+(q.durationSec<=130?' TV ver':' '+primaryArtist(q.artist))}));
 return chooseAnimeLyrics(q,rows);
}
export async function lookupLyrics(q:Signature&{recognized?:boolean;animeHint?:boolean}){
 if(q.recognized||q.animeHint){
   let direct=null;try{direct=await lookupLyricsByTitle(q);}catch{}
   if(direct?.synced||direct?.instrumental)return direct;
   if(q.animeHint){try{const fallback=await animeFallback(q);if(fallback?.raw)return fallback;}catch{}}
   if(direct?.raw||q.recognized)return direct;
 }
 const ref=themeFromTrack(q);
 if(!ref)return lookupLyricsByTitle(q);
 if(!versionCompatible(ref,q.durationSec))return null;
 // Already identified recordings can use their real tags without a second catalogue request.
 if(q.artist!=='Artiste local'&&!parseThemeRef(q.title)&&! /^(?:opening|ending|op|ed)\b/i.test(q.title)){
  const direct=await lookupLyricsByTitle(q);if(direct?.raw||direct?.instrumental)return direct;
 }
 const resolved=await resolveTheme(ref);
 if(!resolved)return lookupLyricsByTitle(q);
 const sig={...resolved,album:"",durationSec:q.durationSec};
 const exact=await lookupLyricsByTitle(sig);
 if(!exact?.synced){try{const candidate=await animeFallback(sig);if(candidate?.raw)return {...candidate,resolvedTitle:sig.title,resolvedArtist:sig.artist};}catch{}}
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
async function lookupMusicCover(q:Signature) {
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
 const response=await fetch('https://anisongdb.com/api/search_request',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json','User-Agent':agent},body:JSON.stringify({song_name_search_filter:{search:animeSongKey(q.title),partial_match:false},and_logic:true,opening_filter:true,ending_filter:true,insert_filter:false,ignore_duplicate:true}),signal:AbortSignal.timeout(12000),cache:'no-store'});
 if(!response.ok)throw Error('Anime catalogue unavailable');const rows=await response.json();if(!Array.isArray(rows))throw Error('Invalid catalogue response');const matches=rows.filter(r=>!r.isDub&&!r.isRebroadcast&&/^(Opening|Ending)(?:\s+\d+)?$/i.test(r.songType||'')&&sameAnimeSong(q,r.songName||'',r.songArtist||''));const unique=new Map(matches.map(r=>[(r.animeENName||r.animeJPName)+'|'+r.songType,r]));if(unique.size!==1)return selectAnime(q,rows);const hit=[...unique.values()][0];return {profile:'anime' as const,source:'AnisongDB' as const,anime:(hit.animeENName||hit.animeJPName||'').slice(0,180),theme:hit.songType};
 });animeQueue=work;return work;
}
export async function resolveTheme(ref:ThemeRef){
 const work=animeQueue.catch(()=>undefined).then(async()=>{
 await new Promise(r=>setTimeout(r,Math.max(0,1500-(Date.now()-lastAnime))));lastAnime=Date.now();
 const response=await fetch('https://anisongdb.com/api/search_request',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json','User-Agent':agent},body:JSON.stringify({anime_search_filter:{search:ref.anime,partial_match:false},and_logic:true,opening_filter:ref.kind==='Opening',ending_filter:ref.kind==='Ending',insert_filter:false,ignore_duplicate:false}),signal:AbortSignal.timeout(12000),cache:'no-store'});
 if(!response.ok)throw Error('Anime catalogue unavailable');const rows=await response.json();if(!Array.isArray(rows))throw Error('Invalid catalogue response');return chooseTheme(ref,rows);
 });animeQueue=work;return work;
}
export async function lookupProfile(q:Signature):Promise<{result:CatalogProfile|null;complete:boolean}>{
 if(!q.title||!q.artist||q.artist==='Artiste local')return {result:null,complete:true};
 let complete=true;
 try{const anime=await searchAnime(q);if(anime)return {result:anime,complete:true};}catch{complete=false;}
 try{const data=await searchRecordings(q);if(!Array.isArray(data.recordings))throw Error('Invalid recordings');const result=selectGenre(q,data.recordings);return {result,complete:!!result||complete};}catch{return {result:null,complete:false};}
}

async function lookupSourceThumbnail(id:string|undefined){
 if(!id||!/^[A-Za-z0-9_-]{11}$/.test(id))return null;
 try{
  const r=await fetch('https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',{redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!r.ok||!r.body||r.headers.get('content-type')?.split(';')[0]!=='image/jpeg')return null;
  const reader=r.body.getReader(),chunks:Uint8Array[]=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1000000){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}
  if(size<1024)return null;
  return {coverUrl:'data:image/jpeg;base64,'+Buffer.concat(chunks).toString('base64'),source:'YouTube (miniature)'};
 }catch{return null;}
}
export async function lookupCover(q:Signature&{anime?:string;animeHint?:boolean;youtubeSourceTitle?:string;youtubeVideoId?:string}){
 const ref=themeFromTrack(q);
 if(ref&&versionCompatible(ref,q.durationSec)){
   try{const found=await resolveTheme(ref);if(found){q={...q,title:found.title,artist:found.artist,anime:found.anime};}}catch{}
 }
 let music=null;
 try{music=await lookupMusicCover(q);}catch{/* Anime fallback may still succeed. */}
 if(music)return music;
 let anime=animeTitleForCover(q);
 if(!anime&&q.animeHint&&q.artist!=='Artiste local'){try{anime=(await searchAnime(q))?.anime??null;}catch{}}
 if(anime){try{const poster=await lookupAnimePoster(anime);if(poster)return poster;}catch{}}
 return lookupSourceThumbnail(q.youtubeVideoId);
}