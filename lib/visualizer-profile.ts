import type {Track} from './types';
import {profileSignature} from './services/profile-catalog';
import {parseOpeningRef} from './services/anime-opening-resolver';
import {parseThemeRef,parseSourceTheme} from './services/anime-theme-identity';
export type VisualizerProfile='standard'|'phonk'|'brazilian-funk'|'anime';
const norm=(s:string|undefined)=> (s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[_-]+/g,' ');
type Input=Pick<Track,'title'|'artist'|'album'|'genre'|'embeddedGenre'|'fileName'|'originalTags'|'visualizerProfile'|'catalogProfile'|'catalogProfileKey'> & Partial<Pick<Track,'animeIdentity'|'youtubeSourceTitle'>> & Partial<Pick<Track,'durationSec'>>;
export function detectVisualizerProfile(track:Input,playlistNames:readonly string[]=[]):VisualizerProfile{
 if(track.visualizerProfile)return track.visualizerProfile;
 if(track.animeIdentity?.source==='AnisongDB')return 'anime';
 if(track.catalogProfile&&track.catalogProfileKey===profileSignature({...track,durationSec:track.durationSec??0}))return track.catalogProfile.profile;
 const genre=norm(track.genre)+' '+norm(track.embeddedGenre);
 const title=[track.title,track.fileName,track.originalTags?.title].map(norm).join(' ');
 const text=[title,track.artist,track.album,track.originalTags?.album].map(norm).join(' ');
 const people=[track.artist,track.fileName,track.title,track.originalTags?.artist,track.originalTags?.title].map(norm).join(' ');
 // Verified track + credit, not a blanket classification of an artist.
 if(/\bx cool\b/.test(title)&&/\b(tienanh109|hdn|hailong140|mc k3)\b/.test(people))return 'brazilian-funk';
 const brazil=/\b(brazilian funk|funk brasileiro|funk carioca|baile funk|funk do brasil|mandelao|automotivo|montagem|montagens|mtg|mega funk|funk rave|funk mandelao|funk paulista|funk de bh|sequencia de funk)\b/;
 if(brazil.test(genre+' '+text))return 'brazilian-funk';
 if(/\bphonk\b/.test(genre+' '+text))return 'phonk';
 const classic=/\b(disco|soul|jazz|funky|classic funk|70s|80s|motown)\b/;
 if(classic.test(genre+' '+text))return 'standard';
 // A literal funk label on a modern track is useful; bare genre "Funk" is ambiguous.
 if(/\b(funk do|funk da|funk de|funk dos|funk das|funk edit|funk slowed|funk agressivo|funk viral|funk brutal)\b/.test(title))return 'brazilian-funk';
 if(/\bfunk\b/.test(title)&&/\b(slowed|reverb|drift|edit|viral|bass boosted|aggressive|sped up|tiktok)\b/.test(title))return 'phonk';
 if(/\bfunk\b/.test(title)&&!/\b(pop|rock|r&b|classical|country)\b/.test(genre))return 'brazilian-funk';
 // Identify anime themes by explicit evidence or a known song/performer pair.
 const openings:[RegExp,RegExp][]=[
 [/\b(gurenge|crossing field|akeboshi|reawaker)\b|紅蓮華/,/\blisa\b/],
 [/\bblue bird\b/,/\bikimono ?gakari\b/],
 [/\bsilhouette\b/,/\bkana ?boon\b/],
 [/\bunravel\b/,/\btk\b|ling tosite sigure/],
 [/\bspecialz\b/,/\bking gnu\b/],
 [/\bkaikai kitan\b|廻廻奇譚/,/\beve\b/],
 [/\b(idol|yuusha)\b|アイドル|勇者/,/\byoasobi\b/],
 [/\bshinzou wo sasageyo\b/,/\blinked horizon\b/],
 [/\bharuka kanata\b/,/asian kung fu generation/],
 ];
 if(openings.some(([song,artist])=>song.test(title)&&artist.test(people))||parseOpeningRef(track.title)||parseThemeRef(track.title)||(!track.originalTags?.title||!track.visualizerProfile)&&!!track.youtubeSourceTitle&&!!parseSourceTheme(track.youtubeSourceTitle))return 'anime';
 const anime=/\b(anime|anisong|anison|naruto|bleach|one piece|jujutsu kaisen|demon slayer|kimetsu no yaiba|attack on titan|shingeki no kyojin|dragon ball|tokyo ghoul|my hero academia|boku no hero|black clover|chainsaw man|oshi no ko|frieren|solo leveling|blue lock|hunter x hunter|sword art online|fullmetal alchemist|dandadan|mashle)\b/;
 const opening=/\b(opening|generique d ouverture|op[ ]*[0-9]+|anime size|tv size|opening theme)\b|ノンクレジットop|オープニング/;
 if((anime.test(text)&&opening.test(text))||/\b(anime opening|anisong|anison)\b/.test(genre))return 'anime';
 // Playlist evidence is secondary; never infer phonk from energy or a remix alone.
 const context=playlistNames.map(norm).join(' ');
 const genreConflict=/\b(pop|rock|soul|jazz|disco|classical|country|r b|hip hop)\b/.test(genre);
 if(!genreConflict&&/\b(phonk|brazilian funk|baile funk|montagem|phonk funk|funk phonk)\b/.test(context)&&/\b(electronic|dance|edm|slowed|sped up|tiktok vers|best part|instrumental)\b/.test(genre+' '+title))return /\b(brazilian|montagem|baile|funk)\b/.test(context)?'brazilian-funk':'phonk';
 if(/\b(anime openings?|anisongs?|anison)\b/.test(context)&&opening.test(text))return 'anime';
 return 'standard';
}
