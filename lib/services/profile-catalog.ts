import {normalize,cleanVideoTitle,matchScore,type Signature} from './matching';
export type CatalogProfile={profile:'anime'|'phonk'|'brazilian-funk';source:'AnisongDB'|'MusicBrainz';anime?:string;theme?:string};
type AnimeSong={songName?:string;songArtist?:string;songType?:string;animeENName?:string;animeJPName?:string;isDub?:boolean};
type Recording={title:string;length?:number;'artist-credit'?:{name:string}[];releases?:{title:string}[];tags?:{name:string;count:number}[]};
export const profileSignature=(t:Signature)=>JSON.stringify([normalize(t.title),normalize(t.artist),Math.round(t.durationSec)]);
export function selectAnime(q:Signature,rows:AnimeSong[]):CatalogProfile|null{
 const title=normalize(cleanVideoTitle(q.title)),artist=normalize(q.artist);
 if(!title||!artist||artist==='artiste local')return null;
 const hit=rows.find(r=>!r.isDub&&typeof r.songName==='string'&&typeof r.songArtist==='string'&&normalize(r.songName)===title&&normalize(r.songArtist)===artist&&/^Opening(?:\s+\d+)?$/i.test(r.songType||''));
 return hit?{profile:'anime',source:'AnisongDB',anime:(hit.animeENName||hit.animeJPName||'').slice(0,180),theme:hit.songType}:null;
}
export function selectGenre(q:Signature,rows:Recording[]):CatalogProfile|null{
 const matches=rows.filter(r=>matchScore(q,{title:r.title,artist:(r['artist-credit']||[]).map(a=>a.name).join(' '),album:r.releases?.[0]?.title||'',durationSec:(r.length||0)/1000})>=0);
 const found=new Set<CatalogProfile['profile']>();
 for(const r of matches){
  for(const tag of r.tags||[]){if(tag.count<=0)continue;const name=normalize(tag.name);
   if(/^(brazilian funk|baile funk|funk carioca|mandelao|brazilian phonk|automotivo)$/.test(name))found.add('brazilian-funk');
   else if(/^(phonk|drift phonk|house phonk)$/.test(name))found.add('phonk');
  }
 }
 if(found.size===1)return {profile:[...found][0],source:'MusicBrainz'};
 return null;
}
