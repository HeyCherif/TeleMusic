'use client';
import {useEffect,useMemo,useState} from 'react';
import type {LyricsDocument} from '@/lib/types';
import {libraryRepo} from '@/lib/indexeddb';
import {romajiCacheMatches} from '@/lib/lyrics-cache';
const cache=new Map<string,string[]>();
function remember(key:string,lines:string[]){cache.delete(key);cache.set(key,lines);while(cache.size>32){const first=cache.keys().next().value;if(first===undefined)break;cache.delete(first);}}
type Status='idle'|'loading'|'ready'|'error';
export function useRomaji(lyrics:LyricsDocument|null,enabled:boolean){
 const texts=useMemo(()=>lyrics?.lines.map(l=>l.romanization?"":l.text)??[],[lyrics]);
 const key=useMemo(()=>enabled&&texts.some(t=>/[\u3040-\u30ff]/.test(t))?JSON.stringify(texts):'', [enabled,texts]);
 const trackId=lyrics?.trackId;
 const [result,setResult]=useState<{key:string;lines?:string[];status:Status}>({key:'',status:'idle'});
 useEffect(()=>{
  if(!key)return;
  const hit=cache.get(key);
  if(hit){setResult({key,lines:hit,status:'ready'});return;}
  let cancelled=false;
  const abort=new AbortController();
  setResult({key,status:'loading'});
  void (async()=>{try{
   const persisted=trackId?await libraryRepo.getRomaji(trackId):null;
   if(cancelled)return;
   if(romajiCacheMatches(persisted,key,JSON.parse(key).length)){remember(key,persisted!.lines);setResult({key,lines:persisted!.lines,status:'ready'});return;}
   const r=await fetch('/api/music/romaji',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lines:JSON.parse(key)}),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(30000)])});
   if(!r.ok)throw Error('Romaji unavailable');
   const data=await r.json();
   if(!Array.isArray(data.lines)||data.lines.length!==JSON.parse(key).length||data.lines.some((s:unknown)=>typeof s!=='string'))throw Error('Invalid romanization');
   if(trackId)await libraryRepo.saveRomaji(trackId,key,data.lines).catch(()=>undefined);
   remember(key,data.lines);
   if(!cancelled)setResult({key,lines:data.lines,status:'ready'});
  }catch{if(!cancelled)setResult({key,status:'error'});}})();
  return()=>{cancelled=true;abort.abort();};
 },[key,trackId]);
 const document=useMemo(()=>{
  if(!lyrics)return lyrics;
  if(!enabled)return {...lyrics,lines:lyrics.lines.map(l=>({...l,romanization:undefined}))};
  if(!key||result.key!==key||!result.lines)return lyrics;
  return {...lyrics,lines:lyrics.lines.map((l,i)=>({...l,romanization:l.romanization||result.lines?.[i]||undefined}))};
 },[lyrics,key,result,enabled]);
 return {document,status:key&&result.key===key?result.status:'idle'};
}
