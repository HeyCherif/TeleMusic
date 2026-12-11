'use client';
import React,{useState,useRef} from 'react';
import {Play,Pause,SkipBack,SkipForward,Volume2,VolumeX,Music2,Heart,SlidersHorizontal} from 'lucide-react';
import type {Track} from '@/lib/types';
import {formatDuration} from '@/lib/library-utils';
type Props={track:Track|null;playing:boolean;position:number;duration:number;muted:boolean;volume:number;onToggle:()=>void;onPrev:()=>void;onNext:()=>void;onSeek:(n:number)=>void;onMute:()=>void;onVolume:(n:number)=>void;onFavorite:(id:string)=>void;onSound:()=>void};
export default React.memo(function MiniPlayer({track,playing,position,duration,muted,volume,onToggle,onPrev,onNext,onSeek,onMute,onVolume,onFavorite,onSound}:Props){
 const [draft,setDraft]=useState<number|null>(null),drag=useRef(false);
 const max=Math.max(1,duration),display=Math.min(max,Math.max(0,draft??position));
 const commit=(v:number)=>{drag.current=false;setDraft(null);onSeek(v);};
 return <section className="tm-mini-player tm-mini-v094" aria-label="Mini-lecteur">
  <div className="tm-mini-cover">{track?.coverUrl?<img src={track.coverUrl} alt="" draggable={false}/>:<Music2 size={40}/>}</div>
  <div className="tm-mini-info">
   <div className="tm-mini-heading"><div><h2 title={track?.title}>{track?.title??'Aucun morceau'}</h2><p title={track?.artist}>{track?.artist??'TeleMusic'}</p></div><button disabled={!track||track.isDemo} aria-label={track?.favorite?'Retirer des favoris':'Ajouter aux favoris'} aria-pressed={!!track?.favorite} onClick={()=>track&&onFavorite(track.id)}><Heart size={16} fill={track?.favorite?'currentColor':'none'}/></button></div>
   <div className="tm-mini-progress"><input className="glass-range" aria-label="Position" type="range" min={0} max={max} step={.1} value={display} disabled={!track} onPointerDown={()=>{drag.current=true;}} onPointerCancel={()=>{drag.current=false;setDraft(null);}} onPointerUp={e=>{if(drag.current)commit(Number(e.currentTarget.value));}} onBlur={()=>{if(drag.current){drag.current=false;setDraft(null);}}} onChange={e=>{const v=Number(e.target.value);if(drag.current)setDraft(v);else commit(v);}}/><div><span>{formatDuration(display)}</span><span>{formatDuration(duration)}</span></div></div>
   <div className="tm-mini-controls"><button onClick={onPrev} aria-label="Précédent"><SkipBack size={18}/></button><button className="glass-button tm-mini-play" onClick={onToggle} aria-label={playing?'Pause':'Lecture'}>{playing?<Pause size={21} fill="currentColor"/>:<Play size={21} fill="currentColor"/>}</button><button onClick={onNext} aria-label="Suivant"><SkipForward size={18}/></button><button onClick={onSound} aria-label="Réglages audio"><SlidersHorizontal size={15}/></button></div>
   <div className="tm-mini-volume"><button onClick={onMute} aria-label={muted?'Rétablir le son':'Couper le son'}>{muted?<VolumeX size={15}/>:<Volume2 size={15}/>}</button><input className="glass-range" type="range" min={0} max={1} step={.01} value={muted?0:volume} onChange={e=>onVolume(Number(e.target.value))} aria-label="Volume"/></div>
  </div>
 </section>
});
