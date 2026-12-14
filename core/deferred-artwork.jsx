import React,{useEffect,useRef,useState} from 'react';

// Share an observer per document. Keep the full-resolution source for all visible
// artwork; distant cards relinquish their image reference only after a grace period.
const watchers=new Map();
let observer;
function observe(el,fn){
 if(typeof IntersectionObserver==='undefined'){fn(true);return ()=>{}}
 if(!observer)observer=new IntersectionObserver(entries=>{for(const e of entries)watchers.get(e.target)?.(e.isIntersecting)},{rootMargin:'600px 180px'});
 watchers.set(el,fn);observer.observe(el);
 return ()=>{observer?.unobserve(el);watchers.delete(el);if(!watchers.size){observer?.disconnect();observer=undefined;}};
}
export default React.memo(function DeferredArtwork({src,alt='',loading='lazy',decoding='async',retain=false,...props}){
 const ref=useRef(null),[near,setNear]=useState(true);
 useEffect(()=>{
  if(retain||loading==='eager'){setNear(true);return;}
  const el=ref.current;if(!el)return;
  let timer=0;
  let settledAt=0;
  const launch=()=>{settledAt=performance.now();setNear(true);};
  window.addEventListener('tm-launch-complete',launch);
  const stop=observe(el,visible=>{
    clearTimeout(timer);
    if(visible){setNear(true);return;}
    timer=window.setTimeout(()=>{
      const root=document.documentElement;
      if(!el.isConnected||document.hidden||root.dataset.tmLaunching==='true'||root.dataset.tmSwitching==='true'||root.dataset.tmPlayerTransition==='true'||performance.now()-settledAt<2200||el.closest('.tm-library-surface[data-suspended=true],.tm-app[data-tm-hidden=true]'))return;
      const r=el.getBoundingClientRect();
      // A stale intersection observation must never evict artwork currently in view.
      if(r.width>0&&r.height>0&&r.bottom>-600&&r.top<innerHeight+600&&r.right>-180&&r.left<innerWidth+180)return;
      if(r.width>0&&r.height>0)setNear(false);
    },1800);
  });
  return ()=>{clearTimeout(timer);window.removeEventListener('tm-launch-complete',launch);stop();};
 },[retain,loading]);
 return <img {...props} ref={ref} src={near||retain||loading==='eager'?src:undefined} alt={alt} loading={loading} decoding={decoding} data-tm-artwork-parked={!near&&!retain&&loading!=='eager'?'true':'false'}/>;
});
