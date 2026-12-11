import type {Track} from './types';
export type VisualizerProfile='standard'|'phonk'|'brazilian-funk';
const norm=(s:string|undefined)=> (s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[_-]+/g,' ');
type Input=Pick<Track,'title'|'artist'|'album'|'genre'|'embeddedGenre'|'fileName'|'originalTags'|'visualizerProfile'>;
export function detectVisualizerProfile(track:Input):VisualizerProfile{
 if(track.visualizerProfile)return track.visualizerProfile;
 const genre=norm(track.genre)+' '+norm(track.embeddedGenre);
 const title=[track.title,track.fileName,track.originalTags?.title].map(norm).join(' ');
 const text=[title,track.artist,track.album,track.originalTags?.album].map(norm).join(' ');
 const brazil=/\b(brazilian funk|funk brasileiro|funk carioca|baile funk|funk do brasil|mandelao|automotivo|montagem|montagens|mtg|mega funk|funk rave|funk mandelao|funk paulista|funk de bh|sequencia de funk)\b/;
 if(brazil.test(genre+' '+text))return 'brazilian-funk';
 if(/\bphonk\b/.test(genre+' '+text))return 'phonk';
 const classic=/\b(disco|soul|jazz|funky|classic funk|70s|80s|motown)\b/;
 if(classic.test(genre+' '+text))return 'standard';
 // A literal funk label on a modern track is useful; bare genre "Funk" is ambiguous.
 if(/\b(funk do|funk da|funk de|funk dos|funk das|funk edit|funk slowed|funk agressivo|funk viral|funk brutal)\b/.test(title))return 'brazilian-funk';
 if(/\bfunk\b/.test(title)&&/\b(slowed|reverb|drift|edit|viral|bass boosted|aggressive|sped up|tiktok)\b/.test(title))return 'phonk';
 if(/\bfunk\b/.test(title)&&!/\b(pop|rock|r&b|classical|country)\b/.test(genre))return 'brazilian-funk';
 return 'standard';
}
