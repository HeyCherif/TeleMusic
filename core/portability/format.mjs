export const MAGIC=new TextEncoder().encode('TMBACK01');
export const STORES=['tracks','playlists','lyrics','meta','audio_blobs'];
export const LOCAL_KEYS=['telemusic.session.v1','telemusic.youtube.jobs'];
export const CHUNK=512*1024,MAX_FRAME=16*1024*1024;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const digest=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export async function frame(type,data){
 const body=typeof data==='string'?enc.encode(data):data;
 if(body.length>MAX_FRAME)throw Error('Bloc trop volumineux');
 const bytes=new Uint8Array(37+body.length);bytes[0]=type;
 new DataView(bytes.buffer).setUint32(1,body.length,true);bytes.set(await digest(body),5);bytes.set(body,37);return bytes;
}
export async function* readFrames(file){
 if(!same(new Uint8Array(await file.slice(0,8).arrayBuffer()),MAGIC))throw Error('Format de sauvegarde invalide');
 let pos=8;
 while(pos<file.size){
  const h=new Uint8Array(await file.slice(pos,pos+37).arrayBuffer());if(h.length!==37)throw Error('En-tête tronqué');
  const len=new DataView(h.buffer).getUint32(1,true);if(len>MAX_FRAME||pos+37+len>file.size)throw Error('Bloc invalide ou tronqué');
  const bytes=new Uint8Array(await file.slice(pos+37,pos+37+len).arrayBuffer());if(!same(await digest(bytes),h.slice(5)))throw Error('Empreinte SHA-256 incorrecte');
  yield {type:h[0],bytes,offset:pos+37};pos+=37+len;
 }
}
export const json=bytes=>JSON.parse(dec.decode(bytes));
export function recordKey(store,row){
 const key=store==='meta'?'key':store==='lyrics'?'trackId':'id';
 if(!row||typeof row!=='object'||typeof row[key]!=='string'||!row[key]||row[key].length>512)throw Error('Clé de donnée invalide');
 return row[key];
}
export async function inspect(file,onRecord=async()=>{},onAudio=async()=>{},progress=()=>{}){
 const keys=Object.fromEntries(STORES.map(s=>[s,new Set()])),counts=Object.fromEntries(STORES.map(s=>[s,0]));
 let audio=null,footer=null,local=null,bytes=0,frames=0,header=false;
 for await(const f of readFrames(file)){
  if(footer)throw Error('Données après la fin');
  if(!header){const h=json(f.bytes);if(f.type!==1||h.version!==1||h.format!=='TeleMusic Backup')throw Error('Version non reconnue');header=true;continue;}
  if(f.type===2&&!audio){
   const {store,row}=json(f.bytes);
   if(!STORES.includes(store)||store==='audio_blobs')throw Error('Table inconnue');
   const k=recordKey(store,row);if(keys[store].has(k))throw Error('Clé en double');
   keys[store].add(k);counts[store]++;await onRecord(store,row);
  }else if(f.type===3&&!audio){
   const a=json(f.bytes);const k=recordKey('audio_blobs',a);
   if(keys.audio_blobs.has(k)||!Number.isSafeInteger(a.size)||a.size<1||a.size>1024*1024*1024||typeof a.mime!=='string'||a.mime.length>128)throw Error('Audio invalide');
   audio={...a,received:0};keys.audio_blobs.add(k);counts.audio_blobs++;
   await onAudio('start',audio);
  }else if(f.type===4&&audio){
   if(!f.bytes.length||f.bytes.length>CHUNK||audio.received+f.bytes.length>audio.size)throw Error('Taille audio incohérente');
   audio.received+=f.bytes.length;bytes+=f.bytes.length;await onAudio('chunk',{offset:f.offset,length:f.bytes.length});
   if(audio.received===audio.size){await onAudio('end',audio);audio=null;}
  }else if(f.type===5&&!audio&&!local){
   local=json(f.bytes);if(!local||typeof local!=='object'||Object.keys(local).some(k=>!LOCAL_KEYS.includes(k)||typeof local[k]!=='string'))throw Error('Session invalide');
  }else if(f.type===6&&!audio){
   footer=json(f.bytes);if(!footer||footer.audioBytes!==bytes||STORES.some(s=>footer.counts?.[s]!==counts[s]))throw Error('Inventaire incohérent');
  }else throw Error('Ordre des blocs invalide');
  progress(++frames);
 }
 if(!header||!footer||audio||!local)throw Error('Sauvegarde incomplète');
 for(const id of keys.audio_blobs)if(!keys.tracks.has(id))throw Error('Audio sans piste');
 for(const id of keys.tracks)if(!keys.audio_blobs.has(id))throw Error('Piste sans audio');
 return {counts,audioBytes:bytes,local};
}
