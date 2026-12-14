'use client';
import React,{useState} from 'react';
import {Settings,Palette,Music2,Mic2,Plug,Zap,Database,Info,Search,Keyboard} from 'lucide-react';
import {useUILanguage,tr,setUILanguage,type UILanguage} from '@/lib/ui-locale';
import {isMobileShell} from '@/lib/platform';
import type {AppSettings} from '@/lib/types';
import AppearancePanel from './AppearancePanel';
import SoundSettingsPanel from './SoundSettingsPanel';
import DiscordPanel from './DiscordPanel';
import UpdatePanel from './UpdatePanel';
import './settings-studio.css';
type Props={settings:AppSettings;onChange:(p:Partial<AppSettings>)=>void;onExport:()=>void;onMenu:()=>void};
export default function SettingsStudio({settings:s,onChange,onExport,onMenu}:Props){
 const lang=useUILanguage(),L=(fr:string,en:string,es:string)=>lang==='en'?en:lang==='es'?es:fr;
 const [tab,setTab]=useState('general'),[query,setQuery]=useState('');
 const groups=[
 ['general',Settings,L('Général','General','General'),L('Langue et connexion','Language and connection','Idioma y conexión'),'langue language idioma offline connexion'],
 ['appearance',Palette,L('Apparence','Appearance','Apariencia'),L('Thèmes, verre et animations','Themes, glass and motion','Temas, cristal y animación'),'thème glass animation affichage'],
 ['audio',Music2,L('Lecture et audio','Playback and audio','Reproducción y audio'),L('Son, transitions et égaliseur','Sound, transitions and equalizer','Sonido, transiciones y ecualizador'),'volume eq crossfade gapless sound'],
 ['lyrics',Mic2,L('Paroles','Lyrics','Letras'),L('Sources et traduction','Sources and translation','Fuentes y traducción'),'lrclib amll traduction translation'],
 ['performance',Zap,L('Performances','Performance','Rendimiento'),L('Économie de ressources','Resource savings','Ahorro de recursos'),'eco fps animation gpu'],
 ['integrations',Plug,L('Intégrations','Integrations','Integraciones'),L('Activité Discord','Discord activity','Actividad Discord'),'discord rich presence'],
 ['advanced',Database,L('Avancé','Advanced','Avanzado'),L('Sauvegarde et raccourcis','Backup and shortcuts','Copia y atajos'),'export backup clavier keyboard stockage'],
 ['about',Info,L('À propos','About','Acerca de'),L('Version et mises à jour','Version and updates','Versión y actualizaciones'),'github update version']
 ] as const;
 const available=groups.filter(g=>!isMobileShell()||g[0]!=='integrations');
 const normal=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const filtered=available.filter(g=>normal(g.slice(2).join(' ')).includes(normal(query.trim())));
 const active=available.find(g=>g[0]===tab)??available[0];
 const toggle=(label:string,desc:string,key:'offlineMode'|'ecoMode'|'showTranslation')=><label className="tm-setting-row"><span><strong>{label}</strong><small>{desc}</small></span><input type="checkbox" role="switch" aria-label={label} checked={Boolean(s[key])} onChange={e=>onChange({[key]:e.target.checked})}/></label>;
 return <div className="tm-settings-studio"><header className="tm-settings-heading"><div><button className="lg:hidden glass-button rounded-lg px-3 py-2" onClick={onMenu}>{tr('Menu')}</button><p>TeleMusic / {tr('Paramètres')}</p><h1>{tr('Paramètres')}</h1><span>{L('Votre espace, vos préférences.','Your space, your preferences.','Tu espacio, tus preferencias.')}</span></div><label className="tm-settings-search"><Search size={17}/><input type="search" aria-label={L('Rechercher un réglage','Find a setting','Buscar ajuste')} placeholder={L('Rechercher un réglage…','Find a setting…','Buscar ajuste…')} value={query} onChange={e=>setQuery(e.target.value)}/></label></header>
 <div className="tm-settings-layout"><nav aria-label={L('Catégories de paramètres','Settings categories','Categorías de ajustes')} className="tm-settings-nav">{filtered.map(([id,Icon,name,desc])=><button key={id} type="button" aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);setQuery('')}}><Icon size={19}/><span><strong>{name}</strong><small>{desc}</small></span></button>)}{!filtered.length&&<p>{L('Aucun résultat','No results','Sin resultados')}</p>}</nav>
 <div className="tm-settings-content" data-settings-category={tab}><div className="tm-settings-title"><h2>{active[2]}</h2><p>{active[3]}</p></div>
 {tab==='general'&&<section className="glass-g1 tm-setting-card"><h3>{L('Préférences','Preferences','Preferencias')}</h3><label className="tm-setting-row"><span><strong>{L('Langue de l’interface','Interface language','Idioma de la interfaz')}</strong><small>{L('Les titres et paroles restent inchangés.','Track titles and lyrics stay unchanged.','Los títulos y letras no cambian.')}</small></span><select aria-label={L('Langue de l’interface','Interface language','Idioma de la interfaz')} className="glass-button rounded-xl px-3 py-2" value={lang} onChange={e=>setUILanguage(e.target.value as UILanguage)}><option value="fr">Français</option><option value="en">English</option><option value="es">Español</option></select></label>{toggle(L('Mode hors connexion','Offline mode','Modo sin conexión'),L('Suspend les recherches en ligne. Les contenus enregistrés restent disponibles.','Pause online searches; saved content remains available.','Pausa las búsquedas; el contenido guardado sigue disponible.'),'offlineMode')}</section>}
 {tab==='appearance'&&<><AppearancePanel value={s.appearance} onChange={appearance=>onChange({appearance})}/></>}
 {tab==='audio'&&<SoundSettingsPanel value={s.sound} onChange={sound=>onChange({sound})}/>}
 {tab==='lyrics'&&<section className="glass-g1 tm-setting-card"><h3>{L('Affichage des paroles','Lyrics display','Visualización de letras')}</h3>{toggle(L('Afficher la traduction','Show translation','Mostrar traducción'),L('Lorsqu’elle est disponible.','When available.','Cuando esté disponible.'),'showTranslation')}<div className="tm-setting-row"><span><strong>{L('Source prioritaire','Preferred source','Fuente preferida')}</strong><small>Local / LRCLIB / AMLL</small></span><select className="glass-button rounded-xl px-3 py-2" aria-label={L('Source prioritaire','Preferred source','Fuente preferida')} value={s.preferredLyricsProvider} onChange={e=>onChange({preferredLyricsProvider:e.target.value as AppSettings['preferredLyricsProvider']})}>{(['local','lrclib','amll'] as const).map((id,i)=><option key={id} value={id}>{[L('Local','Local','Local'),L('Automatique','Automatic','Automático'),L('Détaillées','Detailed','Detalladas')][i]}</option>)}</select></div></section>}
 {tab==='performance'&&<section className="glass-g1 tm-setting-card"><h3>{L('Ressources','Resources','Recursos')}</h3>{toggle(L('Mode économie de ressources','Resource saving mode','Modo de ahorro'),L('Réduit les effets graphiques et suspend les animations coûteuses.','Reduce graphics effects and suspend expensive animations.','Reduce efectos y suspende animaciones costosas.'),'ecoMode')}<p className="tm-setting-note">{L('Le réglage des animations et du verre se trouve dans Apparence.','Motion and glass controls are in Appearance.','Los controles de movimiento y cristal están en Apariencia.')}</p><button className="glass-button rounded-xl px-3 py-2 self-start" onClick={()=>setTab('appearance')}>{L('Ouvrir Apparence','Open Appearance','Abrir Apariencia')}</button></section>}
 {tab==='integrations'&&<DiscordPanel settings={s} onChange={onChange} discordOnly/>}
 {tab==='advanced'&&<><section className="glass-g1 tm-setting-card"><h3>{L('Sauvegarde','Backup','Copia de seguridad')}</h3><div className="tm-setting-row"><span><strong>{L('Exporter mes données','Export my data','Exportar mis datos')}</strong><small>{L('Playlists, favoris et réglages.','Playlists, favorites and settings.','Listas, favoritos y ajustes.')}</small></span><button className="glass-button rounded-xl px-3 py-2" onClick={onExport}>{tr('Exporter')}</button></div></section><section className="glass-g1 tm-setting-card"><h3><Keyboard size={18}/> {tr('Raccourcis clavier')}</h3>{[['Espace','Lecture / Pause'],['Ctrl + K','Recherche globale'],['Ctrl + F','Filtrer la bibliothèque'],['L','Ouvrir les paroles'],['← / →','Reculer / Avancer 5s'],['M','Couper / Activer le son']].map(([key,label])=><div className="tm-setting-row" key={key}><span>{tr(label)}</span><kbd>{key}</kbd></div>)}</section></>}
 {tab==='about'&&<><section className="glass-g1 tm-setting-card"><h3>TeleMusic</h3><p>Sound in Glass</p><p className="tm-setting-note">{L('Préversion de développement.','Development preview.','Vista previa de desarrollo.')}</p></section><UpdatePanel offline={Boolean(s.offlineMode)}/></>}
 </div></div></div>;
}
