'use client';

import {tr,useUILanguage} from '@/lib/ui-locale';
import React from 'react';
import {
  Heart, Plus, ListPlus,
  AudioLines,
  BarChart2,
  Disc3,
  Download,
  Home,
  Library,
  ListMusic,
  Music,
  Settings,
  User,
  X,
} from 'lucide-react';
import type {Destination} from './Editorial';
import type { NavSection, Playlist } from '@/lib/types';

interface SidebarProps {
  desktop:boolean;
  playlists:Playlist[];
  shortcut?:Destination;
  onShortcut:(section:NavSection,destination:Destination)=>void;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  downloadCount: number;
  localTrackCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const PRIMARY_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Accueil', icon: Home },
  { id: 'library', label: 'Bibliothèque', icon: Library },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'artists', label: 'Artistes', icon: User },
  { id: 'albums', label: 'Albums', icon: Disc3 },
  { id: 'tracks', label: 'Titres', icon: Music },
];

const SECONDARY_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'import', label: 'Importations', icon: Download },
  { id: 'stats', label: 'Statistiques', icon: BarChart2 },
];

function Sidebar({
  desktop, playlists, shortcut, onShortcut,
  activeSection,
  onSelectSection,
  downloadCount,
  localTrackCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  useUILanguage();
  const drawer = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const panel = drawer.current;
    if (!mobileOpen || !panel || document.documentElement.dataset.tmDesktop !== 'true') return;
    const trigger = document.activeElement;
    const buttons = () => Array.from(panel.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')).filter(b => b.offsetWidth);
    const first = buttons()[0];
    first?.focus({ preventScroll: true });
    const handleKey = (e: KeyboardEvent) => {
      if (!panel.offsetWidth) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseMobile();
        if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
      } else if (e.key === 'Tab') {
        const items = buttons();
        const last = items[items.length - 1];
        if (document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
      }
    };
    const wide = window.matchMedia('(min-width: 1024px)');
    const reset = () => { if (wide.matches) onCloseMobile(); };
    wide.addEventListener('change', reset);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.removeEventListener('keydown', handleKey, true);
      wide.removeEventListener('change', reset);
    };
  }, [mobileOpen, onCloseMobile]);
  const handleNav = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const open = (dest:Destination) => {
    onShortcut(dest.kind==='favorites'?'library':'playlists',dest);
    onCloseMobile();
  };
  const links = desktop ? [PRIMARY_ITEMS[0],PRIMARY_ITEMS[1],PRIMARY_ITEMS[5],PRIMARY_ITEMS[4],PRIMARY_ITEMS[3]] : PRIMARY_ITEMS;
  const navContent = (
    <aside
      aria-label={tr("Navigation principale")}
      className="flex flex-col h-full w-[228px] shrink-0 px-3.5 pt-5 pb-[100px] select-none border-r border-white/[0.08] bg-white/[0.025]"
    >
      {/* Brand Lockup */}
      <div className="tm-sidebar-brand flex items-center justify-between px-2 mb-6">
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-xl p-1 -m-1"
        >
          <span
            className="w-8 h-8 rounded-[10px] glass-button flex items-center justify-center shrink-0"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(255,255,255,0.32), 0 4px 14px -4px rgba(var(--accent-r), var(--accent-g), var(--accent-b), 0.45)',
            }}
          >
            <AudioLines className="w-[18px] h-[18px] text-[#F4F5F7]" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-[16px] font-semibold tracking-[-0.02em] text-[#F4F5F7]">
              TeleMusic
            </span>
            <span className="text-[11px] font-normal text-[#8E98A6] tracking-[0.01em]">
              Sound in Glass
            </span>
          </span>
        </button>

        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={tr("Fermer le menu")}
            className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-[#B9C0CA] hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {desktop&&<div className="tm-nav-label">{tr('Ma musique')}</div>}
      {/* Primary Navigation */}
      <nav className="flex flex-col gap-0.5">
        {links.map(({ id, label, icon: Icon }) => {
          const isActive = activeSection === id && shortcut?.kind!=='favorites';
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNav(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex items-center justify-between px-3 py-2.5 min-h-[40px] rounded-xl text-[14px] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${
                isActive
                  ? 'glass-nav-active text-[#F4F5F7] font-medium'
                  : 'text-[#B9C0CA] hover:text-[#F4F5F7] hover:bg-white/[0.05] border border-transparent font-normal'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#F4F5F7]'
                      : 'text-[#8E98A6] group-hover:text-[#D5DBE3]'
                  }`}
                />
                <span className="truncate">{tr(label)}</span>
              </span>
              {id === 'library' && localTrackCount > 0 && (
                <span className="text-[11px] tabular-nums text-[#8E98A6] font-medium">
                  {localTrackCount}
                </span>
              )}
            </button>
          );
        })}
        {desktop&&<button type="button" className="tm-nav-link" aria-current={shortcut?.kind==='favorites'?'page':undefined} onClick={()=>open({kind:'favorites'})}>
          <Heart size={18}/>{tr('Favoris')}
        </button>}
      </nav>
      {desktop&&<section className="tm-nav-lists">
        <div className="tm-nav-label">
          <button type="button" aria-current={activeSection==='playlists'?'page':undefined} onClick={()=>handleNav('playlists')}>{tr('Playlists')}</button>
          <button type="button" aria-label={tr('Créer une playlist')} onClick={()=>open({kind:'create'})}><Plus size={16}/></button>
        </div>
        {playlists.slice(0,3).map(list=><button className="tm-nav-link" key={list.id} type="button"
          title={list.name} onClick={()=>open({kind:'playlist',id:list.id})}>
          <ListMusic size={16}/><span className="truncate">{list.name}</span>
        </button>)}
        {!playlists.length&&<button type="button" className="tm-nav-link" onClick={()=>open({kind:'create'})}><ListPlus size={16}/>{tr('Créer une playlist')}</button>}
      </section>}


      {/* Hairline divider */}
      <div className="my-3.5 mx-2 border-t border-white/[0.08]" />

      {/* Secondary Navigation */}
      <nav className="flex flex-col gap-0.5">
        {SECONDARY_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNav(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex items-center justify-between px-3 py-2.5 min-h-[40px] rounded-xl text-[14px] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${
                isActive
                  ? 'glass-nav-active text-[#F4F5F7] font-medium'
                  : 'text-[#B9C0CA] hover:text-[#F4F5F7] hover:bg-white/[0.05] border border-transparent font-normal'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#F4F5F7]'
                      : 'text-[#8E98A6] group-hover:text-[#D5DBE3]'
                  }`}
                />
                <span className="truncate">{tr(label)}</span>
              </span>
              {id === 'import' && downloadCount > 0 && (
                <span className="text-[11.5px] tabular-nums text-[#B9C0CA] px-1.5 py-0.5 rounded-md bg-white/[0.08]">
                  {downloadCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Settings */}
      <div className="mt-auto pt-3 border-t border-white/[0.07]">
        <button
          type="button"
          onClick={() => handleNav('settings')}
          aria-current={activeSection === 'settings' ? 'page' : undefined}
          className={`w-full group flex items-center gap-3 px-3 py-2.5 min-h-[40px] rounded-xl text-[14px] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${
            activeSection === 'settings'
              ? 'glass-nav-active text-[#F4F5F7] font-medium'
              : 'text-[#B9C0CA] hover:text-[#F4F5F7] hover:bg-white/[0.05] border border-transparent font-normal'
          }`}
        >
          <Settings
            className={`w-[18px] h-[18px] shrink-0 ${
              activeSection === 'settings'
                ? 'text-[#F4F5F7]'
                : 'text-[#8E98A6] group-hover:text-[#D5DBE3]'
            }`}
          />
          <span>{tr("Paramètres")}</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:flex h-full shrink-0">{navContent}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div ref={drawer} className="tm-nav-drawer fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full glass-g3">{navContent}</div>
        </div>
      )}
    </>
  );
}

export default React.memo(Sidebar);
