import {normalize} from './matching';
import {animeSongKey,primaryArtist} from './anime-lyrics-match';
import {themeFromTrack,isAlteredAnimeAudio} from './anime-theme-identity';
import type {Track} from '../types';
export type AnimeVideoCandidate={id:string;title:string;channel:string;duration:number|null};
export type AnimeVideoQuery={anime:string;theme:string;title:string;artist:string;duration:number};
export function animeVideoQuery(t:Track):AnimeVideoQuery|null{
 const ref=themeFromTrack({...t,originalTitle:t.originalTags?.title});
 const anime=t.animeIdentity?.anime||t.catalogProfile?.anime||ref?.anime||'';
 const theme=t.animeIdentity?.theme||t.catalogProfile?.theme||(ref?ref.kind+(ref.number?' '+ref.number:''):'');
 if(!anime||!theme||isAlteredAnimeAudio(t.title))return null;
 return {anime,theme,title:t.title,artist:t.artist==='Artiste local'?'':t.artist,duration:t.durationSec};
}
export function videoSearchText(q:AnimeVideoQuery){
 const song=animeSongKey(q.title),artist=primaryArtist(q.artist);
 const generic=normalize(q.title).includes(normalize(q.anime))||/\b(?:opening|ending|op|ed)\b/i.test(q.title);
 return [q.anime,q.theme,!generic?song:'',!generic?artist:'',q.duration<=130?'creditless':'official'].filter(Boolean).join(' ').slice(0,240);
}
export function rankAnimeVideos(q:AnimeVideoQuery,rows:AnimeVideoCandidate[]){
 const a=normalize(q.anime),theme=normalize(q.theme),kind=theme.startsWith('ending')?'ending':'opening',number=theme.match(/\d+$/)?.[0],song=animeSongKey(q.title);
 return rows.filter(r=>/^[A-Za-z0-9_-]{11}$/.test(r.id)&&!isAlteredAnimeAudio(r.title)&&!/\b(?:lyrics|reaction|review|trailer|teaser|episode|comparison|remake|english\s+ver(?:sion)?|dubbed|all openings|all endings)\b/i.test(r.title))
 .map(r=>{const n=normalize(r.title),d=r.duration,matchAnime=n.includes(a),matchSong=!!song&&song.length>2&&n.includes(song),hasKind=new RegExp('\\b(?:'+kind+'|'+(kind==='opening'?'op':'ed')+')\\b','i').test(n);
 const actual=n.match(/\b(?:opening|ending|op|ed)\s+(\d+)\b/)?.[1];
 const incompatible=!!number&&!!actual&&Number(actual)!==Number(number)||new RegExp('\\b'+(kind==='opening'?'ending':'opening')+'\\b').test(n)&&!hasKind;
 const compatible=d==null||Math.abs(d-q.duration)<=18;
 const score=Number(matchAnime)*5+Number(matchSong)*4+Number(hasKind)*3+Number(compatible)*2+Number(/\b(?:official|creditless|ncop|nced)\b/i.test(r.title))*1;
 return {r,score,eligible:!incompatible&&compatible&&(matchAnime&&hasKind||matchSong&&hasKind)};
 }).filter(x=>x.eligible).sort((a,b)=>b.score-a.score).slice(0,5).map(x=>x.r);
}
