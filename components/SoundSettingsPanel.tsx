'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import React from 'react';
import {SlidersHorizontal,AudioLines,RotateCcw} from 'lucide-react';
import {EQ_FREQUENCIES,EQ_PRESETS,DEFAULT_SOUND,presetSound,sanitizeSound,headroomDb,type SoundSettings} from '@/lib/sound-settings';
const labels:Record<keyof typeof EQ_PRESETS,string>={flat:'Neutre',funk:'Funk',phonk:'Phonk',anime:'Anime',rap:'Rap',pop:'Pop',vocal:'Voix',rock:'Rock'};
const signed=(v:number)=>v>0?'+'+v:String(v);
export default function SoundSettingsPanel({value,onChange,activePreset}:{value?:SoundSettings;onChange:(v:SoundSettings)=>void;activePreset?:string}){
 useUILanguage();
 const s=sanitizeSound(value);
 const displayed=s.autoEQ&&activePreset&&Object.prototype.hasOwnProperty.call(EQ_PRESETS,activePreset)?EQ_PRESETS[activePreset as keyof typeof EQ_PRESETS]:s.gains;
 const patch=(p:Partial<SoundSettings>)=>onChange(sanitizeSound({...s,...p}));
 return <section className="glass-g1 tm-sound-panel rounded-2xl p-5 lg:col-span-2">
  <div className="tm-sound-heading">
   <div className="flex items-center gap-3 min-w-0"><div className="tm-sound-icon"><AudioLines size={21}/></div><div><h2 className="font-semibold text-[16px] text-white">{tr("Égaliseur")}</h2><p className="text-[12px] text-white/55 mt-0.5">{tr("Façonnez votre son, directement sur cet appareil.")}</p></div></div>
   <label className="tm-sound-switch"><input type="checkbox" aria-label={tr("Activer l’égaliseur")} checked={s.enabled} onChange={e=>patch({enabled:e.target.checked,autoEQ:e.target.checked?s.autoEQ:false})}/><span aria-hidden="true"/></label>
  </div>
  <div className="tm-sound-presets" aria-label={tr("Préréglages audio")}>
   {(Object.keys(EQ_PRESETS) as (keyof typeof EQ_PRESETS)[]).map(k=><button key={k} type="button" aria-pressed={s.preset===k&&s.enabled} className={'glass-button tm-sound-preset'+(s.preset===k&&s.enabled?' glass-nav-active':'')} onClick={()=>onChange(presetSound(s,k))}>{tr(labels[k])}</button>)}
   {s.preset==='custom'&&<span className="tm-sound-custom">{tr("Personnalisé")}</span>}
  </div>
  <div className={'tm-eq-bank'+(!s.enabled?' tm-eq-off':'')}>
   {EQ_FREQUENCIES.map((f,i)=><label key={f} className="tm-eq-band">
    <output>{signed(displayed[i])}</output><div className="tm-eq-track"><i aria-hidden="true"/><input aria-label={f+' Hz'} type="range" min={-12} max={12} step={1} value={displayed[i]} onChange={e=>{const gains=[...displayed];gains[i]=Number(e.target.value);patch({enabled:true,autoEQ:false,preset:'custom',gains});}}/></div>
    <span>{f>=1000?f/1000+'k':f}</span>
   </label>)}
  </div>
  <div className="tm-sound-bottom">
   <label className="tm-sound-bass"><span className="flex items-center justify-between text-sm text-white/85"><span>Bass Boost</span><output>{signed(s.bassBoost)} dB</output></span><input aria-label={tr("Bass Boost en dB")} type="range" min={0} max={6} step={.5} value={s.bassBoost} onChange={e=>patch({enabled:true,bassBoost:Number(e.target.value)})}/></label>
   <label className="flex gap-3 items-center text-sm text-white/80"><input type="checkbox" checked={s.protectPeaks} onChange={e=>patch({protectPeaks:e.target.checked})} className="accent-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))] w-4 h-4"/>{tr("Protection des pics")}</label>
   <button type="button" className="glass-button rounded-xl px-3 py-2 text-xs flex items-center gap-2" onClick={()=>onChange({...DEFAULT_SOUND,gains:[...DEFAULT_SOUND.gains]})}><RotateCcw size={13}/>{tr("Réinitialiser")}</button>
  </div>
  <div className="tm-sound-options"><label><input type="checkbox" checked={Boolean(s.autoEQ)} onChange={e=>patch({autoEQ:e.target.checked,enabled:e.target.checked||s.enabled})}/> <span>{tr("Profil automatique")}<small>{tr("Selon le genre détecté")}{activePreset&&s.autoEQ?" · "+(labels[activePreset as keyof typeof labels]??activePreset):""}</small></span></label><label><input type="checkbox" checked={Boolean(s.normalizeVolume)} onChange={e=>patch({normalizeVolume:e.target.checked})}/> <span>{tr("Volume équilibré")}<small>{tr("Analyse locale à la première écoute, sans IA")}</small></span></label></div>
  <div className="tm-sound-transitions"><label className="flex items-center gap-3 text-sm text-white/85"><input type="checkbox" checked={Boolean(s.preloadNext)} onChange={e=>patch({preloadNext:e.target.checked})} className="w-4 h-4 accent-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]"/>{tr(" Précharger le morceau suivant")}</label><label className="tm-sound-bass"><span className="flex items-center justify-between text-sm text-white/85"><span>{tr("Fondu enchaîné")}</span><output>{s.crossfadeSec? s.crossfadeSec+" s":tr("Sans fondu")}</output></span><input aria-label={tr("Durée du fondu enchaîné")} type="range" min={0} max={8} step={1} value={s.crossfadeSec??0} onChange={e=>patch({preloadNext:true,crossfadeSec:Number(e.target.value)})}/></label><p className="text-xs text-white/55">{tr("Transitions entre fichiers locaux, en lecture séquentielle. Le fondu peut être raccourci si nécessaire.")}</p></div>
  <div className="tm-sound-foot"><span><SlidersHorizontal size={13}/> {s.enabled?tr('Traitement audio actif'):tr('Son original')}</span><span>{s.enabled&&headroomDb(s)<0?tr('Marge anti-saturation automatique : ')+headroomDb(s).toFixed(1)+' dB' :s.enabled?tr('Marge automatique : 0 dB'):tr('Aucun traitement sonore')}</span></div>
 </section>
}
