'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {libraryRepo} from '@/lib/indexeddb';
import {buildLyricsDocument} from '@/lib/lyrics';
import {preferCachedLyrics} from '@/lib/lyrics-cache';
import {fetchLyricsResult} from '@/lib/services/music-client';
import type {LyricsDocument,Track} from '@/lib/types';

export type LyricsState = 'queued'|'searching'|'synced'|'plain'|'instrumental'|'missing'|'error'|'local-only';
export const lyricsLabels:Record<LyricsState,string>={
 queued:'Paroles en attente',searching:'Recherche des paroles…',synced:'Paroles synchronisées',plain:'Paroles disponibles',instrumental:'Instrumental',missing:'Paroles introuvables',error:'Recherche à réessayer','local-only':'Paroles locales uniquement'
};
type Outcome={doc:LyricsDocument|null,state:LyricsState};
const ready=(doc:LyricsDocument):Outcome=>({doc,state:doc.synced?'synced':'plain'});
export function useLibraryLyrics(tracks:Track[],activeId:string,provider:string){
 const [documents,setDocuments]=useState<Record<string,LyricsDocument>>({});
 const [states,setStates]=useState<Record<string,LyricsState>>({});
 const [revision,setRevision]=useState(0);
 const results=useRef(new Map<string,Outcome>());
 const identities=useRef(new Map<string,string>());
 const inFlight=useRef(new Map<string,Promise<Outcome>>());
 const live=useRef(true);
 const latest=useRef(tracks);latest.current=tracks;
 const selected=useRef(activeId);selected.current=activeId;
 const providerRef=useRef(provider);providerRef.current=provider;
 const signature=useMemo(()=>tracks.map(t=>[t.id,t.title,t.artist,t.album,t.durationSec].join('|')).join('\n'),[tracks]);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const retry=useCallback((id:string)=>{results.current.delete(id);setStates(p=>({...p,[id]:'queued'}));setRevision(n=>n+1);},[]);
 useEffect(()=>{
   let stopped=false;
   const resolve=async(t:Track):Promise<Outcome>=>{
      const raw=await libraryRepo.getCustomLyrics(t.id);
      if(raw){const doc=buildLyricsDocument(t.id,raw,'local_lrc');if(doc.lines.length)return ready(doc);}
      const cached=await libraryRepo.getOnlineLyrics(t.id);
      if(cached?.lines.length)return ready(cached);
      if(providerRef.current==='local'||!navigator.onLine)return {doc:null,state:'local-only'};
      const result=await fetchLyricsResult(t);
      if(result.document){
         const stillExists=await libraryRepo.getLocalTrack(t.id);
         const best=stillExists?await libraryRepo.saveOnlineLyrics(t.id,result.document).catch(()=>result.document!):result.document;
         return ready(best);
      }
      return {doc:null,state:result.instrumental?'instrumental':'missing'};
   };
   async function run(){
     const ids=new Set<string>();
     // Read every existing local lyric before performing any remote lookup.
     try{
       const cache=await libraryRepo.getCachedLyricsForTracks(latest.current.filter(t=>!t.isDemo).map(t=>t.id));
       if(stopped||!live.current)return;
       const docs:Record<string,LyricsDocument>={},status:Record<string,LyricsState>={};
       for(const [id,row] of cache){
         const doc=row.custom?buildLyricsDocument(id,row.custom,'local_lrc'):row.online;
         if(!doc?.lines.length)continue;
         const prior=results.current.get(id)?.doc;
         const best=row.custom?doc:preferCachedLyrics(prior,doc);
         results.current.set(id,ready(best));docs[id]=best;status[id]=best.synced?'synced':'plain';ids.add(id);
       }
       setDocuments(p=>({...p,...docs}));setStates(p=>({...p,...status}));
     }catch{/* Individual reads remain available. */}

     while(!stopped&&live.current){
       const eligible=(x:Track)=>!ids.has(x.id)&&!x.isDemo;
       const t=latest.current.find(x=>x.id===selected.current&&eligible(x))??latest.current.find(eligible);
       if(!t)break;ids.add(t.id);
       const identity=[t.title,t.artist,t.album,t.durationSec].join("|");
       const prior=identities.current.get(t.id);
       if(prior&&prior!==identity){const old=results.current.get(t.id);if(old&&!old.doc)results.current.delete(t.id);}
       identities.current.set(t.id,identity);
       let outcome=results.current.get(t.id);
       if(outcome?.state==='local-only'&&providerRef.current!=='local')outcome=undefined;
       if(!outcome){
         setStates(p=>({...p,[t.id]:'searching'}));
         let work=inFlight.current.get(t.id);
         if(!work){work=resolve(t).catch(()=>({doc:null,state:'error'} as Outcome));inFlight.current.set(t.id,work);}
         outcome=await work;
         if(inFlight.current.get(t.id)===work)inFlight.current.delete(t.id);
         results.current.set(t.id,outcome);
       }
       if(stopped||!live.current)break;
       setStates(p=>p[t.id]===outcome!.state?p:({...p,[t.id]:outcome!.state}));
       if(outcome.doc)setDocuments(p=>p[t.id]===outcome!.doc?p:({...p,[t.id]:outcome!.doc!}));
       if(outcome.state==='missing'||outcome.state==='error')await new Promise(r=>setTimeout(r,250));
     }
   }
   void run();
   return()=>{stopped=true;};
 },[signature,provider,revision]);
 const retryMissing=useCallback(()=>{for(const [id,outcome] of results.current){if(outcome.state==="missing"||outcome.state==="error"||outcome.state==="local-only")results.current.delete(id);}setRevision(n=>n+1);},[]);
 return {documents,states,retry,retryMissing};
}
