(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),ok=(c,m)=>{if(!c)throw Error(m);};
 const until=async(fn,label)=>{for(let i=0;i<100;i++){const r=fn();if(r)return r;await wait(100);}throw Error(label);};
 const nav=await until(()=>document.querySelector('[aria-label="Navigation principale"]'),'Navigation absent');
 const click=s=>{const b=[...nav.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(s));ok(b,'Navigation '+s);b.click();};
 const page=id=>document.querySelector('[data-section="'+id+'"]');
 const timings=[];
 for(const [label,id] of [['Param','settings'],['Accueil','home'],['Biblioth','library'],['Param','settings']]){
  const t=performance.now();click(label);await until(()=>page(id),'Page '+id);timings.push(Math.round(performance.now()-t));
  ok(document.querySelectorAll('[data-section]').length===1,'Two pages mounted');
 }
 const main=document.querySelector('main');main.scrollTop=180;await wait(180);const old=main.scrollTop;ok(old>0,'Settings not scrollable');
 click('Accueil');await until(()=>page('home'),'Home missing');click('Param');await until(()=>page('settings'),'Settings missing');await wait(150);
 ok(Math.abs(document.querySelector("main").scrollTop-old)<3,'Scroll not restored '+old+' / '+document.querySelector("main").scrollTop);
 const themes=[];
 for(const name of ['Liquid Glass','Midnight','Frosted','OLED','Adaptive']){
  const b=document.querySelector('.tm-theme-card[aria-label="'+name+'"]');ok(b,'Theme missing');b.click();await wait(120);themes.push({name,background:getComputedStyle(document.querySelector('.ambient-backdrop')).backgroundImage,glass:getComputedStyle(document.querySelector('.tm-appearance-panel')).backdropFilter});
 }
 ok(new Set(themes.map(t=>t.background)).size===5,'Themes not distinct');
 const miniButton=document.querySelector('.tm-window-actions button[aria-label="Mini-lecteur"]');ok(miniButton,'Mini button missing');miniButton.click();
 const mini=await until(()=>document.querySelector('.tm-mini-v094'),'Mini not opened');await wait(200);
 const rect=mini.getBoundingClientRect(),controls=mini.querySelector('.tm-mini-volume').getBoundingClientRect();
 ok(controls.bottom<=rect.bottom+2,'Volume clipped');ok(mini.querySelector('[aria-label="Réglages audio"]'),'Settings missing');
 mini.querySelector('[aria-label="Réglages audio"]').click();await until(()=>document.querySelector('dialog[open]'),'Sound dialog missing');
 document.querySelector('dialog[open]').close();
 const restore=document.querySelector('.tm-window-actions button[aria-label="Restaurer le lecteur"]');ok(restore,'Restore missing');restore.click();
 await until(()=>!document.querySelector('.tm-mini-v094'),'Restore failed');
 chrome.webview.postMessage('qa:'+JSON.stringify({ok:true,pages:timings,scroll:old,restoredScroll:old,themes:themes.length,mini:{width:rect.width,height:rect.height,volumeFits:true},soundDialog:true,restored:true}));
})().catch(e=>chrome.webview.postMessage('qa:'+JSON.stringify({ok:false,error:String(e)})));