import {normalize,type Signature} from './matching';
export type ThemeKind='Opening'|'Ending';
export type ThemeRef={anime:string;number:number|null;kind:ThemeKind;version:'tv'|'full'|'unknown'};
export type ThemeIdentity={title:string;artist:string;anime:string;theme:string;version:ThemeRef['version'];source:'AnisongDB'|'Jikan';durationSec:number};
const aliases:Record<string,string>={
 'demon slayer':'Kimetsu no Yaiba','demon slayer season 1':'Kimetsu no Yaiba','kimetsu no yaiba season 1':'Kimetsu no Yaiba',
 'naruto shippuden':'Naruto Shippuuden','naruto shippuuden':'Naruto Shippuuden',
 'fire force':'Enen no Shouboutai','fire force season 1':'Enen no Shouboutai',
 'jjk':'Jujutsu Kaisen','jjk season 2':'Jujutsu Kaisen 2nd Season','jujutsu kaisen season 2':'Jujutsu Kaisen 2nd Season',
 'bleach tybw':'Bleach: Sennen Kessen-hen','bleach thousand year blood war':'Bleach: Sennen Kessen-hen',
 'frieren':'Sousou no Frieren','attack on titan':'Shingeki no Kyojin','attack on titan season 2':'Shingeki no Kyojin Season 2',
 'solo leveling':'Ore dake Level Up na Ken','solo leveling season 2':'Solo Leveling Season 2: Arise from the Shadow','solo leveling season 2 arise from the shadow':'Solo Leveling Season 2: Arise from the Shadow'
};
const altered=/\b(?:remix|cover|nightcore|slowed|sped[\s-]*up|speed[\s-]*up|karaoke|instrumental|live|acoustic|mashup|amv|8d|reverb|extended|loop|hour|piano|orchestral|metal version|english dub|english version|fanmade|fan made|edit|reaction|medley|all openings|all endings)\b/i;
export function parseThemeRef(raw:string):ThemeRef|null{
 const input=raw.trim().replace(/\.(?:mp3|m4a|wav|flac|opus|ogg|webm|mp4)$/i,'');
 if(altered.test(input))return null;
 const version=/\b(?:tv[\s-]*(?:size|version)|short version)\b/i.test(input)?'tv':/\b(?:full(?:\s+(?:version|song))?|complete version)\b/i.test(input)?'full':'unknown';
 const text=input.replace(/(?:\s*[\[(])?\b(?:official(?: music)? video|official audio|lyrics(?: video)?|creditless|non[\s-]*credit|ncop|nced|tv[\s-]*(?:size|version)|short version|full(?:\s+(?:version|song))?|complete version|4k|1080p|720p|hd|60fps)\b(?:[\])])?/gi,' ').replace(/\s+/g,' ').replace(/[\s|:/-]+$/,'').trim();
 const m=text.match(/^(.+?)[\s|:/-]+(opening|ending|op|ed|générique d['’]ouverture|générique de fin)(?:\s*#?\s*(\d{1,2}))?$/i);
 if(!m)return null;
 let anime=m[1].trim().replace(/[\s|:/-]+$/,'');let number=m[3]?Number(m[3]):null;
 if(anime.length<2||anime.length>120||(number!==null&&(number<1||number>99))||/^(?:anime|music|best|top|my favorite)$/i.test(anime))return null;
 const kind:ThemeKind=/^(?:ending|ed|générique de fin)$/i.test(m[2])?'Ending':'Opening';
 if(normalize(anime)==='noragami'&&kind==='Opening'&&number===2){anime='Noragami Aragoto';number=1;}
 anime=aliases[normalize(anime)]??anime;
 return {anime,number,kind,version};
}
export function isAlteredAnimeAudio(title:string){return altered.test(title);}
type Song={animeENName?:string;animeJPName?:string;animeAltName?:string[];songType?:string;songName?:string;songArtist?:string;isDub?:boolean;isRebroadcast?:boolean};
export function chooseTheme(ref:ThemeRef,rows:Song[]):ThemeIdentity|null{
 const candidates=rows.filter(r=>!r.isDub&&!r.isRebroadcast&&r.songName?.trim()&&r.songArtist?.trim()&&new RegExp('^'+ref.kind+' '+(ref.number??'\\d+')+'$','i').test(r.songType??'')&&[r.animeENName,r.animeJPName,...(Array.isArray(r.animeAltName)?r.animeAltName:[])].some(n=>typeof n==='string'&&normalize(n)===normalize(ref.anime)));
 const unique=new Map(candidates.map(r=>[normalize(r.songName!)+'|'+normalize(r.songArtist!),r]));
 if(unique.size!==1)return null;
 const r=[...unique.values()][0];return {title:r.songName!,artist:r.songArtist!,anime:r.animeENName||r.animeJPName||ref.anime,theme:r.songType!,version:ref.version,source:'AnisongDB',durationSec:0};
}
export function parseSourceTheme(title:string):ThemeRef|null{
 if(isAlteredAnimeAudio(title))return null;
 const direct=parseThemeRef(title);if(direct)return direct;
 // Publisher titles often put the song credit after a pipe or dash.
 const m=title.match(/^(.+?)[\s|:??-]+(opening|ending|op|ed)(?:\s*#?\s*(\d{1,2}))?\s*[|:??-]\s*.+$/i);
 return m?parseThemeRef(m[1].trim().replace(/[\s|:??-]+$/,"")+" "+m[2]+(m[3]?" "+m[3]:"")):null;
}
export function themeFromTrack(q:Signature&{fileName?:string;originalTitle?:string;youtubeSourceTitle?:string}):ThemeRef|null{
 // The import filename may have been split into artist/title at a hyphen.
 const refs=[q.youtubeSourceTitle,q.originalTitle,q.title,q.fileName].filter((x):x is string=>!!x);
 if(refs.some(isAlteredAnimeAudio))return null;
 for(const name of refs){const ref=name===q.youtubeSourceTitle?parseSourceTheme(name):parseThemeRef(name);if(ref)return ref;}
 if(q.artist&&q.artist!=='Artiste local'&&/^(?:opening|ending|op|ed)\b/i.test(q.title))return parseThemeRef(q.artist+' '+q.title);
 return null;
}
export function versionCompatible(ref:ThemeRef,durationSec:number){
 if(durationSec<35||durationSec>900)return false;
 if(ref.version==='tv')return durationSec<=130;
 if(ref.version==='full')return durationSec>130;
 return true;
}
