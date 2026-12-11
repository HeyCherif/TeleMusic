export type ReactorState={slow:number;last:number;kick:number;sub:number;mid:number;high:number;hat:number};
export const createReactorState=():ReactorState=>({slow:0,last:0,kick:0,sub:0,mid:0,high:0,hat:0});
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
function band(bins:Uint8Array,hz:number,lo:number,hi:number){
 if(!hz)return 0;
 const a=Math.max(1,Math.ceil(lo/hz)),b=Math.min(bins.length-1,Math.floor(hi/hz));
 let sum=0,peak=0;for(let i=a;i<=b;i++){const x=bins[i]/255;sum+=x*x;peak=Math.max(peak,x);}
 return b>=a?Math.sqrt(sum/(b-a+1))*.65+peak*.35:0;
}
export function updateReactor(s:ReactorState,bins:Uint8Array,hz:number,dt:number){
 const sub=band(bins,hz,25,85),bass=band(bins,hz,85,210),mid=band(bins,hz,210,1800),high=band(bins,hz,2500,10000);
 const low=sub*.65+bass*.35;
 const rise=Math.max(0,low-s.last),onset=Math.max(0,low-s.slow-.045);
 s.slow+=(low-s.slow)*(1-Math.exp(-dt*2.5));s.last=low;
 s.kick=Math.max(s.kick*Math.exp(-dt*12),clamp(rise*3.8+onset*2.1));
 s.sub=Math.max(s.sub*Math.exp(-dt*10),clamp((sub-.14)*1.3));
 s.mid=Math.max(s.mid*Math.exp(-dt*12),clamp((mid-.16)*1.25));
 s.hat=Math.max(s.hat*Math.exp(-dt*18),clamp((high-s.high)*3.2));
 s.high=high;
 return s;
}
