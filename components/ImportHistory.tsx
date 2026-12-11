'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import React,{useMemo,useState} from 'react';
import Image from 'next/image';
import {ChevronLeft,ChevronRight,Download,CheckCircle2,AlertCircle,Clock} from 'lucide-react';
import {pageWindow} from '@/lib/pagination';
import type {ImportJob} from '@/lib/types';
const active=(j:ImportJob)=>j.status==='importing'||j.status==='queued'||j.status==='paused';
export default function ImportHistory({jobs,onStop,onStopAll}:{jobs:ImportJob[];onStop?:(id:string)=>void;onStopAll?:()=>void}){
 useUILanguage();
 const [filter,setFilter]=useState<'auto'|'active'|'history'|'all'>('auto'),[requested,setRequested]=useState(1),[expanded,setExpanded]=useState<string|null>(null);
 const real=useMemo(()=>jobs.filter(j=>!j.isDemo),[jobs]);
 const running=real.filter(active),history=real.filter(j=>!active(j));
 const mode=filter==='auto'?(running.length?'active':'history'):filter;
 const visible=mode==='active'?running:mode==='history'?history:[...running,...history];
 const {page,count,start,end}=pageWindow(visible.length,requested,5);
 return <section className="tm-import-history glass-g1 rounded-2xl p-4" aria-label={tr("Historique des importations")}>
 <div className="tm-import-toolbar"><div className="tm-import-history-head"><div><h2><Download size={16}/>{tr(" Importations")}</h2><p>{running.length}{tr(" en cours ou en attente · ")}{history.length}{tr(" terminées")}</p></div>{running.some(j=>j.status==='importing')&&onStopAll&&<button type="button" className="glass-button tm-import-compact-btn" onClick={onStopAll}>{tr("Arrêter")}</button>}</div>
 <div className="tm-import-filters" role="group" aria-label={tr("Filtrer les importations")}>{([['active','En cours',running.length],['history','Historique',history.length],['all','Toutes',real.length]] as const).map(([id,label,n])=><button type="button" key={id} aria-pressed={mode===id} className={mode===id?'glass-nav-active':''} onClick={()=>{setFilter(id);setRequested(1);setExpanded(null)}}>{tr(label)} <small>{n}</small></button>)}</div></div>
 <div className="tm-import-rows">{!visible.length?<div className="tm-import-empty"><CheckCircle2 size={16}/><span>{mode==="active"?tr("Aucune importation en cours."):tr("Aucune importation dans cette vue.")}</span>{mode==="active"&&history.length>0&&<button type="button" onClick={()=>{setFilter("history");setRequested(1)}}>{tr("Voir l’historique (")}{history.length})</button>}</div>:visible.slice(start,end).map(j=><article key={j.id} className="tm-import-row">
 <div className="tm-import-row-main"><div className="tm-import-thumb">{j.coverUrl?<Image src={j.coverUrl} alt="" fill sizes="36px" className="object-cover"/>:<Download size={16}/>}</div><div className="tm-import-info"><strong title={j.title}>{j.title}</strong><small>{j.trackCount}{tr(" titre(s) · ")}{j.source==='local'?tr('Local'):'YouTube'}</small>{active(j)&&<div className="tm-import-progress" role="progressbar" aria-valuenow={j.progress} aria-valuemin={0} aria-valuemax={100}><i style={{width:Math.max(0,Math.min(100,j.progress))+'%'}}/></div>}</div><div className="tm-import-status" title={j.status==='completed'?tr('Terminée'):j.status==='error'?tr('Échec'):j.status==='paused'?tr('En pause'):tr('En cours')}>{j.status==='completed'?<CheckCircle2 size={16}/>:j.status==='error'?<AlertCircle size={16}/>:active(j)?<><Clock size={13}/><span>{j.progress}%</span></>:null}</div>
 {(j.message||j.items?.length||j.status==='importing')&&<div className="tm-import-row-actions">{(j.message||j.items?.length)&&<button type="button" aria-expanded={expanded===j.id} onClick={()=>setExpanded(expanded===j.id?null:j.id)}>{expanded===j.id?tr('Masquer'):tr('Détails')}</button>}{j.source==='youtube_audio'&&j.status==='importing'&&onStop&&<button type="button" onClick={()=>onStop(j.id)}>{tr("Arrêter après ce titre")}</button>}</div>}</div>
 {expanded===j.id&&<div className="tm-import-details">{j.message&&<p>{tr(j.message)}</p>}{j.items?.length&&<ul>{j.items.map((item,i)=><li key={item.id+'-'+i}>{item.title}</li>)}</ul>}</div>}
 </article>)}</div>
 {visible.length>0&&<nav className="tm-import-pagination" aria-label={tr("Pages des importations")}><small>{start+1}–{end} / {visible.length}</small><div><button type="button" aria-label={tr("Page précédente des importations")} disabled={page<=1} onClick={()=>{setRequested(page-1);setExpanded(null)}}><ChevronLeft size={17}/></button><span>{page}/{count}</span><button type="button" aria-label={tr("Page suivante des importations")} disabled={page>=count} onClick={()=>{setRequested(page+1);setExpanded(null)}}><ChevronRight size={17}/></button></div></nav>}
 </section>
}
