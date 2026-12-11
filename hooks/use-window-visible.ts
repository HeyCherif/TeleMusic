'use client';
import {useEffect,useState} from 'react';
type Host={postMessage:(message:string)=>void;addEventListener:(event:string,fn:(e:MessageEvent)=>void)=>void;removeEventListener:(event:string,fn:(e:MessageEvent)=>void)=>void};
export function useWindowVisible(){
 const [visible,setVisible]=useState(true);
 useEffect(()=>{
  let minimized=false;
  const host=(window as unknown as {chrome?:{webview?:Host};__TELEMUSIC_DESKTOP__?:boolean});
  const bridge=host.__TELEMUSIC_DESKTOP__?host.chrome?.webview:undefined;
  const sync=()=>setVisible(!document.hidden&&!minimized);
  const receive=(e:MessageEvent)=>{if(e.data==='visibility:minimized'){minimized=true;sync();}else if(e.data==='visibility:visible'){minimized=false;sync();}};
  document.addEventListener('visibilitychange',sync);
  bridge?.addEventListener('message',receive);bridge?.postMessage('window:state');sync();
  return()=>{document.removeEventListener('visibilitychange',sync);bridge?.removeEventListener('message',receive);};
 },[]);
 return visible;
}
