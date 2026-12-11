// Only route known music API paths through the trusted native host.
const host=window.chrome?.webview;
if(host&&window.__TELEMUSIC_DESKTOP__){
 const original=window.fetch.bind(window),pending=new Map();
 const allowed=new Set(['lyrics','cover','amll','metadata','profile','romaji','artist','recognize','playlist','download','animevideo']);
 host.addEventListener('message',e=>{
  if(typeof e.data!=='string'||!e.data.startsWith('core:response:'))return;
  try{const msg=JSON.parse(e.data.slice(14)),job=pending.get(msg.id);if(job)job.finish(msg);else if(msg.data?.token)host.postMessage("core:release:"+msg.data.token);}catch{}
 });
 window.fetch=async(input,init)=>{
  const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith('/api/music/'))return original(input,init);
  const kind=url.pathname.slice(11);
  if(!allowed.has(kind))return new Response(JSON.stringify({error:'Service non disponible dans Core.'}),{status:501,headers:{'Content-Type':'application/json'}});
  const method=(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
  const signal=init?.signal??(input instanceof Request?input.signal:undefined);
  if(signal?.aborted)throw signal.reason;
  let body=null;
  if(method==='POST'){try{body=JSON.parse(typeof init?.body==='string'?init.body:'null');}catch{return new Response('{}',{status:400});}}
  if(pending.size>=12)return new Response('{}',{status:429});
  const id=crypto.randomUUID();
  return new Promise((resolve,reject)=>{
   let timer;
   const cleanup=()=>{clearTimeout(timer);pending.delete(id);signal?.removeEventListener('abort',abort);};
   const abort=()=>{cleanup();reject(signal?.reason??new DOMException('Cancelled','AbortError'));};
   pending.set(id,{finish:async msg=>{cleanup();
    if(kind==='download'&&msg.status===200){
     const data=msg.data,token=data?.token;
     try{
      if(!/^[a-f0-9]{32}$/.test(token)||!new RegExp('^/__audio/[a-f0-9]{32}/'+token+'/audio\\.(mp3|wav|mp4)$').test(data.url))throw Error('Invalid audio address');
      const response=await original(new URL(data.url,location.href),{cache:'no-store',signal});
      if(!response.ok)throw Error('Audio unavailable');
      const blob=await response.blob();
      if(blob.size!==data.size)throw Error('Incomplete audio');
      resolve(new Response(blob,{status:200,headers:{'Content-Type':data.url.endsWith('.mp4')?'video/mp4':data.url.endsWith('.wav')?'audio/wav':'audio/mpeg'}}));
     }catch(e){reject(e);}finally{if(token)host.postMessage('core:release:'+token);}
     return;
    }
    resolve(new Response(JSON.stringify(msg.data??{}),{status:msg.status>=200&&msg.status<=599?msg.status:503,headers:{'Content-Type':'application/json'}}));}});
   signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(abort,kind==="download"?190000:kind==="playlist"?100000:70000);
   host.postMessage((kind==='playlist'||kind==='download'||kind==='animevideo'?'core:import:':'core:request:')+JSON.stringify({id,kind,method,query:url.search.slice(1),body}));
  });
 };
}
