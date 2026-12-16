'use client';
import {useLayoutEffect,useRef} from 'react';
type Snapshot={key:string;rect:DOMRect;src:string;radius:string;fit:string};
export function useSceneHandoff(ref:React.RefObject<HTMLDivElement|null>,trackId:string,url:string,key:string,disabled:boolean){
 useDesktopArtwork(ref,trackId,url,disabled,key);
 const previous=useRef<Snapshot|null>(null);
 useLayoutEffect(()=>{
  if(document.documentElement.dataset.tmDesktop==='true')return;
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

// Keep the layers inside the player so a resize, close or rapid skip cannot
// leave a detached cover floating over the library.
type Artwork = {url:string; src:string; trackId:string};
export function useDesktopArtwork(ref:React.RefObject<HTMLElement|null>,trackId:string,url:string,disabled:boolean,scene:string) {
  const ready = useRef<Artwork|null>(null);
  useLayoutEffect(() => {
    const player = ref.current;
    const root = document.documentElement;
    if (!player || root.dataset.tmDesktop !== 'true') return;
    const old = ready.current;
    const cover = player.querySelector<HTMLElement>('.tm-immersive-cover, .tm-mini-art');
    const image = cover?.querySelector<HTMLImageElement>('img');
    const backdrop = player.querySelector<HTMLElement>('.tm-immersive-art, .tm-mini-atmosphere');
    const animate = !disabled && !document.hidden && !root.dataset.tmPlayerTransition &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let stopped = false;
    const animations:Animation[] = [];
    const layers:HTMLElement[] = [];
    const ease = 'cubic-bezier(.32,0,.22,1)';
    if (animate && old && old.trackId !== trackId && scene !== 'mini') {
      const lyrics = player.querySelector<HTMLElement>('.tm-lyrics-column:not(.hidden)');
      if (lyrics) animations.push(lyrics.animate([
        {opacity:0, transform:'translateY(9px)'}, {opacity:1, transform:'none'}
      ], {duration:380, easing:ease}));
    }
    // The full-screen visualizer owns its own artwork.
    if (!image || !cover || !url) {
      ready.current = null;
      return () => animations.forEach(a => a.cancel());
    }
    if (animate && old && old.url !== url) {
      for (const parent of [cover, backdrop]) {
        if (!parent) continue;
        const layer = document.createElement('div');
        layer.className = 'tm-previous-art';
        layer.setAttribute('aria-hidden','true');
        layer.style.backgroundImage = 'url('+JSON.stringify(old.src)+')';
        parent.appendChild(layer);
        layers.push(layer);
      }
    }
    // A slow decode must not replace the last known good cover when skipped.
    const reveal = () => {
      if (stopped) return;
      clearTimeout(timeout);
      if (image.complete && image.naturalWidth) ready.current = {trackId,url,src:image.currentSrc || image.src};
      for (const layer of layers) {
        const duration = layer.parentElement === cover ? 510 : 760;
        const fade = layer.animate([{opacity:1},{opacity:0}],{duration,easing:ease,fill:'forwards'});
        fade.onfinish = () => layer.remove();
        animations.push(fade);
      }
      if (layers.length) animations.push(image.animate([
        {transform:'scale(1.045)'},{transform:'scale(1)'}
      ],{duration:750,easing:'cubic-bezier(.18,.78,.2,1)'}));
    };
    // If a server never responds, don't show the previous song indefinitely.
    const timeout = window.setTimeout(() => layers.forEach(layer => layer.remove()), 1600);
    image.decode().then(reveal, () => {
      if (stopped) return;
      clearTimeout(timeout);
      layers.forEach(layer => layer.remove());
      if (!image.naturalWidth) {
        image.src = '/covers/unknown.svg';
        if (backdrop) backdrop.style.backgroundImage = 'none';
      }
    });
    return () => {
      stopped = true;
      clearTimeout(timeout);
      animations.forEach(a => a.cancel());
      layers.forEach(layer => layer.remove());
    };
  },[ref,trackId,url,disabled,scene]);
}
