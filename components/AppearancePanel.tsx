'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import React from 'react';
import {Check, RotateCcw} from 'lucide-react';
import {sanitizeAppearance,type Appearance,type Theme} from '@/lib/appearance';
const options:{id:Theme;name:string;description:string}[]=[
 {id:'glass',name:'Liquid Glass',description:'Signature originale'},
 {id:'midnight',name:'Midnight',description:'Bleu nuit profond'},
 {id:'frosted',name:'Frosted',description:'Verre froid et diffus'},
 {id:'oled',name:'OLED',description:'Noir et contraste'},
 {id:'adaptive',name:'Adaptive',description:'Ambiance de la pochette'}
];
export default function AppearancePanel({value,onChange}:{value?:Appearance;onChange:(value:Appearance)=>void}){
 useUILanguage();
 const s=sanitizeAppearance(value),patch=(p:Partial<Appearance>)=>onChange(sanitizeAppearance({...s,...p}));
 return <section className="glass-g1 tm-appearance-panel" aria-label={tr("Personnalisation")}>
 <div className="tm-appearance-head"><div><h2>{tr("Personnalisation")}</h2><p>{tr("Votre musique, votre ambiance. Aperçu immédiat.")}</p></div><button type="button" className="glass-button tm-appearance-reset" onClick={()=>onChange(sanitizeAppearance())} title={tr("Réinitialiser")} aria-label={tr("Réinitialiser l'apparence")}><RotateCcw size={16}/></button></div>
 <div className="tm-theme-grid" role="group" aria-label={tr("Thème")}>{options.map(t=><button type="button" key={t.id} className="tm-theme-card" data-preview={t.id} data-selected={s.theme===t.id} aria-pressed={s.theme===t.id} aria-label={tr(t.name)} onClick={()=>patch({theme:t.id})}><span className="tm-theme-preview" aria-hidden="true"><i/><b/><em/></span><span className="tm-theme-caption"><strong>{tr(t.name)}</strong>{s.theme===t.id&&<Check size={15}/>}</span><small>{tr(t.description)}</small></button>)}</div>
 <div className="tm-appearance-slider"><label htmlFor="tm-glass-level">{tr("Intensité du verre")}</label><output>{s.glass} %</output><input id="tm-glass-level" type="range" min={0} max={100} step={5} value={s.glass} onChange={e=>patch({glass:Number(e.target.value)})} className="glass-range"/><small>{tr("Moins de flou pour un PC modeste. Le mode Eco reste prioritaire.")}</small></div>
 <div className="tm-appearance-motion"><h3>{tr("Animations")}</h3><div role="group" aria-label={tr("Animations")}>{([['full','Complètes'],['soft','Légères'],['off','Désactivées']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={s.motion===id} className={'glass-button'+(s.motion===id?' glass-nav-active':'')} onClick={()=>patch({motion:id})}>{tr(label)}</button>)}</div><small>{tr("Le réglage léger réduit les visualisations et les fonds animés. Les paroles restent disponibles.")}</small></div>
 </section>;
}
