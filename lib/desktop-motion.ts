import {flushSync} from 'react-dom';

let pending:ViewTransition|undefined;
let navigationId=0;
type SharedCover={from:HTMLElement|null;to:()=>HTMLElement|null};
let releaseCover:(()=>void)|undefined;

// Only the scrollable view changes. Audio, the title bar and the dock stay live.
export function changeDesktopPage(update:()=>void, immediate=false, cover?:SharedCover) {
  const id=++navigationId;
  const root=document.documentElement;
  pending?.skipTransition();
  releaseCover?.();
  pending=undefined;
  delete root.dataset.tmSwitching;
  const canAnimate=root.dataset.tmDesktop==='true' && !immediate &&
    !document.hidden && root.dataset.tmLaunching!=='true' && root.dataset.ecoMode!=='true' &&
    root.dataset.tmMotion!=='off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!canAnimate || !document.startViewTransition){
    update();
    return;
  }
  root.dataset.tmSwitching='true';
  const source=cover?.from;
  const shared=source&&source.isConnected&&root.dataset.tmMotion==='full'&&source.getBoundingClientRect().width>0;
  let target:HTMLElement|null=null;
  if(shared){
    root.dataset.tmCoverFlight='true';
    source.style.viewTransitionName='tm-record-art';
    releaseCover=()=>{
      source.style.removeProperty('view-transition-name');
      target?.style.removeProperty('view-transition-name');
      delete root.dataset.tmCoverFlight;
      releaseCover=undefined;
    };
  }
  let committed=false;
  const commit=()=>{
    if(committed || id!==navigationId)return;
    committed=true;
    flushSync(update);
    if(shared){
      source.style.removeProperty('view-transition-name');
      target=cover?.to()??null;
      if(target?.isConnected&&target.getBoundingClientRect().width)
        target.style.viewTransitionName='tm-record-art';
    }
  };
  const clean=()=>{
    if(id!==navigationId)return;
    pending=undefined;
    releaseCover?.();
    delete root.dataset.tmSwitching;
  };
  try{
    const transition=document.startViewTransition(commit);
    pending=transition;
    transition.ready.catch(()=>{}); // A newer click may supersede this capture.
    transition.finished.then(clean,clean);
  }catch{
    commit();
    clean();
  }
}

// Keep the indicator aligned when the sidebar changes height or language.
export function alignDesktopNav(){
  if(document.documentElement.dataset.tmDesktop!=='true')return;
  const aside=document.querySelector<HTMLElement>('.tm-library-surface > .hidden > aside');
  if(!aside)return;
  const align=()=>{
    const selected=aside.querySelector<HTMLElement>('[aria-current="page"]');
    if(!selected || !aside.offsetWidth){
      aside.removeAttribute('data-indicator');
      return;
    }
    const top=selected.getBoundingClientRect().top-aside.getBoundingClientRect().top;
    aside.style.setProperty('--tm-indicator-y',(top+selected.offsetHeight/2-9)+'px');
    aside.dataset.indicator='true';
  };
  align();
  const observer=new ResizeObserver(align);
  observer.observe(aside);
  return ()=>observer.disconnect();
}

