'use client';
import React,{useEffect,useRef} from 'react';
import {createReactorState,updateReactor} from '@/lib/reactor-audio';

export default React.memo(function AnimeLens({playing,staticMode,readSpectrum}:{playing:boolean;staticMode:boolean;readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el||!playing||staticMode)return;
  const bins=new Uint8Array(1024),state=createReactorState();
  let raf=0,last=0,phase=0;
  const draw=(now:number)=>{
   raf=requestAnimationFrame(draw);
   if(last&&now-last<33)return;
   const dt=last?Math.min(.1,(now-last)/1000):.033;last=now;
   const hz=readSpectrum(bins);if(!hz){bins.fill(0);}
   const s=updateReactor(state,bins,hz,dt);
   phase+=dt*(.16+s.mid*.22);
   el.style.setProperty('--lens-scale',(1+s.sub*.027+s.kick*.017).toFixed(4));
   el.style.setProperty('--lens-light',(.24+s.mid*.32+s.hat*.16).toFixed(3));
   el.style.setProperty('--lens-turn',(Math.sin(phase)*5).toFixed(2)+'deg');
  };
  raf=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(raf);el.style.removeProperty('--lens-scale');el.style.removeProperty('--lens-light');el.style.removeProperty('--lens-turn');};
 },[playing,staticMode,readSpectrum]);
 return <div ref={ref} className="tm-anime-lens" aria-hidden="true"><i/><b/></div>;
});
