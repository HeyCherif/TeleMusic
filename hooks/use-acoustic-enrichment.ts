'use client';
import {useEffect,useRef,useState} from 'react';
import type {Track} from '@/lib/types';
import {libraryRepo} from '@/lib/indexeddb';
import {recognizeTrack,type RecognitionResult} from '@/lib/services/recognition-client';
import {canAutoRecognize,canAutoAccept} from '@/lib/acoustic-enrichment';
import type {LyricsState} from './use-library-lyrics';
type Match=Extract<RecognitionResult,{status:'match'}>;
export function useAcousticEnrichment(tracks:Track[],states:Record<string,LyricsState>,enabled:boolean,online:boolean,onResult:(t:Track,m:Match,automatic?:boolean)=>Promise<void>){
 const [progress,setProgress]=useState<{title:string;done:number}|null>(null);
 const latest=useRef({tracks,states,enabled,online,onResult});latest.current={tracks,states,enabled,online,onResult};
 const attempted=useRef(new Set<string>()),running=useRef(false);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
 if(!enabled||!online)return;
 let stopped=false,timer=0,controller:AbortController|undefined;
 const schedule=(delay=1500)=>{if(!stopped)timer=window.setTimeout(run,delay)};
 async function run(){
 if(stopped)return;
 if(running.current){schedule();return}
 const l=latest.current;
 if(!l.enabled||!l.online)return;
 const t=l.tracks.find(t=>canAutoRecognize(t,l.states[t.id])&&!attempted.current.has(t.id));
 if(!t){setProgress(null);schedule(3000);return}
 running.current=true;attempted.current.add(t.id);controller=new AbortController();
 setProgress({title:t.title,done:attempted.current.size-1});
 try{
 const m=await recognizeTrack(t,controller.signal);
 if(stopped||controller.signal.aborted||!latest.current.enabled||!latest.current.online)return;
 if(m.status==='match'&&canAutoAccept(t,m)){await latest.current.onResult(t,m,true);}
 else if(m.status==='match'){/* Conflicting identities stay untouched for manual review. */}
 if(m.status!=='unavailable')await libraryRepo.patchLocalTrack(t.id,{acousticAutoCheckedAt:Date.now()},{title:t.title,artist:t.artist,album:t.album,recognitionRevision:t.recognitionRevision??0});
 }catch{/* A failed request must not cause a retry storm. */}
 finally{running.current=false;if(!stopped){setProgress(null);schedule(3500)}}
 }
 schedule(1000);
 return()=>{stopped=true;clearTimeout(timer);controller?.abort();setProgress(null)};
 },[enabled,online,revision]);
 return {progress,retry:()=>{attempted.current.clear();setRevision(n=>n+1)}};
}
