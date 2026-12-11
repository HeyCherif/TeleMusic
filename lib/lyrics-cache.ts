import type {LyricsDocument} from './types';
export function lyricQuality(doc:LyricsDocument|null|undefined):number{
 if(!doc?.lines.some(l=>l.text.trim()))return 0;
 if(doc.synced&&doc.lines.some(l=>(l.words?.length??0)>1))return 3;
 return doc.synced?2:1;
}
export function preferCachedLyrics(previous:LyricsDocument|null|undefined,incoming:LyricsDocument):LyricsDocument{
 const best=previous&&lyricQuality(previous)>lyricQuality(incoming)?previous:incoming;
 const duration=incoming.recordingDurationSec??previous?.recordingDurationSec;
 return duration&&best.synced?{...best,recordingDurationSec:duration}:best;
}
export function romajiCacheMatches(cached:{key:string;lines:string[]}|null,key:string,count:number){
 return !!cached&&cached.key===key&&Array.isArray(cached.lines)&&cached.lines.length===count&&cached.lines.every(l=>typeof l==='string');
}
