'use client';
import React,{useEffect,useRef} from 'react';
import {createReactorState,updateReactor} from '@/lib/reactor-audio';

export default React.memo(function AnimeLens({playing,staticMode,readSpectrum}:{playing:boolean;staticMode:boolean;readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current;if(!canvas)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const bins=new Uint8Array(1024),state=createReactorState(),smooth=new Float32Array(48);
  let w=0,h=0,raf=0,last=0,phase=0;
  const draw=(now:number)=>{
   if(!w||!h)return;
   const dt=last?Math.min(.08,(now-last)/1000):.016;last=now;
   const hz=playing&&!staticMode?readSpectrum(bins):0;
   if(!hz)bins.fill(0);
   const {mid,hat,sub}=updateReactor(state,bins,hz,dt);
   if(hz)phase+=dt*.55;
   const cs=getComputedStyle(canvas),rgb=['--accent-r','--accent-g','--accent-b'].map((k,i)=>Number(cs.getPropertyValue(k))||[155,185,235][i]).join(',');
   ctx.clearRect(0,0,w,h);
   const y=h*.46,amp=Math.min(24,h*.42),edge=Math.max(8,w*.045);
   const glow=ctx.createRadialGradient(w*.5,y,0,w*.5,y,w*.5);
   glow.addColorStop(0,'rgba('+rgb+','+(.08+mid*.11)+')');glow.addColorStop(1,'transparent');
   ctx.fillStyle=glow;ctx.fillRect(0,y-h*.22,w,h*.44);
   for(let i=0;i<smooth.length;i++){
    const freq=100*Math.pow(40,i/(smooth.length-1));
    const idx=Math.min(bins.length-1,Math.max(1,Math.round(freq/(hz||23))));
    const v=hz?Math.max(0,(bins[idx]/255-.16)/.84):0;
    smooth[i]+=(v-smooth[i])*(v>smooth[i]?.28:.10);
   }
   for(let i=0;i<64;i++){const p=(i+.5)/64,idx=Math.min(47,Math.floor(Math.abs(p-.5)*94)),envelope=Math.sin(Math.PI*p)**.7,value=smooth[idx];const len=(2+value*amp*1.5)*envelope;const x=edge+p*(w-edge*2);ctx.lineWidth=1.5;ctx.strokeStyle="rgba("+rgb+","+(.12+value*.45)+")";ctx.beginPath();ctx.moveTo(x,y-len);ctx.lineTo(x,y+len);ctx.stroke();}
   const stroke=ctx.createLinearGradient(edge,0,w-edge,0);
   stroke.addColorStop(0,'transparent');stroke.addColorStop(.18,'rgba('+rgb+',.48)');stroke.addColorStop(.5,'rgba(245,248,255,.85)');stroke.addColorStop(.82,'rgba('+rgb+',.48)');stroke.addColorStop(1,'transparent');
   for(let layer=0;layer<2;layer++){
    ctx.beginPath();
    for(let i=0;i<=96;i++){
     const p=i/96,x=edge+p*(w-edge*2),envelope=Math.sin(Math.PI*p)**1.2;
     const s=smooth[Math.min(47,Math.floor(Math.abs(p-.5)*94))];
     const yy=y+(layer?8:0)+Math.sin(p*12+phase+layer*.8)*amp*(.07+s*.8+sub*.14)*envelope;
     if(i===0)ctx.moveTo(x,yy);else ctx.lineTo(x,yy);
    }
    ctx.strokeStyle=stroke;ctx.globalAlpha=layer?.30:Math.min(1,.66+hat*.30);ctx.lineWidth=layer?1.2:2;ctx.stroke();
   }
   ctx.globalAlpha=1;
   if(playing&&!staticMode&&!document.hidden)raf=requestAnimationFrame(tick);
  };
  const tick=(t:number)=>{if(t-last>=25)draw(t);else raf=requestAnimationFrame(tick)};
  const resize=()=>{const r=canvas.getBoundingClientRect();w=r.width;h=r.height;const dpr=Math.min(devicePixelRatio||1,1.5,1200/Math.max(1,w));canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));ctx.setTransform(dpr,0,0,dpr,0,0);cancelAnimationFrame(raf);draw(performance.now());};
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  const visibility=()=>{cancelAnimationFrame(raf);if(!document.hidden)draw(performance.now());};document.addEventListener('visibilitychange',visibility);
  return()=>{observer.disconnect();cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);canvas.width=canvas.height=1;};
 },[playing,staticMode,readSpectrum]);
 return <canvas ref={ref} className="tm-anime-spectrum" aria-hidden="true"/>;
});
