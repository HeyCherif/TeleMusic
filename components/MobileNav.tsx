'use client';
import React from 'react';
import {Home,Library,ListMusic,Download,Settings} from 'lucide-react';
import {tr,useUILanguage} from '@/lib/ui-locale';
import type {NavSection} from '@/lib/types';
const tabs=[{id:'home',label:'Accueil',Icon:Home},{id:'library',label:'Bibliothèque',Icon:Library},{id:'playlists',label:'Playlists',Icon:ListMusic},{id:'import',label:'Importations',Icon:Download},{id:'settings',label:'Paramètres',Icon:Settings}] as const;
export default function MobileNav({active,onNavigate}:{active:NavSection,onNavigate:(s:NavSection)=>void}){
 useUILanguage();
 return <nav className="tm-mobile-nav" aria-label={tr('Navigation principale')}>{tabs.map(({id,label,Icon})=><button key={id} type="button" aria-current={active===id?'page':undefined} onClick={()=>onNavigate(id)}><Icon size={21} strokeWidth={1.8}/><span>{tr(label)}</span></button>)}</nav>;
}
