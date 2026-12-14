'use client';
import React,{useMemo,useState} from 'react';
import {ArrowLeft,ArrowUpRight,Heart,Play,Search,Shuffle,AudioLines} from 'lucide-react';
import Image from 'next/image';
import {albumKey,albumTitle,collectionKey,fakeArtist,norm,type CollectionKind,type Explore} from '@/lib/collection-groups';
import {formatDuration,formatTotalListeningTime} from '@/lib/library-utils';
import type {Track} from '@/lib/types';
import {tr,useUILanguage} from '@/lib/ui-locale';
import {UNKNOWN_COVER} from '@/lib/services/music-client';
import ArtistPortraitView from './ArtistPortraitView';
import './record-detail.css';

type Props={
 kind:CollectionKind;id:string;hidden:boolean;tracks:Track[];
 onExplore:Explore;back:()=>void;onPlay:(id:string,queue:string[],source?:HTMLElement|null)=>void;
 current:string|null;playing:boolean;online:boolean;favorite:(id:string)=>void;
};
export default function RecordDetail({kind,id,hidden,tracks,onExplore,back,onPlay,current,playing,online,favorite}:Props){
 const lang=useUILanguage();
 const L=(fr:string,en:string,es:string)=>lang==='en'?en:lang==='es'?es:fr;
 const [query,setQuery]=useState('');
 const list=useMemo(()=>tracks.filter(t=>collectionKey(kind,t)===id),[tracks,kind,id]);
 const albums=useMemo(()=>{const groups=new Map<string,Track>();for(const t of list){const key=albumKey(t),old=groups.get(key);if(!old||((!old.coverUrl||old.coverUrl===UNKNOWN_COVER)&&t.coverUrl&&t.coverUrl!==UNKNOWN_COVER))groups.set(key,t);}return [...groups.values()];},[list]);
 const artist=kind==='artists';
 const first=list[0];
 const title=first?(artist?fakeArtist(first.artist)?L('Artistes non identifiés','Unknown artists','Artistas desconocidos'):first.artist:albumTitle(first)):'';
 const art=list.find(t=>t.coverUrl&&t.coverUrl!==UNKNOWN_COVER)?.coverUrl||UNKNOWN_COVER;
 const visible=query?list.filter(t=>norm([t.title,t.album,t.artist].join(' ')).includes(norm(query))):list;
 const duration=list.reduce((s,t)=>s+t.durationSec,0);
 function play(track:Track,button:HTMLElement){
   const src=button.querySelector<HTMLElement>('.tm-track-art')??button.closest('.tm-record')?.querySelector<HTMLElement>('.tm-record-cover');
   onPlay(track.id,visible.map(t=>t.id),src);
 }
 function shuffle(){
   const ids=visible.map(t=>t.id);
   for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}
   if(ids.length)onPlay(ids[0],ids,document.querySelector<HTMLElement>('.tm-record:not([hidden]) .tm-record-cover'));
 }
 const count=list.length+' '+(list.length===1?L('titre','track','canción'):L('titres','tracks','canciones'));
 return <section className="tm-record" hidden={hidden} aria-label={title}>
  <button className="tm-record-back" onClick={back}><ArrowLeft size={17}/>{L('Retour','Back','Volver')}</button>
  {!first?<p>{L('Collection indisponible','Collection unavailable','Colección no disponible')}</p>:<>
   <div className="tm-record-hero" style={{'--tm-record-image':'url('+JSON.stringify(art)+')'} as React.CSSProperties}>
    <div className="tm-record-cover" data-round={artist}>
     {artist?<ArtistPortraitView name={title} online={online} detail fallback={art}/>:<Image src={art} width={520} height={520} alt={title} unoptimized/>}
    </div>
    <div className="tm-record-copy">
     <div className="tm-record-tag">{artist?L('Artiste','Artist','Artista'):list.length===1?'Single':L('Album','Album','Álbum')}</div>
     <h1>{title}</h1>
     <div className="tm-record-meta">
      {artist?<span>{albums.length} {albums.length===1?L('sortie','release','lanzamiento'):L('sorties','releases','lanzamientos')}</span>:
       <button onClick={e=>onExplore('artists',first,e.currentTarget)}>{first.artist}<ArrowUpRight size={15}/></button>}
      <span>{count}</span><span>{duration<60?formatDuration(duration):formatTotalListeningTime(duration)}</span>
     </div>
     <div className="tm-record-actions">
      <button disabled={!visible.length} onClick={e=>play(visible[0],e.currentTarget)}><Play size={16} fill="currentColor"/>{tr('Écouter')}</button>
      {list.length>1&&<button disabled={visible.length<2} onClick={shuffle}><Shuffle size={16}/>{L('Mélanger','Shuffle','Aleatorio')}</button>}
     </div>
    </div>
   </div>
   {artist&&<><h2>{L('Albums et singles','Albums and singles','Álbumes y sencillos')}</h2>
    <div className="tm-record-releases">{albums.map(t=><button key={albumKey(t)} onClick={e=>onExplore('albums',t,e.currentTarget)}>
     <span className="tm-release-cover"><Image src={t.coverUrl||UNKNOWN_COVER} alt="" width={220} height={220} loading="lazy" unoptimized/></span>
     <strong>{albumTitle(t)}</strong>
    </button>)}</div></>}
   <div className="tm-record-tools"><h2>{tr('Titres')}</h2>
    <label><Search size={16}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={L('Rechercher un titre','Find a track','Buscar canción')} aria-label={tr('Rechercher dans la collection')}/></label>
   </div>
   {!visible.length&&<p>{L('Aucun résultat','No results','Sin resultados')}</p>}
   {visible.map((t,i)=><div key={t.id} className="tm-record-row" data-tm-track-id={t.id} data-active={current===t.id}>
    <button className="tm-record-track" aria-label={tr('Lire ')+t.title} onClick={e=>play(t,e.currentTarget)}>
     <span>{current===t.id&&playing?<AudioLines size={17}/>:i+1}</span>
     <span className="tm-track-art"><Image src={t.coverUrl||UNKNOWN_COVER} alt="" width={88} height={88} unoptimized loading="lazy"/></span>
     <span><strong>{t.title}</strong><small>{artist?albumTitle(t):t.artist}</small></span>
     <span>{formatDuration(t.durationSec)}</span>
    </button>
    <button className="tm-record-heart" aria-label={tr('Favoris')+' · '+t.title} aria-pressed={t.favorite} onClick={()=>favorite(t.id)}><Heart size={17} fill={t.favorite?'currentColor':'none'}/></button>
   </div>)}
  </>}
 </section>;
}
