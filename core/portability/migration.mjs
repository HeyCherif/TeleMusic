import {openLibrary,restoreLibrary} from './storage.mjs';
import {inspect,STORES} from './format.mjs';
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const get=(db,s,k)=>req(db.transaction(s).objectStore(s).get(k));
const status=s=>document.getElementById('status').textContent=s;
const report=(type,data)=>chrome.webview.postMessage(JSON.stringify({type,data}));
const ok=(value,message)=>{if(!value)throw Error(message);};
window.startMigration=async()=>{
 let db;
 try{
 const file=document.getElementById('backup').files[0];ok(file,'Sauvegarde non sélectionnée');
 db=await openLibrary();
 const restored=await restoreLibrary(db,file,localStorage,(stage,n)=>{if(n%100===0){status(stage+' : '+n+' blocs');report('progress',{stage,n});}});
 let current=null,offset=0,verifiedAudio=0,verifiedRecords=0;
 const summary=await inspect(file,async(s,row)=>{
 const key=s==='meta'?row.key:s==='lyrics'?row.trackId:row.id;
 const actual=await get(db,s,key);
 ok(JSON.stringify(actual)===JSON.stringify(row),'Enregistrement différent : '+s);verifiedRecords++;
 },async(event,data)=>{
 if(event==='start'){const row=await get(db,'audio_blobs',data.id);ok(row?.blob?.size===data.size&&row.blob.type===data.mime,'Taille ou format audio différent');current=row.blob;offset=0;}
 if(event==='chunk'){
 const expected=new Uint8Array(await file.slice(data.offset,data.offset+data.length).arrayBuffer());
 const actual=new Uint8Array(await current.slice(offset,offset+data.length).arrayBuffer());
 ok(expected.length===actual.length&&expected.every((b,i)=>b===actual[i]),'Audio différent');offset+=data.length;verifiedAudio+=data.length;
 }
 if(event==='end'){ok(offset===current.size,'Audio incomplet');current=null;}
 },n=>{if(n%100===0){status('Vérification de la copie : '+n+' blocs');report('progress',{stage:'comparison',n});}});
 for(const s of STORES)ok(await req(db.transaction(s).objectStore(s).count())===summary.counts[s],'Inventaire différent : '+s);
 for(const [k,v] of Object.entries(summary.local))ok(localStorage.getItem(k)===v,'Session différente');
 ok(verifiedAudio===restored.audioBytes,'Total audio différent');
 status('Migration vérifiée.');
 report('result',{ok:true,counts:summary.counts,verifiedAudio,verifiedRecords,session:Object.keys(summary.local).includes('telemusic.session.v1')});
 }catch(e){status(e.message);report('result',{ok:false,error:e.message});}finally{db?.close();}
};
report('ready',{});
