'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import {useEffect,useRef} from 'react';
import {X} from 'lucide-react';
import SoundSettingsPanel from './SoundSettingsPanel';
import type {SoundSettings} from '@/lib/sound-settings';
export default function QuickSoundDialog({open,value,onChange,onClose,activePreset}:{open:boolean;value?:SoundSettings;onChange:(s:SoundSettings)=>void;onClose:()=>void;activePreset?:string}){
 useUILanguage();
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;if(!d)return;if(open&&!d.open)d.showModal();else if(!open&&d.open)d.close();},[open]);
 return <dialog ref={ref} className="tm-quick-sound" aria-label={tr("Réglages audio")} onCancel={onClose} onClose={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose();}} onKeyDown={e=>e.stopPropagation()}>
  <div className="tm-quick-sound-inner"><div className="flex items-center justify-between px-2 pb-3"><span className="text-sm font-medium text-white/75">{tr("Réglages audio")}</span><button className="glass-button rounded-xl p-2" aria-label={tr("Fermer les réglages audio")} onClick={onClose}><X size={17}/></button></div><SoundSettingsPanel value={value} onChange={onChange} activePreset={activePreset}/></div>
 </dialog>
}
