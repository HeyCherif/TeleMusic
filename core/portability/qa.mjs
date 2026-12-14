import {inspect,STORES} from './format.mjs';
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const check=(v,m)=>{if(!v)throw Error(m);};
const get=(db,s,k)=>req(db.transaction(s).objectStore(s).get(k));
async function put(db,s,row){const t=db.transaction(s,'readwrite');await new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=t.onerror=reject;t.objectStore(s).put(row);});}
const reply=data=>chrome.webview.postMessage(JSON.stringify({op:'qa',data:JSON.stringify(data)}));
const id='qa-synthetic-v1';
const sample=()=>{const a=new Uint8Array(1300000);for(let i=0;i<a.length;i++)a[i]=i%251;return a;};
export async function runQA({mode,db,runExport,runRestore}){
 try{
 if(mode==='qa-source'){
 await put(db,'tracks',{id,title:'Test 日本語',artist:'QA',source:'local',coverUrl:'data:image/png;base64,QA',durationSec:5});
 await put(db,'audio_blobs',{id,blob:new Blob([sample()],{type:'audio/wav'})});
 await put(db,'playlists',{id:'playlist-qa',name:'Test',trackIds:[id]});
 await put(db,'lyrics',{trackId:id,rawLrc:'[00:01.00]Test'});
 for(const [key,value] of Object.entries({favorites:[id],playCounts:{[id]:3},settings:{offlineMode:true},listeningHistoryV1:{[id]:{seconds:10,lastPlayedAt:123}},['onlineLyrics:'+id]:{trackId:id,lines:[{text:'Test',words:[{text:'Test',startMs:1,endMs:2}]}]},['romaji:'+id]:{key:'test',lines:['test']}}))await put(db,'meta',{key,value});
 localStorage.setItem('telemusic.session.v1',JSON.stringify({id,position:2}));
 const result=await runExport();check(result.audioBytes===1300000,'export size');reply({ok:true,...result});return;
 }
 const response=await fetch('./qa-synthetic.tmbackup');check(response.ok,'backup missing');
 const file=await response.blob(),info=await inspect(file);check(info.audioBytes===1300000,'inspect size');
 const broken=new Uint8Array(await file.arrayBuffer());broken[60]^=1;
 let rejected=false;try{await runRestore(new Blob([broken]));}catch{rejected=true;}
 check(rejected,'corruption accepted');for(const s of STORES)check((await req(db.transaction(s).objectStore(s).count()))===0,'corrupt restore wrote data');
 await runRestore(file);
 const restored=await get(db,'audio_blobs',id),actual=new Uint8Array(await restored.blob.arrayBuffer());check(actual.length===1300000&&actual.every((x,i)=>x===i%251),'audio altered');
 check((await get(db,'tracks',id)).title==='Test 日本語','metadata lost');check((await get(db,'playlists','playlist-qa')).trackIds[0]===id,'playlist lost');
 check((await get(db,'lyrics',id)).rawLrc==='[00:01.00]Test','LRC lost');check((await get(db,'meta','onlineLyrics:'+id)).value.lines[0].words[0].endMs===2,'word timing lost');
 check((await get(db,'meta','favorites')).value[0]===id,'favorites lost');check((await get(db,'meta','settings')).value.offlineMode,'settings lost');check(JSON.parse(localStorage.getItem('telemusic.session.v1')).position===2,'session lost');
 let duplicate=false;try{await runRestore(file);}catch{duplicate=true;}check(duplicate,'nonempty target overwritten');
 reply({ok:true,corruptionRejected:true,overwriteRejected:true,audioBytes:actual.length,counts:info.counts,session:true,wordTiming:true,unicode:true});
 }catch(e){reply({ok:false,error:e.message});}
}
