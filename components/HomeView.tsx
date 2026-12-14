'use client';

import {tr,useUILanguage} from '@/lib/ui-locale';
import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import SmartMixes from './SmartMixes';
import type {SmartMix} from '@/lib/smart-library';
import {
  ChevronRight,
  FolderPlus,
  Heart,
  Menu,
  Mic2,
  MoreHorizontal,
  Pause,
  Play,
  Search,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FEATURED_HERO_IDS, RECENT_ALBUM_CARDS } from '@/lib/demo-data';
import { formatDuration } from '@/lib/library-utils';
import type { NavSection, Playlist, Track } from '@/lib/types';

interface HomeViewProps {
  smartMixes:SmartMix[];
  tracks: Track[];
  playlists: Playlist[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayTrack: (trackId: string, queueIds?: string[], source?:HTMLElement|null) => void;
  onTogglePlay: () => void;
  onToggleFavorite: (trackId: string) => void;
  onOpenImmersive: (source?:HTMLElement|null) => void;
  onOpenSearch: () => void;
  onNavigate: (section: NavSection) => void;
  onTriggerImport: () => void;
  onOpenMobileMenu: () => void;
}

function HomeView({
  smartMixes,
  tracks,
  playlists,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onTogglePlay,
  onToggleFavorite,
  onOpenImmersive,
  onOpenSearch,
  onNavigate,
  onTriggerImport,
  onOpenMobileMenu,
}: HomeViewProps) {
 useUILanguage();
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroMenuOpen, setHeroMenuOpen] = useState(false);

  const featuredTracks = useMemo(() => {
    const own=tracks.filter(t=>!t.isDemo);
    if(own.length)return [...own].sort((a,b)=>Number(b.coverUrl!=="/covers/unknown.svg")-Number(a.coverUrl!=="/covers/unknown.svg")||b.playCount-a.playCount||b.addedAt-a.addedAt).slice(0,3);
    const resolved = FEATURED_HERO_IDS.map((id) =>
      tracks.find((t) => t.id === id)
    ).filter((t): t is Track => Boolean(t));
    return resolved.length > 0 ? resolved : tracks.slice(0, 3);
  }, [tracks]);

  const heroTrack = featuredTracks[heroIdx % featuredTracks.length] ?? tracks[0];
  const isHeroActive = heroTrack && currentTrackId === heroTrack.id;

  const localTracks = useMemo(
    () => tracks.filter((t) => t.source === 'local'),
    [tracks]
  );

  const recentCards=localTracks.length?[...localTracks].sort((a,b)=>b.addedAt-a.addedAt).slice(0,6):RECENT_ALBUM_CARDS;

  const handleHeroPlay = () => {
    if (!heroTrack) return;
    if (isHeroActive) {
      onTogglePlay();
    } else {
      onPlayTrack(
        heroTrack.id,
        tracks.map((t) => t.id), null
      );
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-32">
      {/* Top Global Search Row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 max-w-xl">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={tr("Ouvrir la navigation")}
            className="lg:hidden w-10 h-10 rounded-xl glass-g1 flex items-center justify-center text-[#F4F5F7] shrink-0"
          >
            <Menu className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="w-full h-11 px-4 rounded-2xl glass-g1 flex items-center justify-between gap-3 text-left text-[13.5px] text-[#8E98A6] hover:text-[#B9C0CA] hover:border-white/20 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Search className="w-4 h-4 shrink-0 text-[#8E98A6]" />
              <span className="truncate">{tr("Rechercher un titre, un artiste, un album... ")}</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono text-[#B9C0CA] bg-white/[0.06] border border-white/[0.08] shrink-0">
              Ctrl + K
            </kbd>
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-3 shrink-0">
          <span className="text-[12px] text-[#8E98A6]">
            {localTracks.length ? `${localTracks.length} titres locaux` : tr("Catalogue démo actif")}
          </span>
          <button
            type="button"
            onClick={onTriggerImport}
            className="glass-button h-10 px-3.5 rounded-xl text-[13px] font-medium text-[#F4F5F7] flex items-center gap-2"
          >
            <FolderPlus className="w-4 h-4 text-[#B9C0CA]" />
            <span>{tr("Importer audio")}</span>
          </button>
        </div>
      </div>

      {/* Hero Featured Album Banner (Solstice Planche 03) */}
      {heroTrack && (
        <section
          aria-label={tr("Album mis en avant")}
          className="relative rounded-[22px] overflow-hidden border border-white/[0.14] h-[228px] sm:h-[246px] shadow-[0_24px_56px_-18px_rgba(0,0,0,0.68)]"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={heroTrack.id}
              initial={{ opacity: 0.25, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.25 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0"
            >
              <Image
                src={heroTrack.coverUrl}
                alt={(tr("Pochette de ")+String(heroTrack.album)+tr(" par ")+String(heroTrack.artist)+tr(""))}
                fill
                priority
                sizes="(max-width: 1280px) 100vw, 1100px"
                referrerPolicy="no-referrer"
                className="object-cover object-center"
              />
            </motion.div>
          </AnimatePresence>

          {/* Directional atmospheric scrim preserving vibrant sunset peaks on right */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(95deg, rgba(16, 19, 24, 0.88) 0%, rgba(16, 19, 24, 0.56) 44%, rgba(16, 19, 24, 0.14) 76%, rgba(16, 19, 24, 0.26) 100%)',
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-px pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.12) 60%, transparent 100%)',
            }}
          />

          <div className="relative z-10 h-full flex flex-col justify-between p-5 sm:p-7">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#D8DDE5]/85">
                {heroTrack.isDemo ? tr("Nouvel album · Démo") : tr("Dans votre bibliothèque")}
              </span>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div className="max-w-md">
                <h1 className="text-[34px] sm:text-[42px] font-semibold tracking-[-0.03em] leading-[1.06] text-[#F4F5F7]">
                  {heroTrack.isDemo ? heroTrack.album : heroTrack.title}
                </h1>
                <p className="text-[15.5px] text-white/80 mt-1.5 font-normal">
                  {heroTrack.artist}
                </p>

                <div className="flex items-center gap-3 mt-5 relative">
                  <button
                    type="button"
                    onClick={handleHeroPlay}
                    className="glass-button h-11 px-5 rounded-xl flex items-center gap-2.5 text-[14px] font-medium text-white cursor-pointer"
                  >
                    {isHeroActive && isPlaying ? (
                      <>
                        <Pause className="w-4 h-4 fill-current" />
                        <span>{tr("Pause")}</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>{tr("Écouter")}</span>
                      </>
                    )}
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setHeroMenuOpen((prev) => !prev)}
                      aria-label={tr("Options de l'album")}
                      aria-expanded={heroMenuOpen}
                      className="glass-button w-11 h-11 rounded-full flex items-center justify-center text-white/90 cursor-pointer"
                    >
                      <MoreHorizontal className="w-[18px] h-[18px]" />
                    </button>

                    {heroMenuOpen && (
                      <div className="absolute left-0 bottom-13 z-30 w-52 rounded-2xl glass-g3 p-1.5 text-[13px]">
                        <button
                          type="button"
                          onClick={() => {
                            setHeroMenuOpen(false);
                            if (!isHeroActive) {
                              onPlayTrack(heroTrack.id,undefined,null);
                            } else {
                              onOpenImmersive(null);
                            }
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#F4F5F7] hover:bg-white/10 text-left"
                        >
                          <Mic2 className="w-4 h-4 text-[#B9C0CA]" />
                          <span>{tr("Ouvrir les paroles")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onToggleFavorite(heroTrack.id);
                            setHeroMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#F4F5F7] hover:bg-white/10 text-left"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              heroTrack.favorite
                                ? 'fill-current text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]'
                                : 'text-[#B9C0CA]'
                            }`}
                          />
                          <span>
                            {heroTrack.favorite
                              ? tr('Retirer des favoris')
                              : tr('Ajouter aux favoris')}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Carousel indicator dots */}
              <div
                className="flex items-center gap-2 pb-1"
                role="tablist"
                aria-label={tr("Sélection d'albums mis en avant")}
              >
                {featuredTracks.map((item, idx) => {
                  const selected = idx === heroIdx % featuredTracks.length;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={(tr("Afficher ")+String(item.album)+tr(""))}
                      onClick={() => {
                        setHeroIdx(idx);
                        setHeroMenuOpen(false);
                      }}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        selected
                          ? 'w-5 bg-white/95'
                          : 'w-1.5 bg-white/35 hover:bg-white/60'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section: Écoutés récemment */}
      <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2
            id="recent-heading"
            className="text-[19px] font-semibold tracking-[-0.015em] text-[#F4F5F7]"
          >
            {localTracks.length ? tr("Ajoutés récemment") : tr("Écoutés récemment")}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('albums')}
            className="flex items-center gap-1 text-[13px] text-[#B9C0CA] hover:text-white transition-colors cursor-pointer"
          >
            <span>{tr("Tout voir")}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {recentCards.map((card) => {
            const isCardActive = currentTrackId === card.id;
            return (
              <button
                key={card.id}
                data-tm-track-id={card.id}
                type="button"
                onClick={(e) => {
                  if (isCardActive && isPlaying) {
                    onOpenImmersive(e.currentTarget.querySelector<HTMLElement>("[data-tm-home-art]"));
                  } else {
                    onPlayTrack(
                      card.id,
                      tracks.map((t) => t.id), e.currentTarget.querySelector<HTMLElement>("[data-tm-home-art]")
                    );
                  }
                }}
                className="group flex flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-2xl cursor-pointer"
              >
                <div data-tm-home-art
                  className={`relative aspect-square w-full rounded-[14px] overflow-hidden border transition-all duration-250 bg-[#1B2027] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.65)] ${
                    isCardActive
                      ? 'border-white/35 ring-1 ring-white/20'
                      : 'border-white/[0.11] group-hover:border-white/25'
                  }`}
                >
                  <Image
                    src={card.coverUrl}
                    priority
                    alt={(tr("Pochette ")+String(card.title)+tr(""))}
                    fill
                    sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 180px"
                    referrerPolicy="no-referrer"
                    className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.045]"
                  />

                  {/* Subtle glass top edge highlight */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/[0.08] opacity-75 group-hover:opacity-95 transition-opacity" />

                  {/* Play / Pause Floating Glass Button */}
                  <span
                    className={`absolute right-2.5 bottom-2.5 w-9 h-9 rounded-full glass-button flex items-center justify-center text-white transition-all duration-200 ${
                      isCardActive
                        ? 'opacity-100 translate-y-0'
                        : 'opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0'
                    }`}
                  >
                    {isCardActive && isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </span>
                </div>

                <span className="mt-2.5 text-[14px] font-medium text-[#F4F5F7] truncate leading-snug">
                  {card.title}
                </span>
                <span className="text-[12.5px] text-[#8E98A6] truncate mt-0.5">
                  {card.artist}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <SmartMixes mixes={smartMixes} onPlay={onPlayTrack}/>
      {/* Section: Pour vous */}
      <section aria-labelledby="for-you-heading" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2
            id="for-you-heading"
            className="text-[19px] font-semibold tracking-[-0.015em] text-[#F4F5F7]"
          >
            {localTracks.length ? tr("Vos playlists") : tr("Pour vous")}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('playlists')}
            className="flex items-center gap-1 text-[13px] text-[#B9C0CA] hover:text-white transition-colors cursor-pointer"
          >
            <span>{tr("Playlists")}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {playlists.length===0&&<button type="button" onClick={()=>onNavigate("playlists")} className="glass-g1 rounded-2xl p-4 text-left hover:bg-white/10 text-sm">{tr("Créer votre première playlist")}</button>}
          {playlists.slice(0, 3).map((playlist) => {
            const firstId = playlist.trackIds[0];
            const isPlaylistPlaying =
              isPlaying &&
              currentTrackId !== null &&
              playlist.trackIds.includes(currentTrackId);

            return (
              <button
                key={playlist.id}
                type="button"
                onClick={() => {
                  if (firstId) {
                    onPlayTrack(firstId, playlist.trackIds,null);
                  }
                }}
                className="group glass-g1 rounded-2xl p-3 flex items-center gap-3.5 text-left hover:bg-white/[0.085] hover:border-white/20 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
              >
                <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-white/12 bg-[#1B2027]">
                  <Image
                    src={playlist.coverUrl}
                    alt={playlist.name}
                    fill
                    sizes="56px"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                </div>

                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-[14.5px] font-medium text-[#F4F5F7] truncate">
                    {playlist.name}
                  </span>
                  <span className="text-[12.5px] text-[#8E98A6] truncate mt-0.5">
                    {playlist.subtitle}
                  </span>
                </div>

                <span
                  className={`w-9 h-9 rounded-full glass-button flex items-center justify-center shrink-0 transition-opacity ${
                    isPlaylistPlaying
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {isPlaylistPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current text-white" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current text-white ml-0.5" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Imported Local Audio Quick Strip (appears automatically when user imports local files) */}
      {localTracks.length > 0 && (
        <section
          aria-labelledby="local-home-heading"
          className="flex flex-col gap-3"
        >
          <div className="flex items-center justify-between">
            <h2
              id="local-home-heading"
              className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F5F7]"
            >{tr("Vos fichiers locaux (")}{localTracks.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="flex items-center gap-1 text-[13px] text-[#B9C0CA] hover:text-white transition-colors"
            >
              <span>{tr("Ouvrir la bibliothèque")}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {localTracks.slice(0, 6).map((track) => {
              const active = currentTrackId === track.id;
              return (
                <button
                  key={track.id}
                  data-tm-track-id={track.id}
                  type="button"
                  onClick={(e) =>
                    active && isPlaying
                      ? onOpenImmersive(e.currentTarget.querySelector<HTMLElement>("[data-tm-home-art]"))
                      : onPlayTrack(
                          track.id,
                          localTracks.map((t) => t.id), e.currentTarget.querySelector<HTMLElement>("[data-tm-home-art]")
                        )
                  }
                  className={`glass-g1-subtle rounded-xl p-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    active ? 'border-white/25 bg-white/[0.08]' : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div data-tm-home-art className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-white/10">
                      <Image
                        src={track.coverUrl}
                        alt={track.title}
                        fill
                        sizes="40px"
                        referrerPolicy="no-referrer"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-[#F4F5F7] truncate">
                        {track.title}
                      </p>
                      <p className="text-[12px] text-[#8E98A6] truncate">
                        {track.artist}{tr(" · Local ")}</p>
                    </div>
                  </div>
                  <span className="text-[12px] tabular-nums text-[#8E98A6] shrink-0">
                    {formatDuration(track.durationSec)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export default React.memo(HomeView);
