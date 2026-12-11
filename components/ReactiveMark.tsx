'use client';
import React,{useEffect,useRef} from 'react';
export default React.memo(function ReactiveMark({playing,enabled,readSpectrum}:{playing:boolean;enabled:boolean;readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number}){
 const ref=useRef<SVGSVGElement>(null);
 useEffect(()=>{
  const svg=ref.current;if(!svg)return;const bars=[...svg.querySelectorAll('rect')],bins=new Uint8Array(1024),base=[.35,.66,1,.66,.35],levels=[...base];let frame=0,last=0;
  const media=matchMedia('(prefers-reduced-motion: reduce)');const draw=()=>bars.forEach((b,i)=>b.style.transform='scaleY('+levels[i].toFixed(3)+')');
  const reset=()=>{cancelAnimationFrame(frame);frame=0;last=0;levels.splice(0,5,...base);draw();svg.dataset.reactive='false';};
  const tick=(now:number)=>{if(!playing||!enabled||document.hidden||media.matches){reset();return;}if(now-last>=40){last=now;const hz=readSpectrum(bins);const ranges=[[45,110],[110,260],[260,850],[850,2600],[2600,6500]];for(let i=0;i<5;i++){let sum=0,n=0;if(hz>0)for(let k=Math.max(1,Math.ceil(ranges[i][0]/hz));k<=Math.min(bins.length-1,Math.floor(ranges[i][1]/hz));k++){sum+=bins[k];n++;}const v=n?sum/n/255:0;const target=.23+Math.min(1,v*1.25)*.77;levels[i]+=(target-levels[i])*(target>levels[i]?.58:.25);}draw();svg.dataset.reactive='true';}frame=requestAnimationFrame(tick);};
  const sync=()=>{reset();if(playing&&enabled&&!document.hidden&&!media.matches)frame=requestAnimationFrame(tick);};sync();document.addEventListener('visibilitychange',sync);media.addEventListener('change',sync);return()=>{reset();document.removeEventListener('visibilitychange',sync);media.removeEventListener('change',sync);};
 },[playing,enabled,readSpectrum]);
 return <svg ref={ref} className="tm-reactive-mark" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">{[4,8,12,16,20].map((x,i)=><rect key={x} x={x-1} y="3" width="2" height="18" rx="1" style={{transformBox:'fill-box',transformOrigin:'center',transform:'scaleY('+[.35,.66,1,.66,.35][i]+')'}}/>)}</svg>;
});
