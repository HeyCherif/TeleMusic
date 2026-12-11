'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import React,{useEffect,useRef,useState} from 'react';
import {AudioLines,Search,Copy,X,LoaderCircle,Check,ArrowDown,ShieldCheck} from 'lucide-react';
import type {Track} from '@/lib/types';
import {recognizeTrack,type RecognitionResult} from '@/lib/services/recognition-client';
import {lyricsLabels,type LyricsState} from '@/hooks/use-library-lyrics';
import './recognition-v161.css';
type Match=Extract<RecognitionResult,{status:'match'}>;
export default function RecognitionDialog({track,online,onClose,onConfirm,lyricsState}:{track:Track;online:boolean;onClose:()=>void;onConfirm:(track:Track,match:Match)=>Promise<void>;lyricsState?:LyricsState}){
 useUILanguage();
 const ref=useRef<HTMLDialogElement>(null),job=useRef<AbortController|null>(null),saving=useRef(false);
 const [phase,setPhase]=useState<'ready'|'working'|'done'|'saving'|'saved'>('ready'),[result,setResult]=useState<RecognitionResult|null>(null),[error,setError]=useState(''),[copied,setCopied]=useState(false);
 useEffect(()=>{ref.current?.showModal();return()=>job.current?.abort();},[]);
 const run=async()=>{if(job.current||!online)return;const controller=new AbortController();job.current=controller;setPhase('working');setError('');setResult(null);try{const r=await recognizeTrack(track,controller.signal);if(!controller.signal.aborted){setResult(r);setPhase('done');}}catch(e){if(!controller.signal.aborted){setError(e instanceof Error?e.message:'Reconnaissance impossible.');setPhase('ready');}}finally{if(job.current===controller)job.current=null;}};
 const close=()=>{if(saving.current)return;job.current?.abort();onClose()};
 const confirm=async()=>{if(saving.current||result?.status!=='match')return;saving.current=true;setError('');setPhase('saving');try{await onConfirm(track,result);setPhase('saved')}catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.');setPhase('done')}finally{saving.current=false}};
 const matched=result?.status==='match';
 return <dialog ref={ref} className="tm-recognition-dialog tm-recognition-v162" onCancel={e=>{e.preventDefault();close()}}>
 <header><div className="tm-recognition-mark"><AudioLines size={23}/></div><div><small>TELEMUSIC INTELLIGENCE</small><h2>{tr("Identifier par le son")}</h2></div><button aria-label={tr("Fermer")} disabled={phase==='saving'} onClick={close}><X size={20}/></button></header>
 <div className="tm-recognition-original"><small>{tr("INFORMATIONS ACTUELLES")}</small><strong>{track.title}</strong><span>{track.artist}</span></div>
 {phase==='ready'&&<><p>{tr("TeleMusic analyse jusqu'à 12 secondes du fichier sur ton PC. Une empreinte acoustique est envoyée au service Shazam via ShazamIO. Aucune modification sans confirmation.")}</p>{!online&&<p role="alert">{tr("Connexion nécessaire. Vérifie le mode hors ligne.")}</p>}{error&&<p role="alert">{tr(error)}</p>}<button className="tm-recognition-primary" disabled={!online} onClick={()=>void run()}><Search size={17}/>{tr(" Identifier")}</button></>}
 {phase==='working'&&<div className="tm-recognition-working" role="status"><LoaderCircle size={28}/><strong>{tr("Analyse acoustique en cours")}</strong><span>{tr("La lecture musicale reste disponible.")}</span><button onClick={close}>{tr("Fermer")}</button></div>}
 {matched&&(phase==='done'||phase==='saving'||phase==='saved')&&<div className="tm-recognition-result">
 <div className="tm-recognition-arrow"><ArrowDown size={16}/></div>
 <div className="tm-recognition-candidate">{result.coverUrl&&<img className="tm-recognition-cover" src={result.coverUrl} alt={tr("Pochette proposée")}/>}<small>{phase==='saved'?tr('IDENTIFICATION CONFIRMÉE'):tr('CORRESPONDANCE PROPOSÉE')}</small><h3>{result.title}</h3><p>{result.artist}</p><small>{result.provider}{tr(" · Version audio à vérifier")}</small></div>
 {phase==='saved'?<><div className="tm-recognition-lyrics-status" role="status"><ShieldCheck size={20}/><div><strong>{tr("Informations enregistrées")}</strong><span>{tr(lyricsLabels[lyricsState??'queued'])}</span></div></div><p>{tr("Le fichier audio, les pochettes existantes, l'album et les paroles personnelles sont conservés. La recherche utilise les nouvelles informations et la durée réelle.")}</p><button className="tm-recognition-primary" onClick={close}>{tr("Terminer")}</button></>:<><p>{tr("Le titre et l'artiste seront corrigés. Une pochette manquante sera complétée. Les anciennes paroles en ligne seront archivées si l'identité change ; les paroles personnelles restent prioritaires.")}</p>{error&&<p role="alert">{tr(error)}</p>}<button className="tm-recognition-primary" disabled={phase==='saving'} onClick={()=>void confirm()}>{phase==='saving'?<LoaderCircle size={16}/>:<Check size={17}/>} {phase==='saving'?tr('Enregistrement…'):tr('Confirmer et rechercher les paroles')}</button><div className="tm-recognition-secondary"><button disabled={phase==='saving'} onClick={async()=>{try{await navigator.clipboard.writeText(result.title+' - '+result.artist);setCopied(true)}catch{setError('Copie indisponible : sélectionne le texte.')}}}>{copied?<Check size={14}/>:<Copy size={14}/>} {copied?tr('Copié'):tr('Copier')}</button><button disabled={phase==='saving'} onClick={close}>{tr("Conserver les informations actuelles")}</button></div></>}
 </div>}
 {phase==='done'&&!matched&&<><p role="status">{result?.status==='no-match'?tr('Aucune correspondance fiable trouvée.'):tr('Le service acoustique est momentanément indisponible.')}</p><button className="tm-recognition-primary" onClick={()=>setPhase('ready')}>{tr("Réessayer")}</button></>}
 </dialog>;
}
