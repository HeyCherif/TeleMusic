'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {Track} from '@/lib/types';
import {libraryRepo} from '@/lib/indexeddb';
import {cleanVideoTitle,normalize} from '@/lib/services/matching';
import {isPlaceholderAlbum} from '@/lib/services/metadata-match';
import {parseAudioFileName} from '@/lib/library-utils';
import {fetchMetadata} from '@/lib/services/music-client';
import {themeFromTrack,parseThemeRef,parseSourceTheme} from '@/lib/services/anime-theme-identity';
type Update=(id:string,patch:Partial<Track>)=>void;
export function useMusicIntelligence(tracks:Track[],activeId:string,onUpdate:Update,networkAllowed=true){
 const [revision,setRevision]=useState(0);
 const [searching,setSearching]=useState<string|null>(null);
 const latest=useRef(tracks);latest.current=tracks;
 const active=useRef(activeId);active.current=activeId;
 const update=useRef(onUpdate);update.current=onUpdate;
 const attempted=useRef(new Set<string>());
 const pending=useRef(new Map<string,Promise<Partial<Track>>>());
 const signature=useMemo(()=>tracks.map(t=>t.id).join('|'),[tracks]);
 const retry=useCallback(()=>{attempted.current.clear();setRevision(n=>n+1);},[]);
 useEffect(()=>{
  if(!networkAllowed)return;
  let stopped=false;
  async function enrich(t:Track):Promise<Partial<Track>>{
   const title=cleanVideoTitle(t.title);
   const original=t.originalTags??{title:t.title,artist:t.artist,album:t.album};
   const fallback=parseAudioFileName(t.fileName??'');
   const guess=t.artist==='Artiste local'&&fallback.artist!=='Artiste local';
   const animeRef=themeFromTrack({...t,originalTitle:t.originalTags?.title});
   const query=animeRef?{...t,title,originalTags:original}:{...t,title:guess?cleanVideoTitle(fallback.title):title,artist:guess?fallback.artist:t.artist};
   const patch:Partial<Track>={title,originalTags:original};
   if((t.metadataStatus==='verified'&&t.metadataVersion===2)||(t.metadataStatus==='verified'&&t.metadataVersion===3)||t.metadataStatus==='manual')return {};
   if(query.artist==='Artiste local'&&!animeRef)return {...patch,metadataStatus:'review'};
   try{
    const found=await fetchMetadata(query);
    if(!found)return t.metadataStatus==='verified'?{}:{...patch,metadataStatus:animeRef?'review':'unmatched',metadataVersion:animeRef?3:2};
    if(found.anime&&found.theme){const generic=!!parseThemeRef(t.title)||!!(t.youtubeSourceTitle&&parseSourceTheme(t.youtubeSourceTitle))||/^(?:opening|ending|op|ed)\b/i.test(t.title)||normalize(t.title)===normalize(found.title)||t.artist==='Artiste local';if(!generic)return {metadataStatus:'review',metadataVersion:3};return {...patch,title:found.title,artist:found.artist,metadataSource:found.source+' (anime)',metadataStatus:'verified',metadataVersion:3,catalogProfile:{profile:'anime',source:'AnisongDB',anime:found.anime,theme:found.theme},artworkAnime:found.anime,animeIdentity:{anime:found.anime,theme:found.theme,version:found.version??'unknown',source:'AnisongDB'}};}
    return {...patch,title:found.title,artist:found.artist,album:isPlaceholderAlbum(original.album)?found.album:t.album,genre:found.genre,releaseDate:found.releaseDate,catalogId:found.catalogId,metadataSource:found.source,metadataStatus:'verified',metadataVersion:2};
   }catch{return {...patch,metadataStatus:'error'};}
  }
  async function run(){
   while(!stopped){
    const eligible=(t:Track)=>{if(t.isDemo||t.metadataStatus==='manual'||(t.metadataStatus==='verified'&&(t.metadataVersion===2||t.metadataVersion===3))||attempted.current.has(t.id))return false;const anime=themeFromTrack({...t,originalTitle:t.originalTags?.title});if(anime&&t.metadataVersion!==3)return true;return (t.metadataStatus!=='verified'||(t.metadataVersion!==2&&t.metadataVersion!==3))&&(!t.metadataStatus||(t.metadataStatus==='verified'&&t.metadataVersion!==2&&t.metadataVersion!==3)||revision>0);};
    const track=latest.current.find(t=>t.id===active.current&&eligible(t))??latest.current.find(eligible);
    if(!track)break;
    attempted.current.add(track.id);setSearching(track.id);
    let task=pending.current.get(track.id);
    if(!task){task=enrich(track);pending.current.set(track.id,task);}
    const patch=await task;pending.current.delete(track.id);
    if(Object.keys(patch).length){
     const saved=await libraryRepo.patchLocalTrack(track.id,patch,{title:track.title,artist:track.artist,album:track.album,recognitionRevision:track.recognitionRevision??0,metadataStatus:track.metadataStatus}).catch(()=>null);
     if(saved)update.current(track.id,patch);
    }
   }
   if(!stopped)setSearching(null);
  }
  void run();
  return()=>{stopped=true;};
 },[signature,revision,networkAllowed]);
 return {searching,retry};
}
