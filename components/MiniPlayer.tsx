'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import React,{useState,useRef} from 'react';
import {Play,Pause,SkipBack,SkipForward,Volume2,VolumeX,Music2,Heart,SlidersHorizontal} from 'lucide-react';
import type {Track} from '@/lib/types';
import {formatDuration} from '@/lib/library-utils';
import ReactiveMark from './ReactiveMark';
type Props={track:Track|null;playing:boolean;position:number;duration:number;muted:boolean;volume:number;onToggle:()=>void;onPrev:()=>void;onNext:()=>void;onSeek:(n:number)=>void;onMute:()=>void;onVolume:(n:number)=>void;onFavorite:(id:string)=>void;onSound:()=>void;readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number;animateLogo:boolean};
export default React.memo(function MiniPlayer({track,playing,position,duration,muted,volume,onToggle,onPrev,onNext,onSeek,onMute,onVolume,onFavorite,onSound,readSpectrum,animateLogo}:Props){
 const [draft,setDraft]=useState<number|null>(null),drag=useRef(false);
 const max=Math.max(1,duration),display=Math.min(max,Math.max(0,draft??position));
 const commit=(v:number)=>{drag.current=false;setDraft(null);onSeek(v);};
 return <section className="tm-mini-v130" aria-label={tr("Mini-lecteur")} data-playing={playing}>
  {track?.coverUrl&&<div className="tm-mini-atmosphere" aria-hidden="true" style={{backgroundImage:'url('+JSON.stringify(track.coverUrl)+')'}}/>}
  <div className="tm-mini-summary"><div className="tm-mini-art">{track?.coverUrl?<img src={track.coverUrl} alt="" draggable={false}/>:<Music2 size={28}/>}</div>
   <div className="tm-mini-copy"><div className="tm-mini-status"><ReactiveMark playing={playing} enabled={animateLogo} readSpectrum={readSpectrum}/>{playing?tr('EN COURS'):tr('EN PAUSE')}</div><h2 title={track?.title}>{track?.title??tr('Aucun morceau')}</h2><p title={track?.artist}>{track?.artist??'TeleMusic'}</p></div>
   <button className="tm-mini-icon" disabled={!track||track.isDemo} aria-label={track?.favorite?tr('Retirer des favoris'):tr('Ajouter aux favoris')} aria-pressed={!!track?.favorite} onClick={()=>track&&onFavorite(track.id)}><Heart size={17} fill={track?.favorite?'currentColor':'none'}/></button>
  </div>
  <div className="tm-mini-timeline"><span>{formatDuration(display)}</span><input className="glass-range" aria-label={tr("Position")} type="range" min={0} max={max} step={.1} value={display} disabled={!track} onPointerDown={()=>{drag.current=true;}} onPointerCancel={()=>{drag.current=false;setDraft(null);}} onPointerUp={e=>{if(drag.current)commit(Number(e.currentTarget.value));}} onBlur={()=>{if(drag.current){drag.current=false;setDraft(null);}}} onChange={e=>{const v=Number(e.target.value);if(drag.current)setDraft(v);else commit(v);}}/><span>{formatDuration(duration)}</span></div>
  <div className="tm-mini-console"><button className="tm-mini-icon" onClick={onSound} aria-label={tr("Réglages audio")}><SlidersHorizontal size={16}/></button><div className="tm-mini-transport"><button className="tm-mini-icon" onClick={onPrev} aria-label={tr("Précédent")}><SkipBack size={19} fill="currentColor"/></button><button className="tm-mini-primary" onClick={onToggle} aria-label={playing?tr('Pause'):tr('Lecture')}>{playing?<Pause size={21} fill="currentColor"/>:<Play size={21} fill="currentColor"/>}</button><button className="tm-mini-icon" onClick={onNext} aria-label={tr("Suivant")}><SkipForward size={19} fill="currentColor"/></button></div><div className="tm-mini-level"><button className="tm-mini-icon" onClick={onMute} aria-label={muted?tr('Rétablir le son'):tr('Couper le son')}>{muted?<VolumeX size={15}/>:<Volume2 size={15}/>}</button><input className="glass-range" type="range" min={0} max={1} step={.01} value={muted?0:volume} onChange={e=>onVolume(Number(e.target.value))} aria-label={tr("Volume")}/></div></div>
 </section>
});
