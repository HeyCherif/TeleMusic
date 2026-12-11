import {MAGIC,STORES,LOCAL_KEYS,CHUNK,frame,inspect,recordKey} from './format.mjs';
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const done=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=t.onerror=()=>reject(t.error??Error('Transaction interrompue'));});
export async function openLibrary(){
 const r=indexedDB.open('telemusic_local_db',1);
 r.onupgradeneeded=()=>{for(const s of STORES)if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s,{keyPath:s==='meta'?'key':s==='lyrics'?'trackId':'id'});};
 return req(r);
}
const keys=(db,s)=>req(db.transaction(s).objectStore(s).getAllKeys());
const get=(db,s,k)=>req(db.transaction(s).objectStore(s).get(k));
async function put(db,s,row){const t=db.transaction(s,'readwrite'),end=done(t);t.objectStore(s).add(row);await end;}
export async function exportLibrary(db,write,storage=localStorage,progress=()=>{}){
 const counts={},local={};let audioBytes=0; const trackIds=await keys(db,"tracks"),audioIds=new Set(await keys(db,"audio_blobs"));if(trackIds.length!==audioIds.size||trackIds.some(id=>!audioIds.has(id)))throw Error("Inventaire pistes/audio incohérent : export interrompu.");
 await write(MAGIC);await write(await frame(1,JSON.stringify({format:'TeleMusic Backup',version:1,createdAt:new Date().toISOString()})));
 for(const s of STORES){
  const ids=await keys(db,s);counts[s]=ids.length;
  for(const id of ids){
   const row=await get(db,s,id);if(!row)throw Error('Bibliothèque modifiée pendant export');
   recordKey(s,row);
   if(s==='audio_blobs'){
    const b=row.blob;if(!(b instanceof Blob)||b.size<1||b.size>1024*1024*1024)throw Error('Audio absent ou trop volumineux');
    await write(await frame(3,JSON.stringify({id:row.id,size:b.size,mime:b.type})));
    for(let pos=0;pos<b.size;pos+=CHUNK)await write(await frame(4,new Uint8Array(await b.slice(pos,pos+CHUNK).arrayBuffer())));
    audioBytes+=b.size;
   }else await write(await frame(2,JSON.stringify({store:s,row})));
   progress(s,id);
  }
 }
 for(const k of LOCAL_KEYS){const v=storage.getItem(k);if(v!==null)local[k]=v;}
 await write(await frame(5,JSON.stringify(local)));
 await write(await frame(6,JSON.stringify({counts,audioBytes})));
 return {counts,audioBytes};
}
export async function restoreLibrary(db,file,storage=localStorage,progress=()=>{}){
 const marker='telemusic.restore.incomplete';
 if(storage.getItem(marker))throw Error('Restauration précédente interrompue. Ne pas écraser cette base.');
 for(const s of STORES)if((await keys(db,s)).length)throw Error('La bibliothèque cible doit être entièrement vide.');
 for(const k of LOCAL_KEYS)if(storage.getItem(k)!==null)throw Error('La session cible doit être vide.');
 const info=await inspect(file,undefined,undefined,n=>progress('verification',n));
 storage.setItem(marker,'1');
 const inserted=[];let current=null,parts=[];
 try{
  await inspect(file,async(s,row)=>{await put(db,s,row);inserted.push([s,recordKey(s,row)]);},async(event,data)=>{
   if(event==='start'){current=data;parts=[];}
   if(event==='chunk'){parts.push(file.slice(data.offset,data.offset+data.length));}
   if(event==='end'){const blob=new Blob(parts,{type:current.mime});await put(db,'audio_blobs',{id:current.id,blob});inserted.push(['audio_blobs',current.id]);current=null;parts=[];}
  },n=>progress('restauration',n));
  for(const [k,v] of Object.entries(info.local))storage.setItem(k,v);
  storage.removeItem(marker);return info;
 }catch(e){
  try{
   for(const [s,k] of inserted.reverse()){const t=db.transaction(s,'readwrite'),end=done(t);t.objectStore(s).delete(k);await end;}
   for(const k of LOCAL_KEYS)storage.removeItem(k);
   storage.removeItem(marker);
  }catch{throw Error('Restauration interrompue et nettoyage incomplet. Conserver la source et la sauvegarde.');}
  throw e;
 }
}
