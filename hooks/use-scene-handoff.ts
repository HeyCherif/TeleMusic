'use client';
import {useLayoutEffect,useRef} from 'react';
type Snapshot={key:string;rect:DOMRect;src:string;radius:string;fit:string};
export function useSceneHandoff(ref:React.RefObject<HTMLDivElement|null>,key:string,disabled:boolean){
 const previous=useRef<Snapshot|null>(null);
 useLayoutEffect(()=>{
  const root=ref.current,cover=root?.querySelector<HTMLElement>('[data-tm-shared-cover]'),image=cover?.querySelector('img');
  if(!root||!cover||!image)return;
  const current={key,rect:cover.getBoundingClientRect(),src:image.currentSrc||image.src,radius:getComputedStyle(cover).borderRadius,fit:getComputedStyle(image).objectFit};
  const old=previous.current;previous.current=current;
  const refresh=()=>{if(previous.current?.key===key)previous.current={...current,rect:cover.getBoundingClientRect(),src:image.currentSrc||image.src};};
  const observer=new ResizeObserver(refresh);observer.observe(cover);
  const animations:Animation[]=[];let ghost:HTMLElement|undefined;
  if(old&&old.key!==key&&!disabled&&!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.documentElement.dataset.tmPlayerTransition){
   const ease='cubic-bezier(.22,1,.36,1)';
   const incoming=root.querySelector<HTMLElement>('[data-tm-shared-cover]');
   const backdrop=root.querySelector<HTMLElement>('.tm-immersive-art');
   if(incoming)animations.push(incoming.animate([{opacity:.30},{opacity:1}],{duration:520,easing:ease}));
   if(backdrop)animations.push(backdrop.animate([{opacity:0},{opacity:getComputedStyle(backdrop).opacity}],{duration:700,easing:ease}));
   if(old.src&&old.rect.width>0&&current.rect.width>0){
    ghost=document.createElement('div');ghost.setAttribute('aria-hidden','true');
    Object.assign(ghost.style,{position:'fixed',left:old.rect.left+'px',top:old.rect.top+'px',width:old.rect.width+'px',height:old.rect.height+'px',borderRadius:old.radius,overflow:'hidden',pointerEvents:'none',zIndex:'2147483645'});
    const img=document.createElement('img');img.src=old.src;img.alt='';Object.assign(img.style,{width:'100%',height:'100%',objectFit:old.fit,display:'block'});ghost.append(img);document.body.append(ghost);
    const a=ghost.animate([{opacity:1},{opacity:0,transform:'none'}],{duration:320,easing:ease,fill:'forwards'});animations.push(a);a.onfinish=()=>ghost?.remove();
   }
  }
  return()=>{observer.disconnect();animations.forEach(a=>a.cancel());ghost?.remove();};
 },[ref,key,disabled]);
}
