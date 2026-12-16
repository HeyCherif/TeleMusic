'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import {useEffect,useState} from 'react';
import ReactiveMark from './ReactiveMark';
import {Minus,Square,Copy,X,AudioLines,PanelTopClose,PanelTopOpen,ChevronDown,Maximize,Minimize,RectangleHorizontal} from 'lucide-react';
type Host={postMessage:(message:string)=>void;addEventListener:(event:string,fn:(event:MessageEvent)=>void)=>void;removeEventListener:(event:string,fn:(event:MessageEvent)=>void)=>void};
function bridge(){return (window as unknown as {chrome?:{webview?:Host}}).chrome?.webview;}
export default function DesktopTitlebar({playing,animateLogo,readSpectrum}:{playing:boolean;animateLogo:boolean;readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number}){
 useUILanguage();
 const [desktop,setDesktop]=useState(false);
 const [maximized,setMaximized]=useState(false);
 const [mini,setMini]=useState(false);
 const [fullscreen,setFullscreen]=useState(false);
 const [island,setIsland]=useState(false);
 useEffect(()=>{
   const host=bridge();
   if(!host||!(window as unknown as {__TELEMUSIC_DESKTOP__?:boolean}).__TELEMUSIC_DESKTOP__)return;
   setDesktop(true);
   const receive=(e:MessageEvent)=>{if(e.data==='island:on')setIsland(true);if(e.data==='island:off')setIsland(false);if(e.data==='maximized')setMaximized(true);if(e.data==='restored')setMaximized(false);if(e.data==='window:mini:on')setMini(true);if(e.data==='window:mini:off')setMini(false);if(e.data==='window:fullscreen:on')setFullscreen(true);if(e.data==='window:fullscreen:off')setFullscreen(false);};
   const key=(e:KeyboardEvent)=>{if(e.key==='F11'&&!e.repeat){e.preventDefault();host.postMessage('window:fullscreen');}};window.addEventListener('keydown',key);host.addEventListener('message',receive);host.postMessage('window:state');host.postMessage('island:state');
   return()=>{window.removeEventListener('keydown',key);host.removeEventListener('message',receive);};
 },[]);
 if(!desktop)return null;
 const send=(m:string)=>{if(m==='close'||m==='tray')window.dispatchEvent(new Event('tm-session-flush'));bridge()?.postMessage('window:'+m);};
 return <header className="tm-titlebar" aria-label={tr("Commandes de la fenêtre")}>
   <div className="tm-titlebar-drag" onPointerDown={e=>{if(e.button===0&&e.detail!==2)send('drag');}} onDoubleClick={()=>send('maximize')}>
      <span className="tm-titlebar-mark"><ReactiveMark playing={playing} enabled={animateLogo} readSpectrum={readSpectrum}/></span>
      <span className="tm-titlebar-name">TeleMusic</span>{!mini&&<span className="tm-titlebar-sub">Sound in Glass</span>}
   </div>
   <div className="tm-window-actions">
      <button type="button" aria-label="Dynamic Island" title="Dynamic Island" aria-pressed={island} onClick={()=>bridge()?.postMessage("island:toggle")}><RectangleHorizontal size={17}/></button>
      {!mini&&<button aria-label={fullscreen?tr("Quitter le plein écran"):tr("Plein écran")} title={(fullscreen?tr("Quitter le plein écran"):tr("Plein écran"))+" (F11)"} onClick={()=>send("fullscreen")}>{fullscreen?<Minimize size={15}/>:<Maximize size={15}/>}</button>}
      <button aria-label={mini?tr("Restaurer le lecteur"):tr("Mini-lecteur")} title={mini?tr("Restaurer le lecteur"):tr("Mini-lecteur")} onClick={()=>send("mini")}>{mini?<PanelTopOpen size={16}/>:<PanelTopClose size={16}/>}</button>
      <button aria-label={tr("Réduire dans la zone de notification")} title={tr("Lecture en arrière-plan")} onClick={()=>send("tray")}><ChevronDown size={17}/></button>
      <button aria-label={tr("Réduire la fenêtre")} title={tr("Réduire")} onClick={()=>send('minimize')}><Minus size={16}/></button>
      {!mini&&<button aria-label={maximized?tr('Restaurer la fenêtre'):tr('Agrandir la fenêtre')} title={maximized?tr('Restaurer'):tr('Agrandir')} onClick={()=>send('maximize')}>{maximized?<Copy size={13}/>:<Square size={13}/>}</button>}
      <button className="tm-window-close" aria-label={tr("Fermer la fenêtre")} title={tr("Fermer")} onClick={()=>send('close')}><X size={17}/></button>
   </div>
 </header>;
}
