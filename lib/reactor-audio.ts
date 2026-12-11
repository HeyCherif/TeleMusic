export type ReactorState={slow:number;last:number;kick:number;sub:number;mid:number;high:number;hat:number;clock:number;lastImpact:number;flux:number;beatCount:number;previousSub:number;previousBass:number;armed:boolean;impact:number;drive:number};
export const createReactorState=():ReactorState=>({slow:0,last:0,kick:0,sub:0,mid:0,high:0,hat:0,clock:0,lastImpact:-10,flux:0,beatCount:0,previousSub:0,previousBass:0,armed:true,impact:0,drive:0});
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(value:number,target:number,dt:number,attack:number,release:number)=>value+(target-value)*(1-Math.exp(-dt*(target>value?attack:release)));
function band(bins:Uint8Array,hz:number,lo:number,hi:number){
 if(!hz)return 0;
 const a=Math.max(1,Math.ceil(lo/hz)),b=Math.min(bins.length-1,Math.floor(hi/hz));
 let sum=0,peak=0;for(let i=a;i<=b;i++){const x=bins[i]/255;sum+=x*x;peak=Math.max(peak,x);}
 return b>=a?Math.sqrt(sum/(b-a+1))*.65+peak*.35:0;
}
export function updateReactor(s:ReactorState,bins:Uint8Array,hz:number,dt:number){
 dt=Math.max(.001,Math.min(.1,dt));s.clock+=dt;
 const sub=band(bins,hz,25,85),bass=band(bins,hz,85,180),mid=band(bins,hz,210,1800),high=band(bins,hz,2500,10000);
 const low=sub*.72+bass*.28;
 const flux=.72*Math.max(0,sub-s.previousSub)+.28*Math.max(0,bass-s.previousBass);
 // Spectrum levels are logarithmic. A curved response preserves small kicks without making every note a full-size impact.
 const strength=Math.pow(clamp((low-.12)/.88),1.65);
 const transient=clamp((flux-.006)*3.7+Math.max(0,low-s.slow-.035)*.8);
 const impulse=strength*transient*clamp(.35+.85*sub/(mid+.20));
 s.impact=Math.max(s.impact*Math.exp(-dt*14),impulse);
 s.kick=ease(s.kick,s.impact,dt,48,15);
 // These events steer the direction only. The displacement is continuous, not gated by this threshold.
 if(flux<.018)s.armed=true;
 if(hz&&s.armed&&flux>.035&&impulse>.12&&s.clock-s.lastImpact>.115){s.beatCount++;s.lastImpact=s.clock;s.armed=false;}
 s.slow=ease(s.slow,low,dt,4.5,4.5);s.flux=ease(s.flux,flux,dt,3,3);
 s.sub=ease(s.sub,strength,dt,22,7);
 s.mid=ease(s.mid,Math.pow(clamp((mid-.17)/.83),2),dt,16,9);
 s.hat=ease(s.hat,Math.pow(clamp((high-.20)/.80),2),dt,22,12);
 s.drive=ease(s.drive,clamp(s.sub*.65+s.mid*.22+s.hat*.08+s.kick*.35),dt,18,7);
 s.last=low;s.previousSub=sub;s.previousBass=bass;s.high=high;
 if(!hz){s.kick=s.impact=s.sub=s.mid=s.hat=s.drive=0;}
 for(const key of ['kick','impact','sub','mid','hat','drive'] as const)if(s[key]<.001)s[key]=0;
 return s;
}
