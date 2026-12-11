import {normalize,cleanVideoTitle,type Signature} from './matching';
import {parseThemeRef,parseSourceTheme} from './anime-theme-identity';
type AnimeRow={mal_id:number;title?:string;title_english?:string;title_japanese?:string;titles?:{title:string}[];type?:string;images?:{jpg?:{large_image_url?:string;image_url?:string}}};
const verified:[RegExp,RegExp,string][]=[
 [/^gurenge$/,/^lisa$/,'Kimetsu no Yaiba'],
 [/^akeboshi$/,/^lisa$/,'Kimetsu no Yaiba: Mugen Ressha-hen'],
 [/^crossing field$/,/^lisa$/,'Sword Art Online'],
 [/^blue bird$/,/^ikimono ?gakari$/,'Naruto: Shippuuden'],
 [/^silhouette$/,/^kana ?boon$/,'Naruto: Shippuuden'],
 [/^unravel$/,/^(tk|tk from ling tosite sigure)$/,'Tokyo Ghoul'],
 [/^specialz$/,/^king gnu$/,'Jujutsu Kaisen 2nd Season'],
 [/^kaikai kitan$/,/^eve$/,'Jujutsu Kaisen'],
 [/^idol$/,/^yoasobi$/,'Oshi no Ko'],
 [/^yuusha$/,/^yoasobi$/,'Sousou no Frieren'],
 [/^shinzou wo sasageyo$/,/^linked horizon$/,'Shingeki no Kyojin Season 2'],
 [/^haruka kanata$/,/^asian kung fu generation$/,'Naruto']
];
export function animeTitleForCover(q:Signature&{anime?:string;youtubeSourceTitle?:string}){
 if(q.anime?.trim())return q.anime.trim().slice(0,180);
 const ref=parseThemeRef(q.title)??(q.youtubeSourceTitle?parseSourceTheme(q.youtubeSourceTitle):null);if(ref)return ref.anime;
 const title=normalize(cleanVideoTitle(q.title)),artist=normalize(q.artist);
 return verified.find(([t,a])=>t.test(title)&&a.test(artist))?.[2]??null;
}
export function selectAnimePoster(name:string,rows:AnimeRow[]){
 const query=normalize(name);
 const matches=rows.filter(r=>Number.isInteger(r.mal_id)&&[r.title,r.title_english,r.title_japanese,...(r.titles??[]).map(t=>t.title)].some(t=>typeof t==='string'&&normalize(t)===query));
 const unique=[...new Map(matches.map(r=>[r.mal_id,r])).values()];
 if(unique.length!==1)return null;
 const row=unique[0],image=row.images?.jpg?.large_image_url||row.images?.jpg?.image_url;
 if(!image)return null;
 try{const url=new URL(image);if(url.protocol!=='https:'||url.hostname!=='cdn.myanimelist.net'||!url.pathname.startsWith('/images/anime/'))return null;}catch{return null;}
 return {id:row.mal_id,image,anime:row.title_english||row.title||name};
}
export async function lookupAnimePoster(name:string){
 const r=await fetch('https://api.jikan.moe/v4/anime?'+new URLSearchParams({q:name,limit:'15'}),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Anime artwork unavailable');
 const body=await r.json() as {data?:AnimeRow[]};if(!Array.isArray(body.data))return null;
 const match=selectAnimePoster(name,body.data);if(!match)return null;
 const image=await fetch(match.image,{redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!image.ok||!image.body)return null;
 const mime=image.headers.get('content-type')?.split(';')[0]||'';
 if(!['image/jpeg','image/png','image/webp'].includes(mime))return null;
 const reader=image.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2_000_000){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}
 if(!size)return null;
 return {coverUrl:'data:'+mime+';base64,'+Buffer.concat(chunks).toString('base64'),source:'Jikan / MyAnimeList',anime:match.anime,animeId:match.id};
}
