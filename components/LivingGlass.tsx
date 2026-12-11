'use client';
import {useEffect,useRef} from 'react';

type Props={enabled:boolean;playing:boolean;readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number};
export default function LivingGlass({enabled,playing,readSpectrum}:Props){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const bins=new Uint8Array(1024);
  let frame=0,last=0,level=0;
  const reset=()=>{cancelAnimationFrame(frame);frame=0;last=0;level=0;el.style.setProperty('--tm-energy','0');};
  const tick=(now:number)=>{
   if(!enabled||!playing||document.hidden||media.matches){reset();return;}
   if(now-last>=50){
    last=now;
    const hz=readSpectrum(bins);let target=0;
    if(hz>0){
     const lo=Math.max(1,Math.ceil(35/hz)),hi=Math.min(bins.length-1,Math.floor(180/hz));
     let sum=0;for(let i=lo;i<=hi;i++)sum+=bins[i];
     if(hi>=lo)target=Math.max(0,Math.min(1,(sum/(hi-lo+1)/255-.18)/.82));
    }
    level+=(target-level)*(target>level?.42:.17);
    el.style.setProperty('--tm-energy',level.toFixed(3));
   }
   frame=requestAnimationFrame(tick);
  };
  const sync=()=>{reset();if(enabled&&playing&&!document.hidden&&!media.matches)frame=requestAnimationFrame(tick);};
  sync();document.addEventListener('visibilitychange',sync);media.addEventListener('change',sync);
  return()=>{reset();document.removeEventListener('visibilitychange',sync);media.removeEventListener('change',sync);};
 },[enabled,playing,readSpectrum]);
 return <div ref={ref} className="tm-living-glass" aria-hidden="true" data-enabled={enabled?'true':'false'} data-playing={enabled&&playing?'true':'false'}/>;
}
