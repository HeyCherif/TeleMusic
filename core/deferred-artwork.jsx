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
  const stop=observe(el,visible=>{clearTimeout(timer);if(visible)setNear(true);else timer=window.setTimeout(()=>{if(!el.closest('.tm-library-surface[data-suspended=true]'))setNear(false);},1200);});
  return ()=>{clearTimeout(timer);stop();};
 },[retain,loading]);
 return <img {...props} ref={ref} src={near||retain||loading==='eager'?src:undefined} alt={alt} loading={loading} decoding={decoding} data-tm-artwork-parked={!near&&!retain&&loading!=='eager'?'true':'false'}/>;
});
