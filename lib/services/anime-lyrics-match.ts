import {normalize,cleanVideoTitle,type Signature} from './matching';
import {isAlteredAnimeAudio} from './anime-theme-identity';
import type {LyricCandidate} from './anime-opening-resolver';
export function animeSongKey(title:string){
 return normalize(cleanVideoTitle(title).replace(/\s*[\[(]\s*(?:feat\.?|ft\.?|featuring)\s+[^\])]+[\])]/gi,'').replace(/\b(?:english\s+)?tv[\s-]*(?:ver(?:sion)?\.?|size)\b/gi,'').replace(/\b(?:full|anime)\s+(?:ver(?:sion)?\.?|size)\b/gi,''));
}
export function primaryArtist(artist:string){return normalize(artist.split(/\s+(?:feat\.?|ft\.?|featuring)\s*|\s*[;,]\s*|\s+&\s+/i)[0]);}
export function sameAnimeSong(q:Signature,title:string,artist:string){
 return !!animeSongKey(q.title)&&animeSongKey(q.title)===animeSongKey(title)&&!!primaryArtist(q.artist)&&primaryArtist(q.artist)!=='artiste local'&&primaryArtist(q.artist)===primaryArtist(artist)&&!isAlteredAnimeAudio(q.title)&&!isAlteredAnimeAudio(title)&&!/\b(?:instrumental|karaoke|cover|remix|live|acoustic|english version|english tv|sped up|slowed)\b/i.test(title);
}
export function chooseAnimeLyrics(q:Signature,rows:LyricCandidate[]){
 const tv=q.durationSec>=60&&q.durationSec<=130;
 const english=/\benglish\b/i.test(q.title);
 if(english||isAlteredAnimeAudio(q.title))return null;
 const ranked=rows.filter(r=>sameAnimeSong(q,r.trackName,r.artistName)&&!r.instrumental&&Number.isFinite(r.duration)&&r.duration>0&&!!(r.plainLyrics||r.syncedLyrics)&&(!tv||r.duration>=60&&r.duration<=130))
 .map(r=>({r,gap:Math.abs(r.duration-q.durationSec),tvLabel:/\btv\s*(?:ver|size)/i.test(r.trackName)}))
 .filter(x=>x.gap<=5||(tv&&x.tvLabel&&x.gap<=20&&!!x.r.plainLyrics))
 .sort((a,b)=>Number(b.gap<=5&&!!b.r.syncedLyrics)-Number(a.gap<=5&&!!a.r.syncedLyrics)||a.gap-b.gap||Number(b.tvLabel)-Number(a.tvLabel));
 const best=ranked[0];if(!best)return null;
 const padded=tv&&best.tvLabel&&q.durationSec>best.r.duration&&best.gap<=15&&!!best.r.syncedLyrics;
 const synced=(best.gap<=5||padded)&&!!best.r.syncedLyrics;
 return {raw:synced?best.r.syncedLyrics!:best.r.plainLyrics||'',instrumental:false,provider:'lrclib',id:best.r.id,synced,recordingDurationSec:padded?best.r.duration:undefined,versionNote:padded?'Version TV : fin supplementaire ignoree.':synced?undefined:'Version TV proche : paroles non synchronisees, duree differente.'};
}
