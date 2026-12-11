import type {LyricsDocument} from './types';
export function lyricQuality(doc:LyricsDocument|null|undefined):number{
 if(!doc?.lines.some(l=>l.text.trim()))return 0;
 if(doc.synced&&doc.lines.some(l=>(l.words?.length??0)>1))return 3;
 return doc.synced?2:1;
}
export function preferCachedLyrics(previous:LyricsDocument|null|undefined,incoming:LyricsDocument):LyricsDocument{
 return previous&&lyricQuality(previous)>lyricQuality(incoming)?previous:incoming;
}
export function romajiCacheMatches(cached:{key:string;lines:string[]}|null,key:string,count:number){
 return !!cached&&cached.key===key&&Array.isArray(cached.lines)&&cached.lines.length===count&&cached.lines.every(l=>typeof l==='string');
}
