'use client';
import {useCallback,useLayoutEffect,useRef,useState} from 'react';
import type {CollectionKind,Explore} from '@/lib/collection-groups';
import {collectionKey} from '@/lib/collection-groups';
import {changeDesktopPage} from '@/lib/desktop-motion';

type Entry={kind:CollectionKind;id:string;trigger:HTMLElement;previousTop:number};
const hero=()=>document.querySelector<HTMLElement>('.tm-record:not([hidden]) .tm-record-cover');
function artwork(trigger:HTMLElement){
 return trigger.querySelector<HTMLElement>('.tm-collection-art,.tm-release-cover') ??
 trigger.closest('tr')?.querySelector<HTMLElement>('td:first-child button') ??
 trigger.closest('.tm-record')?.querySelector<HTMLElement>('.tm-record-cover') ?? null;
}
export function useCollectionJourney(){
 const [stack,setStack]=useState<Entry[]>([]);
 const current=stack.at(-1);
 const restore=useRef<{top:number;focus:HTMLElement|null}|null>(null);
 const reset=useCallback(()=>{restore.current=null;setStack(list=>list.length?[]:list);},[]);
 const returnTo=useCallback((length:number)=>{
   if(length<0||length>=stack.length)return;
   const entry=stack[length],origin=entry.trigger;
   changeDesktopPage(()=>{
     restore.current={top:entry.previousTop,focus:origin};
     setStack(stack.slice(0,length));
   },false,{from:hero(),to:()=>artwork(origin)});
 },[stack]);
 const back=useCallback(()=>{if(stack.length)returnTo(stack.length-1);},[returnTo,stack.length]);
 const open=useCallback<Explore>((kind,track,trigger)=>{
   const id=collectionKey(kind,track);
   const existing=stack.findIndex(e=>e.kind===kind&&e.id===id);
   if(existing===stack.length-1&&existing>=0)return;
   if(existing>=0){returnTo(existing+1);return;}
   const main=trigger.closest('main');if(!main)return;
   const previousTop=main.scrollTop;
   changeDesktopPage(()=>{
     restore.current={top:0,focus:null};
     setStack([...stack,{kind,id,trigger,previousTop}]);
   },false,{from:artwork(trigger),to:hero});
 },[returnTo,stack]);
 useLayoutEffect(()=>{
   const dest=restore.current;if(!dest)return;
   restore.current=null;
   const main=document.querySelector<HTMLElement>('.tm-main-column main');if(!main)return;
   main.scrollTop=dest.top;
   const focus=dest.focus?.isConnected?dest.focus:main.querySelector<HTMLElement>('.tm-record:not([hidden]) .tm-record-back');
   focus?.focus({preventScroll:true});
 },[current]);
 return {stack,current,back,open,reset};
}
