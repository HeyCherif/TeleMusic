'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {libraryRepo} from '@/lib/indexeddb';
import {buildLyricsDocument} from '@/lib/lyrics';
import {preferCachedLyrics} from '@/lib/lyrics-cache';
import {detectVisualizerProfile} from '@/lib/visualizer-profile';
import {fetchLyricsResult} from '@/lib/services/music-client';
import type {LyricsDocument,Track} from '@/lib/types';

export type LyricsState = 'queued'|'searching'|'synced'|'plain'|'instrumental'|'missing'|'error'|'local-only';
export const lyricsLabels:Record<LyricsState,string>={
 queued:'Paroles en attente',searching:'Recherche des paroles…',synced:'Paroles synchronisées',plain:'Paroles disponibles',instrumental:'Instrumental',missing:'Paroles introuvables',error:'Recherche à réessayer','local-only':'Paroles locales uniquement'
};

type Outcome={doc:LyricsDocument|null,state:LyricsState,persisted?:boolean};
const ready=(doc:LyricsDocument,persisted=true):Outcome=>({doc,state:doc.synced?'synced':'plain',persisted});
const MAX_RECENT_DOCS=12;
export function useLibraryLyrics(tracks:Track[],activeId:string,provider:string){
 const [documents,setDocuments]=useState<Record<string,LyricsDocument>>({});
 const [states,setStates]=useState<Record<string,LyricsState>>({});
 const [revision,setRevision]=useState(0);
 const results=useRef(new Map<string,Outcome>());
 const recent=useRef(new Set<string>());
 const identities=useRef(new Map<string,string>());
 const inFlight=useRef(new Map<string,Promise<Outcome>>());
 const live=useRef(true);
 const latest=useRef(tracks);latest.current=tracks;
 const selected=useRef(activeId);selected.current=activeId;
 const providerRef=useRef(provider);providerRef.current=provider;
 const signature=useMemo(()=>tracks.map(t=>[t.id,t.title,t.artist,t.album,t.durationSec,t.recognitionRevision??0,detectVisualizerProfile(t)].join('|')).join('\n'),[tracks]);
 const activeRevision=tracks.find(t=>t.id===activeId)?.recognitionRevision??0;
 const remember=useCallback((id:string,outcome:Outcome)=>{
   if(outcome.doc){
     recent.current.delete(id);recent.current.add(id);
   }
   results.current.set(id,outcome);
   // Persisted documents can always be read back losslessly. Never evict an unsaved result.
   while(recent.current.size>MAX_RECENT_DOCS){
     const victim=[...recent.current].find(k=>k!==selected.current&&results.current.get(k)?.persisted);
     if(!victim)break;
     const old=results.current.get(victim)!;results.current.set(victim,{...old,doc:null});recent.current.delete(victim);
   }
   if(outcome.doc&&id===selected.current)setDocuments(p=>p[id]===outcome.doc&&Object.keys(p).length===1?p:{[id]:outcome.doc!});
 },[]);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const readCached=useCallback(async(id:string):Promise<LyricsDocument|null>=>{
   const raw=await libraryRepo.getCustomLyrics(id);
   if(raw){const doc=buildLyricsDocument(id,raw,'local_lrc');if(doc.lines.length)return doc;}
   const cached=await libraryRepo.getOnlineLyrics(id);
   return cached?.lines.length?cached:null;
 },[]);
 useEffect(()=>{
   let cancelled=false;
   const existing=results.current.get(activeId)?.doc;
   setDocuments(existing?{[activeId]:existing}:{});
   if(!latest.current.some(t=>t.id===activeId&&!t.isDemo))return;
   // Check disk even on a memory hit: the independent AMLL resolver may have improved it.
   void readCached(activeId).then(doc=>{
     if(cancelled||!live.current||!doc||selected.current!==activeId)return;
     const best=doc.source==='local_lrc'||doc.source==='local_ttml'?doc:preferCachedLyrics(results.current.get(activeId)?.doc,doc);
     remember(activeId,ready(best,best===doc||results.current.get(activeId)?.persisted!==false));
     setStates(p=>p[activeId]===(best.synced?'synced':'plain')?p:{...p,[activeId]:best.synced?'synced':'plain'});
   }).catch(()=>{});
   return()=>{cancelled=true;};
 },[activeId,activeRevision,readCached,remember,revision]);
 const retry=useCallback((id:string)=>{results.current.delete(id);recent.current.delete(id);setDocuments(p=>{if(!p[id])return p;const next={...p};delete next[id];return next;});setStates(p=>({...p,[id]:'queued'}));setRevision(n=>n+1);},[]);
 useEffect(()=>{
   let stopped=false;
   const resolve=async(t:Track):Promise<Outcome>=>{
      const cached=await readCached(t.id);
      if(cached&&(cached.synced||detectVisualizerProfile(t)!=="anime"))return ready(cached);
      if(providerRef.current==='local'||!navigator.onLine)return {doc:null,state:'local-only'};
      const result=await fetchLyricsResult(t);
      if(result.document){
         const stillExists=await libraryRepo.getLocalTrack(t.id);
         if(stillExists){if((stillExists.recognitionRevision??0)!==(t.recognitionRevision??0))return {doc:null,state:"queued"};try{const saved=await libraryRepo.saveOnlineLyrics(t.id,result.document,t.recognitionRevision??0);return saved?ready(saved):{doc:null,state:"queued"};}catch{return ready(result.document,false);}}
         return ready(result.document,false);
      }
      if(cached)return ready(cached);
      return {doc:null,state:result.instrumental?'instrumental':'missing'};
   };
   async function run(){
     const ids=new Set<string>(),tracksNow=latest.current.filter(t=>!t.isDemo);
     const known=new Set(tracksNow.map(t=>t.id));
     for(const id of results.current.keys())if(!known.has(id)){results.current.delete(id);identities.current.delete(id);recent.current.delete(id);}
     // Small batches avoid loading every full TTML document in a single allocation.
     try{
       const ordered=[...tracksNow].sort((a,b)=>Number(b.id===selected.current)-Number(a.id===selected.current));
       for(let start=0;start<ordered.length;start+=24){
         const cache=await libraryRepo.getCachedLyricsForTracks(ordered.slice(start,start+24).map(t=>t.id));
         if(stopped||!live.current)return;
         const status:Record<string,LyricsState>={};
         for(const [id,row] of cache){
           const doc=row.custom?buildLyricsDocument(id,row.custom,'local_lrc'):row.online;
           if(!doc?.lines.length)continue;
           if(!row.custom&&!doc.synced&&detectVisualizerProfile(latest.current.find(t=>t.id===id)!)==="anime"&&!results.current.has(id)){continue;}
           const previous=results.current.get(id);
           const best=row.custom?doc:preferCachedLyrics(previous?.doc,doc);
           remember(id,ready(best,best===doc||previous?.persisted!==false));status[id]=best.synced?'synced':'plain';ids.add(id);
         }
         if(Object.keys(status).length)setStates(p=>({...p,...status}));
         await new Promise(r=>setTimeout(r,0));
       }
     }catch{/* Individual reads remain available. */}
     while(!stopped&&live.current){
       const eligible=(x:Track)=>!ids.has(x.id)&&!x.isDemo;
       const t=latest.current.find(x=>x.id===selected.current&&eligible(x))??latest.current.find(eligible);
       if(!t)break;ids.add(t.id);
       const identity=[t.title,t.artist,t.album,t.durationSec,detectVisualizerProfile(t)].join("|");
       const prior=identities.current.get(t.id);
       if(prior&&prior!==identity){const old=results.current.get(t.id);if(old&&old.state!=='synced'){results.current.delete(t.id);recent.current.delete(t.id);}}
       identities.current.set(t.id,identity);
       let outcome=results.current.get(t.id);
       if(outcome?.state==='local-only'&&providerRef.current!=='local')outcome=undefined;
       if(!outcome){
         setStates(p=>({...p,[t.id]:'searching'}));
         const requestKey=t.id+"|"+(t.recognitionRevision??0);
         let work=inFlight.current.get(requestKey);
         if(!work){work=resolve(t).catch(()=>({doc:null,state:'error'} as Outcome));inFlight.current.set(requestKey,work);}
         outcome=await work;
         if(inFlight.current.get(requestKey)===work)inFlight.current.delete(requestKey);
         if(stopped||!live.current)break;
         remember(t.id,outcome);
       }
       if(stopped||!live.current)break;
       setStates(p=>p[t.id]===outcome!.state?p:({...p,[t.id]:outcome!.state}));
       if(outcome.doc&&t.id===selected.current)remember(t.id,outcome);
       if(outcome.state==='missing'||outcome.state==='error')await new Promise(r=>setTimeout(r,250));
     }
   }
   void run();
   return()=>{stopped=true;};
 },[signature,provider,revision,readCached,remember]);
 const retryMissing=useCallback(()=>{for(const [id,outcome] of results.current){if(outcome.state==="missing"||outcome.state==="error"||outcome.state==="local-only"){results.current.delete(id);recent.current.delete(id);}}setRevision(n=>n+1);},[]);
 return {documents,states,retry,retryMissing};
}
