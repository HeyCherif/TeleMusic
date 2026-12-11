import {cleanVideoTitle,type Signature} from './matching';
// Original titles and credited performers, verified against Japanese catalogues.
// Exact pairs only; no fuzzy matching of covers, TV versions or remixes.
const pairs:readonly (readonly [string,string,string,string])[]=[
 ['Gurenge','LiSA','紅蓮華','LiSA'],
 ['Blue Bird','Ikimonogakari','ブルーバード','いきものがかり'],
 ['Kaikai Kitan','Eve','廻廻奇譚','Eve'],
 ['Idol','YOASOBI','アイドル','YOASOBI'],
 ['Yuusha','YOASOBI','勇者','YOASOBI'],
 ['Shinzou wo Sasageyo','Linked Horizon','心臓を捧げよ！','Linked Horizon'],
 ['Haruka Kanata','ASIAN KUNG-FU GENERATION','遥か彼方','ASIAN KUNG-FU GENERATION'],
 ['Silhouette','KANA-BOON','シルエット','KANA-BOON'],
];
const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu,'');
export function animeLyricAliases(q:Signature):Signature[]{
 if(q.durationSec<=0)return [];
 for(const [latin,artist,jp,jArtist] of pairs){
  const t=key(cleanVideoTitle(q.title)),a=key(q.artist);
  if((t===key(latin)||t===key(jp))&&(a===key(artist)||a===key(jArtist))){
   return [{...q,title:latin,artist},{...q,title:jp,artist:jArtist}].filter(x=>x.title!==q.title||x.artist!==q.artist);
  }
 }
 return [];
}
