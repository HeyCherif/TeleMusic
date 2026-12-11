export type ArtistPortrait={image:string;name:string;description:string;credit:string;license:string;source:string};
type Candidate={id:string;label?:string;description?:string;aliases?:string[]};
const norm=(s:string)=>s.normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/g,' ');
export function chooseArtist(name:string,rows:Candidate[]){
 const exact=rows.filter(r=>/^Q\d+$/.test(r.id)&&[r.label,...(r.aliases??[])].some(x=>x&&norm(x)===norm(name))&&/\b(singer|musician|rapper|songwriter|vocalist|composer|producer|band|musical group|disc jockey|dj|music duo|music group|guitarist|idol|recording artist)\b/i.test(r.description??''));
 return [...new Set(exact.map(r=>r.id))].length===1?exact[0]:null;
}
async function api(base:string,params:Record<string,string>){
 const r=await fetch(base+'?'+new URLSearchParams({...params,format:'json',origin:'*'}),{signal:AbortSignal.timeout(12000),credentials:'omit'});
 if(r.status===429)wikiCooldown=Date.now()+3600000;
 if(!r.ok)throw Error('Artist catalogue unavailable');
 return r.json();
}
let wikiCooldown=0;
const wiki='https://www.wikidata.org/w/api.php',commons='https://commons.wikimedia.org/w/api.php';
const plain=(s:string)=>{const doc=new DOMParser().parseFromString(s,'text/html');return (doc.body.textContent??'').trim().slice(0,350);};
export async function lookupArtistPortrait(name:string):Promise<ArtistPortrait|null>{
 const found=await api(wiki,{action:'wbsearchentities',search:name,language:'en',uselang:'en',limit:'15',type:'item'});
 const artist=chooseArtist(name,found.search??[]);if(!artist)return null;
 const entity=await api(wiki,{action:'wbgetentities',ids:artist.id,props:'claims'});
 const file=entity.entities?.[artist.id]?.claims?.P18?.find((x:any)=>x.rank!=='deprecated')?.mainsnak?.datavalue?.value;
 if(typeof file!=='string'||file.length>300)return null;
 const info=await api(commons,{action:'query',titles:'File:'+file,prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'320',iiextmetadatafilter:'Artist|LicenseShortName'});
 const row:any=Object.values(info.query?.pages??{})[0],im=row?.imageinfo?.[0];if(!im)return null;
 const url=new URL(im.thumburl||im.url);if(url.protocol!=='https:'||url.hostname!=='upload.wikimedia.org')return null;
 const credit=plain(im.extmetadata?.Artist?.value??''),license=plain(im.extmetadata?.LicenseShortName?.value??'');
 if(!credit||!license)return null;
 const response=await fetch(url,{signal:AbortSignal.timeout(12000),credentials:'omit'});if(!response.ok)throw Error('Artist image unavailable');
 const blob=await response.blob();if(blob.size>1_000_000||!/^image\/(jpeg|png|webp)$/.test(blob.type))return null;
 const image=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob);});
 return {image,name:artist.label||name,description:artist.description||'',credit,license,source:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replace(/ /g,'_'))};
}
const cacheName='tm-artist-portraits-v1';
type Entry={at:number;value:ArtistPortrait|null};
const mem=new Map<string,Entry>(),pending=new Map<string,Promise<ArtistPortrait|null>>();let queue:Promise<unknown>=Promise.resolve();
function remember(key:string,entry:Entry){mem.delete(key);mem.set(key,entry);let bytes=0;for(const v of mem.values())bytes+=v.value?.image.length??0;while(mem.size>64||bytes>16_000_000){const first=mem.keys().next().value;if(first===undefined)break;bytes-=mem.get(first)?.value?.image.length??0;mem.delete(first);}}
const cacheKey=(name:string)=>new URL('/__artist_cache/'+encodeURIComponent(norm(name)),location.origin).href;
export async function artistPortrait(name:string,online:boolean){
 const key=norm(name);if(!key||key==='artiste local'||key==='artiste inconnu'||key==='artistes non identifiés')return null;
 let entry=mem.get(key);let cache:Cache|undefined;
 try{cache=await caches.open(cacheName);if(!entry){const res=await cache.match(cacheKey(name));if(res)entry=await res.json();}}catch{}
 if(entry&&(entry.value||Date.now()-entry.at<7*86400000)){remember(key,entry);return entry.value;}
 if(!online)return null;
 if(pending.has(key))return pending.get(key)!;
 const task=queue.catch(()=>{}).then(async()=>{await new Promise(r=>setTimeout(r,2200));try{let value:ArtistPortrait|null=null;if(Date.now()>wikiCooldown){try{value=await lookupArtistPortrait(name);}catch{wikiCooldown=Date.now()+60000+Math.max(0,wikiCooldown-Date.now());}}if(!value&&typeof window!=='undefined'&&(window as any).__TELEMUSIC_DESKTOP__){const res=await fetch('/api/music/artist?'+new URLSearchParams({artist:name}),{signal:AbortSignal.timeout(70000)});if(!res.ok)throw Error('Artist service unavailable');value=(await res.json()).result??null;}const record={at:Date.now(),value};remember(key,record);try{await cache?.put(cacheKey(name),new Response(JSON.stringify(record),{headers:{'Content-Type':'application/json'}}));}catch{}return value;}catch{return null;}});
 pending.set(key,task);queue=task;try{return await task;}finally{pending.delete(key);}
}
