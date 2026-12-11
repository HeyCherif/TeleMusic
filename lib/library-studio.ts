import type {Track} from './types';
import {sameAcousticIdentity} from './acoustic-correction';
export type LibraryEdit={title:string;artist:string;album:string;coverUrl?:string};
export function libraryEditPatch(t:Track,e:LibraryEdit):Partial<Track>{
 const title=e.title.trim(),artist=e.artist.trim(),album=e.album.trim();
 if(!title||!artist||!album||[title,artist,album].some(x=>x.length>240))throw Error('Titre, artiste et album obligatoires (240 caractères maximum).');
 if(e.coverUrl!==undefined&&(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(e.coverUrl)||e.coverUrl.length>5600000))throw Error('Pochette invalide.');
 const changed=!sameAcousticIdentity(t,{title,artist});
 const patch:Partial<Track>={title,artist,album,originalTags:t.originalTags??{title:t.title,artist:t.artist,album:t.album},metadataStatus:'manual',metadataSource:'Library Studio',metadataVersion:3,recognitionRevision:(t.recognitionRevision??0)+1};
 if(changed)Object.assign(patch,{catalogId:undefined,catalogProfile:undefined,catalogProfileKey:undefined,catalogProfileCheckedAt:undefined,animeIdentity:undefined,artworkAnime:undefined,artworkAnimeId:undefined});
 if(e.coverUrl!==undefined)Object.assign(patch,{coverUrl:e.coverUrl,artworkSource:'Personnalisée',artworkReleaseId:undefined,artworkAnime:undefined,artworkAnimeId:undefined,palette:undefined});
 return patch;
}
export function duplicateGroups(tracks:Track[]){
 const groups=new Map<string,Track[]>();
 for(const t of tracks){if(t.isDemo||t.source!=='local'||!t.contentHash)continue;const key=t.contentHash;const list=groups.get(key)??[];list.push(t);groups.set(key,list);}
 return [...groups.values()].filter(g=>g.length>1);
}
