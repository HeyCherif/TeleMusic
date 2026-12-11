import type {Track} from './types';
import {normalize} from './services/matching';
export type AcousticMatch={title:string;artist:string;provider:string;coverUrl?:string};
export function acousticCorrection(track:Track,match:AcousticMatch):Partial<Track>{
 const title=match.title.trim(),artist=match.artist.trim();
 if(!title||!artist||title.length>240||artist.length>240)throw Error('Identification invalide.');
 const changed=normalize(title)!==normalize(track.title)||normalize(artist)!==normalize(track.artist);
 return {title,artist,originalTags:track.originalTags??{title:track.title,artist:track.artist,album:track.album},metadataStatus:'manual',metadataSource:'ShazamIO · confirmé',metadataVersion:3,recognitionRevision:(track.recognitionRevision??0)+1, ...(changed?{catalogId:undefined,catalogProfile:undefined,catalogProfileKey:undefined,catalogProfileCheckedAt:undefined,animeIdentity:undefined,artworkAnime:undefined,artworkAnimeId:undefined}: {})};
}
export function sameAcousticIdentity(a:Pick<Track,'title'|'artist'>,b:Pick<Track,'title'|'artist'>){return normalize(a.title)===normalize(b.title)&&normalize(a.artist)===normalize(b.artist);}
