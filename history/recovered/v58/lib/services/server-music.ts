import type { Signature } from './matching';
import { matchScore, cleanVideoTitle } from './matching';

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
export async function lookupLyrics(q: Signature) {
  if (!q.title || !q.artist || q.artist==='Artiste local') return null;
  const params = new URLSearchParams({track_name:cleanVideoTitle(q.title),artist_name:q.artist});
  const results = await jsonFetch<Lrc[]>('https://lrclib.net/api/search?'+params);
  const ranked=results.map(r=>({r,score:matchScore(q,{title:r.trackName,artist:r.artistName,album:r.albumName||'',durationSec:r.duration})}))
    .filter(x=>x.score>=0).sort((a,b)=>b.score-a.score || Number(!!b.r.syncedLyrics)-Number(!!a.r.syncedLyrics));
  const best=ranked[0]?.r;
  if (!best) return null;
  return {raw:best.syncedLyrics||best.plainLyrics||'',instrumental:best.instrumental,provider:'lrclib',id:best.id};
}
type Recording = {title:string;length?:number;'artist-credit'?:{name:string}[];releases?:{id:string;title:string}[];score?:number};
let lastMb=0;
let mbQueue: Promise<unknown>=Promise.resolve();
export async function lookupCover(q:Signature) {
  if (!q.title || !q.artist || q.artist==='Artiste local') return null;
  // Serialize MusicBrainz requests at no more than 1 per second per process.
  const work=mbQueue.catch(()=>undefined).then(async()=>{
    await new Promise(r=>setTimeout(r,Math.max(0,1100-(Date.now()-lastMb))));
    lastMb=Date.now();
    const esc=(s:string)=>s.replace(/[+\-!(){}\[\]^"~*?:\\/]/g,'\\$&');
    const query=`recording:"${esc(cleanVideoTitle(q.title))}" AND artist:"${esc(q.artist)}"`;
    return jsonFetch<{recordings:Recording[]}>('https://musicbrainz.org/ws/2/recording?'+new URLSearchParams({query,fmt:'json',limit:'12'}));
  });
  mbQueue=work;
  const data=await work;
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
