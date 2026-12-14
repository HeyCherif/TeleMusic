'use client';
import {useEffect} from 'react';
import {isMobileShell} from '@/lib/platform';

export function useMobileSwipes(open:(value:boolean)=>void, next:()=>void, previous:()=>void){
 useEffect(()=>{
  if(!isMobileShell())return;
  let start:{x:number,y:number,time:number,dock:boolean}|undefined;
  const down=(e:TouchEvent)=>{
   start=undefined;
   if(e.touches.length!==1||!(e.target instanceof Element))return;
   const area=e.target.closest('.tm-dock-track,.tm-immersive-cover');
   if(!area)return;
   const touch=e.touches[0];
   start={x:touch.clientX,y:touch.clientY,time:e.timeStamp,dock:area.matches('.tm-dock-track')};
  };
  const up=(e:TouchEvent)=>{
   const origin=start;start=undefined;
   if(!origin||e.touches.length||!e.changedTouches.length||e.timeStamp-origin.time>800)return;
   const dx=e.changedTouches[0].clientX-origin.x,dy=e.changedTouches[0].clientY-origin.y;
   if(Math.abs(dx)>54&&Math.abs(dx)>Math.abs(dy)*1.5){
    e.preventDefault();
    if(dx<0)next();else previous();
   }else if(Math.abs(dy)>54&&Math.abs(dy)>Math.abs(dx)*1.5&&origin.dock===(dy<0)){
    e.preventDefault();open(origin.dock);
   }
  };
  const cancel=()=>{start=undefined};
  document.addEventListener('touchstart',down,{passive:true});
  document.addEventListener('touchend',up,{passive:false});
  document.addEventListener('touchcancel',cancel);
  return ()=>{
   document.removeEventListener('touchstart',down);
   document.removeEventListener('touchend',up);
   document.removeEventListener('touchcancel',cancel);
  };
 },[open,next,previous]);
}
