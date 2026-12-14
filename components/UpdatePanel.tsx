'use client';
import React,{useEffect,useState} from 'react';
import {nativeBridge} from '@/hooks/use-native-media';
import {useUILanguage} from '@/lib/ui-locale';
import {isMobileShell} from '@/lib/platform';
import {APP_VERSION,RELEASES_API,selectUpdate,type UpdateInfo} from '@/lib/update-policy';
const listeners=new Set<()=>void>();let result:UpdateInfo|null=null,phase='idle',progress=0,error=false,last=0,pending:Promise<void>|null=null;
const notify=()=>listeners.forEach(f=>f());
function download(){
 if(!result||phase==='downloading'||phase==='ready')return;
 phase='downloading';progress=0;error=false;notify();
 nativeBridge()?.postMessage('update:download:'+JSON.stringify(result));
}
async function check(force=false){
 if(pending)return pending;if(phase==="downloading"||phase==="ready")return;
 if(!navigator.onLine||(!force&&Date.now()-last<3600000))return;
 phase='checking';error=false;notify();
 pending=(async()=>{try{const response=await fetch(RELEASES_API,{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error();result=selectUpdate(await response.json());last=Date.now();phase=result?'available':'current';if(result&&localStorage.getItem('tm.autoDownload')==='yes')download();}catch{phase='idle';error=true;}finally{pending=null;notify();}})();
 return pending;
}
export function useUpdateCheck(enabled:boolean){
 useEffect(()=>{if(!enabled||isMobileShell()||!nativeBridge())return;const t=setTimeout(()=>void check(),7000);const i=setInterval(()=>void check(),3600000);return()=>{clearTimeout(t);clearInterval(i)};},[enabled]);
 useEffect(()=>{const h=nativeBridge();if(!h)return;const receive=(e:MessageEvent)=>{if(typeof e.data!=='string'||!e.data.startsWith('update:status:'))return;try{const d=JSON.parse(e.data.slice(14));phase=d.state;progress=d.progress||0;error=phase==='failed';notify();}catch{}};h.addEventListener('message',receive);return()=>h.removeEventListener('message',receive);},[]);
}
export default function UpdatePanel({offline}:{offline:boolean}){
 const lang=useUILanguage(),[,refresh]=useState(0);useEffect(()=>{const f=()=>refresh(n=>n+1);listeners.add(f);return()=>{listeners.delete(f)}},[]);
 const L=(fr:string,en:string,es:string)=>lang==='en'?en:lang==='es'?es:fr;
 if(isMobileShell()||!nativeBridge())return null;
 return <section className="glass-g1 rounded-2xl p-5 flex flex-col gap-3 lg:col-span-2"><div className="flex items-center justify-between gap-3 flex-wrap"><div><h2 className="font-semibold">{L('Mises à jour','Updates','Actualizaciones')}</h2><p className="text-xs text-white/60 mt-1">TeleMusic {APP_VERSION} · GitHub</p></div><button className="glass-button rounded-xl px-3 py-2 text-xs disabled:opacity-40" disabled={offline||phase==='checking'||phase==='downloading'} onClick={()=>void check(true)}>{L('Vérifier','Check','Buscar')}</button></div>
 <p className="text-xs text-white/70" role="status">{offline?L('Mode hors connexion','Offline mode','Modo sin conexión'):phase==='checking'?L('Recherche en cours…','Checking…','Buscando…'):phase==='current'?L('Vous êtes à jour.','You are up to date.','Estás al día.'):phase==='downloading'?L('Téléchargement vérifié en cours…','Downloading and verifying…','Descargando y verificando…'):phase==='ready'?L('Signature vérifiée. Redémarrez pour installer.','Signature verified. Restart to install.','Firma verificada. Reinicia para instalar.'):error?L('Impossible de terminer. Réessayez.','Could not complete. Try again.','No se pudo completar. Inténtalo de nuevo.'):result?L('Nouvelle version : ','New version: ','Nueva versión: ')+result.version:L('Recherche automatique au démarrage.','Automatically checks at startup.','Búsqueda automática al iniciar.')}</p>
 {phase==='downloading'&&<progress max={100} value={progress} className="w-full"/>}
 {result&&phase!=='downloading'&&phase!=='ready'&&<button disabled={offline} className="glass-button rounded-xl px-3 py-2 text-sm" onClick={download}>{L('Télécharger la mise à jour','Download update','Descargar actualización')} · {Math.round(result.size/1048576)} MB</button>}
 {phase==='ready'&&<button className="glass-button rounded-xl px-3 py-2 text-sm" onClick={()=>nativeBridge()?.postMessage('update:folder')}>{L('Ouvrir le dossier','Open folder','Abrir carpeta')}</button>}
 {phase==='ready'&&<button className="glass-button rounded-xl px-3 py-2" onClick={()=>nativeBridge()?.postMessage('update:install')}>{L('Redémarrer et installer','Restart and install','Reiniciar e instalar')}</button>}
 <label><input type="checkbox" defaultChecked={localStorage.getItem('tm.autoDownload')==='yes'} onChange={e=>localStorage.setItem('tm.autoDownload',e.target.checked?'yes':'no')}/> {L('Téléchargement automatique','Automatic downloads','Descargas automáticas')}</label>
 <small className="text-white/45">{L('Installation après confirmation uniquement.','Installation requires confirmation.','La instalación requiere confirmación.')}</small></section>;
}

export function UpdateNotice({offline,onOpen}:{offline:boolean;onOpen:()=>void}){const lang=useUILanguage(),[,refresh]=useState(0);useEffect(()=>{const f=()=>refresh(n=>n+1);listeners.add(f);return()=>{listeners.delete(f)}},[]);if(offline||isMobileShell()||!nativeBridge()||!result||!['available','ready'].includes(phase))return null;const message=lang==='en'?'Update available':lang==='es'?'Actualización disponible':'Mise à jour disponible';return <button type="button" onClick={onOpen} className="glass-button rounded-xl px-3 py-2 text-xs mx-4 mt-2 mb-1 self-end">{message} · {result.version}</button>}
