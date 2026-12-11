import type {Track,RepeatMode} from './types';
export function nextLocalTrack(queue:Track[],currentId:string,repeat:RepeatMode,shuffle:boolean){
 if(shuffle||repeat==='one'||queue.length<2)return null;
 const i=queue.findIndex(t=>t.id===currentId);
 if(i<0||(i===queue.length-1&&repeat!=='all'))return null;
 const next=queue[(i+1)%queue.length];
 return next.source==='local'&&!next.isDemo&&next.id!==currentId?next:null;
}
export function fadeDuration(requested:number,remaining:number,nextDuration:number){
 if(!Number.isFinite(remaining)||!Number.isFinite(nextDuration))return 0;
 return Math.max(0,Math.min(requested,remaining-.12,nextDuration/3));
}
