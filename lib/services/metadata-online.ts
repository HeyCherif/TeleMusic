import {jsonFetch,resolveTheme} from './server-music';
import {themeFromTrack,versionCompatible} from './anime-theme-identity';
import {cleanVideoTitle,type Signature} from './matching';
import {selectCatalogSong,type CatalogSong} from './metadata-match';
let last=0;let queue:Promise<unknown>=Promise.resolve();
export async function lookupMetadata(q:Signature&{fileName?:string;originalTitle?:string;youtubeSourceTitle?:string}){
 const ref=themeFromTrack(q);
 if(ref){if(!versionCompatible(ref,q.durationSec))return null;const song=await resolveTheme(ref);if(!song)return null;return {title:song.title,artist:song.artist,album:q.album,source:song.source,anime:song.anime,theme:song.theme,version:song.version};}
 if(!q.title||!q.artist||q.artist==='Artiste local'||q.durationSec<=0)return null;
 const work=queue.catch(()=>undefined).then(async()=>{
  await new Promise(r=>setTimeout(r,Math.max(3300-(Date.now()-last),0)));last=Date.now();
  const params=new URLSearchParams({term:cleanVideoTitle(q.title)+' '+q.artist,media:'music',entity:'song',limit:'25',country:'US'});
  return jsonFetch<{results:CatalogSong[]}>('https://itunes.apple.com/search?'+params);
 });queue=work;
 const data=await work;
 const found=selectCatalogSong(q,data.results??[]);
 return found?{title:found.trackName,artist:found.artistName,album:found.collectionName,genre:found.primaryGenreName,releaseDate:found.releaseDate,catalogId:found.trackId,source:'iTunes Search'}:null;
}
