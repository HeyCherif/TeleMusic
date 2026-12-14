'use client';
import {useEffect,useRef,useState} from 'react';
import type {Track} from '@/lib/types';
type Host={postMessage:(m:string)=>void;addEventListener:(e:string,fn:(e:MessageEvent)=>void)=>void;removeEventListener:(e:string,fn:(e:MessageEvent)=>void)=>void};
export function nativeBridge(){const h=window as unknown as {__TELEMUSIC_DESKTOP__?:boolean;chrome?:{webview?:Host}};return h.__TELEMUSIC_DESKTOP__?h.chrome?.webview:undefined;}
type Controls={play:()=>void;pause:()=>void;toggle:()=>void;prev:()=>void;next:()=>void;seek:(t:number)=>void;read:()=>number;favorite?:()=>void;volumeDelta?:(delta:number)=>void;openImmersive?:()=>void;openQueue?:()=>void};
export function useNativeMedia(track:Track|null,playing:boolean,duration:number,position:number,controls:Controls){
 const [mini,setMini]=useState(false),ref=useRef(controls);ref.current=controls;
 useEffect(()=>{
  const host=nativeBridge(),receive=(e:MessageEvent)=>{
   if(typeof e.data==='string'&&e.data.startsWith('media:seek:')){const t=Number(e.data.slice(11));if(Number.isFinite(t)&&t>=0)ref.current.seek(t);return;}
   if(typeof e.data==='string'&&e.data.startsWith('media:volume:')){const d=Number(e.data.slice(13));if(Number.isFinite(d))ref.current.volumeDelta?.(d);return;}
   switch(e.data){case 'window:mini:on':setMini(true);break;case 'window:mini:off':setMini(false);break;case 'media:toggle':ref.current.toggle();break;case 'media:play':ref.current.play();break;case 'media:pause':ref.current.pause();break;case 'media:prev':ref.current.prev();break;case 'media:next':ref.current.next();break;case 'media:favorite':ref.current.favorite?.();break;case 'media:immersive':ref.current.openImmersive?.();break;case 'media:queue':ref.current.openQueue?.();break;}
  };
  host?.addEventListener('message',receive);host?.postMessage('window:state');
  if('mediaSession' in navigator){
   const handlers:Partial<Record<MediaSessionAction,MediaSessionActionHandler>>={play:()=>ref.current.play(),pause:()=>ref.current.pause(),previoustrack:()=>ref.current.prev(),nexttrack:()=>ref.current.next(),seekbackward:d=>ref.current.seek(Math.max(0,ref.current.read()-(d.seekOffset??10))),seekforward:d=>ref.current.seek(ref.current.read()+(d.seekOffset??10)),seekto:d=>{if(typeof d.seekTime==='number')ref.current.seek(d.seekTime);}};
   for(const [key,handler] of Object.entries(handlers))try{navigator.mediaSession.setActionHandler(key as MediaSessionAction,handler);}catch{}
   return()=>{host?.removeEventListener('message',receive);for(const key of Object.keys(handlers))try{navigator.mediaSession.setActionHandler(key as MediaSessionAction,null);}catch{}};
  }
  return()=>host?.removeEventListener('message',receive);
 },[]);
 useEffect(()=>{
  if(!('mediaSession' in navigator))return;
  try{navigator.mediaSession.metadata=track?new MediaMetadata({title:track.title,artist:track.artist,album:track.album,artwork:track.coverUrl?[{src:new URL(track.coverUrl,location.href).href}]:[]}):null;}catch{}
 },[track?.id,track?.title,track?.artist,track?.album,track?.coverUrl]);
 useEffect(()=>{
  if('mediaSession' in navigator)try{navigator.mediaSession.playbackState=playing?'playing':'paused';}catch{}
  nativeBridge()?.postMessage(playing?'media:state:playing':'media:state:paused');
 },[playing]);
 useEffect(()=>{if('mediaSession' in navigator&&Number.isFinite(duration)&&duration>0)try{navigator.mediaSession.setPositionState({duration,position:Math.max(0,Math.min(position,duration)),playbackRate:1});}catch{}},[duration,Math.floor(position),playing]);
 return mini;
}
