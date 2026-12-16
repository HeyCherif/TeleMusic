'use client';
import {flushSync} from 'react-dom';
let cleanupActive:(()=>void)|undefined;
let stopReveal:(()=>void)|undefined;
const selector='[data-tm-shared-cover]';
const activeCover=()=>document.querySelector<HTMLElement>((document.querySelector('.tm-player-layer[data-open=true]')?'.tm-player-layer[data-open=true] ':'.tm-library-surface ')+selector);
const duration=()=>window.innerWidth<700?330:440;
const ease='cubic-bezier(.22,1,.36,1)';
function prepareReveal(layer:HTMLElement){
 const previous={opacity:layer.style.opacity,transition:layer.style.transition};
 layer.style.transition='none';layer.style.opacity='0';
 const animation=layer.animate([{opacity:0},{opacity:1}],{duration:duration(),easing:ease,fill:'both'});
 animation.pause();animation.currentTime=0;
 let done=false;
 const restore=()=>{if(done)return;done=true;animation.cancel();layer.style.opacity=previous.opacity;layer.style.transition=previous.transition;};
 return {animation,restore};
}
function revealWithoutCover(){
 const layer=document.querySelector<HTMLElement>('.tm-player-layer[data-open=true]');if(!layer)return;
 const root=document.documentElement;root.dataset.tmPlayerTransition='true';
 const reveal=prepareReveal(layer);let frame=0,timer=0;
 const finish=()=>{if(stopReveal!==finish)return;stopReveal=undefined;cancelAnimationFrame(frame);clearTimeout(timer);reveal.restore();delete root.dataset.tmPlayerTransition;};
 stopReveal=finish;reveal.animation.onfinish=finish;
 frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{reveal.animation.play();timer=window.setTimeout(finish,750);});});
}
function geometry(el:HTMLElement){const r=el.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height,borderRadius:getComputedStyle(el).borderRadius};}
export function transitionPlayer(update:()=>void,disabled:boolean,selectedSource?:HTMLElement|null){
 cleanupActive?.();stopReveal?.();
 if(disabled||document.querySelector('.tm-mini-v130')||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches){update();return;}
 const source=selectedSource===undefined?activeCover():selectedSource,image=source?.querySelector('img');
 const sceneOnly=()=>{flushSync(update);if(document.querySelector('.tm-player-layer[data-open=true]'))revealWithoutCover();};
 if(!source||!source.isConnected||!image?.complete||!image.naturalWidth){sceneOnly();return;}
 const from=geometry(source),src=image.currentSrc||image.src;
 if(!src||from.width<1||from.height<1||from.top+from.height<0){sceneOnly();return;}
 const root=document.documentElement;
 const ghost=document.createElement('div');ghost.setAttribute('aria-hidden','true');ghost.dataset.tmCoverFlight='true';
 Object.assign(ghost.style,{position:'fixed',left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px',borderRadius:from.borderRadius,overflow:'hidden',pointerEvents:'none',zIndex:'2147483646',background:'#1b2027'});
 const art=image.cloneNode(false) as HTMLImageElement;art.removeAttribute('class');art.removeAttribute('style');art.src=src;art.alt='';art.draggable=false;Object.assign(art.style,{width:'100%',height:'100%',objectFit:getComputedStyle(image).objectFit||'cover',display:'block'});ghost.append(art);
 const priorVisibility=source.style.visibility;if(selectedSource!==undefined)source.style.visibility='hidden';
 const restoreSource=()=>{if(selectedSource!==undefined)source.style.visibility=priorVisibility;};
 document.body.append(ghost);root.dataset.tmPlayerTransition='true';
 flushSync(update);
 const returned=document.querySelector<HTMLElement>('.tm-page-enter');if(returned)returned.dataset.tmReturned='true';
 const target=activeCover();
 if(!target||target===source){ghost.remove();restoreSource();delete root.dataset.tmPlayerTransition;return;}
 const layer=document.querySelector<HTMLElement>('.tm-player-layer[data-open=true]');
 const to=geometry(target);if(to.width<1){ghost.remove();restoreSource();delete root.dataset.tmPlayerTransition;return;}
 const reveal=layer?prepareReveal(layer):undefined;
 let move:Animation|undefined,timer:number|undefined,frame=0;
 const clean=()=>{if(cleanupActive!==clean)return;cleanupActive=undefined;if(timer!==undefined)clearTimeout(timer);cancelAnimationFrame(frame);move?.cancel();reveal?.restore();ghost.remove();restoreSource();delete root.dataset.tmPlayerTransition;window.removeEventListener('resize',clean);document.removeEventListener('visibilitychange',visibility);};
 const visibility=()=>{if(document.hidden)clean();};
 cleanupActive=clean;window.addEventListener('resize',clean,{once:true});document.addEventListener('visibilitychange',visibility);
 const box=(r:ReturnType<typeof geometry>)=>({left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',borderRadius:r.borderRadius});
 try{
  const aspectChange=Math.abs(from.width/from.height-to.width/to.height)>.08;
  if(!aspectChange){
   const sx=from.width/to.width,sy=from.height/to.height;
   Object.assign(ghost.style,box(to),{transformOrigin:'0 0',willChange:'transform',contain:'layout paint'});
   const radius=parseFloat(from.borderRadius),adjusted=Number.isFinite(radius)?(radius/Math.max(.01,sx))+'px':from.borderRadius;
   move=ghost.animate([{transform:'translate3d('+(from.left-to.left)+'px,'+(from.top-to.top)+'px,0) scale('+sx+','+sy+')',borderRadius:adjusted},{transform:'translate3d(0,0,0) scale(1,1)',borderRadius:to.borderRadius}],{duration:duration(),easing:ease,fill:'forwards'});
  }else move=ghost.animate([box(from),box(to)],{duration:duration(),easing:ease,fill:'forwards'});
  move.onfinish=clean;
  if(reveal){move.pause();move.currentTime=0;frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{if(cleanupActive!==clean)return;reveal.animation.play();move?.play();timer=window.setTimeout(clean,850);});});}else timer=window.setTimeout(clean,650);
 }catch{clean();}
}
