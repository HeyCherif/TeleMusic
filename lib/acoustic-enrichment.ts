import type {Track} from './types';
import {sameAcousticIdentity,type AcousticMatch} from './acoustic-correction';
import {isAlteredAnimeAudio} from './services/anime-theme-identity';
import type {LyricsState} from '@/hooks/use-library-lyrics';
export const missingCover=(t:Track)=>!t.coverUrl||t.coverUrl==='/covers/unknown.svg';
export function canAutoRecognize(t:Track,state:LyricsState|undefined){
 if(t.isDemo||t.source!=='local'||t.recognitionRevision||t.metadataStatus==='manual'||(t.acousticAutoCheckedAt??0)>Date.now()-86400000*7||t.durationSec<4||t.durationSec>900)return false;
 if([t.title,t.fileName??'',t.originalTags?.title??''].some(isAlteredAnimeAudio))return false;
 // Let normal metadata/lyrics providers try first. Only investigate incomplete titles.
 return (missingCover(t)||state==='missing'||state==='error')&&state!=='queued'&&state!=='searching'&&state!==undefined;
}
export function canAutoAccept(t:Track,m:AcousticMatch){
 if(t.metadataStatus==='manual'||t.recognitionRevision||[t.title,t.fileName??'',t.originalTags?.title??''].some(isAlteredAnimeAudio))return false;
 if(sameAcousticIdentity(t,m))return true;
 if(t.metadataStatus==='verified')return false;
 return t.artist==='Artiste local'||!t.artist.trim();
}
