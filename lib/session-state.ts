import type {RepeatMode,Track} from './types';
export type SavedSession={version:1;id:string;position:number;queue:string[];shuffle:boolean;repeat:RepeatMode};
export const SESSION_KEY='telemusic.session.v1';
export function restoreSession(raw:string|null,tracks:Track[]):SavedSession|null{
 try{
  const s=JSON.parse(raw??'null');if(!s||s.version!==1||typeof s.id!=='string')return null;
  const local=tracks.filter(t=>!t.isDemo&&t.source==='local'),ids=new Set(local.map(t=>t.id));
  const t=local.find(t=>t.id===s.id);if(!t)return null;
  const queue=Array.isArray(s.queue)?[...new Set<string>(s.queue.filter((id:unknown)=>typeof id==='string'&&ids.has(id as string)))]:[];
  if(!queue.includes(t.id))queue.unshift(t.id);
  const position=typeof s.position==='number'&&Number.isFinite(s.position)?Math.max(0,Math.min(s.position,Math.max(0,t.durationSec-1))):0;
  return {version:1,id:t.id,position,queue,shuffle:s.shuffle===true,repeat:s.repeat==='one'||s.repeat==='all'?s.repeat:'off'};
 }catch{return null;}
}
