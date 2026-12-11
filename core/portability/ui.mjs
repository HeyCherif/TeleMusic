import {openLibrary,exportLibrary,restoreLibrary} from './storage.mjs';
import {inspect,CHUNK} from './format.mjs';
const host=chrome.webview,$=id=>document.getElementById(id),mode=window.__TM_MODE__;
let pending=null,busy=false,db;
const log=s=>{$('status').textContent=s;};
const call=(op,data='')=>new Promise((resolve,reject)=>{
 if(pending)return reject(Error('Opération concurrente'));
 const timer=setTimeout(()=>{pending=null;reject(Error('Hôte indisponible'));},60000);
 pending=msg=>{clearTimeout(timer);pending=null;msg.ok?resolve(msg):reject(Error(msg.error||'Opération échouée'));};
 host.postMessage(JSON.stringify({op,data}));
});
host.addEventListener('message',e=>{try{pending?.(JSON.parse(e.data));}catch{}});
const b64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
async function write(bytes){for(let i=0;i<bytes.length;i+=CHUNK)await call('write',b64(bytes.subarray(i,i+CHUNK)));}
function lock(value){busy=value;$('export').disabled=value;$('restore').disabled=value||mode.startsWith('source');}
async function runExport(){
 lock(true);
 try{const start=await call('begin');if(start.cancelled){log('Export annulé.');return;}
 const summary=await exportLibrary(db,write,localStorage,(s)=>log('Export en cours : '+s));
 await call('commit');log('Sauvegarde terminée.\n'+JSON.stringify(summary,null,2));
 return summary;
 }catch(e){await call('abort').catch(()=>{});throw e;}finally{lock(false);}
}
async function runRestore(file){
 lock(true);
 try{const result=await restoreLibrary(db,file,localStorage,(s,n)=>log(s+' : '+n+' blocs'));
 log('Restauration terminée.\n'+JSON.stringify({counts:result.counts,audioBytes:result.audioBytes},null,2));return result;
 }finally{lock(false);}
}
$('mode').textContent=mode.startsWith('source')?'Bibliothèque stable : export uniquement.':'Bibliothèque Core : export et restauration sans écrasement.';
try{
 db=await openLibrary();lock(false);log('Prêt.');
 $('export').onclick=()=>{if(!busy)runExport().catch(e=>log(e.message));};
 $('restore').onclick=()=>{if(!busy)$('file').click();};
 $('file').onchange=()=>{const f=$('file').files[0];if(f&&!busy)runRestore(f).catch(e=>log(e.message));$('file').value='';};
 if(mode==='source-auto'){const result=await runExport();await call('audit',JSON.stringify(result));}else if(mode==='source-audit'){const counts={};for(const s of ['tracks','playlists','lyrics','meta','audio_blobs'])counts[s]=await new Promise((resolve,reject)=>{const r=db.transaction(s).objectStore(s).count();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});await call('audit',JSON.stringify(counts));}else if(mode.startsWith('qa-')){
  const mod=await import('./qa.mjs');await mod.runQA({mode,db,runExport,runRestore,log,call});
 }
}catch(e){log(e.message);if(mode.startsWith('qa-'))host.postMessage(JSON.stringify({op:'qa',data:JSON.stringify({ok:false,error:e.message})}));}
