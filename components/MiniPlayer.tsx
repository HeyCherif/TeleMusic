'use client';
import {Play,Pause,SkipBack,SkipForward,Volume2,VolumeX,Music2} from 'lucide-react';
import type {Track} from '@/lib/types';
import {formatDuration} from '@/lib/library-utils';
export default function MiniPlayer({track,playing,position,duration,muted,onToggle,onPrev,onNext,onSeek,onMute}:{track:Track|null;playing:boolean;position:number;duration:number;muted:boolean;onToggle:()=>void;onPrev:()=>void;onNext:()=>void;onSeek:(n:number)=>void;onMute:()=>void}){
 return <section className="tm-mini-player" aria-label="Mini-lecteur">
  <div className="tm-mini-cover">{track?.coverUrl?<img src={track.coverUrl} alt="" draggable={false}/>:<Music2 size={40}/>}</div>
  <div className="tm-mini-info"><h2 title={track?.title}>{track?.title??'Aucun morceau'}</h2><p title={track?.artist}>{track?.artist??'TeleMusic'}</p>
   <div className="tm-mini-progress"><input className="glass-range" aria-label="Position" type="range" min={0} max={Math.max(1,duration)} step={.1} value={Math.min(Math.max(0,position),Math.max(1,duration))} onChange={e=>onSeek(Number(e.target.value))}/><div><span>{formatDuration(position)}</span><span>{formatDuration(duration)}</span></div></div>
   <div className="tm-mini-controls"><button onClick={onPrev} aria-label="Précédent"><SkipBack size={19}/></button><button className="glass-button tm-mini-play" onClick={onToggle} aria-label={playing?'Pause':'Lecture'}>{playing?<Pause size={23} fill="currentColor"/>:<Play size={23} fill="currentColor"/>}</button><button onClick={onNext} aria-label="Suivant"><SkipForward size={19}/></button><button onClick={onMute} aria-label={muted?'Rétablir le son':'Couper le son'}>{muted?<VolumeX size={17}/>:<Volume2 size={17}/>}</button></div>
  </div>
 </section>
}
