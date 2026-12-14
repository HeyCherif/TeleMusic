'use client';
import {useEffect,useState} from 'react';
import type {Track} from '@/lib/types';
import {nativeBridge} from './use-native-media';
export function useDesktopIsland(track:Track|null,playing:boolean,position:number,duration:number,readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number){
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(!open||!playing)return;const host=nativeBridge();if(!host)return;
 const bins=new Uint8Array(1024),edges=[40,160,400,1000,3000,9000];
 const timer=window.setInterval(()=>{const hz=readSpectrum(bins);const levels=edges.slice(0,5).map((f,i)=>{if(!hz)return 0;let sum=0,count=0;for(let j=Math.max(1,Math.floor(f/hz));j<Math.min(bins.length,Math.ceil(edges[i+1]/hz));j++){sum+=bins[j];count++;}return count?Math.round(sum/count):0;});host.postMessage('island:spectrum:'+levels.join(','));},50);
 return()=>clearInterval(timer);},[open,playing,readSpectrum]);
 useEffect(()=>{const host=nativeBridge();if(!host)return;const receive=(e:MessageEvent)=>{if(e.data==='island:on')setOpen(true);if(e.data==='island:off')setOpen(false);};host.addEventListener('message',receive);host.postMessage('island:state');return()=>host.removeEventListener('message',receive)},[]);
 useEffect(()=>{if(open)nativeBridge()?.postMessage('island:update:'+JSON.stringify({title:track?.title||'',artist:track?.artist||'',playing,position,duration,waveform:track?.waveform?.slice(0,96)||[]}));},[open,track?.id,track?.title,track?.artist,playing,Math.floor(position),duration]);
 useEffect(()=>{if(!open)return;const host=nativeBridge();host?.postMessage('island:art:');const url=track?.coverUrl;if(!url)return;
  let cancelled=false;
  // Reuse the already loaded local image; never fetch additional artwork for this widget.
  const img=[...document.images].find(i=>i.complete&&i.naturalWidth>0&&(i.getAttribute('src')===url||i.src===url));
  if(img)try{const c=document.createElement('canvas');c.width=c.height=96;const ctx=c.getContext('2d');if(ctx){const side=Math.min(img.naturalWidth,img.naturalHeight);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,96,96);if(!cancelled)host?.postMessage('island:art:'+c.toDataURL('image/jpeg',.82));}}catch{}
  return()=>{cancelled=true};
 },[open,track?.id,track?.coverUrl]);
}
