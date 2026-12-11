'use client';
import {useEffect,useRef,useState} from 'react';
import {libraryRepo} from '@/lib/indexeddb';
import {listenedDelta,type ListeningHistory} from '@/lib/smart-library';
export function useListeningHistory(id:string,playing:boolean,local:boolean,readTime:()=>number){
 const [history,setHistory]=useState<ListeningHistory>({});
 const store=useRef<ListeningHistory>({}),ready=useRef(false),dirty=useRef(false);
 useEffect(()=>{let cancelled=false;void libraryRepo.getListeningHistory().then(saved=>{if(cancelled)return;store.current=saved;ready.current=true;setHistory(saved);}).catch(()=>{ready.current=true;});return()=>{cancelled=true;};},[]);
 const flush=()=>{if(!ready.current||!dirty.current)return;dirty.current=false;const snapshot={...store.current};setHistory(snapshot);void libraryRepo.saveListeningHistory(snapshot).catch(()=>{dirty.current=true;});};
 const flushRef=useRef(flush);flushRef.current=flush;
 useEffect(()=>{
  const timer=window.setInterval(()=>flushRef.current(),10000);
  const onHide=()=>flushRef.current();
  document.addEventListener('visibilitychange',onHide);window.addEventListener('pagehide',onHide);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',onHide);window.removeEventListener('pagehide',onHide);flushRef.current();};
 },[]);
 useEffect(()=>{
  if(!playing||!local)return;
  let previous={id,position:readTime(),wall:performance.now()};
  const timer=window.setInterval(()=>{
   const next={id,position:readTime(),wall:performance.now()},seconds=listenedDelta(previous,next);previous=next;
   if(!ready.current||!seconds)return;
   const old=store.current[id];store.current={...store.current,[id]:{seconds:(old?.seconds??0)+seconds,lastPlayedAt:Date.now()}};dirty.current=true;
  },2000);
  return()=>{clearInterval(timer);flushRef.current();};
 },[id,playing,local,readTime]);
 return history;
}
