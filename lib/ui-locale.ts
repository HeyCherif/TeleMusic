import {useSyncExternalStore} from 'react';
import dictionary from './ui-translations.json';
export type UILanguage='fr'|'en'|'es';
const normalize=(s:string)=>s.replace(/&apos;|&#39;/g,"'").replace(/’/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const messages=new Map(Object.entries(dictionary).map(([k,v])=>[normalize(k),v]));
export const validLanguage=(v:unknown):v is UILanguage=>v==='fr'||v==='en'||v==='es';
function initial():UILanguage{
 if(typeof window==='undefined')return 'fr';
 try{const saved=localStorage.getItem('telemusic.ui-language');if(validLanguage(saved))return saved;}catch{}
 const native=(window as any).__TELEMUSIC_UI_LANGUAGE__;if(validLanguage(native))return native;
 const system=navigator.language.split('-')[0];return validLanguage(system)?system:'en';
}
let lang=initial();
const listeners=new Set<()=>void>();
export function getUILanguage(){return lang;}
export function setUILanguage(value:UILanguage){
 if(!validLanguage(value))return;
 try{localStorage.setItem('telemusic.ui-language',value)}catch{}
 if(typeof document!=='undefined')document.documentElement.lang=value;
 try{(window as any).chrome?.webview?.postMessage('locale:'+value)}catch{}
 if(lang!==value){lang=value;listeners.forEach(fn=>fn());}
}
if(typeof document!=='undefined')document.documentElement.lang=lang;
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);}};
export function useUILanguage(){return useSyncExternalStore(subscribe,getUILanguage,()=> 'fr' as UILanguage);}
export function tr(text:string):string{
 if(lang==='fr'||typeof text!=='string')return text;
 const key=normalize(text),found=messages.get(key);if(!found)return text;
 const lead=text.match(/^\s*/)?.[0]||'',tail=text.match(/\s*$/)?.[0]||'';
 return lead+found[lang]+tail;
}
export function trTemplate(parts:TemplateStringsArray,...values:unknown[]){return parts.map((s,i)=>tr(s)+(i<values.length?String(values[i]):'')).join('');}
