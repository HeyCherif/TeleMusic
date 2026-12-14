'use client';
import React,{useEffect,useState} from 'react';
import {nativeBridge} from '@/hooks/use-native-media';
import {isMobileShell} from '@/lib/platform';
import {tr,useUILanguage,setUILanguage,type UILanguage} from '@/lib/ui-locale';
import type {AppSettings} from '@/lib/types';
export default function DiscordPanel({settings,onChange,discordOnly=false}:{settings:AppSettings;onChange:(patch:Partial<AppSettings>)=>void;discordOnly?:boolean}){
 const lang=useUILanguage();
 const [status,setStatus]=useState('idle');
 useEffect(()=>{const h=nativeBridge();const receive=(e:MessageEvent)=>{if(typeof e.data==='string'&&e.data.startsWith('discord:status:'))setStatus(e.data.slice(15));};h?.addEventListener('message',receive);return()=>h?.removeEventListener('message',receive);},[]);
 const labels:Record<string,string>={disabled:'Désactivé',idle:'En attente de lecture',connected:'Connecté à Discord',unavailable:'Discord indisponible'};
 return <section className="glass-g1 rounded-2xl p-5 flex flex-col gap-4 lg:col-span-2" aria-label={discordOnly?"Discord":tr('Langue de l’interface')}>
 {!discordOnly&&<div className="flex items-center justify-between gap-4 flex-wrap"><div><h2 className="text-[15.5px] font-semibold">{tr('Langue de l’interface')}</h2><p className="text-[12.5px] text-white/65 mt-1">{tr('Choisissez votre langue. Les titres et les paroles ne sont pas modifiés.')}</p></div><select aria-label={tr('Langue de l’interface')} value={lang} onChange={e=>setUILanguage(e.target.value as UILanguage)} className="glass-button rounded-xl px-3 py-2 text-sm" style={{colorScheme:'dark'}}><option value="fr">Français</option><option value="en">English</option><option value="es">Español</option></select></div>}
 {!isMobileShell()&&<div className="flex items-center justify-between gap-4 border-t border-white/10 pt-4"><div><h2 className="text-[15px] font-semibold">{tr('Afficher mon activité sur Discord')}</h2><p className="text-[12.5px] text-white/65 mt-1">{tr('Afficher le titre et l’artiste en cours d’écoute dans Discord. Aucun fichier audio ni historique partagé.')}</p><p className="text-xs text-white/50 mt-1" role="status">{tr(settings.discordPresence?labels[status]||'En attente':'Désactivé')} · {tr('Discord Desktop requis.')}</p></div><input type="checkbox" aria-label={tr('Afficher mon activité sur Discord')} checked={Boolean(settings.discordPresence)} onChange={e=>onChange({discordPresence:e.target.checked})} className="w-5 h-5 shrink-0"/></div>}
 </section>;
}
