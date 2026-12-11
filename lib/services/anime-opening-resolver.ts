import {normalize,type Signature} from './matching';
export type OpeningRef={anime:string;number:number};
export function parseOpeningRef(title:string):OpeningRef|null{
 const m=title.trim().match(/^(.+?)\s*(?:[\/|:–—-]\s*|\s+)(?:opening|op|générique d'ouverture)\s*#?\s*(\d{1,2})(?:\s*[!]+)?$/i);
 if(!m)return null;
 const number=Number(m[2]);if(number<1||number>30)return null;
 const anime=m[1].trim();if(anime.length<2||anime.length>120)return null;
 // A franchise-wide number is not a season-local number. Only map verified aliases.
 if(normalize(anime)==='noragami'&&number===2)return {anime:'Noragami Aragoto',number:1};
 return {anime,number};
}
type Song={animeENName?:string;animeJPName?:string;animeAltName?:string[];songType?:string;songName?:string;songArtist?:string;isDub?:boolean;isRebroadcast?:boolean};
export function selectOpening(ref:OpeningRef,rows:Song[]):Signature|null{
 const matches=rows.filter(r=>!r.isDub&&!r.isRebroadcast&&r.songName&&r.songArtist&&r.songType===('Opening '+ref.number)&&[r.animeENName,r.animeJPName,...(Array.isArray(r.animeAltName)?r.animeAltName:[])].some(n=>typeof n==='string'&&normalize(n)===normalize(ref.anime)));
 const unique=new Map(matches.map(r=>[normalize(r.songName!)+'|'+normalize(r.songArtist!),r]));
 if(unique.size!==1)return null;
 const r=[...unique.values()][0];
 return {title:r.songName!,artist:r.songArtist!,album:'',durationSec:0};
}
export type LyricCandidate={id:number;trackName:string;artistName:string;duration:number;plainLyrics:string|null;syncedLyrics:string|null;instrumental:boolean};
export function chooseOpeningPlain(q:Signature,rows:LyricCandidate[]){
 return rows.filter(r=>normalize(r.trackName)===normalize(q.title)&&normalize(r.artistName)===normalize(q.artist)&&!r.instrumental&&!!r.plainLyrics&&Number.isFinite(r.duration)&&r.duration>=60&&r.duration<=130&&Math.abs(r.duration-q.durationSec)<=20).sort((a,b)=>Math.abs(a.duration-q.durationSec)-Math.abs(b.duration-q.durationSec))[0]??null;
}
