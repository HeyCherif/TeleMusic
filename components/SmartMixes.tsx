'use client';
import {useEffect,useRef,useState} from 'react';
import {Play,X,Music2,ArrowUpRight} from 'lucide-react';
import type {SmartMix} from '@/lib/smart-library';
import {formatDuration} from '@/lib/library-utils';
export default function SmartMixes({mixes,onPlay}:{mixes:SmartMix[];onPlay:(id:string,queue:string[])=>void}){
 const [selected,setSelected]=useState<string|null>(null),ref=useRef<HTMLDialogElement>(null);
 const current=mixes.find(m=>m.id===selected);
 useEffect(()=>{const d=ref.current;if(!d)return;if(current&&!d.open)d.showModal();else if(!current&&d.open)d.close();},[current]);
 const start=(m:SmartMix,id=m.tracks[0]?.id)=>{if(id){onPlay(id,m.tracks.map(t=>t.id));setSelected(null);}};
 if(!mixes.length)return null;
 return <section className="tm-smart-section" aria-label="Mix personnels">
  <div className="tm-smart-heading"><div><h2>Fait pour vous</h2><p>Des mix issus de votre bibliothèque, même hors connexion.</p></div><span>Votre musique</span></div>
  <div className="tm-smart-grid">{mixes.map(m=><article key={m.id} className="tm-smart-card glass-g1" style={{'--mix-accent':m.accent} as React.CSSProperties}>
   <button className="tm-smart-open" onClick={()=>setSelected(m.id)} aria-label={'Ouvrir '+m.name}>
    <div className="tm-smart-mosaic" aria-hidden="true">{m.tracks.slice(0,4).map(t=><img key={t.id} src={t.coverUrl} alt="" loading="lazy" draggable={false}/>)}<i/></div>
    <div className="tm-smart-copy"><span>{m.tracks.length} titres</span><strong>{m.name}</strong><small>{m.description}</small></div><ArrowUpRight className="tm-smart-arrow" size={15}/>
   </button>
   <button className="tm-smart-play glass-button" onClick={()=>start(m)} aria-label={'Lire '+m.name}><Play size={17} fill="currentColor"/></button>
  </article>)}</div>
  <dialog ref={ref} className="tm-smart-dialog" aria-label={current?.name??'Mix'} onCancel={()=>setSelected(null)} onClose={()=>setSelected(null)} onClick={e=>{if(e.target===e.currentTarget)setSelected(null);}} onKeyDown={e=>e.stopPropagation()}>
   {current&&<div className="tm-smart-dialog-body"><div className="tm-smart-dialog-header"><div><span className="text-xs text-white/55">Mix automatique · {current.tracks.length} titres</span><h2>{current.name}</h2><p>{current.description}</p></div><button onClick={()=>setSelected(null)} aria-label="Fermer" className="glass-button rounded-xl p-2"><X size={18}/></button></div>
    <button className="glass-button rounded-xl px-4 py-2.5 flex items-center gap-2 w-fit mb-3" onClick={()=>start(current)}><Play size={15} fill="currentColor"/> Écouter le mix</button>
    <div className="tm-smart-list">{current.tracks.map(t=><button key={t.id} onClick={()=>start(current,t.id)}><div className="tm-smart-thumb"><img src={t.coverUrl} alt="" loading="lazy"/></div><div className="min-w-0 flex-1"><strong>{t.title}</strong><small>{t.artist}</small></div><span>{formatDuration(t.durationSec)}</span><Music2 size={14}/></button>)}</div>
   </div>}
  </dialog>
 </section>;
}
