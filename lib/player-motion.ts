'use client';
import {flushSync} from 'react-dom';

let cleanupActive: (()=>void)|undefined;
const coverSelector='[data-tm-shared-cover]';
const ease='cubic-bezier(.22,1,.36,1)';

export function transitionPlayer(update:()=>void,disabled:boolean){
 cleanupActive?.();
 if(disabled||document.hidden||window.matchMedia('(prefers-reduced-motion: reduce)').matches){update();return;}
 const source=document.querySelector<HTMLElement>(coverSelector);
 const sourceImage=source?.querySelector('img');
 const from=source?.getBoundingClientRect();
 const src=sourceImage?.currentSrc||sourceImage?.src;
 const radius=source?getComputedStyle(source).borderRadius:'12px';
 if(!from||from.width<1||!src||!sourceImage?.complete){update();return;}
 const root=document.documentElement;
 root.dataset.tmPlayerTransition='true';
 flushSync(update);
 const target=document.querySelector<HTMLElement>(coverSelector);
 const to=target?.getBoundingClientRect();
 if(!target||!to||to.width<1||target===source){delete root.dataset.tmPlayerTransition;return;}
 const ghost=document.createElement('div');
 ghost.setAttribute('aria-hidden','true');
 Object.assign(ghost.style,{position:'fixed',left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px',borderRadius:getComputedStyle(target).borderRadius,overflow:'hidden',pointerEvents:'none',zIndex:'2147483646',transformOrigin:'top left',background:'#1b2027',boxShadow:'0 12px 48px rgba(0,0,0,.38)'});
 const art=document.createElement('img');
 art.src=src;art.alt='';art.draggable=false;
 Object.assign(art.style,{width:'100%',height:'100%',objectFit:'cover',display:'block'});
 ghost.appendChild(art);document.body.appendChild(ghost);
 const previous=target.style.visibility;target.style.visibility='hidden';
 let animation:Animation|undefined;let timer:number|undefined;
 const clean=()=>{
   if(cleanupActive!==clean)return;
   cleanupActive=undefined;
   if(timer!==undefined)window.clearTimeout(timer);
   animation?.cancel();ghost.remove();
   target.style.visibility=previous;
   delete root.dataset.tmPlayerTransition;
   window.removeEventListener('resize',clean);
   document.removeEventListener('visibilitychange',visibility);
 };
 const visibility=()=>{if(document.hidden)clean();};
 cleanupActive=clean;
 window.addEventListener('resize',clean,{once:true});document.addEventListener('visibilitychange',visibility);
 try{
   animation=ghost.animate([
     {transform:'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+(from.width/to.width)+','+(from.height/to.height)+')',borderRadius:radius},
     {transform:'translate(0px,0px) scale(1,1)',borderRadius:getComputedStyle(target).borderRadius}
   ],{duration:440,easing:ease,fill:'both'});
   animation.onfinish=clean;animation.oncancel=clean;
   timer=window.setTimeout(clean,650);
 }catch{clean();}
}
