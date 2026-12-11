import {cleanVideoTitle,normalize,matchScore,type Signature} from './matching';
export type CatalogSong={trackId:number;trackName:string;artistName:string;collectionName:string;collectionArtistName?:string;trackTimeMillis:number;releaseDate?:string;primaryGenreName?:string;trackCount?:number;kind?:string};
export function isPlaceholderAlbum(album:string){return !album.trim()||/^(?:importation locale|album inconnu|unknown album|mix(?:\s*[-–—:]|$)|youtube(?: music)?$)/i.test(album.trim());}
export function selectCatalogSong(q:Signature,items:CatalogSong[]):CatalogSong|null{
 if(q.durationSec<=0||!q.artist||q.artist==='Artiste local')return null;
 const matches=items.filter(x=>x.kind==='song'&&Number.isFinite(x.trackTimeMillis)&&x.trackTimeMillis>0&&x.collectionName&&!isPlaceholderAlbum(x.collectionName)&&!/(?:\bcompilation\b|greatest hits|best of|karaoke|tribute|\bremixes\b)/i.test(x.collectionName)&&(!x.collectionArtistName||normalize(x.collectionArtistName)===normalize(x.artistName)))
 .map(x=>({x,score:matchScore(q,{title:x.trackName,artist:x.artistName,album:x.collectionName,durationSec:x.trackTimeMillis/1000})}))
 .filter(x=>x.score>=0);
 matches.sort((a,b)=>{
  const album=Number(normalize(b.x.collectionName)===normalize(q.album))-Number(normalize(a.x.collectionName)===normalize(q.album));
  return album||b.score-a.score||Number(!/ - Single$/i.test(b.x.collectionName))-Number(!/ - Single$/i.test(a.x.collectionName))||(a.x.releaseDate??'9999').localeCompare(b.x.releaseDate??'9999');
 });
 return matches[0]?.x??null;
}
export function cleanedIdentity(q:Signature){return {...q,title:cleanVideoTitle(q.title)};}
