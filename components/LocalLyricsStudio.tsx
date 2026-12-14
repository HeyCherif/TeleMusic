'use client';
import React,{useEffect,useRef,useState} from 'react';
import {AudioLines,Check,X,LoaderCircle} from 'lucide-react';
import {nativeBridge} from '@/hooks/use-native-media';
import {libraryRepo} from '@/lib/indexeddb';
import type {Track} from '@/lib/types';
type Reply={status:number;data:any};
function ask(command:string,params:Record<string,unknown>={},signal?:AbortSignal):Promise<any>{
 const host=nativeBridge();if(!host)return Promise.reject(Error('Disponible dans TeleMusic Windows.'));
 const request=crypto.randomUUID();
 return new Promise((resolve,reject)=>{
  const finish=()=>{clearTimeout(timer);host.removeEventListener('message',receive);signal?.removeEventListener('abort',abort)};
  const abort=()=>{finish();reject(Error('Analyse annulée.'))};
  const receive=(e:MessageEvent)=>{if(typeof e.data!=='string'||!e.data.startsWith('asr:reply:'))return;try{const r=JSON.parse(e.data.slice(10)) as Reply&{request:string};if(r.request!==request)return;finish();r.status===200?resolve(r.data):reject(Error(r.data.error||'Erreur du moteur local.'))}catch{}};
  const timer=window.setTimeout(()=>{finish();reject(Error('Délai du moteur dépassé.'))},command==='run'?700000:15000);
  host.addEventListener('message',receive);signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return}
  host.postMessage('core:asr:'+JSON.stringify({command,request,...params}));
 });
}
export default function LocalLyricsStudio({track,onClose,onSave}:{track:Track;onClose:()=>void;onSave:(id:string,file:File)=>Promise<void>|void}){
 const ref=useRef<HTMLDialogElement>(null),job=useRef<string|null>(null),controller=useRef<AbortController|null>(null);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[language,setLanguage]=useState('auto'),[status,setStatus]=useState('Vérification du moteur…'),[draft,setDraft]=useState('');
 useEffect(()=>{ref.current?.showModal();let live=true;void ask('status').then(r=>{if(live){setReady(r.ready&&!r.busy);setStatus(r.ready?(r.busy?'Une analyse est déjà en cours.':'Moteur local disponible.'):'Module Whisper absent.')}}).catch(e=>{if(live)setStatus(e.message)});return()=>{live=false;controller.current?.abort();if(job.current)void ask('cancel',{job:job.current}).catch(()=>{})}},[]);
 const cancel=()=>{controller.current?.abort();if(job.current)void ask('cancel',{job:job.current}).catch(()=>{});onClose()};
 const start=async()=>{if(busy||!ready)return;setBusy(true);setDraft('');const c=new AbortController();controller.current=c;
 try{
  const blob=await libraryRepo.getTrackAudioBlob(track.id);if(!blob)throw Error('Audio local indisponible.');
  if(track.durationSec>900||blob.size>80000000)throw Error('15 minutes et 80 Mo maximum.');
  c.signal.throwIfAborted();const begin=await ask('begin',{size:blob.size});job.current=begin.job;c.signal.throwIfAborted();
  for(let offset=0;offset<blob.size;){c.signal.throwIfAborted();const bytes=new Uint8Array(await blob.slice(offset,offset+180000).arrayBuffer());let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));await ask('chunk',{job:job.current,offset,data:btoa(str)},c.signal);offset+=bytes.length;setStatus('Préparation locale : '+Math.round(offset/blob.size*100)+' %');}
  setStatus('Transcription locale en cours…');const result=await ask('run',{job:job.current,language},c.signal);job.current=null;
  const lrc=String(result.lrc||'').replaceAll(String.fromCharCode(13),'').trim();if(!/^\[\d{1,3}:\d{2}[.:]\d+\]\s*\S/m.test(lrc))throw Error('Aucune parole horodatée exploitable.');
  setDraft(lrc);setStatus('Brouillon prêt : relis les paroles et les horodatages.');
 }catch(e){if(job.current)void ask('cancel',{job:job.current}).catch(()=>{});job.current=null;if(!c.signal.aborted)setStatus(e instanceof Error?e.message:'Analyse impossible.');}
 finally{setBusy(false);controller.current=null;}
 };
 return <dialog ref={ref} className="tm-recognition-dialog tm-local-lyrics-studio" onCancel={e=>{e.preventDefault();cancel()}}>
 <header><div className="tm-recognition-mark"><AudioLines size={22}/></div><div><small>LOCAL INTELLIGENCE</small><h2>Paroles par IA</h2></div><button aria-label="Fermer" onClick={cancel}><X size={20}/></button></header>
 <div className="tm-recognition-original"><strong>{track.title}</strong><span>{track.artist}</span></div>
 <p>Whisper analyse le fichier sur cet ordinateur. Les paroles chantées peuvent contenir des erreurs. Aucun audio envoyé sur Internet, aucune modification sans validation.</p>
 <label>Langue <select value={language} disabled={busy} onChange={e=>setLanguage(e.target.value)}>{[['auto','Automatique'],['ja','Japonais'],['en','Anglais'],['fr','Français'],['ko','Coréen'],['es','Espagnol']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <p role="status">{status}</p>
 {draft?<><textarea aria-label="Brouillon LRC" value={draft} onChange={e=>setDraft(e.target.value)} rows={10}/><button className="tm-recognition-primary" disabled={busy||!draft.trim()} onClick={async()=>{setBusy(true);try{await onSave(track.id,new File([draft],'Paroles-IA-locales.lrc',{type:'text/plain'}));onClose()}catch(e){setStatus(String(e));setBusy(false)}}}><Check size={16}/> Valider les paroles</button></>:<button className="tm-recognition-primary" disabled={busy||!ready} onClick={()=>void start()}>{busy?<LoaderCircle size={16}/>:<AudioLines size={16}/>} {busy?'Analyse en cours':'Générer un brouillon synchronisé'}</button>}
 <button onClick={cancel} className="tm-local-lyrics-cancel">{busy?'Annuler l’analyse':'Fermer'}</button></dialog>;
}
