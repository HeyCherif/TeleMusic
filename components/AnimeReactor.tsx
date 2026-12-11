'use client';
import React,{useEffect,useRef} from 'react';
import {createReactorState,updateReactor} from '@/lib/reactor-audio';
import type {AdaptivePalette} from '@/lib/types';
type Props={palette?:AdaptivePalette;playing:boolean;staticMode:boolean;readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number};
export default React.memo(function AnimeReactor({playing,staticMode,readSpectrum,palette}:Props){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,stage=canvas?.parentElement;if(!canvas||!stage)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const bins=new Uint8Array(1024),state=createReactorState();
  const css=getComputedStyle(document.documentElement);
  const accent=palette?.accent??{r:Number(css.getPropertyValue('--accent-r'))||134,g:Number(css.getPropertyValue('--accent-g'))||180,b:Number(css.getPropertyValue('--accent-b'))||255};
  const color=(c:{r:number;g:number;b:number},a:number)=>'rgba('+[c.r,c.g,c.b].map(v=>Math.round(Math.max(0,Math.min(255,v))*.68+255*.32)).join(',')+','+a+')';
  const cool=palette?.cool??{r:117,g:154,b:248};
  const stars=Array.from({length:42},(_,i)=>({x:(i*137.508%360)/360,y:(i*79.71%100)/100,r:.5+(i%5)*.22}));
  let w=0,h=0,raf=0,last=0,phase=0,budget=16;
  const draw=(now:number)=>{
   if(!w||!h)return;
   const begin=performance.now(),dt=Math.min(.05,Math.max(.008,(now-last)/1000||.016));last=now;
   const hz=playing&&!staticMode?readSpectrum(bins):0;if(!hz)bins.fill(0);
   const {kick,mid,sub,hat}=updateReactor(state,bins,hz,dt);
   if(playing&&!staticMode)phase+=dt*(.5+mid*.65);
   stage.style.setProperty('--tm-cover-pulse',String(1+kick*.035+sub*.018));
   const cx=w*.5,cy=h*.5,r=Math.min(w,h)*.46;
   ctx.clearRect(0,0,w,h);
   const glow=ctx.createRadialGradient(cx,cy,r*.08,cx,cy,r*1.6);
   glow.addColorStop(0,color(accent,.15));glow.addColorStop(.5,color(cool,.09+mid*.13));glow.addColorStop(1,'transparent');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
   // Wide cinematic light trails. No circular phonk ring.
   for(let j=0;j<4;j++){
    const gradient=ctx.createLinearGradient(0,0,w,h);
    gradient.addColorStop(0,'transparent');gradient.addColorStop(.25,j%2?color(accent,.28):color(cool,.25));
    gradient.addColorStop(.5,'rgba(237,244,255,'+(.18+mid*.24)+')');gradient.addColorStop(.82,color(accent,.24));gradient.addColorStop(1,'transparent');
    ctx.beginPath();
    for(let i=0;i<=64;i++){
     const x=i/64*w, t=i/64;
     const spec=hz?bins[Math.min(220,5+i*3)]/255:0;
     const y=cy+(j-1.5)*r*.31 + (t-.5)*r*.65+Math.sin(t*6.28+phase+j*.8)*r*(.11+mid*.12)+Math.sin(t*19+phase*2)*r*spec*.07;
     if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.strokeStyle=gradient;ctx.lineWidth=9+mid*9;ctx.globalAlpha=.22;ctx.stroke();ctx.globalAlpha=1;ctx.lineWidth=1.5+j*.3+hat*.6;ctx.stroke();
   }
   for(const s of stars){
    const x=((s.x+phase*.018)%1)*w,y=((s.y-phase*.012)%1+1)%1*h;
    ctx.fillStyle='rgba(222,235,255,'+(.18+hat*.42)+')';ctx.beginPath();ctx.arc(x,y,s.r+hat*.55,0,Math.PI*2);ctx.fill();
   }
   if(performance.now()-begin>11)budget=32;else if(performance.now()-begin<5)budget=16;
   if(playing&&!staticMode)raf=requestAnimationFrame(tick);
  };
  const tick=(now:number)=>{if(now-last>=budget-2)draw(now);else raf=requestAnimationFrame(tick);};
  const resize=()=>{const b=canvas.getBoundingClientRect();w=b.width;h=b.height;const dpr=Math.min(window.devicePixelRatio||1,1.5,1440/Math.max(w,h,1));canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));ctx.setTransform(dpr,0,0,dpr,0,0);cancelAnimationFrame(raf);draw(performance.now());};
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  return()=>{observer.disconnect();cancelAnimationFrame(raf);stage.style.removeProperty('--tm-cover-pulse');};
 },[playing,staticMode,readSpectrum,palette]);
 return <canvas ref={ref} className="tm-reactor-canvas tm-anime-canvas" aria-hidden="true"/>;
});
