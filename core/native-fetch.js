// Only route known music API paths through the trusted native host.
const host=window.chrome?.webview;
if(host&&window.__TELEMUSIC_DESKTOP__){
 const original=window.fetch.bind(window),pending=new Map();
 const allowed=new Set(['lyrics','cover','amll','metadata','profile','romaji']);
 host.addEventListener('message',e=>{
  if(typeof e.data!=='string'||!e.data.startsWith('core:response:'))return;
  try{const msg=JSON.parse(e.data.slice(14)),job=pending.get(msg.id);if(job)job.finish(msg);}catch{}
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
   pending.set(id,{finish:msg=>{cleanup();resolve(new Response(JSON.stringify(msg.data??{}),{status:msg.status>=200&&msg.status<=599?msg.status:503,headers:{'Content-Type':'application/json'}}));}});
   signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(abort,70000);
   host.postMessage('core:request:'+JSON.stringify({id,kind,method,query:url.search.slice(1),body}));
  });
 };
}
