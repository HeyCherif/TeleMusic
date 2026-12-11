'use client';
import React,{useEffect,useRef} from 'react';
import {createReactorState,updateReactor} from '@/lib/reactor-audio';
import type {VisualizerProfile} from '@/lib/visualizer-profile';
type Props={profile:VisualizerProfile;playing:boolean;staticMode:boolean;readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number};
export default React.memo(function FunkReactor({profile,playing,staticMode,readSpectrum}:Props){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,stage=canvas?.parentElement;if(!canvas||!stage)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const bins=new Uint8Array(1024),state=createReactorState(),N=128;
  const points=new Float32Array(N),angles=Array.from({length:N},(_,i)=>i/N*Math.PI*2);
  const particles=Array.from({length:44},(_,i)=>({a:i*2.399963,r:(i*73.37%100)/100,v:.35+(i%7)*.12}));
  const rgb=profile==='brazilian-funk'?'248,80,119':'172,128,255';
  let raf=0,w=0,h=0,last=0,phase=0,shock=1,previousKick=0,base=0,frameBudget=16;
  const draw=(now:number)=>{
   if(!w||!h)return;
   const started=performance.now(),dt=Math.min(.05,Math.max(.008,(now-last)/1000||.016));last=now;
   const hz=playing&&!staticMode?readSpectrum(bins):0;if(!hz)bins.fill(0);
   const {kick,sub,mid,hat}=updateReactor(state,bins,hz,dt);
   if(hz&&playing){phase+=dt*(.22+kick*.6);if(kick>.50&&kick-previousKick>.12)shock=0;}
   shock=Math.min(1,shock+dt*2.6);previousKick=kick;
   stage.style.setProperty('--tm-hit',String(kick));stage.style.setProperty('--tm-cover-pulse',String(1+kick*.105+sub*.035));
   const cx=w/2,cy=h/2,r=base,short=Math.min(w,h);
   ctx.clearRect(0,0,w,h);
   const haze=ctx.createRadialGradient(cx,cy,r*.2,cx,cy,short*.59);
   haze.addColorStop(0,'rgba('+rgb+',.035)');haze.addColorStop(.48,'rgba('+rgb+','+(.15+kick*.17)+')');haze.addColorStop(1,'transparent');
   ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
   // Soft angular reflections, plus directional streaks driven by treble.
   ctx.save();ctx.translate(cx,cy);ctx.rotate(-.30+phase*.08);
   for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-r*2.6,-r*.45+i*r*.72);ctx.lineTo(r*1.8,-r*1.4+i*r*.72);ctx.lineTo(r*2.6,-r*.76+i*r*.72);ctx.lineTo(-r*2.1,r*.16+i*r*.72);ctx.closePath();ctx.fillStyle='rgba('+rgb+','+(.025+kick*.018)+')';ctx.fill();}
   ctx.restore();
   for(const p of particles){const a=p.a+phase*.1,dist=r*(1.15+((p.r+phase*p.v*.24)%1)*2.5),x=cx+Math.cos(a)*dist,y=cy+Math.sin(a)*dist;
    ctx.strokeStyle='rgba('+rgb+','+(.12+hat*.52+kick*.14)+')';ctx.lineWidth=p.v*1.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(a)*(8+hat*27),y-Math.sin(a)*(8+hat*27));ctx.stroke();}
   if(shock<1){ctx.beginPath();ctx.arc(cx,cy,r*(1.10+shock*.95),0,Math.PI*2);ctx.strokeStyle='rgba('+rgb+','+((1-shock)*.36)+')';ctx.lineWidth=1.5;ctx.stroke();}
   for(let i=0;i<N;i++){
    const a=angles[i],j=Math.min(i,N-i)/(N/2),freq=60*Math.pow(100,j),bin=Math.min(bins.length-1,Math.max(1,Math.round(freq/(hz||23))));
    const spec=hz?Math.max(0,(bins[bin]/255-.15)/.85):0;
    const lobes=.5+.5*Math.cos(a*5+phase),detail=.5+.5*Math.sin(a*11-phase*2);
    const target=r*(1+.025*Math.cos(a*5)+kick*(.075+.26*lobes)+sub*.065+spec*(.04+.15*detail)+mid*.035);
    points[i]=points[i]?points[i]+(target-points[i])*(target>points[i]?.75:.40):target;
   }
   function outline(scale:number){
    ctx!.beginPath();for(let i=0;i<N;i++){const a=angles[i],b=angles[(i+1)%N],ra=points[i]*scale,rb=points[(i+1)%N]*scale;const x=cx+Math.cos(a)*ra,y=cy+Math.sin(a)*ra,nx=cx+Math.cos(b)*rb,ny=cy+Math.sin(b)*rb;if(i===0)ctx!.moveTo((x+cx+Math.cos(angles[N-1])*points[N-1]*scale)/2,(y+cy+Math.sin(angles[N-1])*points[N-1]*scale)/2);ctx!.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2);}ctx!.closePath();
   }
   ctx.lineJoin='round';
   outline(1.025);ctx.strokeStyle='rgba('+rgb+','+(.18+kick*.22)+')';ctx.lineWidth=13+kick*11;ctx.stroke();
   outline(.985);ctx.strokeStyle='rgba('+rgb+',.26)';ctx.lineWidth=7;ctx.stroke();
   const glass=ctx.createLinearGradient(cx-r,cy-r,cx+r,cy+r);
   glass.addColorStop(0,'rgba(255,255,255,.98)');glass.addColorStop(.23,'rgba('+rgb+',.85)');glass.addColorStop(.39,'rgba(255,255,255,.96)');glass.addColorStop(.58,'rgba('+rgb+',.38)');glass.addColorStop(.78,'rgba(255,255,255,.96)');glass.addColorStop(1,'rgba('+rgb+',.92)');
   outline(1);ctx.strokeStyle=glass;ctx.lineWidth=3.2+kick*3.6;ctx.stroke();
   outline(.935);ctx.strokeStyle='rgba(255,255,255,.26)';ctx.lineWidth=1.1;ctx.stroke();
   // Fine spectrum tips, not a second generic equalizer.
   for(let i=0;i<N;i+=4){const a=angles[i],b=points[i],spec=hz?bins[Math.min(255,2+i*2)]/255:0,len=spec*(5+hat*16);if(len<2)continue;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*(b+6),cy+Math.sin(a)*(b+6));ctx.lineTo(cx+Math.cos(a)*(b+6+len),cy+Math.sin(a)*(b+6+len));ctx.strokeStyle='rgba(255,255,255,'+(.18+spec*.45)+')';ctx.lineWidth=1.2;ctx.stroke();}
   if(performance.now()-started>11)frameBudget=32;else if(frameBudget===32&&performance.now()-started<5)frameBudget=16;
   if(playing&&!staticMode)raf=requestAnimationFrame(tick);
  };
  const tick=(now:number)=>{if(now-last>=frameBudget-2)draw(now);else raf=requestAnimationFrame(tick);};
  const resize=()=>{const b=canvas.getBoundingClientRect();w=b.width;h=b.height;const cover=stage.querySelector<HTMLElement>('[data-tm-shared-cover]');base=Math.min(Math.min(w,h)*.29,(cover?.offsetWidth||Math.min(w,h)*.37)*.72);points.fill(0);const dpr=Math.min(window.devicePixelRatio||1,1.5,1440/Math.max(w,h,1));canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));ctx.setTransform(dpr,0,0,dpr,0,0);cancelAnimationFrame(raf);draw(performance.now());};
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  return()=>{observer.disconnect();cancelAnimationFrame(raf);stage.style.removeProperty('--tm-hit');stage.style.removeProperty('--tm-cover-pulse');};
 },[profile,playing,staticMode,readSpectrum]);
 return <canvas className="tm-reactor-canvas" ref={ref} aria-hidden="true"/>;
});
