'use client';
import React,{useEffect,useRef} from 'react';
import {createReactorState,updateReactor} from '@/lib/reactor-audio';
import {LIQUID_VERTEX,LIQUID_FRAGMENT} from '@/lib/liquid-bass-shader';
import type {VisualizerProfile} from '@/lib/visualizer-profile';
type Props={profile:VisualizerProfile;playing:boolean;staticMode:boolean;readSpectrum:(bins:Uint8Array<ArrayBuffer>,transient?:boolean,rhythm?:Float32Array)=>number};
type RGB=[number,number,number];
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
function palette():{accent:RGB;deep:RGB}{
 const cs=getComputedStyle(document.documentElement);
 const read=(prefix:string,fallback:RGB):RGB=>['r','g','b'].map((v,i)=>{const raw=cs.getPropertyValue(prefix+v).trim();const n=Number(raw);return raw&&Number.isFinite(n)?clamp(n/255):fallback[i]}) as RGB;
 return {accent:read('--accent-',[.65,.73,.9]),deep:read('--accent-deep-',[.25,.3,.42])};
}
export default React.memo(function FunkReactor({playing,staticMode,readSpectrum}:Props){
 const gpuRef=useRef<HTMLCanvasElement>(null),cpuRef=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const gpu=gpuRef.current,cpu=cpuRef.current,stage=gpu?.parentElement;if(!gpu||!cpu||!stage)return;
  const ctx=cpu.getContext('2d');if(!ctx)return;
  let gl:WebGLRenderingContext|null=null,program:WebGLProgram|null=null,buffer:WebGLBuffer|null=null;
  const uniforms:Record<string,WebGLUniformLocation|null>={};let shaders:WebGLShader[]=[];
  let w=0,h=0,scale=1,cx=0,cy=0,r=0,raf=0,last=0,phase=0,energy=0,lastPalette=0,lastStats=0,beatPhase=0,axisTarget=0,previousKick=0,lastBeat=0,beatCount=0;
  const bins=new Uint8Array(1024),rhythm=new Float32Array(7),state=createReactorState(),bands=new Float32Array(4),target=palette(),current={accent:[...target.accent] as RGB,deep:[...target.deep] as RGB};
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const dynamic=()=>playing&&!staticMode&&!motion.matches&&!document.hidden;
  const mode=()=>{gpu.style.display=gl&&program?'block':'none';cpu.style.display=gl&&program?'none':'block';stage.dataset.tmReactorBackend=gl&&program?'webgl':'canvas2d';};
  const dispose=()=>{if(gl){for(const shader of shaders)gl.deleteShader(shader);if(program)gl.deleteProgram(program);if(buffer)gl.deleteBuffer(buffer);}program=null;buffer=null;shaders=[];};
  const init=()=>{
   try{
    gl=gpu.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:false});
    if(!gl)throw Error('WebGL unavailable');
    const g=gl;
    const compile=(type:number,source:string)=>{const s=g.createShader(type);if(!s)throw Error('shader');shaders.push(s);g.shaderSource(s,source);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s)||'compile');return s;};
    const vs=compile(g.VERTEX_SHADER,LIQUID_VERTEX),fs=compile(g.FRAGMENT_SHADER,LIQUID_FRAGMENT);
    program=g.createProgram();if(!program)throw Error('program');
    g.attachShader(program,vs);g.attachShader(program,fs);g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program)||'link');
    g.useProgram(program);buffer=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buffer);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);
    const loc=g.getAttribLocation(program,'aPosition');g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,2,g.FLOAT,false,0,0);
    for(const key of ['uSize','uCenter','uRadius','uTime','uKick','uSub','uMid','uHat','uEnergy','uBeatPhase','uAccent','uDeep','uBands'])uniforms[key]=g.getUniformLocation(program,key);
   }catch(e){console.warn('Liquid Bass fallback',e);dispose();gl=null;}
   mode();
  };
  const resize=()=>{
   const box=stage.getBoundingClientRect(),cover=stage.querySelector<HTMLElement>('[data-tm-shared-cover]')?.getBoundingClientRect();
   w=box.width;h=box.height;if(!w||!h)return;
   cx=cover?cover.left+cover.width/2-box.left:w*.5;cy=cover?cover.top+cover.height/2-box.top:h*.47;
   r=Math.max(1,Math.min(Math.min(w,h)*.43,(cover?.width||Math.min(w,h)*.45)*.78));
   scale=Math.min(devicePixelRatio||1,1.25,1100/Math.max(w,h,1));
   const activeCanvas=gl&&program&&!gl.isContextLost()?gpu:cpu;
   for(const c of [gpu,cpu]){const cw=c===activeCanvas?Math.max(1,Math.round(w*scale)):1,ch=c===activeCanvas?Math.max(1,Math.round(h*scale)):1;if(c.width!==cw)c.width=cw;if(c.height!==ch)c.height=ch;}
   ctx.setTransform(scale,0,0,scale,0,0);if(gl)gl.viewport(0,0,gpu.width,gpu.height);
  };
  const sampleBand=(hz:number,lo:number,hi:number)=>{if(!hz)return 0;let sum=0,n=0;for(let i=Math.max(1,Math.ceil(lo/hz));i<=Math.min(bins.length-1,Math.floor(hi/hz));i++){sum+=bins[i]/255;n++;}return n?clamp((sum/n-.14)/.86):0;};
  const fallback=()=>{
   const rgb=current.accent.map(v=>Math.round(v*255)).join(','),color=(a:number)=>'rgba('+rgb+','+a+')';
   ctx.clearRect(0,0,w,h);const haze=ctx.createRadialGradient(cx,cy,r*.45,cx,cy,r*1.8);haze.addColorStop(0,color(0));haze.addColorStop(.55,color(.11+state.kick*.10));haze.addColorStop(1,color(0));ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
   for(let layer=0;layer<3;layer++){
    ctx.beginPath();for(let i=0;i<=100;i++){const x=w*i/100,p=(x-cx)/r,base=layer===0?-r:layer===1?r:r*1.4,y=cy+base+Math.sin(p*1.45+phase*(layer===1?-.5:.65)+layer)*r*.36+Math.sin(p*2.65-phase*.63)*r*.19;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
    const grad=ctx.createLinearGradient(0,0,w,0);grad.addColorStop(0,color(0));grad.addColorStop(.22,color(.12));grad.addColorStop(.5,color(.05));grad.addColorStop(.78,color(.12));grad.addColorStop(1,color(0));ctx.strokeStyle=grad;ctx.lineWidth=22+state.kick*18;ctx.lineCap='round';ctx.stroke();ctx.lineWidth=3;ctx.strokeStyle=color(.15);ctx.stroke();
   }
   const points=Array.from({length:129},(_,i)=>{const a=i/128*Math.PI*2,top=Math.pow(Math.max(0,Math.cos(2*(a-beatPhase))),4),detail=bands[0]*Math.sin(a*4+phase*.6)+bands[1]*Math.sin(a*6-phase)+bands[2]*Math.sin(a*9+phase*1.3)+bands[3]*Math.sin(a*13-phase*1.6),radius=r*Math.max(.92,1+.055*Math.sin(a*3)+.035*Math.sin(a*5)+state.sub*.075+energy*(.035*Math.sin(a*3+phase*.8)+.025*Math.sin(a*7-phase*1.2))+state.kick*(.06+.68*top)+.065*energy*detail);return {x:cx+Math.cos(a)*radius,y:cy+Math.sin(a)*radius,a};});
   ctx.lineJoin='round';ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.strokeStyle=color(.18);ctx.lineWidth=13;ctx.stroke();
   for(let i=0;i<128;i++){const p=points[i],q=points[i+1];ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);const shine=.55+.45*Math.pow(.5+.5*Math.sin(p.a*3-phase*.6),2);ctx.strokeStyle='rgba('+current.accent.map(v=>Math.round((v+(1-v)*shine*.7)*255)).join(',')+',.86)';ctx.lineWidth=2+Math.pow(.5+.5*Math.sin(p.a*4+phase*1.5),3)*(2+state.kick*7);ctx.stroke();}
  };
  const draw=(now:number)=>{
   if(!w||!h)return;
   const dt=last?Math.min(.08,Math.max(.008,(now-last)/1000)):.016;last=now;
   const running=dynamic(),hz=running?readSpectrum(bins,true,rhythm):0;if(!hz){bins.fill(0);rhythm.fill(0);}
   if(rhythm[6]){const smooth=(v:number,t:number)=>v+(t-v)*(1-Math.exp(-dt*55));state.kick=smooth(state.kick,rhythm[0]);state.sub=smooth(state.sub,rhythm[1]);state.mid=smooth(state.mid,rhythm[2]);state.hat=smooth(state.hat,rhythm[3]);state.drive=smooth(state.drive,rhythm[4]);state.beatCount=rhythm[5];}else updateReactor(state,bins,hz,dt);energy=state.drive;stage.dataset.tmReactorAnalysis=rhythm[6]?"audio-worklet":"spectrum-fallback";
   if(hz){if(state.beatCount!==beatCount){if(state.beatCount>beatCount)axisTarget+=Math.PI*.5;beatCount=state.beatCount;}beatPhase+=(axisTarget-beatPhase)*(1-Math.exp(-dt*9));phase=(phase+dt*(state.drive*.85+state.kick*1.8))%600;}else{state.kick=0;energy=0;}
   previousKick=state.kick;
   stage.style.setProperty("--tm-funk-pulse",String(1+state.kick*.025+state.sub*.003));
   stage.style.setProperty("--tm-funk-glow",String(.10+state.kick*.22+state.sub*.06));
   const ranges=[[45,120],[120,260],[260,900],[900,4000]];
   for(let i=0;i<4;i++){const v=sampleBand(hz,ranges[i][0],ranges[i][1])*(i<2?state.drive:state.mid*.15);bands[i]+=(v-bands[i])*(1-Math.exp(-dt*(v>bands[i]?17:7)));}
   if(now-lastPalette>200||!running){const next=palette();target.accent=next.accent;target.deep=next.deep;lastPalette=now;}
   for(const k of ['accent','deep'] as const)for(let i=0;i<3;i++)current[k][i]+=(target[k][i]-current[k][i])*(running?1-Math.exp(-dt*6):1);
   if(gl&&program&&!gl.isContextLost()){
    const g=gl;g.uniform2f(uniforms.uSize,gpu.width,gpu.height);g.uniform2f(uniforms.uCenter,cx*scale,cy*scale);g.uniform1f(uniforms.uRadius,r*scale);g.uniform1f(uniforms.uTime,phase);g.uniform1f(uniforms.uKick,state.kick);g.uniform1f(uniforms.uSub,state.sub);g.uniform1f(uniforms.uMid,state.mid);g.uniform1f(uniforms.uHat,state.hat);g.uniform1f(uniforms.uEnergy,energy);g.uniform1f(uniforms.uBeatPhase,beatPhase%Math.PI);g.uniform3fv(uniforms.uAccent,current.accent);g.uniform3fv(uniforms.uDeep,current.deep);g.uniform4fv(uniforms.uBands,bands);g.drawArrays(g.TRIANGLE_STRIP,0,4);
   }else fallback();
   if(now-lastStats>45||!running){stage.dataset.tmReactorColor=current.accent.map(v=>Math.round(v*255)).join(',');stage.dataset.tmReactorEnergy=energy.toFixed(3);stage.dataset.tmReactorKick=state.kick.toFixed(3);stage.dataset.tmReactorBeats=String(beatCount);stage.dataset.tmReactorAxis=(beatPhase%Math.PI).toFixed(3);lastStats=now;}
   if(running)raf=requestAnimationFrame(tick);
  };
  const tick=(t:number)=>{if(t-last>=12)draw(t);else raf=requestAnimationFrame(tick);};
  const refresh=()=>{cancelAnimationFrame(raf);resize();draw(performance.now());};
  const onLost=(e:Event)=>{e.preventDefault();program=null;mode();refresh();};
  const onRestored=()=>{dispose();init();refresh();};
  init();
  const observer=new ResizeObserver(refresh);observer.observe(stage);const cover=stage.querySelector('[data-tm-shared-cover]');if(cover)observer.observe(cover);
  const mutation=new MutationObserver(()=>{if(!dynamic())refresh();});mutation.observe(document.documentElement,{attributes:true,attributeFilter:['style','data-tm-theme']});
  const onVisibility=()=>{cancelAnimationFrame(raf);if(!document.hidden)refresh();};document.addEventListener('visibilitychange',onVisibility);motion.addEventListener('change',onVisibility);
  gpu.addEventListener('webglcontextlost',onLost);gpu.addEventListener('webglcontextrestored',onRestored);refresh();
  return()=>{cancelAnimationFrame(raf);observer.disconnect();mutation.disconnect();document.removeEventListener('visibilitychange',onVisibility);motion.removeEventListener('change',onVisibility);gpu.removeEventListener('webglcontextlost',onLost);gpu.removeEventListener('webglcontextrestored',onRestored);dispose();gpu.width=gpu.height=1;cpu.width=cpu.height=1;delete stage.dataset.tmReactorBackend;delete stage.dataset.tmReactorAnalysis;delete stage.dataset.tmReactorColor;delete stage.dataset.tmReactorEnergy;delete stage.dataset.tmReactorKick;delete stage.dataset.tmReactorBeats;delete stage.dataset.tmReactorAxis;stage.style.removeProperty("--tm-funk-pulse");stage.style.removeProperty("--tm-funk-glow");};
 },[playing,staticMode,readSpectrum]);
 return <><canvas ref={gpuRef} className="tm-reactor-canvas tm-liquid-bass" aria-hidden="true"/><canvas ref={cpuRef} className="tm-reactor-canvas tm-liquid-bass tm-liquid-fallback" aria-hidden="true" style={{display:'none'}}/></>;
});
