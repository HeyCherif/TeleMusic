import type {Track,Playlist} from './types';
import {detectVisualizerProfile} from './visualizer-profile';
import {parseOpeningRef} from './services/anime-opening-resolver';
export type ListeningEntry={seconds:number;lastPlayedAt:number};
export type ListeningHistory=Record<string,ListeningEntry>;
export type SmartMix={id:string;name:string;description:string;tracks:Track[];accent:string};
export function buildSmartMixes(tracks:Track[],playlists:Playlist[],history:ListeningHistory):SmartMix[]{
 const local=tracks.filter(t=>t.source==='local'&&!t.isDemo);
 const names=new Map<string,string[]>();
 for(const p of playlists){if(p.isDemo)continue;for(const id of p.trackIds){const a=names.get(id)??[];a.push(p.name);names.set(id,a);}}
 const profile=new Map(local.map(t=>[t.id,detectVisualizerProfile(t,names.get(t.id)??[])]));
 const byPlays=(a:Track,b:Track)=>b.playCount-a.playCount||b.addedAt-a.addedAt||a.id.localeCompare(b.id);
 const byRare=(a:Track,b:Track)=>a.playCount-b.playCount||(history[a.id]?.lastPlayedAt??0)-(history[b.id]?.lastPlayedAt??0)||a.addedAt-b.addedAt;
 const sorted=(a:Track[])=>[...a].sort(byPlays).slice(0,50);
 const mix=(id:string,name:string,description:string,items:Track[],accent:string):SmartMix=>({id,name,description,tracks:items,accent});
 const funk=local.filter(t=>profile.get(t.id)==='brazilian-funk'||profile.get(t.id)==='phonk');
 const anime=local.filter(t=>profile.get(t.id)==='anime'||(!t.visualizerProfile&&!!parseOpeningRef(t.title)));
 const favorites=local.filter(t=>t.favorite);
 const frequent=local.filter(t=>t.playCount>0);
 const forgotten=local.filter(t=>t.playCount<=1);
 const recentlyPlayed=local.filter(t=>(history[t.id]?.lastPlayedAt??0)>0).sort((a,b)=>history[b.id].lastPlayedAt-history[a.id].lastPlayedAt);
 return [
 mix('funk','Funk & Phonk','Montagem, basses et phonk',sorted(funk),'#9d647e'),
 mix('anime','Anime openings','Vos génériques favoris',sorted(anime),'#647eaa'),
 mix('favorites','À garder près de soi','Les titres que vous aimez',sorted(favorites),'#a27d91'),
 mix('frequent','En boucle','Vos morceaux les plus lancés',sorted(frequent),'#729a97'),
 mix('rediscover','À redécouvrir','Peu ou jamais lancés', [...forgotten].sort(byRare).slice(0,50),'#93836a'),
 mix('recent','Dernières écoutes','Votre historique récent',recentlyPlayed.slice(0,50),'#7186a4'),
 ].filter(m=>m.tracks.length>0);
}
export function listenedDelta(previous:{id:string;position:number;wall:number}|null,next:{id:string;position:number;wall:number}):number{
 if(!previous||previous.id!==next.id)return 0;
 const wall=(next.wall-previous.wall)/1000,d=next.position-previous.position;
 return wall>0&&wall<=12&&d>0&&d<=wall+.35?Math.min(d,wall):0;
}
export function contentHashMatch(a?:string,b?:string){return !!a&&!!b&&a===b;}
export async function hashAudio(blob:Blob):Promise<string|undefined>{
 if(blob.size>25*1024*1024||!globalThis.crypto?.subtle)return undefined;
 try{const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');}catch{return undefined;}
}
