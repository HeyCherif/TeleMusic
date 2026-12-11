'use client';
import {useEffect,useState} from 'react';
import {Minus,Square,Copy,X,AudioLines,PanelTopClose,PanelTopOpen,ChevronDown} from 'lucide-react';
type Host={postMessage:(message:string)=>void;addEventListener:(event:string,fn:(event:MessageEvent)=>void)=>void;removeEventListener:(event:string,fn:(event:MessageEvent)=>void)=>void};
function bridge(){return (window as unknown as {chrome?:{webview?:Host}}).chrome?.webview;}
export default function DesktopTitlebar(){
 const [desktop,setDesktop]=useState(false);
 const [maximized,setMaximized]=useState(false);
 const [mini,setMini]=useState(false);
 useEffect(()=>{
   const host=bridge();
   if(!host||!(window as unknown as {__TELEMUSIC_DESKTOP__?:boolean}).__TELEMUSIC_DESKTOP__)return;
   setDesktop(true);
   const receive=(e:MessageEvent)=>{if(e.data==='maximized')setMaximized(true);if(e.data==='restored')setMaximized(false);if(e.data==='window:mini:on')setMini(true);if(e.data==='window:mini:off')setMini(false);};
   host.addEventListener('message',receive);host.postMessage('window:state');
   return()=>host.removeEventListener('message',receive);
 },[]);
 if(!desktop)return null;
 const send=(m:string)=>{if(m==='close'||m==='tray')window.dispatchEvent(new Event('tm-session-flush'));bridge()?.postMessage('window:'+m);};
 return <header className="tm-titlebar" aria-label="Commandes de la fenêtre">
   <div className="tm-titlebar-drag" onPointerDown={e=>{if(e.button===0&&e.detail!==2)send('drag');}} onDoubleClick={()=>send('maximize')}>
      <span className="tm-titlebar-mark"><AudioLines size={17} strokeWidth={1.8}/></span>
      <span className="tm-titlebar-name">TeleMusic</span>{!mini&&<span className="tm-titlebar-sub">Sound in Glass</span>}
   </div>
   <div className="tm-window-actions">
      <button aria-label={mini?"Restaurer le lecteur":"Mini-lecteur"} title={mini?"Restaurer le lecteur":"Mini-lecteur"} onClick={()=>send("mini")}>{mini?<PanelTopOpen size={16}/>:<PanelTopClose size={16}/>}</button>
      <button aria-label="Réduire dans la zone de notification" title="Lecture en arrière-plan" onClick={()=>send("tray")}><ChevronDown size={17}/></button>
      <button aria-label="Réduire la fenêtre" title="Réduire" onClick={()=>send('minimize')}><Minus size={16}/></button>
      {!mini&&<button aria-label={maximized?'Restaurer la fenêtre':'Agrandir la fenêtre'} title={maximized?'Restaurer':'Agrandir'} onClick={()=>send('maximize')}>{maximized?<Copy size={13}/>:<Square size={13}/>}</button>}
      <button className="tm-window-close" aria-label="Fermer la fenêtre" title="Fermer" onClick={()=>send('close')}><X size={17}/></button>
   </div>
 </header>;
}
