'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import React,{useMemo,useState,useEffect,useRef} from 'react';
import Image from 'next/image';
import {Plus,Play,ArrowLeft,Search,ListMusic,Disc3,User,Trash2,Pencil,Check,X,ChevronUp,ChevronDown,Music,Menu} from 'lucide-react';
import type {Track,Playlist} from '@/lib/types';
import {formatDuration,formatTotalListeningTime} from '@/lib/library-utils';
import {UNKNOWN_COVER} from '@/lib/services/music-client';
import './collections-v120.css';
import ArtistPortraitView from './ArtistPortraitView';
import {norm,fakeAlbum,fakeArtist,albumKey,artistKey,type Explore} from '@/lib/collection-groups';
import {SectionTitle, MediaCard, SearchField, EmptyState} from './Editorial';
type Props={initialPlaylist?:string;createOnOpen?:boolean;onExplore?:Explore;online:boolean;section:'playlists'|'albums'|'artists';tracks:Track[];playlists:Playlist[];currentTrackId:string|null;onPlayTrack:(id:string,q?:string[])=>void;onCreatePlaylist:(name:string,subtitle:string,ids?:string[])=>Promise<string>;onEditPlaylist:(id:string,patch:Partial<Pick<Playlist,'name'|'subtitle'|'trackIds'>>)=>Promise<void>;onDeletePlaylist:(id:string)=>Promise<void>;onOpenMobileMenu:()=>void};
const cover=(ts:Track[])=>ts.find(t=>t.coverUrl&&t.coverUrl!==UNKNOWN_COVER)?.coverUrl||UNKNOWN_COVER;
const count=(n:number)=>n+' '+tr(n===1?'titre':'titres');
const match=(t:Track,q:string)=>norm([t.title,t.artist,t.album].join(' ')).includes(norm(q));
function Art({tracks,src,round=false}:{tracks?:Track[];src?:string;round?:boolean}){
 useUILanguage();
 const images=[...new Set((tracks||[]).map(t=>t.coverUrl).filter(u=>u&&u!==UNKNOWN_COVER))].slice(0,4);
 const mosaic=images.length>=4;
 const [broken,setBroken]=useState(false);useEffect(()=>setBroken(false),[src,images[0]]);
 return <div className={'tm-collection-art'+(round?' round':'')+(mosaic?' mosaic':'')}>{mosaic?images.map(u=><Image key={u} src={u} alt="" loading="lazy" width={320} height={320} unoptimized/>):!broken&&(images[0]||src)&& (images[0]||src)!==UNKNOWN_COVER?<Image src={images[0]||src||UNKNOWN_COVER} alt="" loading="lazy" width={320} height={320} unoptimized onError={()=>setBroken(true)}/>:round?<User size={40}/>:<Disc3 size={40}/>}</div>;
}
type Group={id:string;name:string;sub:string;tracks:Track[];round?:boolean};
function CollectionStudio(p:Props){
 const language=useUILanguage();
 const searchInput=useRef<HTMLInputElement>(null);
 const [selected,setSelected]=useState<string|null>(p.initialPlaylist??null),[query,setQuery]=useState(''),[sort,setSort]=useState<'name'|'size'>('name'),[release,setRelease]=useState<string|null>(null),[detailQuery,setDetailQuery]=useState(''),[modal,setModal]=useState<'create'|'add'|'edit'|'delete'|null>(p.createOnOpen?'create':null),[name,setName]=useState(''),[subtitle,setSubtitle]=useState(''),[pick,setPick]=useState<string[]>([]),[search,setSearch]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 const map=useMemo(()=>new Map(p.tracks.map(t=>[t.id,t])),[p.tracks]);
 const resolve=(ids:string[])=>ids.flatMap(id=>map.has(id)?[map.get(id)!]:[]);
 const groups=useMemo(()=>{const m=new Map<string,Group>();for(const t of p.tracks){const isArtist=p.section==='artists',id=isArtist?artistKey(t):albumKey(t);let g=m.get(id);if(!g){g={id,name:isArtist?(fakeArtist(t.artist)?'Artistes non identifiés':t.artist):fakeAlbum(t.album)?t.title:t.album,sub:isArtist?'Artiste':fakeAlbum(t.album)?t.artist+' · Single / album non renseigné':t.artist,tracks:[],round:isArtist};m.set(id,g);}g.tracks.push(t);}return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr'));},[p.tracks,p.section]);
 const pl=p.playlists.find(x=>x.id===selected),group=groups.find(x=>x.id===selected);
 const detail=p.section==='playlists'?(pl?{name:pl.name,sub:pl.subtitle,tracks:resolve(pl.trackIds),src:pl.coverUrl}:null):group?{...group,src:cover(group.tracks)}:null;
 const editable=!!pl&&!pl.isDemo;
 useEffect(()=>{setRelease(null);setDetailQuery("");},[selected,p.section]);
 const displayed=detail?.tracks.filter(t=>(!release||albumKey(t)===release)&&match(t,detailQuery))??[];
 const needle=norm(query);
 const visiblePlaylists=p.section==='playlists'?p.playlists.filter(x=>norm(x.name+' '+x.subtitle).includes(needle)):[];
 const sortedGroups=[...groups].sort((a,b)=>sort==="size"?b.tracks.length-a.tracks.length||a.name.localeCompare(b.name,"fr"):a.name.localeCompare(b.name,"fr"));
 const visibleGroups=p.section==='playlists'?[]:sortedGroups.filter(x=>norm(x.name+' '+x.sub).includes(needle));
 const total=visiblePlaylists.length+visibleGroups.length;
 const nouns={
  fr:{albums:'album',artists:'artiste',playlists:'playlist'},
  en:{albums:'album',artists:'artist',playlists:'playlist'},
  es:{albums:'álbum',artists:'artista',playlists:'lista'},
 }[language];
 const unit=language==='es'&&p.section==='albums'&&total!==1?'álbumes':nouns[p.section]+(total===1?'':'s');
 const clearSearch=()=>{setQuery('');searchInput.current?.focus();};
 useEffect(()=>{if(modal&&!dialog.current?.open)dialog.current?.showModal();else if(!modal&&dialog.current?.open)dialog.current.close();},[modal]);
 const open=(type:NonNullable<typeof modal>)=>{setName(type==='edit'?pl?.name||'':'');setSubtitle(type==='edit'?pl?.subtitle||'':'');setPick([]);setSearch('');setError('');setModal(type);};
 const close=()=>{if(!busy)setModal(null)};
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn();setModal(null);}catch(e){setError('Impossible d’enregistrer. Réessayez.');}finally{setBusy(false);}};
 const play=(ts:Track[],id=ts[0]?.id)=>{if(id)p.onPlayTrack(id,ts.map(t=>t.id));};
 const update=async(ids:string[])=>{if(pl)await p.onEditPlaylist(pl.id,{trackIds:ids});};
 const move=(i:number,d:number)=>{if(!pl||busy)return;const ids=[...pl.trackIds],id=detail?.tracks[i]?.id,at=ids.indexOf(id||''),other=ids.indexOf(detail?.tracks[i+d]?.id||'');if(at<0||other<0)return;[ids[at],ids[other]]=[ids[other],ids[at]];void run(()=>update(ids));};
 const addable=p.tracks.filter(t=>(t.source==='local'||!p.tracks.some(x=>x.source==='local'))&&(!pl||modal==='create'||!pl.trackIds.includes(t.id))&&match(t,search));
 const rows=(ts:Track[],edit=false)=><div className="tm-collection-list">{ts.map((t,i)=><div className="tm-collection-row" data-tm-track-id={t.id} key={t.id} data-current={t.id===p.currentTrackId}><button className="tm-collection-track" onClick={()=>play(ts,t.id)} aria-label={tr('Lire ')+t.title}><span className="tm-collection-index">{i+1}</span><Art src={t.coverUrl}/><span><strong>{t.title}</strong><small>{t.artist}</small></span><span className="tm-collection-duration">{formatDuration(t.durationSec)}</span></button>{edit&&<div className="tm-collection-row-actions"><button disabled={busy||i===0} aria-label={tr('Monter ')+t.title} onClick={()=>move(i,-1)}><ChevronUp size={16}/></button><button disabled={busy||i===ts.length-1} aria-label={tr('Descendre ')+t.title} onClick={()=>move(i,1)}><ChevronDown size={16}/></button><button disabled={busy} aria-label={tr('Retirer ')+t.title} onClick={()=>void run(()=>update(pl!.trackIds.filter(id=>id!==t.id)))}><X size={17}/></button></div>}</div>)}</div>;
 return <section className="tm-collection-studio">
 <header className="tm-collection-heading"><div><button type="button" className="lg:hidden tm-collection-action tm-section-menu" aria-label={tr("Ouvrir la navigation")} onClick={p.onOpenMobileMenu}><Menu size={18}/><span>{tr("Menu")}</span></button><div className="tm-collection-kicker">{tr("VOTRE COLLECTION")}</div><SectionTitle>{p.section==='playlists'?tr('Playlists'):p.section==='albums'?tr('Albums'):tr('Artistes')}</SectionTitle></div>{p.section==='playlists'&&<button className="tm-collection-action primary" onClick={()=>open('create')}><Plus size={18}/>{tr(" Nouvelle playlist")}</button>}</header>
 {detail?<><button className="tm-collection-back" onClick={()=>{setSelected(null)}}><ArrowLeft size={17}/>{tr(" Toutes les collections")}</button><div className="tm-collection-hero">{p.section==="artists"?<ArtistPortraitView name={detail.name} online={p.online} detail/>:<Art tracks={detail.tracks} src={detail.src}/>}<div><div className="tm-collection-kicker">{p.section==='playlists'?'PLAYLIST':p.section==='albums'?'ALBUM / SINGLE':'ARTISTE'}</div><h2>{detail.name}</h2><p>{detail.sub}</p><small>{count(detail.tracks.length)} · {formatTotalListeningTime(detail.tracks.reduce((s,t)=>s+t.durationSec,0))}</small><div className="tm-collection-actions"><button className="tm-collection-action primary" disabled={!detail.tracks.length} onClick={()=>play(detail.tracks)}><Play size={17} fill="currentColor"/>{tr(" Écouter")}</button>{editable&&<><button className="tm-collection-action" onClick={()=>open('add')}><Plus size={17}/>{tr(" Ajouter des titres")}</button><button className="tm-collection-action" onClick={()=>open('edit')} aria-label={tr("Modifier la playlist")}><Pencil size={16}/></button><button className="tm-collection-action" onClick={()=>open('delete')} aria-label={tr("Supprimer la playlist")}><Trash2 size={16}/></button></>}</div></div></div>
 {p.section==='artists'&&group&&<><h3>{tr("Albums et singles")}</h3><div className="tm-collection-releases">{[...new Map(group.tracks.map(t=>[albumKey(t),t])).values()].map(t=><button key={albumKey(t)} className="tm-collection-release" aria-pressed={release===albumKey(t)} onClick={()=>setRelease(v=>v===albumKey(t)?null:albumKey(t))}><Art src={t.coverUrl}/><span>{fakeAlbum(t.album)?t.title:t.album}</span><small>{count(group.tracks.filter(x=>albumKey(x)===albumKey(t)).length)}</small></button>)}</div></>}
 <div className="tm-collection-toolbar tm-detail-tools"><h3>{count(displayed.length)}</h3>{release&&<button className="tm-collection-action" onClick={()=>setRelease(null)}>{tr("Tous les titres")}</button>}<label><Search size={16}/><input value={detailQuery} onChange={e=>setDetailQuery(e.target.value)} placeholder={tr("Rechercher dans la collection")} aria-label={tr("Rechercher dans la collection")}/></label><button className="tm-collection-action" disabled={!displayed.length} onClick={()=>{const list=[...displayed];for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}play(list);}}>{tr("Mélanger")}</button></div>{detail.tracks.length?(displayed.length?rows(displayed,editable&&!detailQuery):<div className="tm-collection-empty">{tr("Aucun résultat")}</div>):<div className="tm-collection-empty"><Music size={30}/><strong>{tr("Cette playlist est vide")}</strong><p>{tr("Ajoutez les morceaux que vous aimez.")}</p>{editable&&<button className="tm-collection-action primary" onClick={()=>open('add')}>{tr("Choisir des titres")}</button>}</div>}</>:<>
 <div className="tm-collection-toolbar"><span role="status">{total} {unit}</span>{p.section!=="playlists"&&<select className="tm-collection-sort" aria-label={tr("Trier les collections")} value={sort} onChange={e=>setSort(e.target.value as "name"|"size")}><option value="name">{tr("A à Z")}</option><option value="size">{tr("Nombre de titres")}</option></select>}<SearchField inputRef={searchInput} value={query} onChange={setQuery} placeholder={tr('Rechercher...')} label={tr('Rechercher une collection')}/></div>
 {needle&&!total&&(p.section!=='playlists'||p.playlists.length>0)&&<div className="tm-collection-empty">
  <Search size={28}/><strong>{tr('Aucun résultat')}</strong>
  <button className="tm-collection-action" onClick={clearSearch}>{tr('Effacer la recherche')}</button>
 </div>}
 <div className="tm-collection-grid">
  {p.section==='playlists'?visiblePlaylists.map(x=>{
    const tracks=resolve(x.trackIds);
    return <MediaCard key={x.id} title={x.name} onOpen={()=>setSelected(x.id)}
      subtitle={count(tracks.length)+(x.isDemo?tr(' · Démo'):'')}>
      <Art tracks={tracks} src={x.coverUrl}/>
    </MediaCard>;
  }):visibleGroups.map(x=><MediaCard key={x.id} title={x.name} subtitle={x.round?count(x.tracks.length):x.sub}
    onOpen={e=>p.onExplore?p.onExplore(x.round?'artists':'albums',x.tracks[0],e.currentTarget):setSelected(x.id)}>
    {x.round?<ArtistPortraitView name={x.name} online={p.online} fallback={p.onExplore?cover(x.tracks):undefined}/>:<Art src={cover(x.tracks)}/>}
  </MediaCard>)}
 </div>
 {p.section==='playlists'&&!p.playlists.length&&<EmptyState message={tr('Vos playlists commencent ici')}>
   <button className="tm-collection-action primary" onClick={()=>open('create')}>{tr('Créer une playlist')}</button>
 </EmptyState>}</>}
 {!modal&&error&&<p role="alert">{tr(error)}</p>}
 <dialog ref={dialog} className="tm-collection-dialog" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}}>
 {modal&&<form onSubmit={e=>{e.preventDefault();void run(async()=>{if(modal==='create'){const id=await p.onCreatePlaylist(name.trim(),subtitle.trim(),pick);setSelected(id);setQuery('');}else if(modal==='edit'&&pl){await p.onEditPlaylist(pl.id,{name:name.trim(),subtitle:subtitle.trim()});}else if(modal==='add'&&pl){await update([...pl.trackIds,...pick]);}else if(modal==='delete'&&pl){await p.onDeletePlaylist(pl.id);setSelected(null);}});}}>
 <div className="tm-collection-dialog-head"><h2>{modal==='create'?tr('Nouvelle playlist'):modal==='add'?tr('Ajouter des titres'):modal==='edit'?tr('Modifier la playlist'):tr('Supprimer la playlist ?')}</h2><button type="button" aria-label={tr("Fermer")} onClick={close}><X size={20}/></button></div>
 {(modal==='create'||modal==='edit')&&<><label>{tr("Nom")}<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder={tr("Ma playlist")}/></label><label>{tr("Description")}<input maxLength={240} value={subtitle} onChange={e=>setSubtitle(e.target.value)} placeholder={tr("Facultatif")}/></label></>}
 {(modal==='create'||modal==='add')&&<><label className="tm-picker-search"><Search size={17}/><input aria-label={tr("Rechercher des titres")} value={search} onChange={e=>setSearch(e.target.value)} placeholder={tr("Titre, artiste ou album")}/></label><div className="tm-picker-tools"><span>{pick.length}{tr(" sélectionné(s)")}</span><button type="button" onClick={()=>setPick(prev=>[...new Set([...prev,...addable.map(t=>t.id)])])}>{tr("Tout sélectionner")}</button><button type="button" onClick={()=>setPick([])}>{tr("Vider")}</button></div><div className="tm-picker-list">{addable.map(t=><label key={t.id} className="tm-picker-row"><input type="checkbox" checked={pick.includes(t.id)} onChange={e=>setPick(prev=>e.target.checked?[...prev,t.id]:prev.filter(id=>id!==t.id))}/><Art src={t.coverUrl}/><span><strong>{t.title}</strong><small>{t.artist}</small></span><small>{formatDuration(t.durationSec)}</small></label>)}{!addable.length&&<p>{tr("Aucun titre disponible.")}</p>}</div></>}
 {modal==='delete'&&<p>{tr("La playlist sera supprimée, mais vos fichiers audio resteront dans la bibliothèque.")}</p>}{error&&<p role="alert">{tr(error)}</p>}
 <div className="tm-collection-dialog-actions"><button className="tm-collection-action" type="button" disabled={busy} onClick={close}>{tr("Annuler")}</button><button className="tm-collection-action primary" type="submit" disabled={busy||((modal==='create'||modal==='edit')&&!name.trim())||(modal==='add'&&!pick.length)}>{busy?tr('Enregistrement…'):modal==='create'?tr('Créer'):modal==='add'?tr('Ajouter (')+pick.length+')':modal==='edit'?'Enregistrer':tr('Supprimer')}</button></div>
 </form>}
 </dialog></section>;
}

export default React.memo(CollectionStudio);
