import type { Track, LyricsDocument } from '../types';
import { buildLyricsDocument } from '../lyrics';
import {detectVisualizerProfile} from '../visualizer-profile';

export const UNKNOWN_COVER='/covers/unknown.svg';
function params(t: Pick<Track,'title'|'artist'|'album'|'durationSec'>){
  return new URLSearchParams({title:t.title,artist:t.artist,album:t.album,duration:String(t.durationSec)});
}
async function get<T>(kind:string,t:Track):Promise<T|null>{
  const query=params(t);if(t.youtubeSourceTitle&&!t.recognitionRevision)query.set("sourceTitle",t.youtubeSourceTitle);if(t.recognitionRevision){query.set("recognized","1");}else{if(t.fileName)query.set("fileName",t.fileName);if(t.originalTags?.title)query.set("originalTitle",t.originalTags.title);}if(kind==="lyrics"&&detectVisualizerProfile(t)==="anime")query.set("animeHint","1");if(kind==="cover"){if(t.youtubeVideoId)query.set("sourceId",t.youtubeVideoId);const anime=t.animeIdentity?.anime??(t.catalogProfile?.profile==="anime"?t.catalogProfile.anime:undefined);if(anime)query.set("anime",anime);if(detectVisualizerProfile(t)==="anime")query.set("animeHint","1");} const res=await fetch(`/api/music/${kind}?${query}`,{signal:AbortSignal.timeout(70000)});
  if(!res.ok)throw new Error('Service indisponible');
  return (await res.json()).result as T|null;
}
export async function fetchLyricsResult(t:Track):Promise<{document:LyricsDocument|null;instrumental:boolean}>{
  const result=await get<{raw:string;instrumental:boolean;resolvedTitle?:string;resolvedArtist?:string;versionNote?:string;recordingDurationSec?:number}>('lyrics',t);
  if(!result?.raw)return {document:null,instrumental:!!result?.instrumental};
  const doc=buildLyricsDocument(t.id,result.raw,'lrclib');
  return {document:{...doc,resolvedTitle:result.resolvedTitle,resolvedArtist:result.resolvedArtist,versionNote:result.versionNote,recordingDurationSec:result.recordingDurationSec,language:'und',translationLanguage:undefined,lines:doc.lines.map(l=>({...l,translation:undefined}))},instrumental:!!result.instrumental};
}
export async function fetchAmll(t:Track):Promise<LyricsDocument|null>{
 const result=await get<{raw:string;authors?:string[]}>('amll',t);
 if(!result?.raw)return null;
 const doc=buildLyricsDocument(t.id,result.raw,'amll');
 return doc.synced&&doc.lines.some(l=>(l.words?.length??0)>1)?{...doc,language:'und',contributors:result.authors}:null;
}
export async function fetchLyrics(t:Track):Promise<LyricsDocument|null>{return (await fetchLyricsResult(t)).document;}
export async function fetchMetadata(t:Track){
 return get<{title:string;artist:string;album:string;genre?:string;releaseDate?:string;catalogId?:number;source:string;anime?:string;theme?:string;version?:"tv"|"full"|"unknown"}>('metadata',t);
}
export async function fetchCover(t:Track){
  return get<{coverUrl:string;releaseId?:string;source:string;anime?:string;animeId?:number}>('cover',t);
}
export async function readAudioTags(file:File):Promise<{title?:string;artist?:string;album?:string;duration?:number;coverUrl?:string;embeddedLyrics?:string;genre?:string}>{
  try {
    const {parseBlob}=await import('music-metadata');
    const {common,format}=await parseBlob(file,{duration:false});
    const picture=common.picture?.find(p=>p.type==='Cover (front)')||common.picture?.[0];
    let coverUrl:string|undefined;
    if(picture && picture.data.length<=4_000_000 && /^image\/(jpeg|png|webp)$/.test(picture.format)){
      coverUrl=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=reject;
        reader.readAsDataURL(new Blob([new Uint8Array(picture.data)],{type:picture.format}));
      });
    }
    const embeddedLyrics=common.lyrics?.map(l=>typeof l==='string'?l:l.text).find(l=>typeof l==='string'&&l.trim());
    return {title:common.title,artist:common.artist,album:common.album,duration:format.duration,coverUrl,embeddedLyrics,genre:common.genre?.join(" / ")};
  }catch{return {};}
}

export async function readEmbeddedGenre(blob:Blob):Promise<string|undefined>{
 const {parseBlob}=await import('music-metadata');
 const {common}=await parseBlob(blob,{duration:false,skipCovers:true});
 return common.genre?.join(' / ');
}
